import Slate from "./Slate";
import { useState, useRef, type ReactNode } from "react";
import { Volume2, VolumeX, Play } from "lucide-react";
import { initial, sample, sorted } from "./model";
import "./entrance.css";

export function showIntro() {
  if (location.hash.startsWith("#sheet=")) return false;
  if (new URLSearchParams(location.search).has("intro")) return true;
  try {
    return !sessionStorage.getItem("slate-seen");
  } catch {
    return true;
  }
}
export function Entrance({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(showIntro);
  const [running, start] = useState(false),
    [mute, toggle] = useState(false);
  const origin = useRef<number | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [d] = useState(() => initial() || sample);

  function finish() {
    try {
      sessionStorage.setItem("slate-seen", "1");
    } catch {}
    if (location.search.includes("intro"))
      history.replaceState(null, "", location.pathname + location.hash);
    setVisible(false);
  }
  function enter() {
    if (running) return;
    start(true);
    if (!mute) audio.current?.play()?.catch(() => {});
    setTimeout(
      finish,
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? 400
        : 720,
    );
  }
  const scene = sorted(d.scenes).find((x) => !x.done && !x.break);
  return (
    <>
      {(!visible || running) && <div inert={visible}>{children}</div>}
      {visible && (
        <div className={"slateScreen " + (running ? "rolling" : "")}>
          <div
            className="backlot"
            style={{
              backgroundImage: "url(/" + (d.cover || "munnar") + ".webp)",
            }}
          />
          <audio preload="auto" src="/clap.mp3" ref={audio} />
          <div className="gate">
            <div className="gateTop">
              <span>
                <i /> REC
              </span>
              <span>24 FPS &nbsp; / &nbsp; 35 MM</span>
            </div>
            <button
              className="board"
              aria-label="Clap and enter"
              onPointerDown={(e) => {
                origin.current = e.clientX;
                e.currentTarget.setPointerCapture?.(e.pointerId);
              }}
              onPointerCancel={() => (origin.current = null)}
              onPointerUp={(e) => {
                if (origin.current !== null && origin.current - e.clientX > 32)
                  enter();
                origin.current = null;
              }}
              onClick={enter}
            >
              <Slate scene={scene?.role || "01"} />
            </button>
            <div className="enterRow">
              <button onClick={enter}>
                <Play fill="currentColor" />
                Enter studio
              </button>
              <button
                aria-label={mute ? "Enable sound" : "Mute sound"}
                onClick={() => toggle(!mute)}
              >
                {mute ? <VolumeX /> : <Volume2 />}
              </button>
            </div>
            <div className="gateBottom">
              <span>{running ? "00:00:01:00" : "00:00:00:00"}</span>
              <button onClick={finish}>Skip intro</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
