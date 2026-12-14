// @vitest-environment jsdom
import { test, expect, afterEach, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import App from "./App";
import { parseTime, parse, merge, changes } from "./cue";
import {
  sorted,
  sample,
  clock,
  schema,
  encode,
  decode,
  personal,
  conflicts,
  key,
  initial,
} from "./model";
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});
test.each([
  ["12 AM", "00:00"],
  ["12 pm", "12:00"],
  ["5:30 PM", "17:30"],
  ["17:00", "17:00"],
  ["25:30", ""],
])("parses %s", (q, t) => expect(parseTime(q)).toBe(t));
test("display noon and midnight", () =>
  expect([clock("00:00"), clock("12:00")]).toEqual(["12:00 AM", "12:00 PM"]));
test.each(["scenes", "cast"] as const)("sorts %s", (k) =>
  expect(sorted([...sample[k]].reverse())).toEqual(sample[k]),
);
test("requires valid details", () =>
  expect(schema.safeParse({ ...sample, location: " " }).success).toBe(false));
test("rejects malformed response", () =>
  expect(changes.safeParse({ scenes: [{ name: 42 }] }).success).toBe(false));
test("detects late prep", () =>
  expect(
    conflicts({ ...sample, cast: [{ ...sample.cast[0], duration: 90 }] })[0].fix
      ?.at,
  ).toBe("05:00"));
test("detects overlap", () =>
  expect(
    conflicts({
      ...sample,
      scenes: [{ ...sample.scenes[0], duration: 60 }, sample.scenes[1]],
    }),
  ).toHaveLength(1));
test("imports scene list", () =>
  expect(
    parse(
      "8:45 AM - Scene 5A - Cottage conversation\nSC 12: Road sequence @ 14:00",
      sample,
    ).scenes,
  ).toEqual([
    { at: "08:45", name: "Cottage conversation", role: "5A" },
    { at: "14:00", name: "Road sequence", role: "12" },
  ]));
test("moves without mutation", () =>
  expect(
    merge(sample, parse("Shift all scenes by 30 minutes", sample)).scenes[0].at,
  ).toBe("07:00"));
test("rejects broken link", () => expect(() => decode("zzz")).toThrow());
test("roundtrips a snapshot", () =>
  expect(decode(encode(sample))).toEqual(sample));
test("personal snapshot excludes others", () =>
  expect(JSON.stringify(personal(sample, sample.cast[0]))).not.toContain(
    "Arjun",
  ));
test("shared link read only", () => {
  location.hash = "sheet=" + encode(sample);
  render(<App />);
  expect(screen.queryByText("Add scene")).toBeNull();
});
test("restores browser edits", () => {
  localStorage.setItem(key, JSON.stringify({ ...sample, title: "Saved film" }));
  expect(initial()?.title).toBe("Saved film");
});
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
test("add edit and delete scene", { timeout: 20000 }, () => {
  render(<App />);
  click("Add scene");
  fill("Description", "Station");
  fill("Scene number", "3B");
  fill("Scheduled time", "13:00");
  click("Save changes");
  click("Edit Station");
  fill("Description", "Station gate");
  click("Save changes");
  click("Edit Station gate");
  click("Delete");
  expect(initial()?.scenes.length).toBe(5);
});
test("add cast", () => {
  render(<App />);
  click("Add cast");
  fill("Actor name", "Niya");
  fill("Character", "Neha");
  fill("Call time", "11:00");
  click("Save changes");
  expect(initial()?.cast.length).toBe(6);
});
test("uses fallback when Gemini is offline", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(Error());
  render(<App />);
  click("Generate");
  fill("Cue instructions", "Move scene 01 to 3 PM");
  click("Generate");
  expect(await screen.findByText(/Local parser ·/)).toBeTruthy();
});
import { calendar, moveRemaining } from "./Production";
test("move an individual scene by number", () =>
  expect(parse("Move scene 05A to 3 PM", sample).scenes[0].at).toBe("15:00"));
test("recognise a cast call", () =>
  expect(parse("Change Meera’s call time to 6 AM", sample).cast[0].id).toBe(
    "1",
  ));
test("completed scenes and checked-in actors stay fixed", () => {
  const d = {
    ...sample,
    cast: sample.cast.map((x, i) => ({ ...x, arrived: i === 0 })),
    scenes: sample.scenes.map((x, i) => ({ ...x, done: i === 0 })),
  };
  const next = moveRemaining(d, 15, true);
  expect(next.scenes[0].at).toBe("06:30");
  expect(next.scenes[1].at).toBe("07:30");
  expect(next.cast[0].at).toBe("05:30");
  expect(next.cast[1].at).toBe("06:30");
});
test("reject midnight crossing", () =>
  expect(() => moveRemaining(sample, -500, true)).toThrow());
