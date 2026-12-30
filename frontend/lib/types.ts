/** "arrival" is the headline measure, check-in to the start of the consultation. */
export type StageId = "arrival" | "registration" | "vitals" | "doctor" | "checkout";
export type Targets = Record<StageId, number>;
export type Measure = "median" | "p90";

export interface Meta {
  clinics: { id: string; name: string; departments: string[] }[];
  stages: { id: StageId; label: string }[];
  weekdays: string[];
  hours: number[];
  weeks: string[];
  first_day: string;
  last_day: string;
  default_targets: Targets;
  target_range: [number, number];
  min_visits_per_slot: number;
  quality: { rows_read: number; rows_used: number; rows_excluded: number; excluded_by_reason: Record<string, number> };
}

export interface WaitStats { visits: number; median: number; p90: number; over_target: number }
export interface Cell extends WaitStats { weekday: number; hour: number; enough: boolean; flagged: boolean }
export interface Stage { stage: StageId; label: string; target: number; summary: WaitStats | null; cells: Cell[] }
export interface Board { clinic_id: string; clinic: string; overall: Stage & { distribution: SlotDetail["distribution"] }; stages: Stage[] }

export interface Slot { weekday: number; hour: number }
export interface Delay extends WaitStats {
  clinic_id: string; clinic: string; stage: StageId; stage_label: string; department: string | null;
  target: number; minutes_over_per_week: number; worst_slot: Slot; slots: Slot[]; days: string; hours: string;
}

export interface Visit {
  appointment_id: string; date: string; department: string; doctor_id: string; booking_type: string;
  queued_at: string; started_at: string; wait_min: number;
}
export interface SlotDetail extends WaitStats {
  clinic: string; stage: StageId; stage_label: string; weekday: number; day: string; hour: number;
  target: number; enough: boolean; usual_median: number | null; left_before_seen: number | null;
  distribution: { from: number; to: number | null; visits: number }[];
  by_date: { date: string; visits: number; median: number }[];
  block: { slots: Slot[]; days: string; hours: string } | null;
  parts: { label: string; waiting: boolean; here: number; usual: number | null }[] | null;
  cause: { key: string; title: string; evidence: string[]; action: string } | null;
  replay: { scenario: string; visits: number; recorded: number; baseline: number; changed: number } | null;
  visits_list: Visit[];
}
