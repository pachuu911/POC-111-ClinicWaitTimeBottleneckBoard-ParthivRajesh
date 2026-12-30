import type { Board, Meta } from "@/lib/types";
import { minutes, percent } from "@/lib/format";
import type { View } from "@/lib/view";
import { Distribution } from "./Charts";

/** The headline measure, always in view, with the switch between the two boards. */
export function KpiBar({ board, meta, view, onView }: {
  board: Board | null; meta: Meta; view: View; onView: (board: View["board"]) => void;
}) {
  const s = board?.overall.summary;
  const q = meta.quality;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-y border-seam py-2.5">
      <p>
        Check-in to doctor:{" "}
        {s ? <><b>median {minutes(s.median)}</b>, <b>90th percentile {minutes(s.p90)}</b></> : "no visits"}
        <span className="text-soft">
          {". "}{q.rows_excluded} records excluded across all clinics, {q.excluded_by_reason.negative_wait} for a negative wait.
        </span>
      </p>
      <div role="group" aria-label="Board" className="flex border border-seam">
        {([["stages", "By stage"], ["arrival", "Check-in to doctor"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => onView(id)} aria-pressed={view.board === id}
            className="px-3 py-1.5 text-soft hover:text-ink aria-pressed:bg-mint aria-pressed:font-semibold aria-pressed:text-char">
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ArrivalSummary({ overall }: { overall: Board["overall"] }) {
  const s = overall.summary!;
  return (
    <div>
      <h2 className="text-lg font-semibold">How long {s.visits.toLocaleString("en-GB")} patients waited</h2>
      <p className="mb-4 border-b border-soft pb-2 text-sm text-soft">Minutes from check-in to the start of the consultation</p>
      <Distribution bins={overall.distribution} target={overall.target} />
      <p className="mt-4">
        Half were seen within {minutes(s.median)}, and 9 in 10 within {minutes(s.p90)}. {percent(s.over_target)} waited
        past the {overall.target} min target.
      </p>
      <p className="mt-2 text-soft">Pick a slot to see which part of the visit takes the time.</p>
    </div>
  );
}
