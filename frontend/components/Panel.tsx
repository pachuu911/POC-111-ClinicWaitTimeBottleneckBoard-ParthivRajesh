"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CloseButton } from "./About";

/** The slide-over. It does not block the board, so another slot can be picked while it is open. */
export function Panel({ title, subtitle, onClose, children }: {
  title: string; subtitle?: string; onClose: () => void; children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [title]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <aside aria-labelledby="panel-title"
      className="slide-over fixed inset-y-0 right-0 z-20 w-full overflow-y-auto overscroll-contain bg-fold px-5 py-5 shadow-[-1px_0_0_var(--color-seam)] sm:w-[30rem] sm:px-7">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 id="panel-title" ref={heading} tabIndex={-1} className="text-xl leading-snug font-semibold outline-none">{title}</h2>
          {subtitle && <p className="text-soft">{subtitle}</p>}
        </div>
        <CloseButton label="Close panel" onClick={onClose} />
      </div>
      {children}
    </aside>
  );
}
