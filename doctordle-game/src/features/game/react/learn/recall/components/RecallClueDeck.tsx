import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { ClinicalClue } from "../../../../game.types";
import { CLUE_TYPE_COPY } from "../../learn.constants";

type Props = {
  clues: ClinicalClue[];
  count: number;
  specialty: string;
  art: ReactNode;
  onReveal: () => void;
};

export function RecallClueDeck({ clues, count, specialty, art, onReveal }: Props) {
  // Browsing is independent of the highest clue the player unlocked.
  const [view, setView] = useState<number | null>(null);
  const index = Math.max(0, Math.min(view ?? count - 1, count - 1));
  const clue = clues[index];
  const body = useRef<HTMLDivElement>(null);
  const motion = useRef<Animation | null>(null);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const direction = useRef(0);
  const pulse = useRef<SVGPathElement>(null);
  const canReveal = count < clues.length;
  const browsing = index < count - 1;
  const compact = clue?.value.length > 120 || clue?.value.includes("\n");

  useLayoutEffect(() => {
    const node = body.current;
    if (!node) return;
    node.scrollTop = 0;
    if (direction.current && node.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      motion.current = node.animate([
        { opacity: 0, transform: "translateX(" + direction.current * 10 + "px)" },
        { opacity: 1, transform: "translateX(0)" },
      ], { duration: 185, easing: "ease-out" });
      pulse.current?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 360);
    }
    return () => {
      motion.current?.cancel();
      motion.current = null;
    };
  }, [index]);

  function move(to: number, reveal = false) {
    if (to < 0 || to === index || to >= clues.length || (to >= count && !reveal)) return;
    if (motion.current?.playState === "running") return;
    const node = body.current;
    const commit = () => {
      setView(to >= count - 1 ? null : to);
      if (reveal) onReveal();
    };
    if (!node?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      direction.current = 0;
      commit();
      return;
    }
    direction.current = to > index ? 1 : -1;
    const fade = node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 105, fill: "forwards" });
    motion.current = fade;
    fade.onfinish = () => {
      if (motion.current === fade) commit();
    };
  }

  if (!clue) return <p className="p-5 text-slate-200">No presentation available</p>;
  return (
    <article aria-label="Clinical clues" data-clue-deck=""
      className="flex h-full min-h-[260px] min-w-0 flex-col overflow-hidden rounded-3xl border border-teal-200/20 bg-gradient-to-br from-[#163235] to-[#131c28] px-4 shadow-[0_4px_0_#214143,0_8px_0_#13292e] sm:px-6"
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(index + (event.key === "ArrowLeft" ? -1 : 1));
        }
      }}>
      <header className="flex shrink-0 items-center gap-2 border-b border-teal-100/15 py-2 sm:py-4">
        {art}
        <span className="min-w-0 flex-1 break-words text-sm font-bold text-teal-200">{specialty}</span>
        <span className="shrink-0 font-brand-mono text-xs font-bold tracking-wider text-teal-100">
          CLUE {String(index + 1).padStart(2, "0")} / {String(clues.length).padStart(2, "0")}
        </span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden"
        onTouchStart={(e) => {
          gesture.current = e.touches.length === 1 ? {x:e.touches[0].clientX, y:e.touches[0].clientY} : null;
        }}
        onTouchCancel={() => { gesture.current = null; }}
        onTouchEnd={(e) => {
          const start = gesture.current;
          gesture.current = null;
          if (!start || !e.changedTouches.length || e.touches.length || window.getSelection()?.toString()) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 2) move(index + (dx < 0 ? 1 : -1));
        }}>
        <div ref={body} role="region" aria-label="Current clue" tabIndex={0} aria-live="polite" aria-atomic="true"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 pr-1 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-300 sm:py-7">
          <div key={clue.id} data-recall-clue={index + 1}>
            <h2 className="mb-3 flex items-center gap-3 font-brand-mono text-xs font-bold uppercase tracking-widest text-teal-200">
              <svg width="48" height="22" viewBox="0 0 48 22" fill="none" aria-hidden="true">
                <path ref={pulse} pathLength="1" strokeDasharray="1" d="M1 12H12L16 8L20 19L25 2L29 14L33 10L37 12H47" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
              {index === 0 ? "Presentation" : CLUE_TYPE_COPY[clue.type].label}
            </h2>
            <p className={`whitespace-pre-wrap text-[#f1faf6] [overflow-wrap:anywhere] ${compact
              ? "text-base leading-7 sm:text-[17px] sm:leading-8"
              : "font-serif text-[23px] leading-[1.4] sm:text-[29px]"}`}>{clue.value}</p>
          </div>
        </div>
      </div>
      <footer className="shrink-0 border-t border-teal-100/15 pb-3 sm:pb-5">
        <div role="group" aria-label="Clue navigation" className="flex gap-1">
          {clues.map((step, n) => (
            <button type="button" key={step.id} disabled={n >= count} aria-current={index === n ? "step" : undefined}
              aria-label={n < count ? "Show clue " + (n + 1) : "Clue " + (n + 1) + " locked"}
              className="flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg font-brand-mono text-xs text-teal-100 transition-colors enabled:hover:bg-white/10 disabled:text-slate-400 aria-current:text-teal-300"
              onClick={() => move(n)}>
              {n + 1}
              <span className={`h-1 w-full rounded-full ${index === n ? "bg-teal-300 shadow-[0_0_9px_#5eead466]" : n < count ? "bg-teal-600" : "bg-white/15"}`} />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous clue" disabled={index === 0} onClick={() => move(index - 1)}
            className="size-11 shrink-0 rounded-xl border border-white/20 text-xl text-teal-100 enabled:hover:bg-white/10 disabled:opacity-40">←</button>
          <button type="button" disabled={!browsing && !canReveal}
            onClick={() => move(index + 1, !browsing && canReveal)}
            className="min-h-11 flex-1 rounded-xl bg-teal-300 px-2 text-sm font-black text-teal-950 transition enabled:hover:bg-teal-200 enabled:active:scale-[.98] disabled:bg-teal-300/10 disabled:text-teal-200 motion-reduce:transition-none">
            {browsing ? "Next clue →" : canReveal ? "Reveal clue " + (count + 1) + " →" : "All clues revealed ✓"}
          </button>
        </div>
      </footer>
    </article>
  );
}
