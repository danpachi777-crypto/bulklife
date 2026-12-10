import { Suspense, useCallback, useState, type ReactNode } from "react";
import { ClubLogo } from "./ClubLogo";
import { PressStage, StageBoundary } from "./PressConference";
import { fatPercent, weight } from "../core/model";
import { LEAGUE } from "../core/challenge";
import type { ChallengeRun } from "../core/challengeTypes";
import { profile } from "../core/lifeStory";
import { PROFILES } from "../core/content";
import "./athleteRegistration.css";

type Props = {
  run: ChallengeRun; busy: boolean; error: string; biography: ReactNode;
  onName: (value: string) => void; onReroll: () => void; onStart: () => void; onTitle: () => void;
};

export function AthleteRegistration({run,busy,error,biography,onName,onReroll,onStart,onTitle}: Props) {
  const [stage,setStage]=useState<"loading"|"ready"|"error">("loading");
  const ready=useCallback(()=>setStage("ready"),[]);
  const failed=useCallback(()=>setStage("error"),[]);
  const a=run.career.athlete, japan=run.mode==="japan";
  return <main className="registration" aria-labelledby="registration-title">
    <div className="registration-set" data-stage={stage} role="img" aria-label="登録する選手の立ち姿">
      <StageBoundary failed={failed}><Suspense fallback={null}>
        <PressStage career={run.career} registration onReady={ready} answeredAt={null}/>
      </Suspense></StageBoundary>
    </div>
    <header className="registration-header"><ClubLogo/><span>選手登録</span>
      <button disabled={busy} onClick={onTitle}>タイトルへ</button>
    </header>
    {stage!=="ready" && <p className="registration-status" role="status">{stage==="loading"?"選手を準備中…":"3D選手を表示できませんでした。"}</p>}
    <section className="registration-profile" aria-label="選手を作成">
      <p className="registration-route">{japan?"日本制覇 / 20回":"世界制覇 / 40回"}</p>
      <h1 id="registration-title">この選手と、始めよう。</h1>
      {run.origin && <p className="registration-origin">{a.ageAtStart}歳 <i/> {run.origin.birthplace}生まれ <i/> {a.profileTitle}</p>}
      {run.origin && <blockquote>「{profile(run.origin).wish}」</blockquote>}
      <dl className="registration-stats">
        <div><dt>体重</dt><dd>{weight(a.body).toFixed(1)} <small>kg</small></dd></div>
        <div><dt>体脂肪率</dt><dd>{fatPercent(a.body).toFixed(1)} <small>%</small></dd></div>
        <div><dt>所持金</dt><dd>{Math.round(a.life.money).toLocaleString("ja-JP")} <small>円</small></dd></div>
      </dl>
      <details className="registration-story"><summary>経歴と挑戦について</summary>
        {biography}<p>{PROFILES.find(p=>p.id===a.profileId)?.challenge}</p>
        <p>{japan?"20の決断。あなたの身体は、日本の頂点に届くか。":"40の決断。その先の世界へ。"}　目標は{japan?LEAGUE.national.name:LEAGUE.world.name}。大会体系はゲーム独自の架空設定です。</p>
        <p>経歴60種類、出生地47都道府県、初期タイプ6種類をそれぞれ等確率で抽選。外見で有利不利は変わりません。最初の作戦は選手を迎えた後に比較できます。</p>
      </details>
      <label className="registration-name">選手名<input value={a.name} maxLength={24} disabled={busy}
        onChange={event=>onName(event.target.value)}/></label>
      {error && <p role="alert">{error}</p>}
      <div className="registration-actions">
        <button disabled={busy} onClick={onReroll}>もう一度抽選</button>
        <button disabled={busy||!a.name.trim()} onClick={onStart}>この選手と挑戦を始める <span aria-hidden="true">›</span></button>
      </div>
    </section>
  </main>;
}
