import { useState } from "react";
import { Dialog } from "./Panels";
import { type Sheet, sorted, clock } from "./model";
// Small supervised multinomial Naive Bayes model. Each row has a label,
// a camera note and a short training corpus for that label.
export const examples = [
  [
    "Wide establishing shot",
    "24 mm · Hold the horizon and let the location fill the frame.",
    "sunrise sunset estate landscape mountains tea plantation hills beach ocean city skyline dawn dusk morning exterior valley forest village lake coastline river harbour panorama weather rain",
  ],
  [
    "Tracking shot",
    "35 mm · Follow the subject and leave room in the direction of travel.",
    "arrives enters runs running walks walking arrival chase road moving drives drive car travels jeep travel train bike follows leaves crosses rushes racing through street follows",
  ],
  [
    "Over the shoulder",
    "50 mm · Keep the eyelines consistent and record both angles.",
    "conversation talking dialogue discussion debate meeting talk speaks exchange dinner argument interview friends couple chat asks replies conversation conversation",
  ],
  [
    "Close-up",
    "85 mm · Hold the reaction for a beat after the line.",
    "tears emotional confrontation cries crying smile face reveal eyes grief reaction emotion fear surprise goodbye whispers expression stares silent silence shock",
  ],
  [
    "Insert shot",
    "Macro · Keep the object position consistent between takes.",
    "phone note letter key keys watch photograph ring hands opens document message writes envelope clock detail object",
  ],
];
const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) || [];
const training = examples.map((x) => words(x[2]));
const vocabulary = new Set(training.flat());
export function predict(text: string) {
  const tokens = words(text).filter((t) => vocabulary.has(t));
  if (!tokens.length)
    return [
      "Medium shot",
      "35–50 mm · Start with the subject in context. No matching cues.",
    ];
  const scores = training.map((row) =>
    tokens.reduce(
      (sum, t) =>
        sum +
        Math.log(
          (1 + row.filter((v) => v === t).length) /
            (row.length + vocabulary.size),
        ),
      0,
    ),
  );
  return examples[scores.indexOf(Math.max(...scores))].slice(0, 2);
}
export function Planner({
  d,
  close,
  save,
}: {
  d: Sheet;
  close: () => void;
  save: (d: Sheet) => void;
}) {
  const shots = sorted(d.scenes).filter((x) => !x.break && !x.done);
  const [notes, N] = useState(() =>
    shots.map(
      (x) => x.shot || predict(x.name + " " + x.notes?.slice(0, 220))[0],
    ),
  );
  const [choose, C] = useState(() => shots.map((x) => !x.shot));
  return (
    <Dialog title="Shot planner" close={close}>
      <div className="stack planner">
        <p>
          Local model · Suggestions use scene descriptions and notes. Pick the
          framings you want to save.
        </p>
        {!shots.length && <p>Add an unfinished scene first.</p>}
        {shots.map((x, i) => {
          const hint =
            examples.find((a) => a[0] === notes[i])?.[1] || predict("")[1];
          return (
            <section className="shot" key={x.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={choose[i]}
                  onChange={() => C(choose.map((v, j) => (j === i ? !v : v)))}
                />
                {x.role} · {x.name}
              </label>
              <select
                aria-label={"Framing for " + x.role}
                value={notes[i]}
                onChange={(e) => {
                  N(notes.map((v, j) => (i === j ? e.target.value : v)));
                  C(choose.map((v, j) => (j === i ? true : v)));
                }}
              >
                {Array.from(
                  new Set([
                    ...examples.map((a) => a[0]),
                    "Medium shot",
                    notes[i],
                  ]),
                ).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <small>
                {clock(x.at)} · {hint}
              </small>
            </section>
          );
        })}
        <button
          className="primary"
          disabled={!choose.some(Boolean)}
          onClick={() => {
            save({
              ...d,
              scenes: d.scenes.map((x) => {
                const i = shots.findIndex((s) => s.id === x.id);
                return choose[i] ? { ...x, shot: notes[i] } : x;
              }),
            });
            close();
          }}
        >
          Save shot notes ({choose.filter(Boolean).length})
        </button>
      </div>
    </Dialog>
  );
}
