"use client";

import { useState, type CSSProperties, type KeyboardEvent } from "react";
import type { Cell, Measure, Meta, Slot, Stage } from "@/lib/types";
import { clock, minutes, percent, short } from "@/lib/format";
import { stepFor } from "@/lib/scale";

/** One stage as a week calendar: days across, hours down. */
export function StageGrid({ meta, stage, measure, open, hidden, hiddenOnPhone, onOpen }: {
  meta: Meta; stage: Stage; measure: Measure; open: Slot | null; hidden?: Map<string, string[]>; hiddenOnPhone: boolean; onOpen: (slot: Slot) => void;
}) {
  const byKey = new Map(stage.cells.map((c) => [`${c.weekday}-${c.hour}`, c]));
  const first = stage.cells.find((c) => c.flagged) ?? stage.cells[0];
  const [focus, setFocus] = useState<Slot | null>(null);
  const [tip, setTip] = useState<{ cell: Cell; box: DOMRect } | null>(null);
  // One tab stop per grid. Arrow keys move inside it.
  const stop = [open, focus, first].find((s) => s && byKey.has(`${s.weekday}-${s.hour}`));

  function move(e: KeyboardEvent, from: Cell) {
    const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (!step) return;
    e.preventDefault();
    let { weekday, hour } = from;
    do { weekday += step[0]; hour += step[1]; }
    while (meta.weekdays[weekday] && meta.hours.includes(hour) && !byKey.has(`${weekday}-${hour}`));
    document.getElementById(`${stage.stage}-${weekday}-${hour}`)?.focus();
  }

  return (
    <div className={`min-w-0 flex-col ${hiddenOnPhone ? "hidden md:flex" : "flex"}`}>
      <h2 className="text-lg font-semibold">{stage.label}</h2>
      <p className="border-b border-soft pb-2 text-sm text-soft">
        {!stage.summary ? "No visits with these filters"
          : `${measure === "median" ? "Typical wait" : "Slowest 1 in 10 over"} ${minutes(stage.summary[measure])}, target ${stage.target}`}
      </p>
      <div role="grid" aria-label={`${stage.label} waits`} className="mt-2 flex flex-1 flex-col gap-0.5">
        <div role="row" className="grid grid-cols-[2.7rem_repeat(6,minmax(0,1fr))] gap-0.5 text-center text-sm text-soft">
          <span role="columnheader"><span className="sr-only">Hour</span></span>
          {meta.weekdays.map((d) => <span role="columnheader" key={d}>{d}</span>)}
        </div>
        {meta.hours.map((hour, row) => (
          <div role="row" key={hour} style={{ "--row": row } as CSSProperties}
            className="day-row grid max-h-14 min-h-7 flex-1 grid-cols-[2.7rem_repeat(6,minmax(0,1fr))] gap-0.5">
            <span role="rowheader" className="self-center text-sm text-soft tabular-nums">{clock(hour)}</span>
            {meta.weekdays.map((day, weekday) => {
              const cell = byKey.get(`${weekday}-${hour}`);
              if (!cell) return <span role="gridcell" key={day}><span className="sr-only">Closed</span></span>;
              const wait = cell[measure];
              const past = cell.enough && wait > stage.target;
              const inside = past ? undefined : hidden?.get(`${weekday}-${hour}`);
              const isOpen = open?.weekday === weekday && open.hour === hour;
              return (
                <button key={day} role="gridcell" id={`${stage.stage}-${weekday}-${hour}`} aria-selected={isOpen}
                  aria-label={`${day} ${clock(hour)}, ${minutes(wait)}${cell.enough ? "" : ", too few visits to judge"}${inside ? `, past target in ${inside.join(" and ")}` : ""}`}
                  tabIndex={stop?.weekday === weekday && stop.hour === hour ? 0 : -1}
                  onClick={() => { setTip(null); onOpen({ weekday, hour }); }} onKeyDown={(e) => move(e, cell)}
                  onFocus={(e) => { setFocus(cell); if (e.currentTarget.matches(":focus-visible")) setTip({ cell, box: e.currentTarget.getBoundingClientRect() }); }}
                  onBlur={() => setTip(null)}
                  onPointerEnter={(e) => { if (e.pointerType === "mouse") setTip({ cell, box: e.currentTarget.getBoundingClientRect() }); }}
                  onPointerLeave={() => setTip(null)}
                  style={cell.enough ? { background: stepFor(wait, stage.target).fill } : undefined}
                  className={`relative text-[0.9375rem] font-semibold text-char tabular-nums hover:outline-2 hover:outline-ink ${cell.enough ? "" : "border border-seam"} ${isOpen ? "z-10 outline-3 outline-offset-1 outline-ink" : ""}`}>
                  {past ? short(wait) : ""}
                  {inside && <span className="absolute top-1 right-1 size-2 bg-hot-2" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {tip && <Tip {...tip} meta={meta} stage={stage} inside={hidden?.get(`${tip.cell.weekday}-${tip.cell.hour}`)} />}
    </div>
  );
}

function Tip({ cell, box, meta, stage, inside }: { cell: Cell; box: DOMRect; meta: Meta; stage: Stage; inside?: string[] }) {
  const width = 232;
  const left = Math.min(Math.max(8, box.left + box.width / 2 - width / 2), window.innerWidth - width - 8);
  const below = box.top < 170;
  return (
    <div aria-hidden="true" style={{ left, width, top: below ? box.bottom + 8 : box.top - 8, transform: below ? "" : "translateY(-100%)" }}
      className="pointer-events-none fixed z-30 border border-soft bg-drape p-3 text-sm">
      <p className="text-soft">{stage.label}, {meta.weekdays[cell.weekday]} {clock(cell.hour)}</p>
      <p className="text-lg font-semibold">{minutes(cell.median)} typical wait</p>
      <p>Slowest 1 in 10: over {minutes(cell.p90)}</p>
      <p>{percent(cell.over_target)} of {cell.visits} visits past {stage.target} min</p>
      {inside && <p className="mt-1 text-hot-3">Past target in {inside.join(" and ")}</p>}
      {!cell.enough && <p className="mt-1 text-soft">Too few visits to judge.</p>}
    </div>
  );
}
