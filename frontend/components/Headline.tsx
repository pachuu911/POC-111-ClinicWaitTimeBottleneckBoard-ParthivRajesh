import type { Delay } from "@/lib/types";
import { WAITING_FOR, minutes } from "@/lib/format";

export function Headline({ clinic, here, all, loading, error, onRetry, onOpen, onShowAll, compact, empty }: {
  clinic: string; here: Delay[]; all: Delay[] | null; loading: boolean; error: string;
  onRetry: () => void; onOpen: (d: Delay) => void; onShowAll: () => void;
  /** Hide the cross-clinic list while the panel is open. */
  compact: boolean;
  empty: boolean;
}) {
  const worst = here[0];
  return (
    <div className={`mt-2 grid gap-x-12 gap-y-6 transition-opacity ${compact ? "" : "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"} ${loading && all ? "opacity-60" : ""}`}>
      <div>
        <h1 className="text-2xl leading-[1.2] font-semibold text-balance md:text-[1.75rem]">
          {error ? "The ranked delays could not load."
            : !all ? "Finding where patients wait too long."
            : empty ? `At ${clinic}, there are no visits to show with these filters.`
            : !worst ? `At ${clinic}, no slot is past its target with these filters.`
            : `At ${clinic}, half of ${worst.department ? `${worst.department} ` : ""}patients wait over ${Math.round(worst.median)} minutes ${WAITING_FOR[worst.stage]}, ${worst.days} from ${worst.hours}.`}
        </h1>
        {error ? (
          <button onClick={onRetry} className="mt-4 bg-mint px-4 py-2 font-semibold text-char hover:bg-ink">Try again</button>
        ) : worst && (
          <button onClick={() => onOpen(worst)} className="mt-4 bg-mint px-4 py-2 font-semibold text-char hover:bg-ink">See why</button>
        )}
      </div>
      {all && all.length > 0 && (
        <section aria-labelledby="worst-title" className={compact ? "hidden" : "hidden sm:block"}>
          <div className="flex items-baseline justify-between gap-4 text-sm text-soft">
            <h2 id="worst-title">Most time lost across all clinics</h2>
            <button onClick={onShowAll} className="underline underline-offset-2 hover:text-ink">Show all {all.length}</button>
          </div>
          <ol className="mt-1">
            {all.slice(0, 3).map((d) => <DelayRow key={delayKey(d)} delay={d} onOpen={onOpen} />)}
          </ol>
        </section>
      )}
    </div>
  );
}

export const delayKey = (d: Delay) => `${d.clinic_id}-${d.stage}-${d.department}-${d.slots[0].weekday}-${d.slots[0].hour}`;

export function DelayRow({ delay: d, onOpen }: { delay: Delay; onOpen: (d: Delay) => void }) {
  return (
    <li className="border-t border-seam">
      <button onClick={() => onOpen(d)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-1.5 text-left hover:bg-fold">
        <span className="truncate">
          <span className="font-semibold">{d.clinic}</span> {d.department ?? d.stage_label}
          <span className="text-soft"> {d.days}, {d.hours}</span>
        </span>
        <span className="font-semibold tabular-nums">{minutes(d.median)}</span>
      </button>
    </li>
  );
}
