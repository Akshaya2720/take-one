import { useState } from "react";
import { Dialog } from "./Panels";
import { clock, mins, sorted, hhmm, conflicts, type Sheet } from "./model";
import { predict } from "./Studio";

const topics = {
  wait: [
    "who has the longest wait",
    "cast idle time",
    "who can arrive later",
    "reduce waiting",
    "optimize calls",
  ],
  next: [
    "what is next",
    "what's next",
    "remaining scenes",
    "next scene",
    "ini entha",
    "അടുത്ത സീൻ",
  ],
  wrap: [
    "when do we wrap",
    "when does filming finish",
    "end time",
    "how long is the shoot",
    "wrap time",
    "എപ്പോൾ തീരും",
  ],
  check: [
    "any schedule conflicts",
    "check clashes",
    "overlap",
    "who is late",
    "problems",
  ],
  prep: [
    "props and equipment",
    "what to pack",
    "prep list",
    "what gear do we need",
    "breakdown",
  ],
  calls: [
    "call time",
    "when is the first scene",
    "when does arrive",
    "what time should report",
    "when is called",
    "ethra mani",
    "എപ്പോൾ വരണം",
  ],
  shot: [
    "shot list",
    "camera angles",
    "coverage",
    "recommend framing",
    "which lens",
  ],
  cast: [
    "who is in scene",
    "cast",
    "actors needed",
    "who appears in",
    "who is called for scene",
    "ആരൊക്കെ",
  ],
};
type Topic = keyof typeof topics;
const tokens = (q: string) => q.toLowerCase().match(/[\p{L}\p{M}0-9]+/gu) || [];
const corpus = (Object.keys(topics) as Topic[]).flatMap((key) =>
  topics[key].map((text) => ({ key, v: new Set(tokens(text)) })),
);
const weight = (word: string) =>
  Math.log(
    (1 + corpus.length) / (1 + corpus.filter((row) => row.v.has(word)).length),
  );