test("personal calendar includes only assigned scenes", () => {
  const cal = calendar(personal(sample, sample.cast[0]));
  expect(cal).toContain("T053000");
  expect(cal).not.toContain("Jeep travels");
  expect(cal).not.toContain("Arjun");
});
test("check in is private", () => {
  render(<App />);
  click("On set");
  fireEvent.click(screen.getAllByText("Check in")[0]);
  click("Share");
  expect(
    decode(
      (screen.getByLabelText("Share link") as HTMLInputElement).value.split(
        "#sheet=",
      )[1],
    ).cast.every((x) => x.arrived === undefined),
  ).toBe(true);
}, 20000);
import { predict } from "./Studio";
test("shot classification", () => {
  expect(predict("sunrise above the hills")[0]).toBe("Wide establishing shot");
  expect(predict("conversation")[0]).toBe("Over the shoulder");
  expect(predict("xyz")[0]).toBe("Medium shot");
});
test("script headings and cast", () => {
  const a = parse(
    "EXT. STREET - DAY\nANJALI walks.\nINT. CAFE - NIGHT\nADITYA sits.",
    sample,
  );
  expect(a.scenes.map((s) => s.people)).toEqual([["1"], ["2"]]);
  expect(a.scenes[0].at).toBe("");
  expect(a.scenes[0].role).toBe("02");
});
test("save coverage", () => {
  render(<App />);
  click("Shot planner");
  click("Save shot notes (5)");
  expect(initial()?.scenes[0].shot).toBe("Wide establishing shot");
}, 20000);
import { suggestTimes } from "./cue";
test("fills gaps after cast prep and scheduled work", () => {
  const d = {
    ...sample,
    scenes: [sample.scenes[0]],
    cast: [{ ...sample.cast[0], duration: 40 }],
  };
  const proposed = suggestTimes(
    d,
    parse("EXT. ESTATE - DAY\nANJALI enters.\nINT. HALL - DAY\nClock.", d),
  );
  expect(proposed.scenes.map((s) => s.at)).toEqual(["07:10", "07:40"]);
});
import {
  readNotes,
  inspect,
  example,
  fillGaps,
  assemble,
  isList,
} from "./notes";
test("separates day and location from bilingual scene notes", () => {
  const r = readNotes(example);
  expect([r.day, r.location, r.entries.length]).toEqual([
    "02",
    "Fort Kochi",
    5,
  ]);
  expect(r.entries.map((x) => x.at)).toEqual([
    "07:15",
    "10:30",
    "13:00",
    "13:30",
    "",
  ]);
  expect(r.entries[1].role).toBe("22");
  expect(r.entries[0].place).toBe("EXT / DAY");
  expect(r.entries[2].place).toBe("INT / DAY");
  expect(r.entries[3].break).toBe(true);
});
test("suggests after lunch only if a break exists", () => {
  const a = readNotes(example).entries;
  expect(fillGaps(a, sample)[4].at).toBe("14:00");
  expect(fillGaps([a[4]], sample)[0].at).toBe("");
});
test("prevents accidental replacement with leading zero differences", () => {
  const a = readNotes("Scene 1 - New take - 6 PM").entries;
  expect(inspect(a[0], a, sample).error).toBe("Already scheduled");
  expect(assemble(sample, a)).toEqual(sample);
  a[0].update = sample.scenes[0].id;
  expect(assemble(sample, a).scenes[0].name).toBe("New take");
});
test("malayalam evening and dotted times", () =>
  expect(readNotes("സീൻ ൧൫ — ബസ് സ്റ്റോപ്പ് വൈകുന്നേരം ൫.൪൫").entries[0].at).toBe(
    "17:45",
  ));
