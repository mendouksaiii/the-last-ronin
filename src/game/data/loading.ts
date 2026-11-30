import { NATIONS } from "./nations";
import type { NationId, SceneId } from "../types";

export interface LoadingInfo {
  scene: SceneId;
  kicker: string;
  title: string;
  tip: string;
  stage: string;
  progress: number;
}

const DISTRICT_TIPS: Record<NationId, readonly string[]> = {
  reeds: [
    "Parry regular strikes right before impact to shatter enemy posture and open a heavy counter.",
    "Leap over ground shockwaves when the Ox slams his iron club into the dock planks.",
  ],
  snow: [
    "Use rooftops and slide paths to slip behind Crossbow Monks before they loose a bolt.",
    "Abbot Joshin rings twin resonance waves in Phase 2—time your jump as each ring reaches you.",
  ],
  tides: [
    "Dodge right as Lady Namie's harpoon chain snaps taut to avoid being reeled into her combo.",
    "Swap freely between katana, bo, chain, and nunchaku to match fast duelists or heavy crews.",
  ],
  lanterns: [
    "Shadow decoys shatter in a single hit—watch the real Yashiro's movement to avoid his backstab.",
    "Crouch near alleys and shadows to strike unaware sentries for a silent takedown.",
  ],
  ash: [
    "Watch Genryu's Still Water guard stance—break it with special arts, counters, or flanking cuts.",
    "Every fallen brother's weapon carries its own reach, stagger, and surge art for the final duel.",
  ],
};

const MEMORY_TIPS: readonly string[] = [
  "Memories preserve the night the Lantern Tower burned—wield your brother's signature style.",
  "Use wall-runs and rooftop ledges to close the gap before ranged sentries can lock your route.",
];

export function loadingInfoForZone(
  nation: NationId,
  memory = false,
  memoryTitle?: string,
): Omit<LoadingInfo, "stage" | "progress"> {
  if (memory) {
    const tip = MEMORY_TIPS[Math.floor(Math.random() * MEMORY_TIPS.length)];
    return {
      scene: "castle",
      kicker: "Brother's Memory · The Lantern Tower",
      title: memoryTitle ?? "Echoes in the Ash",
      tip,
    };
  }
  const n = NATIONS[nation];
  const pool = DISTRICT_TIPS[nation];
  const tip = pool[Math.floor(Math.random() * pool.length)] ?? n.blurb;
  return {
    scene: nation,
    kicker: `${n.act} · ${n.realm}`,
    title: n.name,
    tip,
  };
}
