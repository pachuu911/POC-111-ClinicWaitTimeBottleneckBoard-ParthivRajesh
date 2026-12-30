import type { Delay } from "@/lib/types";
import { DelayRow, delayKey } from "./Headline";
import { Panel } from "./Panel";

export function DelaysPanel({ delays, onOpen, onClose }: { delays: Delay[]; onOpen: (d: Delay) => void; onClose: () => void }) {
  return (
    <Panel title="Every delay, all clinics" onClose={onClose}>
      <p className="text-soft">
        Ranked by the minutes patients spend waiting past the target each week. The time shown is the typical wait.
      </p>
      {delays.length === 0 ? <p className="mt-5">No slot is past its target with these filters.</p> : (
        <ol className="mt-5">{delays.map((d) => <DelayRow key={delayKey(d)} delay={d} onOpen={onOpen} />)}</ol>
      )}
    </Panel>
  );
}
