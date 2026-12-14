import { useState } from "react";
import {
  CalendarPlus,
  MapPin,
  Check,
  TimerReset,
  ClipboardCopy,
  Undo2,
  UsersRound,
  Film,
} from "lucide-react";
import {
  type Sheet,
  type Row,
  sorted,
  mins,
  clock,
  hhmm,
  conflicts,
} from "./model";
import { Dialog } from "./Panels";
import { motion } from "motion/react";

export function moveRemaining(d: Sheet, delta: number, include: boolean) {
  function move(x: Row) {
    const start = mins(x.at) + delta;
    if (start < 0 || start >= 1440 || start + (x.duration || 0) > 1440)
      throw Error("Outside shoot date");
    return { ...x, at: hhmm(start) };
  }
  const scenes = d.scenes.map((x) => (x.done ? x : move(x)));
  const cast = d.cast.map((p) =>
    include &&
    !p.arrived &&
    scenes.some((s) => !s.done && s.people?.includes(p.id))
      ? move(p)
      : p,
  );
  return { ...d, scenes, cast };
}
type Props = { d: Sheet; save: (v: Sheet) => void };
export function Shift({ d, save, close }: Props & { close: () => void }) {
  const [delta, set] = useState("15"),
    [include, C] = useState(false);
  let next: Sheet | undefined;
  try {
    if (Number.isInteger(+delta) && +delta)
      next = moveRemaining(d, +delta, include);
  } catch {}
  return (
    <Dialog title="Adjust remaining calls" close={close}>
      <div className="stack">
        <p>
          Move unfinished scenes and breaks together. The general call and
          completed scenes stay fixed.
        </p>
        <div className="flex gap-2 flex-wrap">
          {[-15, 10, 15, 30].map((n) => (
            <button
              key={n}
              className={+delta === n ? "primary" : ""}
              onClick={() => set(String(n))}
            >
              {n > 0 ? "+" : ""}
              {n} min
            </button>
          ))}
        </div>
        <label>
          Minutes to shift (negative for earlier)
          <input
            type="number"
            value={delta}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={include}
            onChange={(e) => C(e.target.checked)}
          />
          Include assigned cast who haven’t arrived
        </label>
        {next ? (
          <>
            <div className="before">
              {(["scenes", "cast"] as const).map((k) =>
                sorted(d[k]).map((x) => {
                  const at = next![k].find((v) => v.id === x.id)!.at;
                  return (
                    at !== x.at && (
                      <div key={k + x.id}>
                        <span>{x.name}</span>
                        <del>{clock(x.at)}</del>
                        <time>{clock(at)}</time>
                      </div>
                    )
                  );
                }),
              )}
            </div>
            {conflicts(next).map((c, i) => (
              <p key={i}>{c.message}</p>
            ))}
            <p>
              Share a fresh link after applying. Existing links keep the old
              times.
            </p>
            <button
              className="primary"
              onClick={() => {
                save(next!);
                close();
              }}
            >
              Apply time changes
            </button>
          </>
        ) : (
          <p>
            Choose a nonzero whole number of minutes that keeps all entries
            within the shoot day.
          </p>
        )}
      </div>
    </Dialog>
  );
}
export function Floor({ d, save }: Props) {
  const [shift, S] = useState(false);
  const list = sorted(d.scenes),
    next = list.find((x) => !x.done),
    shots = list.filter((x) => !x.break),
    count = shots.filter((x) => x.done).length;
  const arrived = d.cast.filter((p) => p.arrived).length;
  function toggle(r: Row) {
    save({
      ...d,
      scenes: d.scenes.map((s) =>
        s.id === r.id ? { ...s, done: !s.done } : s,
      ),
    });
  }
  return (
    <section className="floor">
      <div className="focusShot">
        <div className="eyebrow">
          {next
            ? "Up next · " + (next.break ? "Break" : "Scene " + next.role)
            : list.length
              ? "That’s a wrap"
              : "No scenes scheduled"}
        </div>
        {next && <h2 key={next.id}>{next.name}</h2>}
        {next && (
          <div className="timing">
            <time>{clock(next.at)}</time>
            {!!next.duration && <span>{next.duration} min</span>}
            {next.place}
          </div>
        )}
        <div className="meter">
          <motion.div
            animate={{
              width: (shots.length ? (count / shots.length) * 100 : 0) + "%",
            }}
          />
        </div>
        <div className="flex justify-between text-sm">
          <span>
            {count} of {shots.length} scenes complete
          </span>
          <span>
            {arrived} of {d.cast.length} on set
          </span>
        </div>
        {next && (
          <div className="floorActions">
            <button onClick={() => toggle(next)}>
              <Check />
              Finish {next.break ? "break" : "scene"}
            </button>
            <button onClick={() => S(true)}>
              <TimerReset />
              Adjust times
            </button>
          </div>
        )}
      </div>
      <div className="boards">
        <section className="panel">
          <div className="panelhead">
            <Film />
            <h2>Running order</h2>
          </div>
          {list.map((x) => (
            <button
              className={
                "roll " + (x.done ? "finished" : x === next ? "next" : "")
              }
              key={x.id}
              onClick={() => toggle(x)}
            >
              <time>{clock(x.at)}</time>
              <span>
                {x.role} · {x.name}
              </span>
              {x.done ? <Undo2 /> : <Check />}
            </button>
          ))}
        </section>
        <section className="panel">
          <div className="panelhead">
            <UsersRound />
            <h2>Cast check-in</h2>
          </div>
          {sorted(d.cast).map((x) => (
            <button
              className="roll"
              key={x.id}
              aria-pressed={!!x.arrived}
              onClick={() =>
                save({
                  ...d,
                  cast: d.cast.map((p) =>
                    p.id === x.id ? { ...p, arrived: !p.arrived } : p,
                  ),
                })
              }
            >
              <span>
                {x.name}
                <small>
                  {x.role} · {clock(x.at)}
                  {next?.people?.includes(x.id) && " · Up next"}
                </small>
              </span>
              <b className={x.arrived ? "here" : ""}>
                {x.arrived ? "On set" : "Check in"}
              </b>
            </button>
          ))}
        </section>
      </div>
      {shift && <Shift d={d} save={save} close={() => S(false)} />}
    </section>
  );
}
function escapeText(v: string) {
  return v
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
}
export function calendar(d: Sheet) {
  const actor = d.personal ? d.cast[0] : undefined;
  const date = d.date.replaceAll("-", "");
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z/, "Z");
  const events = [
    {
      name: actor ? actor.name + " · Call" : "General call",
      at: actor?.at || d.call,
      id: "call",
      duration: 0,
    },
    ...sorted(d.scenes),
  ];
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Take One//Shoot day//EN",
    ...events.flatMap((x, i) => [
      "BEGIN:VEVENT",
      "UID:" +
        date +
        "-" +
        i +
        "-" +
        encodeURIComponent(x.id) +
        "-" +
        encodeURIComponent(d.title) +
        "@takeone",
      "DTSTAMP:" + stamp,
      "DTSTART:" + date + "T" + x.at.replace(":", "") + "00",
      ...(x.duration ? ["DURATION:PT" + x.duration + "M"] : []),
      "SUMMARY:" + escapeText(d.title + " · " + x.name),
      "LOCATION:" + escapeText(d.location),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
export function Travel({ d }: { d: Sheet }) {
  const [copied, C] = useState(false);
  const p = d.personal ? d.cast[0] : undefined;
  const text = [
    d.title + " · " + d.date,
    d.location,
    (p ? p.name : "General") + " call · " + clock(p?.at || d.call),
    ...sorted(d.scenes).map(
      (s) => clock(s.at) + " · " + s.role + " · " + s.name,
    ),
    p?.notes || d.notes,
  ].join("\n");
  return (
    <div className="travel">
      <a
        target="_blank"
        rel="noreferrer"
        href={
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(d.location)
        }
      >
        <MapPin />
        Map
      </a>
      <a
        download="shoot-day.ics"
        href={
          "data:text/calendar;charset=utf-8," + encodeURIComponent(calendar(d))
        }
        title="Import using the shoot location’s local time"
      >
        <CalendarPlus />
        Calendar
      </a>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            C(true);
            setTimeout(() => C(false), 2500);
          } catch {
            prompt("Copy schedule", text);
          }
        }}
      >
        <ClipboardCopy />
        {copied ? "Copied" : "Copy brief"}
      </button>
    </div>
  );
}
