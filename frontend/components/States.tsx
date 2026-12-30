import type { ReactNode } from "react";

export function Notice({ title, children, action, onAction, alert = false }: {
  title: string; children: ReactNode; action: string; onAction: () => void; alert?: boolean;
}) {
  return (
    <div role={alert ? "alert" : "status"} className="m-auto max-w-md py-10">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-soft">{children}</p>
      <button onClick={onAction} className="mt-5 bg-mint px-4 py-2 font-semibold text-char hover:bg-ink">{action}</button>
    </div>
  );
}

export function BoardSkeleton() {
  return (
    <div role="status" className="grid flex-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
      <span className="sr-only">Loading waits</span>
      {[0, 1, 2, 3].map((i) => <div key={i} className="min-h-72 animate-pulse bg-fold" />)}
    </div>
  );
}
