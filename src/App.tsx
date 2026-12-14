import { Reel } from "./Desk";
import { Floor, Travel } from "./Production";
import { Radio } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { format, parseISO } from "date-fns";
import { motion } from "motion/react";
import {
  Clapperboard,
  CalendarDays,
  MapPin,
  Clock3,
  Printer,
  Share2,
  MoreHorizontal,
  CloudCheck,
  PenLine,
  ScrollText,
  PanelsTopLeft,
  ChartNoAxesGantt,
  Plus,
  Film,
  UsersRound,
  Search,
  Check,
  Undo2,
  X,
  TriangleAlert,
  StickyNote,
  Eye,
  ChevronDown,
} from "lucide-react";
import {
  sample,
  blank,
  key,
  initial,
  clock,
  schema,
  personal,
  sorted,
  conflicts,
  type Row,
  type Sheet,
  type Kind,
} from "./model";
import { Dialog, Edit, Share, Options, Timeline } from "./Panels";
import Cue from "./Cue";
const nav = [
  ["Editor", PanelsTopLeft],
  ["Call Sheet", ScrollText],
  ["Timeline", ChartNoAxesGantt],
] as const;
export default function App() {
  const [reel, setReel] = useState(false);
  const shared = location.hash.startsWith("#sheet=");
  const [loaded] = useState(initial);
  const [d, set] = useState(loaded || sample),
    [view, V] = useState(shared ? 1 : 0),
    [modal, M] = useState(""),
    [row, R] = useState<Row>(),
    [person, P] = useState(""),
    [saved, S] = useState(!!loaded),
    [toast, T] = useState(""),
    [history, H] = useState<Sheet[]>([]);
  const [search, Q] = useState(""),
    [filter, F] = useState(""),
    [warn, W] = useState(false);
  const timer = useRef<number>(0);
  function msg(m: string) {
    T(m);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => T(""), 4500);
  }
  function close() {
    M("");
    R(undefined);
  }
  function save(next: Sheet, undo = false) {
    if (shared) return;
    const result = schema.safeParse({
      ...next,
      updated: new Date().toISOString(),
    });
    if (!result.success) {
      msg("Check required fields, dates and entry limits.");
      return;
    }
    H(undo ? history.slice(1) : [d, ...history.slice(0, 19)]);
    set(result.data);
    P("");
    F("");
    Q("");
    close();
    try {
      localStorage.setItem(key, JSON.stringify(result.data));
      S(true);
    } catch {
      S(false);
      msg("Browser storage unavailable. Export your sheet.");
    }
  }
  function edit(k: string, r?: Row) {
    R(r);
    M(k);
  }
  function replace(k: Kind, r: Row) {
    save({ ...d, [k]: [...d[k].filter((x) => x.id !== r.id), r] });
  }
  function remove(k: Kind, r: Row) {
    const next = { ...d, [k]: d[k].filter((x) => x.id !== r.id) };
    if (k === "cast")
      next.scenes = d.scenes.map((s) => ({
        ...s,
        people: s.people?.filter((i) => i !== r.id),
      }));
    save(next);
    msg("Removed " + r.name);
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        !modal &&
        history.length &&
        (e.ctrlKey || e.metaKey) &&
        e.key === "z" &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        )
      ) {
        e.preventDefault();
        save(history[0], true);
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
  const [printing, printMode] = useState(false);
  useEffect(() => {
    const before = () => printMode(true),
      after = () => printMode(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  if (!loaded && shared)
    return (
      <main>
        <h2>This shared sheet is incomplete or invalid.</h2>
        <a href={location.pathname}>Open Take One</a>
      </main>
    );
  const actor = d.cast.find((x) => x.id === person);
  const sheet = actor ? personal(d, actor) : d;
  const editor = view === 0 && !printing,
    issues = conflicts(d),
    mine = sheet.personal ? sheet.cast[0] : undefined;
  function panel(k: Kind) {
    const scene = k === "scenes",
      a = sorted(sheet[k]),
      items = a.filter(
        (x) =>
          filter !== k ||
          [x.role, x.name, x.at]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      );
    return (
      <section className={"panel " + k}>
        <div className="panelhead">
          {scene ? <Film /> : <UsersRound />}
          <h2>{scene ? "Scene schedule" : "Cast calls"}</h2>
          <span className="count">{a.length}</span>
          {editor && (
            <>
              <button
                className="icon ml-auto"
                aria-label={"Search " + k}
                onClick={() => {
                  Q("");
                  F(filter === k ? "" : k);
                }}
              >
                <Search />
              </button>
              <button className="add" onClick={() => edit(k)}>
                <Plus />
                Add {scene ? "scene" : "cast"}
              </button>
            </>
          )}
        </div>
        {filter === k && editor && (
          <input
            aria-label="Search"
            autoFocus
            type="search"
            placeholder={"Search " + k}
            value={search}
            onChange={(e) => Q(e.target.value)}
          />
        )}
        <div className="rows">
          <div className="columns">
            {scene ? (
              <>
                <span>Time</span>
                <span>Scene</span>
                <span>Description</span>
              </>
            ) : (
              <>
                <span>Cast & character</span>
                <span>Call time</span>
              </>
            )}
          </div>
          {items.map((x) => (
            <motion.div
              layout="position"
              initial={printing ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              key={x.id}
              className={"entry " + (x.done ? "done" : "")}
            >
              {scene ? (
                <>
                  <time>{clock(x.at)}</time>
                  <b className="tag">{x.break ? "Break" : x.role}</b>
                  <div>
                    {x.name}
                    {x.shot ||
                    x.place ||
                    x.notes ||
                    (!editor && x.people?.length) ? (
                      <small>
                        {[
                          x.shot,
                          x.place,
                          x.notes,
                          !editor &&
                            sheet.cast
                              .filter((p) => x.people?.includes(p.id))
                              .map((p) => p.role)
                              .join(", "),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    ) : null}
                  </div>
                </>
              ) : (
                <>
                  <div className="who">
                    <b className="avatar">
                      {x.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")}
                    </b>
                    <div>
                      {x.name}
                      <small>
                        {x.role}
                        {!editor && x.notes ? " · " + x.notes : ""}
                      </small>
                    </div>
                  </div>
                  <time>{clock(x.at)}</time>
                </>
              )}
              {editor && (
                <button
                  className="stretch"
                  aria-label={"Edit " + x.name}
                  onClick={() => edit(k, x)}
                >
                  <MoreHorizontal />
                </button>
              )}
              {scene && editor && (
                <button
                  title={x.done ? "Reopen" : "Mark complete"}
                  aria-label={"Toggle " + x.name}
                  className="complete"
                  onClick={() => replace(k, { ...x, done: !x.done })}
                >
                  <i>{x.done && <Check />}</i>
                </button>
              )}
            </motion.div>
          ))}
          {!items.length && (
            <p className="empty">
              {a.length
                ? "No results"
                : scene
                  ? "No scenes scheduled"
                  : "No cast calls yet"}
            </p>
          )}
        </div>
      </section>
    );
  }
  return (
    <div className={editor ? "editing" : "preview"}>
      <header>
        <div className="wrap headerbar">
          <div className="brand">
            <Clapperboard />
            TAKE ONE
          </div>
          {!shared && (
            <nav>
              {nav.map(([name, Icon], i) => (
                <button
                  key={i}
                  className={view === i ? "active" : ""}
                  onClick={() => {
                    V(i);
                    P("");
                    Q("");
                    F("");
                  }}
                >
                  {view === i && <motion.span layoutId="tab" />}
                  <Icon />
                  {name}
                </button>
              ))}
            </nav>
          )}
          <div className="actions">
            {!shared && (
              <span className="status">
                <CloudCheck />
                {saved
                  ? d.sample && !d.updated
                    ? "Local draft"
                    : "Saved"
                  : "Unsaved"}
              </span>
            )}
            {history.length > 0 && (
              <button
                aria-label="Undo"
                title="Undo"
                onClick={() => save(history[0], true)}
              >
                <Undo2 />
              </button>
            )}
            <button
              aria-label="Print call sheet"
              title="Print or save PDF"
              onClick={() => window.print()}
            >
              <Printer />
            </button>
            <button className="primary" onClick={() => M("share")}>
              <Share2 />
              Share
            </button>
            {!shared && (
              <button aria-label="More options" onClick={() => M("options")}>
                <MoreHorizontal />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        {!loaded && !d.updated && (
          <p>Saved draft unavailable. A sample is open.</p>
        )}
        <section
          className="hero"
          data-cover={d.cover || "camera"}
          style={{
            backgroundImage: "url(/" + (d.cover || "camera") + ".webp)",
          }}
        >
          <div className="mist" />
          <div className="birds">
            <svg
              width="60"
              height="30"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M1 10q9 -2 13 4q5 -6 13 -5M31 21q6 -2 10 2q4 -5 10 -4" />
            </svg>
          </div>
          <div className="heroInner">
            <div className="eyebrow">
              <span className="slate" />
              SHOOT DAY {d.day}
              {d.sample && <em>Sample</em>}
            </div>
            <h1>{d.title}</h1>
            <div className="details">
              <span>
                <CalendarDays />
                {format(parseISO(d.date), "EEE, d MMM yyyy")}
              </span>
              <span>
                <MapPin />
                {d.location}
              </span>
            </div>
            <div className="call">
              <Clock3 />
              <strong>{mine ? mine.name + "’s call" : "General call"}</strong>
              <time>{clock(mine?.at || d.call)}</time>
            </div>
          </div>
          {editor && (
            <button className="editdetails" onClick={() => M("details")}>
              <PenLine />
              Edit details
            </button>
          )}
          {!shared && (
            <button
              className="floorSwitch"
              onClick={() => {
                V(view === 3 ? 0 : 3);
                P("");
                F("");
                Q("");
              }}
            >
              <Radio />
              {view === 3 ? "Back to editor" : "On set"}
            </button>
          )}
        </section>
        {editor && <Cue d={d} save={save} />}
        {editor && issues.length > 0 && (
          <aside>
            <button onClick={() => W(!warn)}>
              <TriangleAlert />
              {issues.length} schedule warnings <ChevronDown />
            </button>
            {warn &&
              issues.map((w, i) => (
                <p key={i}>
                  {w.message}{" "}
                  {w.fix && (
                    <button onClick={() => replace("cast", w.fix!)}>
                      Set {clock(w.fix.at)}
                    </button>
                  )}
                </p>
              ))}
          </aside>
        )}
        {view === 1 && (
          <div className="callTools">
            {!d.personal && (
              <div className="selector">
                <Eye />
                My Call
                <select value={person} onChange={(e) => P(e.target.value)}>
                  <option value="">Full call sheet</option>
                  {d.cast.map((x) => (
                    <option value={x.id} key={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </div>
            )}
            <button
              className="reelToggle"
              aria-pressed={reel}
              onClick={() => setReel(!reel)}
            >
              <Film />
              {reel ? "Split view" : "Day reel"}
            </button>
            <Travel d={sheet} />
          </div>
        )}
        {view === 1 && reel && !printing ? (
          <Reel d={sheet} />
        ) : view === 3 && !printing ? (
          <Floor d={d} save={save} />
        ) : view === 2 && !printing ? (
          <Timeline d={d} edit={edit} />
        ) : (
          <motion.div
            key={view}
            initial={false}
            animate={{ opacity: 1 }}
            className="boards"
          >
            {panel("scenes")}
            {panel("cast")}
          </motion.div>
        )}
        {(sheet.notes || editor || d.director || d.company) && (
          <section className="panel notes">
            <h2>
              <StickyNote />
              Production notes{" "}
              {editor && (
                <button aria-label="Edit notes" onClick={() => M("details")}>
                  <PenLine />
                </button>
              )}
            </h2>
            <p>{sheet.notes || "No notes yet"}</p>
            <p>
              {[d.director && "Director · " + d.director, d.company]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </section>
        )}
        <footer>
          {editor && <a href="?intro=1">Replay intro</a>}
          {d.updated
            ? "Updated " + format(parseISO(d.updated), "d MMM, h:mm a")
            : "Every great film starts with a plan."}
          {editor && (
            <button onClick={() => M("new")}>
              <Plus />
              Start new sheet
            </button>
          )}
        </footer>
      </main>
      {modal && (
        <Dialog
          close={close}
          title={
            (
              {
                options: "Sheet options",
                details: "Shoot details",
                new: "Start new sheet",
                share: "Share call sheet",
              } as Record<string, string>
            )[modal] ||
            (row ? "Edit " : "Add ") +
              (modal === "cast" ? "cast member" : "scene")
          }
        >
          {modal === "share" ? (
            <Share
              d={{
                ...sheet,
                cast: sheet.cast.map(({ arrived, ...rest }) => rest),
              }}
            />
          ) : modal === "options" ? (
            <Options d={d} save={save} open={M} />
          ) : (
            <Edit
              d={modal === "new" ? blank : d}
              mode={modal}
              row={row}
              save={save}
              remove={remove}
              replace={replace}
            />
          )}
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
          {history.length > 0 && (
            <button
              onClick={() => {
                save(history[0], true);
                T("");
              }}
            >
              Undo
            </button>
          )}
          <button aria-label="Dismiss" onClick={() => T("")}>
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
