import type { Measure, Meta, StageId, Targets } from "./types";

/** Everything the person has chosen. It is mirrored in the address so a view can be shared. */
export interface View {
  clinic: string;
  period: string; // "all", "last2" or the Monday of one week
  department: string;
  booking: string;
  measure: Measure;
  board: "stages" | "arrival";
  targets: Targets;
  open: { stage: StageId; weekday: number; hour: number } | null;
}

export const defaultView = (meta: Meta): View => ({
  clinic: meta.clinics[0].id, period: "all", department: "", booking: "", measure: "median", board: "stages",
  targets: meta.default_targets, open: null,
});

export function readView(meta: Meta, search: string): View {
  const q = new URLSearchParams(search);
  const view = defaultView(meta);
  const pick = (key: string, allowed: string[], fallback: string) => {
    const value = q.get(key);
    return value !== null && allowed.includes(value) ? value : fallback;
  };
  view.clinic = pick("clinic", meta.clinics.map((c) => c.id), view.clinic);
  view.period = pick("period", ["last2", ...meta.weeks], "all");
  view.department = pick("department", meta.clinics.flatMap((c) => c.departments), "");
  view.booking = pick("booking", ["scheduled", "walk_in"], "");
  view.measure = pick("measure", ["p90"], "median") as Measure;
  view.board = pick("board", ["arrival"], "stages") as View["board"];
  view.targets = { ...meta.default_targets };
  for (const { id } of meta.stages) {
    const value = Number(q.get(`target_${id}`));
    if (Number.isInteger(value) && value >= meta.target_range[0] && value <= meta.target_range[1]) view.targets[id] = value;
  }
  const [stage, weekday, hour] = (q.get("slot") ?? "").split("-");
  if (meta.stages.some((s) => s.id === stage) && meta.weekdays[Number(weekday)] && meta.hours.includes(Number(hour))) {
    view.board = stage === "arrival" ? "arrival" : "stages";
    view.open = { stage: stage as StageId, weekday: Number(weekday), hour: Number(hour) };
  }
  return view;
}

export function writeView(meta: Meta, view: View): string {
  const q = new URLSearchParams({ clinic: view.clinic });
  if (view.period !== "all") q.set("period", view.period);
  if (view.department) q.set("department", view.department);
  if (view.booking) q.set("booking", view.booking);
  if (view.measure !== "median") q.set("measure", view.measure);
  if (view.board !== "stages") q.set("board", view.board);
  for (const { id } of meta.stages) if (view.targets[id] !== meta.default_targets[id]) q.set(`target_${id}`, String(view.targets[id]));
  if (view.open) q.set("slot", `${view.open.stage}-${view.open.weekday}-${view.open.hour}`);
  return `?${q}`;
}

/** The filter part of an API query, shared by every endpoint so all numbers use the same slice. */
export function apiFilters(meta: Meta, view: View): string {
  const q = new URLSearchParams();
  if (view.department) q.set("department", view.department);
  if (view.booking) q.set("booking", view.booking);
  if (view.period !== "all") {
    const first = view.period === "last2" ? meta.weeks.at(-2)! : view.period;
    const last = new Date(`${view.period === "last2" ? meta.weeks.at(-1)! : view.period}T00:00:00Z`);
    last.setUTCDate(last.getUTCDate() + 6);
    q.set("first_day", first);
    q.set("last_day", last.toISOString().slice(0, 10));
  }
  for (const { id } of meta.stages) q.set(`target_${id}`, String(view.targets[id]));
  return q.toString();
}
