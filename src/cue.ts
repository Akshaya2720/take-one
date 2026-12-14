import { z } from "zod";
import { type Sheet, type Row, mins, hhmm, uid, time } from "./model.js";
import { format, addDays } from "date-fns";
const token = /\b(\d{1,2})(?::([0-5]\d)\s*(am|pm)?|\s*(am|pm))\b/i;
export function parseTime(s: string) {
  const m = token.exec(s);
  if (!m) return "";
  let h = +m[1];
  const period = (m[3] || m[4])?.toLowerCase();
  if ((period && (h < 1 || h > 12)) || h > 23) return "";
  if (period) h = (h % 12) + (period === "pm" ? 12 : 0);
  return hhmm(h * 60 + Number(m[2] || 0));
}
const text = z.string().max(180);
const proposal = z.object({
  name: text,
  role: text,
  at: z.union([time, z.literal("")]),
  notes: z.string().max(1500).optional(),
  id: text.optional(),
  duration: z.number().int().min(0).max(1440).optional(),
  people: z.array(text).optional(),
});
export const changes = z.object({
  title: text.optional(),
  location: text.optional(),
  date: text.optional(),
  call: time.optional(),
  scenes: z.array(proposal).max(100),
  cast: z.array(proposal).max(100),
});
export type Changes = z.infer<typeof changes>;
export function parse(input: string, d: Sheet) {
  const out: Changes = { scenes: [], cast: [] };
  const headings = [...input.matchAll(/^(?:INT\/EXT|INT|EXT)\.[ \t]+(.+)$/gim)];
  if (headings.length) {
    const used = new Set(d.scenes.map((s) => s.role));
    let n = 1;
    headings.forEach((m, i) => {
      while (used.has(String(n)) || used.has(String(n).padStart(2, "0"))) n++;
      const role = String(n++).padStart(2, "0");
      const body = input
        .slice(m.index! + m[0].length, headings[i + 1]?.index)
        .trim();
      const words =
        " " + body.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ") + " ";
      const people = d.cast
        .filter((p) => words.includes(" " + p.role.toLowerCase() + " "))
        .map((p) => p.id);
      out.scenes.push({
        name: m[0].trim(),
        at: "",
        role,
        people,
        notes: body.slice(0, 300),
      });
    });
    return out;
  }
  const change = input
    .trim()
    .match(/^(?:change|move|set|reschedule)\s+(.+?)\s+(?:to|at)\s+(.+)$/i);
  if (change) {
    const at = parseTime(change[2]);
    const scene = change[1].match(/^scene\s*#?([\da-z]+)$/i);
    const k = scene ? "scenes" : "cast";
    const target = (
      scene?.[1] || change[1].replace(/(?:['’]s)?\s+call(?: time)?$/i, "")
    ).toLowerCase();
    const matches = d[k].filter((x) =>
      scene
        ? x.role.toLowerCase() === target
        : [x.name, x.name.split(" ")[0], x.role].some(
            (n) => n.toLowerCase() === target,
          ),
    );
    if (matches.length === 1 && at) out[k].push({ ...matches[0], at });
    return out;
  }
  const shift = input.match(/(?:move|shift|delay).*?(\d+)\s*(?:min|minute)/i);
  if (shift) {
    const cutoff =
      parseTime(input) || (/afternoon/i.test(input) ? "12:00" : "00:00");
    for (const s of d.scenes)
      if (
        !s.done &&
        s.at >= cutoff &&
        !(s.at === cutoff && /after\b/i.test(input))
      ) {
        const t =
          mins(s.at) +
          Number(shift[1]) * (/earlier|backward/i.test(input) ? -1 : 1);
        if (t >= 1440 || t < 0)
          throw Error("Shift crosses midnight. Adjust the times manually.");
        out.scenes.push({ ...s, at: hhmm(t) });
      }
    return out;
  }
  const header = input.match(
    /shooting\s+(.+?)\s+in\s+(.+?)\s+on\s+([a-z]+ \d+,? \d{4})/i,
  );
  if (header) {
    out.title = header[1];
    out.location = header[2];
    const dt = new Date(header[3]);
    if (!isNaN(+dt)) out.date = format(dt, "yyyy-MM-dd");
  }
  if (/\btomorrow\b/i.test(input))
    out.date = format(addDays(new Date(), 1), "yyyy-MM-dd");
  for (const part of input.split(
    /\n|[.;]\s+|,\s+(?!\d{4})|\s+and\s+(?=(?:the |scene |\w+ playing ))/i,
  )) {
    const line = part.trim(),
      at = parseTime(line);
    if (!line) continue;
    if (/general call/i.test(line) && at) {
      out.call = at;
      continue;
    }
    const actor = line.match(
      /^(.*?)\s+playing\s+(.+?)\s+(?:should arrive|at|call|arrives)/i,
    );
    if (actor) {
      out.cast.push({ name: actor[1], role: actor[2], at });
      continue;
    }
    const scene = /\b(?:scene|sc)\s*#?(\d+[a-z]?)\b/i;
    const number = scene.exec(line)?.[1];
    if (number || at) {
      const name = line
        .replace(scene, "")
        .replace(token, "")
        .replace(/^(?:add |shoot )?(?:the )?/i, "")
        .replace(/^[\s|,:@–—-]+|[\s|,:@–—.-]+$/g, "")
        .replace(/\s+at$/i, "")
        .trim();
      if (name) out.scenes.push({ name, role: number || "", at });
    } else if (out.scenes.length) out.scenes.at(-1)!.name += " " + line;
  }
  return out;
}
export function merge(d: Sheet, c: Changes) {
  const { scenes, cast, ...details } = c;
  function apply(rows: Row[], list: Changes["scenes"]) {
    const a = [...rows];
    for (const r of list) {
      const i = a.findIndex((x) => x.id === r.id);
      if (i !== -1) a[i] = { ...a[i], ...r, id: a[i].id };
      else a.push({ ...r, id: uid() });
    }
    return a;
  }
  return {
    ...d,
    ...details,
    scenes: apply(d.scenes, scenes),
    cast: apply(d.cast, cast),
  };
}

// Fill only undated proposals. Preserve entered times and reserve preparation.
export function suggestTimes(d: Sheet, c: Changes) {
  const occupied = [...d.scenes, ...c.scenes]
    .filter((s) => s.at)
    .map((s) => [mins(s.at), mins(s.at) + (s.duration || 30)])
    .sort((a, b) => a[0] - b[0]);
  let cursor = mins(c.call || d.call);
  const scenes = c.scenes.map((s) => {
    if (s.at) return s;
    const duration = s.duration || 30;
    const ready = d.cast
      .filter((p) => s.people?.includes(p.id))
      .map(
        (p) =>
          mins(c.cast.find((x) => x.id === p.id)?.at || p.at) +
          (p.duration || 0),
      );
    let start = Math.max(cursor, ...ready);
    for (const [from, to] of occupied)
      if (start < to && start + duration > from) start = to;
    if (start + duration > 1440) return s;
    cursor = start + duration;
    return { ...s, at: hhmm(start), duration };
  });
  return { ...c, scenes };
}
