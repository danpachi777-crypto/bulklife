import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ChallengeMode } from "../core/challengeTypes";
import type { Career } from "../core/model";
import "./pressConference.css";

export const PressStage = lazy(() => import("../view/PressStage"));
export class StageBoundary extends Component<{ children: ReactNode; failed: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.failed(); }
  render() { return this.state.failed ? null : this.props.children; }
}

const replies = {
  japan: {
    title: "日本制覇",
    turns: "20回",
    quote: "まずは、日本の頂点を狙います。",
    detail: "国内20回。終了後、同じ選手で世界編へ。",
  },
  world: {
    title: "世界制覇",
    turns: "40回",
    quote: "日本を越えて、世界の頂点へ。",
    detail: "国内20回から世界20回へ。通算40回の挑戦。",
  },
} satisfies Record<ChallengeMode, { title: string; turns: string; quote: string; detail: string }>;

export function PressConference({ career, begin, onClose }: {
  career: Career;
  begin: (mode: ChallengeMode) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<ChallengeMode | null>(null);
  const [stage, setStage] = useState<"loading" | "ready" | "failed">("loading");
  const [answeredAt, setAnsweredAt] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<ChallengeMode>("japan");
  const ready = useCallback(() => setStage("ready"), []);
  const failed = useCallback(() => setStage("failed"), []);
  const committed = useRef(false);
  const skipButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    window.dispatchEvent(new CustomEvent("bulk-life-overlay", { detail: true }));
    return () => {
      element.close();
      window.dispatchEvent(new CustomEvent("bulk-life-overlay", { detail: false }));
    };
  }, []);
  function finish(mode: ChallengeMode) {
    if (committed.current) return;
    committed.current = true;
    begin(mode);
  }
  useEffect(() => {
    if (!choice) return;
    skipButton.current?.focus({ preventScroll: true });
    if (stage === "loading") return;
    setAnsweredAt(performance.now());
    const timer = window.setTimeout(() => finish(choice), 3400);
    return () => window.clearTimeout(timer);
  }, [choice, stage]);
  return createPortal(
    <dialog ref={dialog} className="press-room" aria-label="デビュー記者会見"
      onCancel={event => { event.preventDefault(); if (choice) finish(choice); else onClose(); }}>
      <div className="press-sheet" data-stage={stage}>
        <div className="press-set" role="img" aria-label="会見席に座り、右手にマイクを持つ選手">
          <StageBoundary failed={failed}><Suspense fallback={null}>
            <PressStage career={career} answeredAt={answeredAt} onReady={ready}/>
          </Suspense></StageBoundary>
        </div>
        <header className="press-header">
          <div className="press-masthead" lang="en">BULK LIFE</div>
          <span className="press-section">デビュー記者会見</span>
          {choice
            ? <button ref={skipButton} onClick={() => finish(choice)}>選手作成へ →</button>
            : <button onClick={onClose}>ホーム 〉</button>}
        </header>
        <div className="press-layout">
          {stage !== "ready" && <div className="press-status" role="status">
            {stage === "loading" ? "会見を準備中…" : <>3D会場を表示できませんでした。<button onClick={()=>location.reload()}>再読み込み</button></>}
          </div>}
          <section className="press-copy" aria-live="polite">
            <p className="press-kicker">{choice ? "選手の答え" : "記者からの質問"}</p>
            {choice ? <h1 className="press-headline">「{replies[choice].quote}」</h1> :
              <>
                <h1>デビューを前に、<br />目標を聞かせてください。</h1>
                <div className="press-replies">
                  {(Object.keys(replies) as ChallengeMode[]).map(mode =>
                    <button key={mode} data-highlight={highlight===mode} aria-description={replies[mode].detail}
                      onPointerEnter={()=>setHighlight(mode)} onFocus={()=>setHighlight(mode)} onClick={() => setChoice(mode)}>
                      <span className="press-mode">{replies[mode].title} / <b>{replies[mode].turns}</b></span>
                      <strong>「{replies[mode].quote}」</strong>
                      <span aria-hidden="true" className="press-arrow"/>
                    </button>)}
                </div>
              </>}
          </section>
        </div>
        {!choice && <p className="press-footer">目標を選んで、キャリアを始めよう</p>}
      </div>
    </dialog>, document.body
  );
}
