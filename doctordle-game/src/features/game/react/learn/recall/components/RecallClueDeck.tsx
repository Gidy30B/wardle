import "./RecallConsole.css";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { ClinicalClue } from "../../../../game.types";
import { CLUE_TYPE_COPY } from "../../learn.constants";

type Props = {
  review?: { sheet: ReactNode; ratingBar: ReactNode };
  composer: ReactNode;
  desktop: boolean;
  position: number;
  total: number;
  onExit: () => void;
  clues: ClinicalClue[];
  count: number;
  specialty: string;
  art: ReactNode;
  onReveal: () => void;
};

export function RecallClueDeck({ clues, count, specialty, art, onReveal, composer, review, desktop, position, total, onExit }: Props) {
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
  }, [index, !!review]);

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
    <div className="rc-shell" data-layout={desktop ? "wide" : "compact"}>
      <div className="rc-frame">
        <header className="rc-top">
          <div className="rc-brand"><span aria-hidden="true">W</span> Practice recall</div>
          <div className="rc-case">Case {position} / {total}</div>
          <button type="button" className="rc-exit" onClick={onExit} aria-label="Exit recall">×</button>
        </header>
        <div className="rc-grid" data-review={review ? "true" : undefined}
      onKeyDown={(event) => {
        if (review) return;
        if (event.target instanceof HTMLElement && event.target.closest(".rc-composer")) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(index + (event.key === "ArrowLeft" ? -1 : 1));
        }
      }}>
      {review ? <>
        {desktop && <section className="rc-history" data-recall-scroll="" aria-label="Case review" tabIndex={0}>{review.sheet}</section>}
        <aside className="rc-result" aria-label="Recall feedback">
          {desktop && <section className="rc-progress" aria-label="Session progress">
            <div className="rc-caption">Session progress</div>
            <strong>Case {position} <span>of {total}</span></strong>
            <div className="rc-meter" aria-hidden="true">
              <i style={{width: (position / Math.max(1, total)) * 100 + "%"}} />
            </div>
          </section>}
          <div className="rc-feedback" tabIndex={0} data-recall-scroll="">
            <h2 className="rc-verdict" aria-live="polite">Feedback · {count} / {clues.length} clues used</h2>
            {composer}
          </div>
          <div className="rc-grade" data-recall-dock="">{review.ratingBar}</div>
        </aside>
      </> : <>
      <article aria-label="Clinical clues" className="rc-screen" data-clue-deck="">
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
        <div ref={body} data-recall-scroll="" role="region" aria-label="Current clue" tabIndex={0} aria-live="polite" aria-atomic="true"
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
      </article>
      <aside className="rc-controls" aria-label="Recall controls" data-recall-dock="">
        <section className="rc-progress" aria-label="Session progress">
          <div className="rc-caption">Session progress</div>
          <strong>Case {position} <span>of {total}</span></strong>
          <div className="rc-meter" aria-hidden="true">
            <i style={{width: (position / Math.max(1, total)) * 100 + "%"}} />
          </div>
        </section>
        <div className="rc-pad">
          <div className="rc-caption rc-used">Clues revealed <b>{count} / {clues.length}</b></div>
        <div role="group" aria-label="Clue navigation" className="rc-keys">
          {clues.map((step, n) => (
            <button type="button" key={step.id} disabled={n >= count} aria-current={index === n ? "step" : undefined}
              aria-label={n < count ? "Show clue " + (n + 1) : "Clue " + (n + 1) + " locked"}
              onClick={() => move(n)}>
              {n + 1}
            </button>
          ))}
        </div>
        <div className="rc-step">
          <button type="button" aria-label="Previous clue" disabled={index === 0} onClick={() => move(index - 1)}
            className="size-11 shrink-0 rounded-xl border border-white/20 text-xl text-teal-100 enabled:hover:bg-white/10 disabled:opacity-40">←</button>
          <button type="button" disabled={!browsing && !canReveal}
            onClick={() => move(index + 1, !browsing && canReveal)}
            className="rc-reveal">
            {browsing ? "Next clue →" : canReveal ? "Reveal clue " + (count + 1) + " →" : "All clues revealed ✓"}
          </button>
        </div>
        </div>
        <div className="rc-composer">
          <div className="rc-caption">Your diagnosis</div>
          {composer}
        </div>
      </aside>
      </>}
      </div>
      </div>
    </div>
  );
}
