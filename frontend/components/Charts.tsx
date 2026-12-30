import type { SlotDetail } from "@/lib/types";
import { minutes, short, shortDate } from "@/lib/format";
import { stepFor } from "@/lib/scale";

const COOL = "var(--color-calm-2)";
const WARM = "var(--color-hot-2)";

/** Visits by length of wait. Each bar covers 5 minutes. */
export function Distribution({ bins, target }: { bins: SlotDetail["distribution"]; target: number }) {
  const W = 420, H = 132, base = H - 22, slot = W / bins.length;
  const top = Math.max(...bins.map((b) => b.visits));
  const x = (min: number) => (min / 5) * slot;
  const peak = bins.findIndex((b) => b.visits === top);
  const label = bins.filter((b) => b.visits).map((b) => `${b.to === null ? `${b.from} or more` : `${b.from} to ${b.to}`} minutes: ${b.visits}`).join(". ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Visits by wait. ${label}. Target ${target} minutes.`} className="w-full text-[13px]">
      {bins.map((b, i) => {
        const h = (b.visits / top) * (base - 34);
        return (
          <g key={b.from}>
            <title>{`${b.to === null ? `${b.from} min or more` : `${b.from} to ${b.to} min`}: ${b.visits} visits`}</title>
            <rect x={i * slot} y={0} width={slot} height={base} fill="transparent" />
            {b.visits > 0 && <rect x={i * slot + 1} y={base - h} width={slot - 2} height={h} fill={b.from >= target ? WARM : COOL} />}
            {i === peak && <text x={i * slot + slot / 2} y={base - h - 5} textAnchor="middle" fill="var(--color-ink)">{b.visits}</text>}
          </g>
        );
      })}
      <line x1={0} x2={W} y1={base} y2={base} stroke="var(--color-seam)" />
      <line x1={x(target)} x2={x(target)} y1={2} y2={base} stroke="var(--color-ink)" strokeWidth={1.5} />
      <text x={x(target) + (target > 45 ? -6 : 6)} y={12} textAnchor={target > 45 ? "end" : "start"} fill="var(--color-ink)">Target {target}</text>
      {[0, 15, 30, 45, 60].map((m) => (
        <text key={m} x={x(m)} y={H - 5} textAnchor={m === 0 ? "start" : "middle"} fill="var(--color-soft)">{m === 60 ? "60+ min" : m}</text>
      ))}
    </svg>
  );
}

/** The same slot on each date, to separate a habit from a one-off. */
export function ByWeek({ days, target }: { days: SlotDetail["by_date"]; target: number }) {
  const top = Math.max(target, ...days.map((d) => d.median));
  return (
    <div className="relative">
      <ul className="flex h-28 items-end gap-2">
        {days.map((d) => (
          <li key={d.date} title={`${d.visits} visits`} className="flex h-full flex-1 flex-col justify-end text-center text-sm">
            <span className="font-semibold">{short(d.median)}</span>
            <span style={{ height: `${(d.median / top) * 62}%`, background: d.median > target ? WARM : COOL }} />
            <span className="mt-1 text-soft">{shortDate(d.date)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-sm text-soft">Typical wait in minutes on each date.</p>
    </div>
  );
}

export function Replay({ r, target }: { r: NonNullable<SlotDetail["replay"]>; target: number }) {
  const rows = [
    { label: "Recorded", value: r.recorded },
    { label: "Replayed with nothing changed", value: r.baseline },
    { label: r.scenario, value: r.changed },
  ];
  const top = Math.max(target, ...rows.map((x) => x.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label}>
          <span className="flex justify-between gap-4"><span>{row.label}</span><span className="font-semibold">{minutes(row.value)}</span></span>
          <span className="relative mt-1 block h-3 bg-drape">
            <span className="absolute inset-y-0 left-0" style={{ width: `${Math.max(1, (row.value / top) * 100)}%`, background: stepFor(row.value, target).fill === "var(--color-calm-1)" ? COOL : stepFor(row.value, target).fill }} />
            <span className="absolute -inset-y-0.5 w-0.5 bg-ink" style={{ left: `calc(${(target / top) * 100}% - 1px)` }} />
          </span>
        </li>
      ))}
      <li className="text-sm text-soft">Typical wait. The upright line is the {target} min target.</li>
    </ul>
  );
}

/** Where the time goes between check-in and the doctor. The parts add up to the average wait. */
export function Parts({ parts }: { parts: NonNullable<SlotDetail["parts"]> }) {
  const top = Math.max(...parts.flatMap((p) => [p.here, p.usual ?? 0]));
  return (
    <ul className="space-y-2.5">
      {parts.map((p) => (
        <li key={p.label}>
          <span className="flex justify-between gap-4">
            <span>{p.label}</span>
            <span><b>{minutes(p.here)}</b>{p.usual !== null && <span className="text-soft">, usually {minutes(p.usual)}</span>}</span>
          </span>
          <span className="mt-1 block h-3 bg-drape">
            <span className="block h-full" style={{ width: `${Math.max(1, (p.here / top) * 100)}%`, background: p.usual !== null && p.waiting && p.here - p.usual >= 3 ? WARM : COOL }} />
          </span>
        </li>
      ))}
      <li className="text-sm text-soft">Average minutes. Waiting for the doctor includes arriving early for a booking.</li>
    </ul>
  );
}
