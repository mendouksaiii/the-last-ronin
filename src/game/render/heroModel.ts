import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { ActKind } from "../types";

export interface HeroModel {
  group: THREE.Group;
  hasAnimations: boolean;
  update: (dt: number, speed: number, act: ActKind, time: number) => void;
  dispose: () => void;
}

const TARGET_HEIGHT = 1.85;

/** Loads and normalizes the custom GLB hero model with Meshopt support and optional AnimationMixer. */
export async function loadHeroModel(url = "/models/ren.glb"): Promise<HeroModel> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);

  const root = new THREE.Group();
  const model = gltf.scene;

  // Normalize scale and ground alignment (feet at y = 0, centered on X/Z, facing +Z).
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.001 ? TARGET_HEIGHT / size.y : 1;
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });

  root.add(model);

  const clips = gltf.animations ?? [];
  const mixer = clips.length > 0 ? new THREE.AnimationMixer(model) : null;
  const actions = new Map<string, THREE.AnimationAction>();
  if (mixer) {
    for (const clip of clips) {
      actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
    }
  }
  let currentAction: THREE.AnimationAction | null = null;
  if (mixer && clips.length > 0) {
    const first = actions.get("idle") ?? mixer.clipAction(clips[0]);
    first.play();
    currentAction = first;
  }

  const pickClip = (speed: number, act: ActKind) => {
    if (!mixer || clips.length === 0) return;
    let next: THREE.AnimationAction | undefined;
    if (act === "attack" || act === "takedown") {
      next = actions.get("attack") ?? actions.get("slash");
    } else if (speed > 0.5) {
      next = actions.get("run") ?? actions.get("walk");
    } else {
      next = actions.get("idle");
    }
    if (next && next !== currentAction) {
      currentAction?.fadeOut(0.15);
      next.reset().fadeIn(0.15).play();
      currentAction = next;
    }
  };

  return {
    group: root,
    hasAnimations: clips.length > 0,
    update(dt: number, speed: number, act: ActKind, time: number) {
      if (mixer) {
        pickClip(speed, act);
        mixer.update(dt);
        return;
      }
      // Subtle procedural weight shift and stride bob when using an unrigged mesh.
      const moving = speed > 0.25;
      const bob = moving ? Math.abs(Math.sin(time * 9)) * 0.055 : Math.sin(time * 2.2) * 0.015;
      const leanX = act === "attack" ? 0.16 : act === "dodge" ? 0.22 : Math.min(0.14, speed * 0.025);
      const swayZ = moving ? Math.sin(time * 4.5) * 0.03 : 0;
      root.position.y = bob;
      root.rotation.x += (leanX - root.rotation.x) * Math.min(1, dt * 14);
      root.rotation.z += (swayZ - root.rotation.z) * Math.min(1, dt * 12);
    },
    dispose() {
      mixer?.stopAllAction();
      model.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (!mat) continue;
          const m = mat as THREE.MeshStandardMaterial;
          m.map?.dispose();
          m.normalMap?.dispose();
          m.roughnessMap?.dispose();
          m.metalnessMap?.dispose();
          mat.dispose();
        }
      });
    },
  };
}
