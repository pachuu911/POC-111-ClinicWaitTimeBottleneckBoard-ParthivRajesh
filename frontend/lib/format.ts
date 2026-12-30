import type { StageId } from "./types";

export const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
/** One decimal below 10, so 5.3 does not read as "5" beside a target of 5. */
export const short = (value: number) => (value === 0 ? "0" : value < 9.95 ? value.toFixed(1) : String(Math.round(value)));
export const minutes = (value: number) => `${short(value)} min`;
export const percent = (share: number) => `${Math.round(share * 100)}%`;
export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** What a patient is waiting for, as it reads inside a sentence. */
export const WAITING_FOR: Record<StageId, string> = {
  arrival: "from check-in to doctor", registration: "at registration", vitals: "for vitals", doctor: "for a doctor", checkout: "at checkout",
};
