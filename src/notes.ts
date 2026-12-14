import { type Sheet, type Row, hhmm, mins, time, uid } from "./model";
import { parseTime } from "./cue";
export const example =
  "DAY 02, Fort Kochi\nSc 21 — Anjali reaches the pier. EXT, day. 7:15 AM\nസീൻ ൨൨ — കടൽത്തീരത്ത് ഒരു കൂടിക്കാഴ്ച. പകൽ 10.30\nScene 23 — Aditya cafe-il ethunnu. INT, day 1 PM\nLunch break 1:30 PM\nScene 24 — Anjali and Aditya leave the café, after lunch";
const mark =
  /(?:\bscene|\bsc|സീൻ|സീന്‍|സീന്|സീന്‌|seen)\s*\.?\s*#?\s*(\d+[A-Za-z]?)/i;
const breakMark =
  /^(?:lunch|tea|breakfast|dinner|break\b|ഉച്ചഭക്ഷണം|ചായ ഇടവേള|ഇടവേള|uchabhakshanam)/i;
const dayMark =
  /^(?:shoot\s+day|day|ദിവസം|ദിനം)\s*#?\s*(\d+)\s*[,|:–—-]?\s*(.*)$/i;
const numerals = (v: string) =>
  v.replace(/[൦-൯]/g, (x) => String(x.charCodeAt(0) - 0xd66));
export function isList(v: string) {
  const lines = numerals(v)
    .trim()
    .split(/\n/)
    .map((s) => s.trim());
  return (
    !/^(?:INT|EXT|INT\/EXT)\./im.test(v) &&
    !lines.some((l) =>
      /^(?:move|change|set|shift|delay|reschedule|we are shooting)\b|playing\s+.+\s+should arrive/i.test(
        l,
      ),
    ) &&
    lines.some((l) => mark.test(l) || dayMark.test(l) || breakMark.test(l))
  );
}
export type Cut = {
  raw: string;
  role: string;
  name: string;
  at: string;
  place: string;
  break: boolean;
  after: boolean;
  include: boolean;
  proposal?: boolean;
  update?: string;
};
export function readNotes(input: string) {
  let day = "",
    location = "",
    call = "";
  const entries: Cut[] = [];
  for (const raw of input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)) {
    let line = numerals(raw).replace(
      /^\s*(?:[-•*]|\[[^\]]+\]\s*[^:]+:)\s*/,
      "",
    );
    const header = dayMark.exec(line);
    if (header) {
      day = header[1];
      location = header[2] || location;
      continue;
    }
    if (/^(?:location|സ്ഥലം)\s*[:–—-]/i.test(line)) {
      location = line.replace(/^[^:–—-]+[:–—-]\s*/, "");
      continue;
    }
    const match = mark.exec(line);
    const pause = !match && breakMark.test(line);
    const role = pause ? "Break" : match?.[1] || "";
    if (match) line = line.replace(match[0], "");
    const after = /after lunch|lunch kazhinj|ഉച്ചഭക്ഷണത്തിന് ശേഷം/i.test(line);
    const stamp = line
      .match(
        /(?:^|[^\d])(\d{1,2}(?:[.:][0-5]\d\s*(?:[ap]\.?m\.?)?|\s*[ap]\.?m\.?))(?=$|[^\da-z])/i,
      )?.[1]
      ?.trim();
    let at = stamp
      ? parseTime(stamp.replace(/(\d)\.(\d)/, "$1:$2").replaceAll(".", ""))
      : "";
    const evening = /വൈകു|രാത്രി|ഉച്ചയ്ക്ക്|vaiku|raathri|evening|afternoon/i.test(
      line,
    );
    if (at && evening && !/[ap]m/i.test(stamp || "") && mins(at) < 720)
      at = hhmm(mins(at) + 720);
    if (at && /^(?:general call|crew call|ജനറൽ കോൾ)/i.test(line)) {
      call = at;
      continue;
    }
    if (stamp && at) line = line.replace(stamp, "");
    const sides = line.match(/\b(?:ext(?:erior)?|int(?:erior)?)\b\.?|പുറം|അകം/i);
    const phase = line.match(
      /\b(?:day|night|morning|evening)\b|പകൽ|രാത്രി|രാവിലെ|വൈകുന്നേരം/i,
    );
    const place = [
      sides ? (/ext|പുറം/i.test(sides[0]) ? "EXT" : "INT") : "",
      phase
        ? /night|രാത്രി/i.test(phase[0])
          ? "NIGHT"
          : /evening|വൈകു/i.test(phase[0])
            ? "EVENING"
            : /morning|രാവിലെ/i.test(phase[0])
              ? "MORNING"
              : "DAY"
        : "",
    ]
      .filter(Boolean)
      .join(" / ");
    if (sides) line = line.replace(sides[0], "");
    if (phase) line = line.replace(phase[0], "");
    const name = line
      .replace(/^[\s|,.@:–—-]+|[\s|,.@:–—-]+$/g, "")
      .replace(/\s+at$/i, "")
      .trim();
    entries.push({
      raw,
      role,
      name,
      at,
      place,
      break: pause,
      after,
      include: true,
    });
  }
  return { day, location, call, entries };
}
const canonical = (v: string) =>
  v
    .trim()
    .toUpperCase()
    .replace(/^0+(?=\d)/, "");
