import { Assistant } from "./Assistant";
import { Desk } from "./Desk";
import { example, isList } from "./notes";
import { Planner } from "./Studio";
import { useState } from "react";
import { Sparkles, Mic, ClipboardPaste, X } from "lucide-react";
import { format } from "date-fns";
import { type Sheet, conflicts, clock, schema } from "./model";
import { type Changes, changes, merge, parse, suggestTimes } from "./cue";
import { Dialog } from "./Panels";
const cloudEnabled =
  import.meta.env.VITE_CUE_ENABLED === "1" ||
  !!document.querySelector('meta[name="cue-cloud"]');
export default function Cue({
  d,
  save,
}: {
  d: Sheet;
  save: (s: Sheet) => void;
}) {
  const [ask, askCue] = useState<string>();
  const [desk, D] = useState(false);
  const [studio, show] = useState(false);
  const [input, I] = useState(""),
    [open, O] = useState(false),
    [busy, B] = useState(false),
    [result, R] = useState<Changes>(),
    [message, M] = useState(""),
    [mode, A] = useState("Local parser"),
    [language, L] = useState("en-IN"),
    [listening, S] = useState(false);
  const Speech =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;
  function voice() {
    if (!Speech) {
      O(true);
      M("Voice input unavailable. Type or paste your instructions.");
      return;
    }
    const rec = new Speech();
    rec.lang = language;
    rec.onresult = (e: any) => I((v) => v + " " + e.results[0][0].transcript);
    rec.onend = () => S(false);
    rec.onerror = () => M("Microphone unavailable. Type or paste instead.");
    O(true);
    S(true);
    rec.start();
  }
  async function generate() {
    M("");
    O(true);
    if (!input.trim()) {
      M("Enter a scene list or use the example.");
      return;
    }
    if (
      !input.trim().includes("\n") &&
      /^(who|when|what|which|how|any|show)\b|\?$/i.test(input.trim())
    ) {
      askCue(input.trim());
      return;
    }
    if (isList(input)) {
      D(true);
      return;
    }
    B(true);
    let proposal: Changes,
      source = "Local parser";
    try {
      if (/^(?:INT|EXT|INT\/EXT)\./im.test(input)) throw Error();
      if (!cloudEnabled && !import.meta.env.MODE.includes("test"))
        throw Error();
      const schedule = JSON.stringify({
        scenes: d.scenes.map(({ id, name, role, at }) => ({
          id,
          name,
          role,
          at,
        })),
        cast: d.cast.map(({ id, name, role, at }) => ({ id, name, role, at })),
      });
      const res = await fetch("/api/cue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input,
          today: format(new Date(), "yyyy-MM-dd"),
          schedule,
        }),
        signal: AbortSignal.timeout(24000),
      });
      if (!res.ok) throw Error();
      proposal = changes.parse(await res.json());
      source = "Gemini";
    } catch {
      try {
        proposal = changes.parse(parse(input, d));
      } catch {
        M("Check times, entry lengths and the midnight boundary.");
        B(false);
        return;
      }
    } finally {
      B(false);
    }
    if (
      !proposal.scenes.length &&
      !proposal.cast.length &&
      Object.keys(proposal).length === 2
    ) {
      M(
        "No changes found. Try “Scene 12 - Sunrise - 6 AM” or “Shift all scenes by 30 minutes”.",
      );
      return;
    }
    A(source);
    R(proposal);
  }
  const next = result && merge(d, result);
  return (
    <>
      {ask !== undefined && (
        <Assistant
          d={d}
          initial={ask}
          save={save}
          close={() => askCue(undefined)}
        />
      )}
      <div className="cue">
        <div className="bar">
          <b>
            <Sparkles />
            Cue
          </b>
          <textarea
            rows={1}
            maxLength={6000}
            aria-label="Cue instructions"
            placeholder="Ask Cue or paste scenes in English, Malayalam or Manglish…"
            value={input}
            onFocus={() => O(true)}
            onChange={(e) => I(e.target.value)}
          />
          <button
            aria-label="Paste text"
            onClick={async () => {
              O(true);
              try {
                I((await navigator.clipboard.readText()).slice(0, 6000));
              } catch {
                M("Paste directly into the text box.");
              }
            }}
          >
            <ClipboardPaste />
          </button>
          <button aria-label="Dictate" disabled={listening} onClick={voice}>
            <Mic />
            {listening && "Listening"}
          </button>
          <button className="plannerBtn" onClick={() => show(true)}>
            Shot planner
          </button>
          <button
            className="generate"
            onClick={() => (open ? generate() : O(true))}
            disabled={busy}
          >
            {busy ? "Reading…" : "Generate"}
          </button>
        </div>
        {open && (
          <div className="expand">
            <p>
              {cloudEnabled
                ? "Generate sends your text, names, roles and times to Gemini. Parse locally keeps them on this device."
                : "One scene per line · Use Sc, Scene or സീൻ. Include a time or find an open slot."}
            </p>
            <div className="flex flex-wrap items-center">
              <button
                className="primary"
                onClick={() => askCue(input.length < 180 ? input : "")}
              >
                Ask Cue
              </button>
              <button onClick={() => I(example)}>Mixed-language demo</button>
              <button
                onClick={() =>
                  I(
                    "EXT. TEA ESTATE - SUNRISE\nANJALI walks through the mist.\n\nINT. COTTAGE - DAY\nADITYA and ANJALI talk by the window.",
                  )
                }
              >
                Script example
              </button>
              {d.scenes.some((x) => !x.break) && (
                <button
                  onClick={() =>
                    I(
                      "Move scene " +
                        d.scenes.find((x) => !x.break)!.role +
                        " to 3 PM",
                    )
                  }
                >
                  Move a scene
                </button>
              )}
              {d.cast.length > 0 && (
                <button
                  onClick={() =>
                    I("Change " + d.cast[0].name + "’s call time to 6 AM")
                  }
                >
                  Change a call
                </button>
              )}
              <button
                onClick={() => {
                  try {
                    if (
                      !input.trim().includes("\n") &&
                      /^(who|when|what|which|how|any|show)\b|\?$/i.test(
                        input.trim(),
                      )
                    ) {
                      askCue(input.trim());
                      return;
                    }
                    if (isList(input)) {
                      D(true);
                      return;
                    }
                    R(changes.parse(parse(input, d)));
                    A("Local parser");
                  } catch {
                    M("Check the input.");
                  }
                }}
                disabled={!input.trim()}
              >
                Parse locally
              </button>
              {Speech && (
                <select
                  aria-label="Voice language"
                  value={language}
                  onChange={(e) => L(e.target.value)}
                >
                  <option value="en-IN">English</option>
                  <option value="ml-IN">Malayalam</option>
                </select>
              )}
              <button
                className="ml-auto"
                aria-label="Collapse"
                onClick={() => O(false)}
              >
                <X />
              </button>
            </div>
            {message && <p>{message}</p>}
          </div>
        )}
      </div>
      {desk && (
        <Desk
          d={d}
          input={input}
          close={() => D(false)}
          commit={(v, pending) => {
            save(v);
            I(pending);
            D(false);
            O(!!pending);
            M(
              pending
                ? "Ready entries saved. The remaining lines are here for correction."
                : "",
            );
          }}
        />
      )}
      {studio && <Planner d={d} close={() => show(false)} save={save} />}
      {result && next && (
        <Dialog title="Review changes" close={() => R(undefined)}>
          <div className="stack">
            <p>
              {mode} · Check times before saving. Remove any unwanted changes.
            </p>
            {result.scenes.some((x) => !x.at || x.duration === 30) && (
              <div className="autoSlot">
                <p>
                  Allow 30 minutes for scenes without a duration. Respect
                  existing scenes, breaks and cast preparation.
                </p>
                {result.scenes.some((x) => !x.at) && (
                  <button
                    type="button"
                    onClick={() => R(suggestTimes(d, result))}
                  >
                    Suggest open times
                  </button>
                )}
              </div>
            )}
            {(["title", "date", "location", "call"] as const).map(
              (k) =>
                result[k] !== undefined && (
                  <div className="review" key={k}>
                    <label>
                      {k} · was {d[k]}
                      <input
                        value={result[k]}
                        onChange={(e) => R({ ...result, [k]: e.target.value })}
                      />
                    </label>
                    <button
                      onClick={() => {
                        const copy = { ...result };
                        delete copy[k];
                        R(copy);
                      }}
                    >
                      <X />
                    </button>
                  </div>
                ),
            )}
            {(["scenes", "cast"] as const).map((k) =>
              result[k].map((x, i) => {
                const old = d[k].find((r) => r.id === x.id);
                return (
                  <div key={k + i}>
                    <small>
                      {old
                        ? "Update " + old.name + " · " + clock(old.at)
                        : k === "cast"
                          ? "New cast"
                          : "New scene"}
                    </small>
                    <div className="review">
                      {(["role", "name", "at"] as const).map((f) => (
                        <input
                          key={f}
                          aria-label={f}
                          type={f === "at" ? "time" : "text"}
                          placeholder={
                            f === "name"
                              ? "Name or description"
                              : k === "cast"
                                ? "Role"
                                : "No."
                          }
                          value={x[f]}
                          onChange={(e) =>
                            R({
                              ...result,
                              [k]: result[k].map((v, j) =>
                                j === i ? { ...v, [f]: e.target.value } : v,
                              ),
                            })
                          }
                        />
                      ))}
                      <button
                        aria-label="Exclude"
                        onClick={() =>
                          R({
                            ...result,
                            [k]: result[k].filter((_, j) => j !== i),
                          })
                        }
                      >
                        <X />
                      </button>
                    </div>
                    {x.notes && (
                      <details>
                        <summary>Scene notes · included in full sheet</summary>
                        <textarea
                          aria-label="Edit imported notes"
                          maxLength={1500}
                          value={x.notes}
                          onChange={(e) =>
                            R({
                              ...result,
                              [k]: result[k].map((r, j) =>
                                i === j ? { ...r, notes: e.target.value } : r,
                              ),
                            })
                          }
                        />
                      </details>
                    )}
                    {k === "scenes" && x.people?.length ? (
                      <p>
                        Matched cast ·{" "}
                        {d.cast
                          .filter((p) => x.people?.includes(p.id))
                          .map((p) => p.name)
                          .join(", ")}
                      </p>
                    ) : null}
                  </div>
                );
              }),
            )}
            {conflicts(next).map((x, i) => (
              <p key={i}>{x.message}</p>
            ))}
            {!schema.safeParse(next).success && (
              <p>Complete all numbers, descriptions, dates and times.</p>
            )}
            <button
              className="primary"
              disabled={
                !schema.safeParse(next).success ||
                (!result.scenes.length &&
                  !result.cast.length &&
                  Object.keys(result).length === 2)
              }
              onClick={() => {
                save(next);
                R(undefined);
                I("");
                O(false);
              }}
            >
              Apply changes
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