// Nearest example using IDF-weighted cosine similarity.
export function classify(question: string) {
  const input = new Set(
    tokens(question).filter((t) => corpus.some((r) => r.v.has(t))),
  );
  const norm = (v: Set<string>) =>
    Math.sqrt([...v].reduce((s, t) => s + weight(t) ** 2, 0));
  let best = 0.36,
    topic: Topic | undefined;
  for (const row of corpus) {
    const score =
      [...input].reduce((s, t) => s + (row.v.has(t) ? weight(t) ** 2 : 0), 0) /
      (norm(input) * norm(row.v));
    if (score > best) {
      best = score;
      topic = row.key;
    }
  }
  return topic;
}
export function calls(d: Sheet, buffer: number) {
  const scenes = sorted(d.scenes).filter((x) => !x.break);
  return d.cast
    .flatMap((actor) => {
      const first = scenes.find((x) => x.people?.includes(actor.id));
      if (!first || first.done || actor.arrived) return [];
      const target = mins(first.at) - (actor.duration || 0) - buffer;
      const gain = target - mins(actor.at);
      return gain > 0 ? [{ actor, first, gain, at: hhmm(target) }] : [];
    })
    .sort((a, b) => b.gain - a.gain);
}
const prep: [RegExp, string][] = [
  [/\b(rain|monsoon|drizzle)\b|മഴ/i, "Rain covers and dry wardrobe"],
  [/\b(jeep|car|bike|van)\b|ജീപ്പ്/i, "Picture vehicle and continuity photos"],
  [/\b(sunrise|dawn|sunset)\b/i, "Confirm light window and camera position"],
  [
    /\b(letter|envelope|photo|photograph)\b|കത്ത്/i,
    "Hero paper prop and duplicates",
  ],
  [/\b(phone|mobile|text message)\b|ഫോൺ/i, "Prop phone and screen insert"],
  [/\b(conversation|dialogue|interview)\b/i, "Boom, lavs and room tone"],
  [/\b(night|midnight)\b/i, "Lighting kit and spare power"],
  [/\b(coffee|cup|glass|tea cup)\b/i, "Matching drink levels for retakes"],
];
export function answer(d: Sheet, question: string) {
  const q = question.toLowerCase().trim();
  const scenes = sorted(d.scenes).filter((x) => !x.break);
  const id = q.match(
    /(?:\bscene|\bsc\.?|സീൻ|#)\s*#?\s*0*(\d+[a-z]?)(?![a-z0-9])/i,
  )?.[1];
  const selected = id
    ? scenes.filter((x) => x.role.toLowerCase().replace(/^0+(?=\d)/, "") === id)
    : scenes;
  const tag = (x: Sheet["scenes"][number]) =>
    "Sc " + x.role + " · " + clock(x.at) + " · " + x.name;
  if (id && !selected.length) return ["No matching scene on this sheet."];
  const people = d.cast.filter((c) =>
    [c.role, c.name, c.name.split(" ")[0]].some((n) =>
      (" " + tokens(q).join(" ") + " ").includes(
        " " + tokens(n).join(" ") + " ",
      ),
    ),
  );
  const mode = classify(q);
  if (mode === "prep")
    return [
      ...(id ? [] : [{ name: "", notes: d.notes, role: "Day" }]),
      ...selected.filter((x) => !x.done),
    ].flatMap((s) =>
      prep
        .filter(([re]) => re.test(s.name + " " + (s.notes || "")))
        .map(
          ([, item]) =>
            (s.role === "Day" ? "Day notes" : "Sc " + s.role) + " · " + item,
        ),
    );
  if (mode === "shot")
    return selected.map(
      (s) =>
        tag(s) +
        " — " +
        (s.shot || predict(s.name + " " + (s.notes || ""))[0]) +
        " · " +
        (s.shot ? "saved" : "suggested"),
    );
  if (mode === "check")
    return conflicts(d).length
      ? conflicts(d).map((x) => x.message)
      : ["No duplicate numbers, overlaps or late linked calls detected."];
  if (mode === "wrap") {
    if (!d.scenes.length) return ["Add scenes to estimate wrap."];
    const end = Math.max(
      ...d.scenes.map((x) => mins(x.at) + (x.duration || 0)),
    );
    return [
      (d.scenes.every((x) => x.duration)
        ? "Estimated wrap"
        : "Earliest possible wrap (some durations missing)") +
        " · " +
        clock(hhmm(end % 1440)) +
        (end >= 1440 ? " next day" : ""),
    ];
  }
  if (mode === "next")
    return selected
      .filter((x) => !x.done)
      .slice(0, 3)
      .map(tag);
  if (id)
    return selected.map(
      (x) =>
        tag(x) +
        " — " +
        (sorted(d.cast)
          .filter((c) => x.people?.includes(c.id))
          .map((c) => c.name + " (" + clock(c.at) + ")")
          .join(", ") || "No cast linked"),
    );
  if (people.length)
    return people
      .map(
        (c) =>
          c.name +
          " as " +
          c.role +
          " · Call " +
          clock(c.at) +
          " — " +
          scenes
            .filter((s) => s.people?.includes(c.id))
            .map(tag)
            .join(" / "),
      )
      .map((s) => (s.endsWith(" — ") ? s + "No linked scenes" : s));
  if (mode === "cast" || mode === "calls")
    return [
      /general|crew/.test(q)
        ? "General call · " + clock(d.call)
        : "All calls · Include an exact first name to filter",
      ...sorted(d.cast).map(
        (c) => c.name + " · " + c.role + " · " + clock(c.at),
      ),
    ];
  return ["Try a scene number, a cast name or one of the shortcuts above."];
}
export function Assistant({
  d,
  initial,
  close,
  save,
}: {
  d: Sheet;
  initial: string;
  close: () => void;
  save: (d: Sheet) => void;
}) {
  const [q, Q] = useState(initial || "What’s next?");
  const [buffer, B] = useState(30),
    [ids, I] = useState<string[]>([]);
  const waiting = classify(q) === "wait";
  const options = calls(d, buffer),
    results = answer(d, q);
  const picked = options.filter((o) => ids.includes(o.actor.id));
  return (
    <Dialog title="Ask Cue" close={close}>
      <div className="stack planner">
        <p>
          On-device assistant · Uses this sheet only. Try a name or “Who is in
          scene 03?”
        </p>
        <input
          aria-label="Ask Cue"
          maxLength={180}
          value={q}
          onFocus={(e) => e.target.select()}
          onChange={(e) => Q(e.target.value)}
        />
        <div className="flex flex-wrap">
          {[
            "What’s next?",
            "Cast idle time",
            "Prep list",
            "Camera angles",
            "Wrap time",
            "Check clashes",
          ].map((x) => (
            <button
              key={x}
              onClick={() => Q(x)}
              aria-pressed={q === x}
              className={q === x ? "primary" : ""}
            >
              {x}
            </button>
          ))}
        </div>
        {waiting ? (
          <>
            <label>
              Buffer after makeup
              <select
                value={buffer}
                onChange={(e) => {
                  B(+e.target.value);
                  I([]);
                }}
              >
                {[15, 30, 45, 60].map((n) => (
                  <option key={n} value={n}>
                    {n} minutes
                  </option>
                ))}
              </select>
            </label>
            <p>
              Later calls before the first linked scene. Confirm travel and
              wardrobe time. Checked-in cast and completed first scenes are
              excluded.
            </p>
            {!options.length && (
              <p>No later calls available with this buffer.</p>
            )}
            {options.map(({ actor, first, gain, at }) => (
              <section className="shot" key={actor.id}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ids.includes(actor.id)}
                    onChange={(e) =>
                      I(
                        e.target.checked
                          ? [...ids, actor.id]
                          : ids.filter((x) => x !== actor.id),
                      )
                    }
                  />
                  {actor.name} · {gain} min less waiting
                </label>
                <small>
                  {clock(actor.at)} → {clock(at)} · Sc {first.role} at{" "}
                  {clock(first.at)}
                </small>
              </section>
            ))}
            {!!options.length && (
              <button
                className="primary"
                disabled={!picked.length}
                onClick={() => {
                  save({
                    ...d,
                    cast: d.cast.map((c) => {
                      const match = picked.find((o) => o.actor.id === c.id);
                      return match ? { ...c, at: match.at } : c;
                    }),
                  });
                  close();
                }}
              >
                Apply calls · Save {picked.reduce((s, o) => s + o.gain, 0)} min
              </button>
            )}
          </>
        ) : (
          <div className="grid gap-2" aria-live="polite">
            {results.length ? (
              results.map((line, i) => (
                <section className="shot" key={i}>
                  {line}
                </section>
              ))
            ) : (
              <p>No matching unfinished scenes or prep cues.</p>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