export function inspect(c: Cut, rows: Cut[], d: Sheet) {
  const existing = d.scenes.find((s) =>
    c.break
      ? s.break && s.at === c.at && s.name === c.name
      : !s.break && canonical(s.role) === canonical(c.role),
  );
  const duplicate = rows.some(
    (x) =>
      x !== c &&
      x.include &&
      (c.break
        ? x.break && c.name === x.name && x.at === c.at
        : !x.break && canonical(x.role) === canonical(c.role)),
  );
  const error = !c.role.trim()
    ? "Add a scene number"
    : !c.name.trim()
      ? "Add a description"
      : c.name.length > 180
        ? "Shorten description"
        : !time.safeParse(c.at).success
          ? "Choose a time"
          : duplicate
            ? "Repeated in notes"
            : existing && existing.id !== c.update
              ? "Already scheduled"
              : "";
  return { error, existing };
}
export function matchCast(c: Cut, d: Sheet) {
  const words =
    " " + c.name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ") + " ";
  return d.cast.filter((p) => words.includes(" " + p.role.toLowerCase() + " "));
}
export function assemble(d: Sheet, entries: Cut[]) {
  const scenes = [...d.scenes];
  for (const c of entries) {
    if (!c.include || inspect(c, entries, d).error) continue;
    const old = scenes.find((s) => s.id === c.update);
    const row: Row = {
      ...old,
      id: old?.id || uid(),
      name: c.name.trim(),
      role: c.role.trim(),
      place: c.place || old?.place,
      at: c.at,
      break: c.break,
      duration: old?.duration || (c.break || c.proposal ? 30 : undefined),
      people: old?.people || matchCast(c, d).map((p) => p.id),
    };
    if (old) scenes[scenes.indexOf(old)] = row;
    else scenes.push(row);
  }
  return { ...d, scenes };
}
export function fillGaps(entries: Cut[], d: Sheet) {
  const lunch =
    entries.find(
      (x) => x.include && x.break && x.at && /lunch|ഉച്ചഭക്ഷണം/i.test(x.name),
    ) || d.scenes.find((x) => x.break && /lunch|ഉച്ചഭക്ഷണം/i.test(x.name));
  const taken = [
    ...d.scenes,
    ...entries
      .filter((x) => x.include && x.at)
      .map((x) => ({ ...x, duration: 30 })),
  ]
    .map((x) => [mins(x.at), mins(x.at) + (x.duration || 30)])
    .sort((a, b) => a[0] - b[0]);
  let cursor = mins(d.call);
  return entries.map((x) => {
    if (!x.include) return x;
    if (x.at) {
      cursor = Math.max(cursor, mins(x.at) + 30);
      return x;
    }
    if (x.after && !lunch) return x;
    let t = Math.max(
      cursor,
      ...matchCast(x, d).map((p) => mins(p.at) + (p.duration || 0)),
      x.after && lunch
        ? mins(lunch.at) + ("duration" in lunch ? lunch.duration || 30 : 30)
        : 0,
    );
    for (const [a, b] of taken) if (t < b && t + 30 > a) t = b;
    if (t + 30 > 1440) return x;
    cursor = t + 30;
    return { ...x, at: hhmm(t), proposal: true };
  });
}
