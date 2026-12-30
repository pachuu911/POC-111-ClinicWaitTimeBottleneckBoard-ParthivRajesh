"use client";

import { useEffect, useMemo, useState } from "react";
import type { Board, Delay, Meta, StageId } from "@/lib/types";
import { apiFilters, defaultView, readView, writeView, type View } from "@/lib/view";
import { useApi } from "@/lib/useApi";
import { PROJECT } from "@/lib/project";
import { ArrivalSummary, KpiBar } from "./Arrival";
import { DelaysPanel } from "./DelaysPanel";
import { Filters } from "./Filters";
import { Header } from "./Header";
import { Headline } from "./Headline";
import { Legend } from "./Legend";
import { SlotPanel } from "./SlotPanel";
import { StageGrid } from "./StageGrid";
import { BoardSkeleton, Notice } from "./States";

export function App() {
  const meta = useApi<Meta>("/api/meta");
  if (meta.error) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <Notice title="The board could not load" action="Try again" onAction={meta.retry} alert>{meta.error}</Notice>
      </main>
    );
  }
  if (!meta.data) return <main className="flex min-h-dvh flex-col p-4 md:p-8"><BoardSkeleton /></main>;
  return <Workspace meta={meta.data} />;
}

function Workspace({ meta }: { meta: Meta }) {
  // This only ever mounts in the browser, after the first fetch, so the address is available.
  const [view, setView] = useState<View>(() => readView(meta, window.location.search));
  const [listOpen, setListOpen] = useState(false);
  const [phoneStage, setPhoneStage] = useState<StageId | null>(null);
  const change = (part: Partial<View>) => setView((old) => ({ ...old, ...part }));

  useEffect(() => {
    window.history.replaceState(null, "", writeView(meta, view));
  }, [meta, view]);

  const query = useMemo(() => apiFilters(meta, view), [meta, view]);
  const board = useApi<Board>(`/api/board?clinic=${view.clinic}&${query}`);
  const delays = useApi<{ delays: Delay[] }>(`/api/delays?${query}`);

  const clinic = meta.clinics.find((c) => c.id === view.clinic)!;
  const panelOpen = view.open !== null || listOpen;
  const here = delays.data?.delays.filter((d) => d.clinic_id === view.clinic) ?? [];
  // Doctor delays that disappear when departments are pooled, by slot.
  const hidden = useMemo(() => {
    const map = new Map<string, string[]>();
    if (view.department) return map;
    for (const d of delays.data?.delays ?? []) {
      if (d.clinic_id !== view.clinic || !d.department) continue;
      for (const s of d.slots) map.set(`${s.weekday}-${s.hour}`, [...(map.get(`${s.weekday}-${s.hour}`) ?? []), d.department]);
    }
    return map;
  }, [delays.data, view.clinic, view.department]);
  const shownOnPhone = phoneStage ?? here[0]?.stage ?? "registration";
  const missing = view.department !== "" && !clinic.departments.includes(view.department);
  const empty = !board.loading && board.data !== null && board.data.stages.every((s) => s.summary === null);

  function openDelay(delay: Delay) {
    setListOpen(false);
    setPhoneStage(delay.stage);
    change({
      clinic: delay.clinic_id,
      // A doctor delay belongs to one department. Pooled with the others it can disappear.
      department: delay.department ?? view.department,
      board: "stages",
      open: { stage: delay.stage, ...delay.worst_slot },
    });
  }
  function close() {
    const last = view.open;
    setListOpen(false);
    change({ open: null });
    // Return the keyboard to the slot the panel came from.
    if (last) requestAnimationFrame(() => document.getElementById(`${last.stage}-${last.weekday}-${last.hour}`)?.focus());
  }

  return (
    <div className={`flex min-h-dvh flex-col ${panelOpen ? "xl:pr-[30rem]" : ""}`}>
      <Header meta={meta} clinic={view.clinic}
        onClinic={(id) => { setPhoneStage(null); change({ clinic: id, open: null }); }} />
      <main className="flex flex-1 flex-col px-4 pb-3 md:px-8">
        <Headline clinic={clinic.name} here={here} all={delays.data?.delays ?? null} loading={delays.loading}
          error={delays.error} compact={panelOpen} empty={empty} onRetry={delays.retry} onOpen={openDelay}
          onShowAll={() => { change({ open: null }); setListOpen(true); }} />
        <KpiBar board={board.data} meta={meta} view={view} onView={(next) => change({ board: next, open: null })} />
        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <Filters meta={meta} view={view} onChange={change}
            onReset={() => setView({ ...defaultView(meta), clinic: view.clinic })} />
          <Legend measure={view.measure} pooled={!view.department && view.board === "stages"} />
        </div>

        {view.board === "stages" && <div className="mt-4 flex gap-1 md:hidden" role="group" aria-label="Stage shown">
          {meta.stages.filter((s) => s.id !== "arrival").map((s) => (
            <button key={s.id} onClick={() => setPhoneStage(s.id)} aria-pressed={shownOnPhone === s.id}
              className="flex-1 border-b-2 border-seam py-2 text-sm text-soft aria-pressed:border-mint aria-pressed:font-semibold aria-pressed:text-ink">
              {s.label}
            </button>
          ))}
        </div>}

        <section aria-label={`Waits at ${clinic.name} by stage, day and hour`} aria-busy={board.loading}
          className={`mt-4 flex flex-1 flex-col transition-opacity md:mt-5 ${board.loading && board.data ? "opacity-60" : ""}`}>
          {board.error ? (
            <Notice title="Waits could not load" action="Try again" onAction={board.retry} alert>{board.error}</Notice>
          ) : !board.data ? (
            <BoardSkeleton />
          ) : empty ? (
            <Notice title={missing ? `${clinic.name} has no ${view.department} clinic` : "No visits match these filters"}
              action={missing ? "Show all departments" : "Clear filters"}
              onAction={() => (missing ? change({ department: "", open: null }) : setView({ ...defaultView(meta), clinic: view.clinic }))}>
              {missing ? `It runs ${clinic.departments.join(", ")}.` : "Try a longer period or both booking types."}
            </Notice>
          ) : view.board === "arrival" ? (
            <div key={board.data.clinic_id} className="grid flex-1 gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <StageGrid meta={meta} stage={board.data.overall} measure={view.measure} hiddenOnPhone={false}
                open={view.open?.stage === "arrival" ? view.open : null}
                onOpen={(slot) => { setListOpen(false); change({ open: { stage: "arrival", ...slot } }); }} />
              <ArrivalSummary overall={board.data.overall} />
            </div>
          ) : (
            <div key={board.data.clinic_id} className="grid flex-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              {board.data.stages.map((stage) => (
                <StageGrid key={stage.stage} meta={meta} stage={stage} measure={view.measure}
                  open={view.open?.stage === stage.stage ? view.open : null} hiddenOnPhone={stage.stage !== shownOnPhone}
                  hidden={stage.stage === "doctor" ? hidden : undefined}
                  onOpen={(slot) => { setListOpen(false); change({ open: { stage: stage.stage, ...slot } }); }} />
              ))}
            </div>
          )}
        </section>
        <footer className="mt-4 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm text-soft">
          <span>Every record is synthetic. No real patients, doctors or clinics.</span>
          <span>
            Developed by {PROJECT.developer} (
            <a className="underline underline-offset-2 hover:text-ink" href={`https://github.com/${PROJECT.github}`}>@{PROJECT.github}</a>
            ), {PROJECT.id}
          </span>
        </footer>
      </main>
      {view.open && (
        <SlotPanel url={`/api/slot?clinic=${view.clinic}&stage=${view.open.stage}&weekday=${view.open.weekday}&hour=${view.open.hour}&${query}`}
          department={view.department} onClose={close}
          hidden={(view.open.stage === "doctor" && hidden.get(`${view.open.weekday}-${view.open.hour}`)) || []}
          onDepartment={(department) => change({ department })} />
      )}
      {!view.open && listOpen && <DelaysPanel delays={delays.data?.delays ?? []} onOpen={openDelay} onClose={close} />}
    </div>
  );
}
