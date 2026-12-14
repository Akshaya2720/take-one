import { useRef, useEffect, useState, type ReactNode } from "react";
import {
  X,
  Plus,
  Minus,
  Copy,
  Trash2,
  Download,
  Share2,
  FilePlus,
  FileText,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  uid,
  sample,
  schema,
  encode,
  sorted,
  clock,
  mins,
  hhmm,
  type Sheet,
  type Kind,
  type Row,
} from "./model";
export function Dialog({
  children,
  title,
  close,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  function exit() {
    if (!ref.current?.dataset.dirty || confirm("Discard these edits?")) close();
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
      onInput={(e) => {
        if ((e.target as HTMLElement).closest("form"))
          ref.current!.dataset.dirty = "yes";
      }}
    >
      <div className="dlgTitle">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={exit}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
type EditProps = {
  d: Sheet;
  mode: string;
  row?: Row;
  save: (d: Sheet) => void;
  remove: (k: Kind, r: Row) => void;
  replace: (k: Kind, r: Row) => void;
};
export function Edit({ d, mode, row, save, remove, replace }: EditProps) {
  const scene = mode === "scenes",
    details = mode === "new" || mode === "details",
    k = mode as Kind;
  const [pause, B] = useState(!!row?.break);
  function field(
    id: string,
    label: string,
    value?: string | number,
    type = "text",
    required = true,
  ) {
    return (
      <label>
        {label}
        <input
          name={id}
          type={type}
          defaultValue={value}
          required={required}
          pattern={required && type === "text" ? ".*\\S.*" : undefined}
          maxLength={180}
          min={type === "number" ? 0 : undefined}
          max={type === "number" ? 1440 : undefined}
        />
      </label>
    );
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          v = (s: string) => String(f.get(s) || "").trim();
        if (details)
          save({
            ...d,
            title: v("title"),
            cover: v("cover") as Sheet["cover"],
            location: v("location"),
            call: v("call"),
            day: v("day"),
            date: v("date"),
            director: v("director"),
            company: v("company"),
            notes: v("notes"),
          });
        else
          replace(k, {
            ...row,
            id: row?.id || uid(),
            at: v("at"),
            role: pause ? "Break" : v("role"),
            name: v("name"),
            duration: +v("duration"),
            notes: v("notes"),
            place: v("place"),
            shot: v("shot"),
            people: f.getAll("people").map(String),
            break: pause,
          });
      }}
    >
      {details ? (
        <>
          {mode === "new" && (
            <p>
              Saving replaces the current draft. Export it first to keep a copy.
            </p>
          )}
          <fieldset className="covers">
            <legend>Film cover</legend>
            {["camera", "kochi", "munnar"].map((c, i) => (
              <label key={c}>
                <input
                  type="radio"
                  name="cover"
                  value={c}
                  defaultChecked={(d.cover || "camera") === c}
                />
                <img alt="" src={"/" + c + ".webp"} />
                {["Film camera", "Fort Kochi", "Munnar"][i]}
              </label>
            ))}
          </fieldset>
          {field("title", "Production name", d.title)}
          <div className="pair">
            {field("day", "Shoot day", d.day)}
            {field("date", "Shoot date", d.date, "date")}
          </div>
          {field("location", "Location", d.location)}
          {field("call", "General call time", d.call, "time")}
          <div className="pair">
            {field("director", "Director", d.director, "text", false)}
            {field("company", "Company", d.company, "text", false)}
          </div>
        </>
      ) : (
        <>
          {scene && (
            <label className="check">
              <input
                type="checkbox"
                checked={pause}
                onChange={(e) => B(e.target.checked)}
              />
              Schedule a break
            </label>
          )}
          {scene && !pause && (
            <label>
              Camera framing
              <input
                maxLength={100}
                placeholder="Optional shot note"
                name="shot"
                defaultValue={row?.shot}
              />
            </label>
          )}
          {field("name", scene ? "Description" : "Actor name", row?.name)}
          <div className="pair">
            {!pause &&
              field("role", scene ? "Scene number" : "Character", row?.role)}
            {field(
              "at",
              scene ? "Scheduled time" : "Call time",
              row?.at,
              "time",
            )}
          </div>
          {field(
            "duration",
            scene ? "Duration (minutes)" : "Makeup and costume prep (minutes)",
            row?.duration,
            "number",
            false,
          )}
          {scene &&
            !pause &&
            field(
              "place",
              "Location / INT or EXT / Day or night",
              row?.place,
              "text",
              false,
            )}
          {scene && !pause && d.cast.length > 0 && (
            <fieldset>
              <legend>Assigned cast</legend>
              {d.cast.map((p) => (
                <label className="check" key={p.id}>
                  <input
                    type="checkbox"
                    defaultChecked={row?.people?.includes(p.id)}
                    name="people"
                    value={p.id}
                  />
                  {p.name}
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <label>
        Notes
        <textarea
          maxLength={1500}
          name="notes"
          defaultValue={details ? d.notes : row?.notes}
        />
      </label>
      <div className="flex gap-2">
        {row && (
          <>
            <button
              type="button"
              aria-label="Delete"
              onClick={() => remove(k, row)}
            >
              <Trash2 />
            </button>
            {scene && (
              <button
                type="button"
                onClick={() => replace(k, { ...row, id: uid(), done: false })}
              >
                <Copy />
                Duplicate
              </button>
            )}
          </>
        )}
        <button className="primary ml-auto">
          {mode === "new" ? "Create sheet" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
function download(d: Sheet) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }),
  );
  a.download = "take-one.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
export function Options({
  d,
  save,
  open,
}: Pick<EditProps, "d" | "save"> & { open: (s: string) => void }) {
  return (
    <div className="stack">
      <button onClick={() => open("new")}>
        <FilePlus />
        Start new sheet
      </button>
      <button onClick={() => download(d)}>
        <Download />
        Export JSON
      </button>
      <label>
        Import JSON
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              if (f.size > 2000000) throw Error();
              const sheet = schema.parse(JSON.parse(await f.text()));
              if (confirm("Replace this sheet with " + sheet.title + "?"))
                save({ ...sheet, personal: false });
            } catch {
              alert("Invalid Take One sheet.");
            }
          }}
        />
      </label>
      <button
        onClick={() => {
          if (confirm("Replace this draft with the sample?")) save(sample);
        }}
      >
        <FileText />
        Load sample sheet
      </button>
    </div>
  );
}
export function Share({ d }: { d: Sheet }) {
  const url = location.origin + location.pathname + "#sheet=" + encode(d);
  const [copied, C] = useState(false);
  return (
    <div className="stack">
      <p>
        Anyone with this link can read the {d.personal ? "personal" : "full"}{" "}
        snapshot. Later edits won’t appear.
      </p>
      {url.length < 7500 ? (
        <>
          <input
            aria-label="Share link"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                C(true);
              } catch {
                prompt("Copy this link", url);
              }
            }}
          >
            <Copy />
            {copied ? "Copied" : "Copy link"}
          </button>
          {navigator.share !== undefined && (
            <button
              onClick={() =>
                navigator.share({ url, title: d.title }).catch(() => {})
              }
            >
              <Share2 />
              Share via device
            </button>
          )}
          <a
            href={"https://wa.me/?text=" + encodeURIComponent(url)}
            target="_blank"
            rel="noreferrer"
          >
            Share on WhatsApp
          </a>
          {url.length < 2100 ? (
            <QRCodeSVG
              value={url}
              level="L"
              size={245}
              className="mx-auto"
              marginSize={3}
            />
          ) : (
            <p>Too long for a QR code.</p>
          )}
        </>
      ) : (
        <p>Sheet too large for a link. Export JSON or print to PDF.</p>
      )}
      <button onClick={() => download(d)}>Download JSON</button>
    </div>
  );
}
export function Timeline({
  d,
  edit,
}: {
  d: Sheet;
  edit: (k: string, r?: Row) => void;
}) {
  const [zoom, Z] = useState(1),
    [focus, F] = useState("");
  const [now, N] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => N(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  const rows = sorted([
    ...d.scenes,
    ...d.cast,
    { at: d.call, name: "General call", role: "", id: "general" },
  ]);
  const start = Math.floor(mins(rows[0].at) / 60),
    end = Math.ceil(
      Math.max(...rows.map((r) => mins(r.at) + (r.duration || 30))) / 60,
    );
  const unit = 144 * zoom,
    offset = (n: number) => (n / 60 - start) * unit;
  const current = now.getHours() * 60 + now.getMinutes();
  return (
    <section className="panel timeline">
      <div className="panelhead">
        <h2>Day timeline</h2>
        <button
          aria-label="Zoom out"
          className="ml-auto"
          onClick={() => Z(Math.max(0.6, zoom - 0.2))}
        >
          <Minus />
        </button>
        <button aria-label="Zoom in" onClick={() => Z(zoom + 0.2)}>
          <Plus />
        </button>
      </div>
      <div className="tracks">
        <div style={{ width: (end - start) * unit + 170 }}>
          {Array.from({ length: end - start + 1 }, (_, i) => (
            <time key={i} style={{ left: i * unit }}>
              {hhmm((start + i) * 60)}
            </time>
          ))}
          {now.toLocaleDateString("sv-SE") === d.date &&
            current >= start * 60 &&
            current <= end * 60 && <i style={{ left: offset(current) }} />}
          {rows.map((r) => {
            const cast = d.cast.includes(r),
              general = !d.scenes.includes(r) && !cast;
            return (
              <button
                key={(cast ? "c" : "s") + r.id}
                onMouseEnter={() => F(cast ? r.id : "")}
                onMouseLeave={() => F("")}
                onClick={() =>
                  edit(
                    general ? "details" : cast ? "cast" : "scenes",
                    general ? undefined : r,
                  )
                }
                className={
                  general ? "general" : cast ? "actor" : r.break ? "pause" : ""
                }
                style={{
                  marginLeft: offset(mins(r.at)),
                  minWidth: Math.max(140, ((r.duration || 0) * unit) / 60),
                  opacity:
                    focus && !cast && !r.people?.includes(focus) ? 0.45 : 1,
                }}
              >
                <time>{clock(r.at)}</time>
                {cast ? "Cast" : general ? "" : r.role} {r.name}
                {r.duration ? " · " + r.duration + " min" : ""}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
