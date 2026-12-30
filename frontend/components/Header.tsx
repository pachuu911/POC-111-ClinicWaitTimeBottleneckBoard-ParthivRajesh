"use client";

import { useRef } from "react";
import type { Meta } from "@/lib/types";
import { PROJECT } from "@/lib/project";
import { About } from "./About";

export function Header({ meta, clinic, onClinic }: { meta: Meta; clinic: string; onClinic: (id: string) => void }) {
  const about = useRef<HTMLDialogElement>(null);
  return (
    <header className="flex flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 md:px-8">
      <p className="mr-auto max-w-[80%] text-[0.9375rem] leading-snug">
        {PROJECT.programme} — <span className="font-semibold">{PROJECT.name}</span>
        <span className="mt-0.5 block w-fit text-xs text-soft">SYNTHETIC DATA</span>
      </p>
      <nav aria-label="Clinic" className="order-3 -mx-3 flex w-[calc(100%+1.5rem)] overflow-x-auto lg:order-none lg:mx-0 lg:w-auto">
        {meta.clinics.map((c) => (
          <button key={c.id} onClick={() => onClinic(c.id)} aria-pressed={c.id === clinic}
            className="border-b-2 border-transparent px-3 py-2 whitespace-nowrap text-soft hover:text-ink aria-pressed:border-mint aria-pressed:font-semibold aria-pressed:text-ink">
            {c.name}
          </button>
        ))}
      </nav>
      <button onClick={() => about.current?.showModal()} aria-label="About this board"
        className="grid size-9 place-items-center rounded-full border border-soft text-soft hover:border-ink hover:text-ink">
        <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
          <circle cx="8" cy="3.2" r="1.3" /><rect x="6.9" y="6" width="2.2" height="7.6" rx="1.1" />
        </svg>
      </button>
      <About ref={about} meta={meta} />
    </header>
  );
}
