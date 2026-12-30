import type { Ref } from "react";
import type { Meta } from "@/lib/types";
import { shortDate } from "@/lib/format";
import { PROJECT } from "@/lib/project";

export function About({ ref, meta }: { ref: Ref<HTMLDialogElement>; meta: Meta }) {
  const q = meta.quality;
  const facts: [string, string][] = [
    ["Architect", PROJECT.developer], ["PoC ID", PROJECT.id], ["GitHub", `@${PROJECT.github}`],
    ["Batch", PROJECT.batch], ["Release", PROJECT.release], ["Stack", PROJECT.stack],
  ];
  return (
    <dialog ref={ref} aria-labelledby="about-title"
      className="m-auto max-h-[90dvh] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto bg-fold p-6 text-ink md:p-8"
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="flex items-start justify-between gap-6">
        <h2 id="about-title" className="text-2xl leading-tight font-semibold">{PROJECT.programme} — {PROJECT.name}</h2>
        <form method="dialog"><CloseButton label="Close about" /></form>
      </div>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        {facts.map(([term, value]) => (
          <div key={term} className="contents"><dt className="text-soft">{term}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <h3 className="mt-6 font-semibold">What the numbers mean</h3>
      <p className="mt-1 text-soft">
        Check-in to doctor runs from check-in to the start of the consultation, including arriving early and time being
        served. A stage wait runs from when a patient is ready for a stage until it starts. Booked patients who are ready early only
        start waiting for the doctor at their appointment time. A slot turns warm when at least half its patients wait past
        the target. The targets are planning assumptions you can change, not a health standard.
      </p>
      <h3 className="mt-5 font-semibold">Data</h3>
      <p className="mt-1 text-soft">
        A fictional UAE clinic network (source SYN01). Synthetic records from {shortDate(meta.first_day)} to {shortDate(meta.last_day)}. Of {q.rows_read.toLocaleString("en-GB")} consultation
        rows, {q.rows_excluded} were set aside: {q.excluded_by_reason.missing_timestamp} with a missing
        time, {q.excluded_by_reason.negative_wait} seen before check-in, {q.excluded_by_reason.timestamps_out_of_order} with times out of order
        and {q.excluded_by_reason.duplicate_rows} duplicates.
      </p>
    </dialog>
  );
}

export function CloseButton({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <button aria-label={label} onClick={onClick} className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center text-soft hover:text-ink">
      <svg viewBox="0 0 16 16" className="size-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M3 3l10 10M13 3L3 13" />
      </svg>
    </button>
  );
}