test("preserves command and screenplay modes", () => {
  expect(isList("Move scene 01 to 2 PM")).toBe(false);
  expect(isList("EXT. HOUSE - DAY\nScene 12")).toBe(false);
});
test("day reel displays the mixed schedule", () => {
  render(<App />);
  click("Call Sheet");
  click("Day reel");
  click("Calls");
  expect(screen.queryByText("Sunrise over the tea plantation")).toBeNull();
  expect(
    screen.getByText("Arjun Menon", { selector: ".moment b" }),
  ).toBeTruthy();
}, 20000);
test("partial confirmation retains unresolved text", () => {
  render(<App />);
  click("Generate");
  fill("Cue instructions", example);
  click("Generate");
  click("Apply 4 ready");
  expect(initial()?.location).toBe("Fort Kochi");
  expect(initial()?.scenes.length).toBe(9);
  expect(
    (screen.getByLabelText("Cue instructions") as HTMLTextAreaElement).value,
  ).toContain("Scene 24");
}, 20000);
test("matches the reference scene list format without splitting punctuation", () => {
  const lines = readNotes(
    "DAY 28, Kurukkanmoola\nSc 61 — Jaison and Josemon test their strength on the mango tree. EXT, day. 7:15 AM\nസീൻ 62 — ഷിബു ചായക്കടയിൽ നിന്ന് ഉഷയെ കാണാൻ ഇറങ്ങുന്നു. പകൽ 10.30\nScene 63 - Biji travel agency-il ticket book cheyyunnu. Interior, day 1 PM\nLunch break 1:30 PM\nScene 64 - Saajan and Jaison at the police station, after lunch",
  );
  expect(lines.entries.map((x) => [x.role, x.at])).toEqual([
    ["61", "07:15"],
    ["62", "10:30"],
    ["63", "13:00"],
    ["Break", "13:30"],
    ["64", ""],
  ]);
  expect(lines.location).toBe("Kurukkanmoola");
  expect(lines.entries[1].name).toContain("ഉഷയെ");
});

import { answer, calls, classify } from "./Assistant";
import { showIntro } from "./Entrance";
test("crew skips the slate even via replay", () => {
  history.replaceState(null, "", "/?intro=1#sheet=test");
  expect(showIntro()).toBe(false);
});
test("identify schedule questions", () => {
  expect(classify("Who has the longest wait?")).toBe("wait");
  expect(classify("അടുത്ത സീൻ")).toBe("next");
  expect(answer(sample, "Who is in scene 03?")[0]).toContain("Arjun");
  expect(answer(sample, "When is Meera called?")[0]).toContain("05:30 AM");
  expect(answer(sample, "Wrap time")[0]).toContain("12:10 PM");
  expect(answer(sample, "Prep list").join(" ")).toContain("vehicle");
});
test("apply only reviewed calls", () => {
  render(<App />);
  fireEvent.focus(screen.getByLabelText("Cue instructions"));
  fireEvent.click(screen.getByText("Ask Cue"));
  fireEvent.click(screen.getByText("Cast idle time"));
  fireEvent.click(screen.getByLabelText(/Meera Nair · 30 min/));
  fireEvent.click(screen.getByText(/Apply calls/));
  expect(initial()?.cast[0].at).toBe("06:00");
  expect(initial()?.cast[1].at).toBe("06:15");
});
test("protect arrivals and makeup", () => {
  expect(
    calls(
      { ...sample, cast: sample.cast.map((x) => ({ ...x, arrived: true })) },
      15,
    ),
  ).toHaveLength(0);
  expect(
    calls({ ...sample, cast: [{ ...sample.cast[0], duration: 20 }] }, 30)[0].at,
  ).toBe("05:40");
});

import { Entrance } from "./Entrance";
test("the solo slate reveals the editor after the clap", () => {
  vi.useFakeTimers();
  try {
    history.replaceState(null, "", "/?intro=1");
    render(
      <Entrance>
        <p>Editor mounted</p>
      </Entrance>,
    );
    fireEvent.click(screen.getByLabelText("Mute sound"));
    fireEvent.click(screen.getByLabelText("Clap and enter"));
    expect(screen.getByText("Editor mounted")).toBeTruthy();
    expect(screen.getByLabelText("Clap and enter")).toBeTruthy();
    act(() => vi.advanceTimersByTime(720));
    expect(screen.queryByLabelText("Clap and enter")).toBeNull();
    expect(screen.getByText("Editor mounted").closest("[inert]")).toBeNull();
  } finally {
    vi.useRealTimers();
    sessionStorage.clear();
  }
});

import { extract } from "./serverCue";
test("cloud extraction stays off without a server secret", async () => {
  expect((await extract({}, "local", {}))[0]).toBe(503);
});
test("server validates a simulated Gemini edit", async () => {
  const fake = vi.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  title: "Rainfall",
                  scenes: [],
                  cast: [],
                }),
              },
            ],
          },
        },
      ],
    }),
  );
  const [status, proposal] = await extract(
    { input: "Rename to Rainfall", today: "2026-12-14", schedule: "{}" },
    "test",
    { GEMINI_API_KEY: "mock" },
  );
  expect(status).toBe(200);
  expect(proposal).toMatchObject({ title: "Rainfall" });
  expect(fake).toHaveBeenCalledOnce();
});
