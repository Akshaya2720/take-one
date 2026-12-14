import { useState } from "react";
import {
  Coffee,
  Film,
  Check,
  TimerReset,
  Clapperboard,
  TriangleAlert,
  UsersRound,
} from "lucide-react";
import { Dialog } from "./Panels";
import { type Sheet, clock, conflicts, schema, sorted } from "./model";
import {
  type Cut,
  readNotes,
  inspect,
  assemble,
  matchCast,
  fillGaps,
} from "./notes";
import { motion } from "motion/react";
export function Desk({
  input,
  d,
  close,
  commit,
}: {
  input: string;
  d: Sheet;
  close: () => void;
  commit: (d: Sheet, pending: string) => void;
}) {
  const [parsed] = useState(() => readNotes(input));
  const [rows, set] = useState(parsed.entries),
    [useHeader, H] = useState(true),
    [filter, F] = useState("All");
  const hasHeader = Boolean(parsed.location || parsed.day || parsed.call);
  const base =
    hasHeader && useHeader
      ? {
          ...d,
          day: parsed.day || d.day,
          location: parsed.location || d.location,
          call: parsed.call || d.call,
        }
      : d;
  const details = rows.map((x) => inspect(x, rows, base));
  const valid = (i: number) => rows[i].include && !details[i].error;
  const ready = rows.filter((_, i) => valid(i)).length;
  const todo = rows.filter((x, i) => x.include && !valid(i));
  const next = assemble(base, rows);
  const warnings = conflicts(next);
  function patch(i: number, values: Partial<Cut>) {
    set(rows.map((x, j) => (i === j ? { ...x, ...values } : x)));
  }
  const [source, Source] = useState(false);
  return (
    <Dialog title="Scene desk" close={close}>
      <div className="desk">
        <div className="deskTools">
          <div>
            <strong>{ready} ready</strong> · {todo.length} to review
          </div>
          <button onClick={() => Source(!source)}>
            {source ? "Show cards" : "Original notes"}
          </button>
          {rows.some((x) => x.include && !x.at) && (
            <button
              className="findGap"
              onClick={() => {
                set(fillGaps(rows, base));
                F("All");
              }}
            >
              <TimerReset />
              Find open times
            </button>
          )}
        </div>
        <div className="deskBody">
          <section className={"paper " + (source ? "expanded" : "")}>
            <div className="eyebrow">
              <Clapperboard />
              Original notes
            </div>
            <p>{input}</p>
          </section>
          <div className={"cuts " + (source ? "fold" : "")}>
            {hasHeader && (
              <label className="daycheck">
                <input
                  type="checkbox"
                  checked={useHeader}
                  onChange={() => H(!useHeader)}
                />
                Apply shoot details ·{" "}
                {[
                  parsed.day && "Day " + parsed.day,
                  parsed.location,
                  parsed.call && clock(parsed.call),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </label>
            )}
            <div className="filters">
              {["All", "To review", "Ready"].map((n) => (
                <button
                  aria-pressed={filter === n}
                  onClick={() => F(n)}
                  key={n}
                >
                  {n}
                </button>
              ))}
            </div>
            {rows.map((r, i) => {
              const { error, existing } = details[i];
              if (
                (filter === "Ready" && !valid(i)) ||
                (filter === "To review" && (!error || !r.include))
              )
                return null;
              const cast = matchCast(r, d);
              return (
                <motion.section
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={i}
                  className={
                    "cut " + (!r.include ? "skip" : error ? "fix" : "")
                  }
                >
                  <div className="cuthead">
                    <input
                      type="checkbox"
                      aria-label={"Include line " + (i + 1)}
                      checked={r.include}
                      onChange={() => patch(i, { include: !r.include })}
                    />
                    {r.break ? <Coffee /> : <Film />}
                    <b>{r.break ? "Break" : "Scene " + (r.role || "—")}</b>
                    <span>
                      {!r.include
                        ? "Skipped"
                        : error ||
                          (r.update
                            ? "Update"
                            : r.proposal
                              ? "Suggested"
                              : "Ready")}
                    </span>
                  </div>
                  <div className="fields">
                    {!r.break && (
                      <input
                        aria-label={"Number " + (i + 1)}
                        value={r.role}
                        maxLength={12}
                        placeholder="No."
                        onChange={(e) =>
                          patch(i, { role: e.target.value, update: undefined })
                        }
                      />
                    )}
                    <input
                      aria-label={"Time " + (i + 1)}
                      type="time"
                      value={r.at}
                      onChange={(e) =>
                        patch(i, {
                          at: e.target.value,
                          proposal: false,
                          update: undefined,
                        })
                      }
                    />
                    <input
                      aria-label={"Description " + (i + 1)}
                      placeholder="Description"
                      maxLength={180}
                      value={r.name}
                      onChange={(e) => patch(i, { name: e.target.value })}
                    />
                  </div>
                  {(r.place || cast.length > 0 || r.break || r.proposal) && (
                    <small>
                      {[
                        r.place,
                        cast.map((x) => x.role).join(", "),
                        (r.break || r.proposal) && "30 min",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  )}
                  {existing && (
                    <label className="switchline">
                      <input
                        type="checkbox"
                        checked={r.update === existing.id}
                        onChange={(e) =>
                          patch(i, {
                            update: e.target.checked ? existing.id : undefined,
                          })
                        }
                      />
                      Update {existing.name} · {clock(existing.at)}
                    </label>
                  )}
                </motion.section>
              );
            })}
            {filter === "To review" && !todo.length && (
              <p>All selected entries are ready.</p>
            )}
            {filter === "Ready" && !ready && <p>No entries ready yet.</p>}
          </div>
        </div>
        {warnings.length > 0 && (
          <details className="deskWarnings">
            <summary>
              <TriangleAlert />
              {warnings.length} schedule warnings
            </summary>
            {warnings.map((x, i) => (
              <p key={i}>{x.message}</p>
            ))}
          </details>
        )}
        <div className="deskEnd">
          <small>
            Local parser ·{" "}
            {todo.length
              ? "Unresolved lines stay in Cue."
              : "Review changes before saving."}
          </small>
          <button
            className="primary"
            disabled={
              (!ready && !(hasHeader && useHeader)) ||
              !schema.safeParse(next).success
            }
            onClick={() => commit(next, todo.map((r) => r.raw).join("\n"))}
          >
            <Check />
            {ready ? "Apply " + ready + " ready" : "Apply shoot details"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
export function Reel({ d }: { d: Sheet }) {
  const [mode, set] = useState("Everything");
  const items = sorted([
    ...d.scenes.map((x) => ({ ...x, kind: x.break ? "Breaks" : "Scenes" })),
    ...d.cast.map((p) => ({ ...p, kind: "Calls" })),
    ...(d.personal
      ? []
      : [
          {
            id: "crew",
            at: d.call,
            name: "General call",
            role: "Crew",
            kind: "Calls",
          },
        ]),
  ]).map((x) => x as typeof x & { kind: string });
  return (
    <div className="panel reel">
      <div className="panelhead">
        <h2>Day reel</h2>
        <div className="filters">
          {["Everything", "Calls", "Scenes", "Breaks"].map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => set(m)}>
              {m}
            </button>
          ))}
        </div>
      </div>
      {items
        .filter((x) => mode === "Everything" || mode === x.kind)
        .map((x, i) => (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            key={x.kind + x.id + i}
            className="moment"
          >
            <time>{clock(x.at)}</time>
            <span data-kind={x.kind}>
              {x.kind === "Breaks" ? (
                <Coffee />
              ) : x.kind === "Calls" ? (
                <UsersRound />
              ) : (
                <Film />
              )}
            </span>
            <div>
              <b>{x.name}</b>
              <small>
                {[
                  x.kind === "Scenes" ? "Scene " + x.role : x.role,
                  x.place,
                  x.shot,
                  x.duration && x.kind !== "Calls" ? x.duration + " min" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
          </motion.div>
        ))}
      {!items.some((x) => mode === "Everything" || mode === x.kind) && (
        <p className="empty">No {mode.toLowerCase()} scheduled.</p>
      )}
    </div>
  );
}
