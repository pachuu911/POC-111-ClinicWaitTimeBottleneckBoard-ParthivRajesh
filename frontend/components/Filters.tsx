"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Measure, Meta, StageId } from "@/lib/types";
import type { View } from "@/lib/view";
import { shortDate } from "@/lib/format";

export function Filters({ meta, view, onChange, onReset }: {
  meta: Meta; view: View; onChange: (part: Partial<View>) => void; onReset: () => void;
}) {
  const departments = [...new Set(meta.clinics.flatMap((c) => c.departments))].sort();
  const customTargets = meta.stages.some((s) => view.targets[s.id] !== meta.default_targets[s.id]);
  const changed = view.period !== "all" || view.department || view.booking || view.measure !== "median" || customTargets;
  const [shown, setShown] = useState(false); // phones only, where the board should come first
  return (
    <div role="group" aria-label="Filters" className="w-full md:w-auto">
      <button onClick={() => setShown(!shown)} aria-expanded={shown} className={`${control} px-3 md:hidden`}>
        {shown ? "Hide filters" : changed ? "Filters (changed)" : "Filters"}
      </button>
      <div className={`${shown ? "mt-3 grid" : "hidden"} grid-cols-2 items-end gap-3 md:mt-0 md:flex md:flex-wrap`}>
      <Select label="Period" value={view.period} onChange={(period) => onChange({ period })}>
        <option value="all">All {meta.weeks.length} weeks</option>
        <option value="last2">Last 2 weeks</option>
        {meta.weeks.map((w) => <option key={w} value={w}>Week of {shortDate(w)}</option>)}
      </Select>
      <Select label="Department" value={view.department} onChange={(department) => onChange({ department })}>
        <option value="">All departments</option>
        {departments.map((d) => <option key={d}>{d}</option>)}
      </Select>
      <Select label="Booking" value={view.booking} onChange={(booking) => onChange({ booking })}>
        <option value="">Booked and walk-in</option>
        <option value="scheduled">Booked only</option>
        <option value="walk_in">Walk-in only</option>
      </Select>
      <Select label="Show" value={view.measure} onChange={(m) => onChange({ measure: m as Measure })}>
        <option value="median">Typical wait</option>
        <option value="p90">Slowest 1 in 10</option>
      </Select>
      <TargetEditor meta={meta} view={view} onChange={onChange} />
      {changed && <button onClick={onReset} className="py-2 text-soft underline underline-offset-2 hover:text-ink">Reset</button>}
      </div>
    </div>
  );
}

const control = "h-10 border border-seam bg-drape hover:border-soft";

function Select({ label, value, onChange, children }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="text-sm text-soft">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${control} mt-1 block w-full px-2 text-base text-ink`}>
        {children}
      </select>
    </div>
  );
}

function TargetEditor({ meta, view, onChange }: { meta: Meta; view: View; onChange: (part: Partial<View>) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, [open]);
  const [min, max] = meta.target_range;
  const set = (id: StageId, value: number) => onChange({ targets: { ...view.targets, [id]: value } });
  return (
    <div ref={box} className="relative" onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); } }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={`${control} px-3`}>Change targets</button>
      {open && (
        <div role="group" aria-label="Targets" className="absolute left-0 z-10 mt-2 w-80 border border-seam bg-fold p-4 max-w-[calc(100vw-2rem)]">
          <p className="mb-3 text-sm text-soft">Longest acceptable wait at each stage, in minutes.</p>
          {meta.stages.map((s) => (
            <label key={s.id} className="mt-2 grid grid-cols-[7.5rem_minmax(0,1fr)_1.75rem] items-center gap-3">
              {s.label}
              <input type="range" min={min} max={max} value={view.targets[s.id]} className="w-full min-w-0 accent-mint"
                onChange={(e) => set(s.id, Number(e.target.value))} />
              <output className="text-right font-semibold tabular-nums">{view.targets[s.id]}</output>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
