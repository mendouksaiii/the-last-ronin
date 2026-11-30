import { SceneArt } from "@/components/comic/SceneArt";
import type { LoadingInfo } from "@/game/data/loading";
import { cn } from "@/lib/utils";

interface Props {
  info: LoadingInfo;
  visible: boolean;
  /** Render as fixed viewport overlay (Suspense) or absolute within GameScreen. */
  fixed?: boolean;
}

/** Atmospheric district/world loading screen with real build & audio preparation progress. */
export function LoadingScreen({ info, visible, fixed = false }: Props) {
  const pct = Math.max(0, Math.min(100, Math.round(info.progress)));
  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      className={cn(
        fixed ? "fixed" : "absolute",
        "inset-0 z-40 flex flex-col justify-end overflow-hidden bg-gradient-ink transition-opacity duration-300 motion-reduce:transition-none",
        visible ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-45">
        <SceneArt scene={info.scene} />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-veil" />
      <div className="halftone pointer-events-none absolute inset-0 opacity-35" />

      <div className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-10 sm:px-10 sm:pb-14">
        <div className="border-[3px] border-ink bg-background/92 p-5 shadow-comic-lg sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.26em] text-primary">
            {info.kicker}
          </p>
          <h2 className="mt-1 font-display text-4xl leading-none tracking-wide text-foreground sm:text-6xl" style={{ textWrap: "balance" }}>
            {info.title}
          </h2>
          <p className="mt-2.5 max-w-2xl text-sm font-semibold leading-relaxed text-foreground/85">
            {info.tip}
          </p>

          <div className="mt-5 border-t border-border pt-4">
            <div className="mb-2 flex items-center justify-between gap-4 text-xs font-bold uppercase tracking-wider">
              <span className="truncate text-muted-foreground">{info.stage}</span>
              <span className="shrink-0 tabular-nums text-foreground">{pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden border border-ink bg-secondary">
              <div
                className="h-full bg-gradient-vermilion transition-transform duration-200 ease-out motion-reduce:transition-none"
                style={{
                  transform: `scaleX(${pct / 100})`,
                  transformOrigin: "left center",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
