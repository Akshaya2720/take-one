import { z } from "zod";
import LZ from "lz-string";
import { format, parseISO, isValid } from "date-fns";
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const str = z.string().trim().min(1).max(180),
  note = z.string().max(1500);
const entry = z.object({
  id: str,
  at: time,
  name: str,
  role: str,
  notes: note.optional(),
  duration: z.number().int().min(0).max(1440).optional(),
  place: z.string().max(180).optional(),
  shot: z.string().max(100).optional(),
  arrived: z.boolean().optional(),
  done: z.boolean().optional(),
  break: z.boolean().optional(),
  people: z.array(str).max(100).optional(),
});
export const info = z.object({
  title: str,
  date: z
    .string()
    .regex(/^\d{4}-\d\d-\d\d$/)
    .refine((v) => isValid(parseISO(v))),
  day: str,
  location: str,
  call: time,
  notes: note,
  director: z.string().max(180).optional(),
  company: z.string().max(180).optional(),
});
export const schema = info
  .extend({
    version: z.literal(1),
    cover: z.enum(["camera", "kochi", "munnar"]).optional(),
    sample: z.boolean().optional(),
    personal: z.boolean().optional(),
    updated: z.string().datetime().optional(),
    scenes: z.array(entry).max(300),
    cast: z.array(entry).max(100),
  })
  .refine((d) =>
    [d.scenes, d.cast].every(
      (a) => new Set(a.map((x) => x.id)).size === a.length,
    ),
  );
export type Sheet = z.infer<typeof schema>;
export type Row = z.infer<typeof entry>;
export type Kind = "scenes" | "cast";
export const uid = () => crypto.randomUUID() as string;
export const clock = (t: string) =>
  String(+t.slice(0, 2) % 12 || 12).padStart(2, "0") +
  t.slice(2) +
  (t < "12:00" ? " AM" : " PM");
export const mins = (t: string) =>
  Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const hhmm = (n: number) =>
  [Math.floor(n / 60), n % 60].map((x) => String(x).padStart(2, "0")).join(":");
export const sorted = (a: Row[]) =>
  [...a].sort((a, b) => a.at.localeCompare(b.at));
export const sample: Sheet = {
  version: 1,
  sample: true,
  title: "The Last Monsoon",
  date: "2026-12-15",
  day: "01",
  location: "Munnar, Kerala",
  call: "06:00",
  notes: "Meet at the estate gate. Bring rain protection and warm layers.",
  scenes: [
    ["01", "Sunrise over the tea plantation", "06:30", "1"],
    ["03", "Anjali arrives at the estate", "07:15", "1,2"],
    ["05A", "Conversation inside the cottage", "08:30", "1,3"],
    ["07", "Jeep travels through the hills", "10:00", "2,4"],
    ["09", "Confrontation at the lookout", "11:30", "1,2,5"],
  ].map(([role, name, at, people], i) => ({
    id: "s" + i,
    role,
    name,
    at,
    people: people.split(","),
    duration: 40,
  })),
  cast: [
    ["Meera Nair", "Anjali", "05:30"],
    ["Arjun Menon", "Aditya", "06:15"],
    ["Devika Raj", "Maya", "08:00"],
    ["Rohan Joseph", "Vikram", "09:15"],
    ["Anita Varma", "Leela", "10:30"],
  ].map(([name, role, at], i) => ({ id: String(i + 1), name, role, at })),
};
export const blank: Sheet = {
  ...sample,
  sample: false,
  title: "",
  location: "",
  date: format(new Date(), "yyyy-MM-dd"),
  notes: "",
  scenes: [],
  cast: [],
};
export const personal = (d: Sheet, p: Row): Sheet => ({
  ...d,
  personal: true,
  cast: [p],
  notes: "",
  scenes: d.scenes
    .filter((x) => x.people?.includes(p.id))
    .map(({ notes, people, ...x }) => ({ ...x, people: [p.id] })),
});
export const encode = (d: Sheet) =>
  LZ.compressToEncodedURIComponent(JSON.stringify(d));
export function decode(s: string) {
  if (s.length > 30000) throw Error();
  return schema.parse(JSON.parse(LZ.decompressFromEncodedURIComponent(s)));
}
export function conflicts(d: Sheet) {
  const issues: { message: string; fix?: Row }[] = [];
  let end = 0;
  const seen = new Set<string>();
  for (const s of sorted(d.scenes)) {
    if (!s.break && seen.has(s.role.toLowerCase()))
      issues.push({ message: "Duplicate scene " + s.role });
    seen.add(s.role.toLowerCase());
    if (mins(s.at) < end)
      issues.push({ message: s.name + " overlaps a previous entry." });
    end = Math.max(end, mins(s.at) + (s.duration || 0));
    if (end > 1440) issues.push({ message: s.name + " runs past midnight." });
  }
  for (const c of d.cast) {
    const first = sorted(d.scenes).find((s) => s.people?.includes(c.id));
    if (!first) continue;
    const limit = mins(first.at) - (c.duration || 0);
    if (mins(c.at) > limit)
      issues.push({
        message:
          c.name +
          " needs an earlier call for scene " +
          first.role +
          " at " +
          clock(first.at) +
          ".",
        fix: limit >= 0 ? { ...c, at: hhmm(limit) } : undefined,
      });
  }
  return issues;
}
export const key = "takeone:v1";
export function initial() {
  try {
    if (location.hash.startsWith("#sheet="))
      return decode(location.hash.slice(7));
    const s = localStorage.getItem(key);
    return s ? schema.parse(JSON.parse(s)) : sample;
  } catch {
    return null;
  }
}
