"use client";

import type { SlotDetail } from "@/lib/types";
import { WAITING_FOR, clock, minutes, percent, shortDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { ByWeek, Distribution, Parts, Replay } from "./Charts";
import { Panel } from "./Panel";
import { Notice } from "./States";

export function SlotPanel({ url, department, hidden, onDepartment, onClose }: {
  url: string; department: string; hidden: string[]; onDepartment: (name: string) => void; onClose: () => void;
}) {
  const { data, error, loading, retry } = useApi<SlotDetail>(url);
  if (error) {
    return <Panel title="Slot details" onClose={onClose}><Notice title="This slot could not load" action="Try again" onAction={retry} alert>{error}</Notice></Panel>;
  }
  if (!data) return <Panel title="Slot details" onClose={onClose}><p role="status" className="text-soft">Loading this slot.</p></Panel>;
  return (
    <Panel title={`${data.stage_label}, ${data.day} ${clock(data.hour)}`} subtitle={[data.clinic, department].filter(Boolean).join(", ")} onClose={onClose}>
      <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}><Detail d={data} hidden={hidden} onDepartment={onDepartment} /></div>
    </Panel>
  );
}

function Detail({ d, hidden, onDepartment }: { d: SlotDetail; hidden: string[]; onDepartment: (name: string) => void }) {
  const past = d.median > d.target;
  const weeksPast = d.by_date.filter((x) => x.median > d.target).length;
  return (
    <>
      <p className="text-2xl leading-tight font-semibold text-balance">
        Half of patients waited over {minutes(d.median)} {WAITING_FOR[d.stage]}. The target is {d.target}.
      </p>
      <p className="mt-2 text-soft">
        The slowest 1 in 10 waited over {minutes(d.p90)}.
        {d.usual_median !== null && ` At other times the typical wait is ${minutes(d.usual_median)}.`}
        {d.left_before_seen ? ` ${d.left_before_seen} ${d.left_before_seen === 1 ? "patient" : "patients"} left before seeing the doctor.` : ""}
      </p>
      {!d.enough && <p className="mt-3 border-l-2 border-mint pl-3">Only {d.visits} visits, so treat these numbers as a hint, not a pattern.</p>}

      {!past && hidden.length > 0 && (
        <div className="mt-5 border-l-2 border-hot-2 pl-3">
          <p>This average hides a delay. {hidden.join(" and ")} {hidden.length === 1 ? "is" : "are"} past target in this slot.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {hidden.map((name) => (
              <button key={name} onClick={() => onDepartment(name)} className="bg-mint px-3 py-2 font-semibold text-char hover:bg-ink">Show only {name}</button>
            ))}
          </div>
        </div>
      )}

      {d.parts ? (
        <Section title={partsTitle(d.parts)}><Parts parts={d.parts} /></Section>
      ) : d.cause ? (
        <Section title={`Likely cause: ${lowerFirst(d.cause.title)}`}>
          {d.block && <p className="text-soft">Judged on the whole problem, {d.block.days} from {d.block.hours}.</p>}
          <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-soft">{d.cause.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
          <p className="mt-3 bg-drape p-3"><span className="font-semibold">What to try: </span>{d.cause.action}</p>
        </Section>
      ) : (past || hidden.length === 0) && (
        <Section title={past ? "Not enough visits to look for a cause" : "This slot is within target"}>
          <p className="text-soft">{past ? "Choose a longer period to see more visits." : "Pick a warm slot to see what is holding patients up."}</p>
        </Section>
      )}

      {d.replay && (
        <Section title="What that change would have done">
          <Replay r={d.replay} target={d.target} />
          <p className="mt-2 text-sm text-soft">
            The same {d.replay.visits.toLocaleString("en-GB")} visits, replayed with their recorded arrival and service times. The middle bar checks the
            replay against what happened. It is an estimate, not a promise.
          </p>
        </Section>
      )}

      <Section title={`How long ${d.visits} patients waited`}><Distribution bins={d.distribution} target={d.target} /></Section>
      <Section title={`Past target in ${weeksPast} of ${d.by_date.length} ${d.by_date.length === 1 ? "week" : "weeks"}`}>
        <ByWeek days={d.by_date} target={d.target} />
      </Section>

      <Section title="Longest waits in this slot">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="text-soft"><tr>{["Visit", "Date", "Ready", "Seen", "Wait"].map((h) => <th key={h} className="py-1 pr-3 font-normal last:pr-0 last:text-right">{h}</th>)}</tr></thead>
            <tbody>
              {d.visits_list.slice(0, 6).map((v) => (
                <tr key={v.appointment_id} className="border-t border-seam">
                  <td className="py-1.5 pr-3">{v.appointment_id}</td><td className="pr-3">{shortDate(v.date)}</td>
                  <td className="pr-3">{v.queued_at}</td><td className="pr-3">{v.started_at}</td>
                  <td className="text-right font-semibold">{minutes(v.wait_min)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button onClick={() => downloadCsv(d)} className="mt-3 border border-soft px-3 py-2 hover:border-ink">Download all {d.visits} visits (CSV)</button>
      </Section>
      <p className="mt-6 text-sm text-soft">{percent(d.over_target)} of patients in this slot waited past the target. Synthetic data.</p>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-7"><h3 className="mb-2 text-lg leading-snug font-semibold">{title}</h3>{children}</section>;
}

/** Name the part that grew the most compared with other times, or the longest wait if none did. */
function partsTitle(parts: NonNullable<SlotDetail["parts"]>) {
  const waits = parts.filter((p) => p.waiting);
  const grew = [...waits].sort((a, b) => b.here - (b.usual ?? 0) - (a.here - (a.usual ?? 0)))[0];
  if (grew.usual !== null && grew.here - grew.usual >= 3) return `${grew.label} adds ${minutes(grew.here - grew.usual)} here`;
  return `Longest part: ${lowerFirst([...parts].sort((a, b) => b.here - a.here)[0].label)}`;
}

const lowerFirst = (s: string) => s[0].toLowerCase() + s.slice(1);

function downloadCsv(d: SlotDetail) {
  const columns = ["appointment_id", "date", "department", "doctor_id", "booking_type", "queued_at", "started_at", "wait_min"] as const;
  const lines = [columns.join(","), ...d.visits_list.map((v) => columns.map((c) => v[c]).join(","))];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
  link.download = `synthetic-waits-${d.clinic}-${d.stage}-${d.day}-${d.hour}00.csv`.toLowerCase().replaceAll(" ", "-");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
