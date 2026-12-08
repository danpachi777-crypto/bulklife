import "./studioEntrance.css";
import { useEffect, useState, type RefObject } from "react";

const CAPTION_DELAY = 300;

export function StudioEntrance({startedAt, stage, title, ready = false, roomVisible = false, snapshot}: {
  startedAt: number;
  stage?: string;
  title?: string;
  ready?: boolean;
  roomVisible?: boolean;
  snapshot?: RefObject<HTMLDivElement | null>;
}) {
  const show = !!stage && stage !== "gym";
  const deadline = startedAt + CAPTION_DELAY;
  const [mountedAt] = useState(() => performance.now());
  const [shownAt, setShownAt] = useState(() => !ready && performance.now() >= deadline ? deadline : null);
  useEffect(() => {
    if (ready || shownAt === deadline) return;
    const timer = window.setTimeout(() => setShownAt(deadline), Math.max(0, deadline - performance.now()));
    return () => window.clearTimeout(timer);
  }, [deadline, ready, shownAt]);

  const caption = shownAt === deadline && (
    <span className="entrance-caption" style={{ animationDelay: `${Math.min(0, deadline - mountedAt)}ms` }}>
      {show && ready ? "選手入場" : !show && roomVisible ? "選手を準備中" : "3D読み込み中"}
      {!ready && <span className="entrance-dots" aria-hidden="true"><b /><b /><b /></span>}
    </span>
  );
  return <div className={"studio-entrance " + (show ? "entrance-stage" : "entrance-gym") + (ready ? "" : " model-loading")}
    data-ready={ready} data-room={roomVisible}>
    {show ? <>
      <i className="curtain-left" /><i className="curtain-right" />
      <div className="entrance-program"><div>
        <strong className="entrance-billing">{title || "選手入場"}</strong>
        <div className="entrance-cue" role="status">{title || !ready ? caption : null}</div>
      </div></div>
    </> : <><i className="entrance-key-light" /><div className="entrance-room-frame" ref={snapshot}
      onAnimationEnd={event => { event.currentTarget.shadowRoot?.replaceChildren(); }} />
      <div className="entrance-cue" role="status" aria-hidden={ready || undefined}>{caption}</div></>}
  </div>;
}
