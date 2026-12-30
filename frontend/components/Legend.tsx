import type { Measure } from "@/lib/types";
import { STEPS } from "@/lib/scale";

/** The colour scale, with the target marked where cool turns warm. */
export function Legend({ measure, pooled }: { measure: Measure; pooled: boolean }) {
  const edges = ["half", "target", "1.5\u00d7", "2.5\u00d7"];
  return (
    <div className="flex flex-wrap items-end gap-x-4 text-sm text-soft">
      <div>
        <p>{measure === "median" ? "Typical wait" : "Slowest 1 in 10"} against target</p>
        <div className="mt-1 flex" aria-hidden="true">
          {STEPS.map((s) => <span key={s.fill} className="h-3 w-13" style={{ background: s.fill }} />)}
        </div>
        <div className="relative h-5" aria-hidden="true">
          {edges.map((edge, i) => (
            <span key={edge} style={{ left: `${(i + 1) * 3.25}rem` }} className={`absolute -translate-x-1/2 ${edge === "target" ? "font-semibold text-ink" : ""}`}>{edge}</span>
          ))}
        </div>
        <span className="sr-only">Green slots are within target. Orange to yellow slots are past it.</span>
      </div>
      <ul className="pb-1 leading-snug">
        {pooled && <li className="flex items-center gap-1.5"><span className="size-2 bg-hot-2 mx-0.5" />One department past target</li>}
        <li className="mt-1 flex items-center gap-1.5"><span className="size-3 border border-soft" />Too few visits</li>
      </ul>
    </div>
  );
}
