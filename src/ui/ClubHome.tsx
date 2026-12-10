import { ClubLogo } from "./ClubLogo";
import { PressConference } from "./PressConference";
import { useState, type ReactNode } from "react";
import { BodyView } from "../view/BodyView";
import { ModalSheet } from "./ModalSheet";
import { fatPercent, weight, type Career } from "../core/model";
import type { ChallengeRun, ChallengeMode } from "../core/challengeTypes";
import { targetEdition } from "../core/seasonCircuit";
import { PROFILES } from "../core/content";
import "./clubHome.css";

const glyphs: Record<string, string> = {
  ホーム: "M3 11 12 3l9 8M6 10v11h12V10M10 21v-7h4v7",
  トレーニング: "M2 9v6m3-9v12m3-9v6m0-3h8m0-3v6m3-9v12m3-9v6",
  食事: "M4 3v6q3 4 6 0V3M7 3v18m12 0V3q-5 3-4 11h4",
  睡眠: "M3 4v17m0-5h18v5M4 10h14q3 0 3 4v2M6 7h3v3",
  学業: "m2 9 10-5 10 5-10 5zM6 12v5q6 5 12 0v-5",
  財政: "M3 8h18v12H3zM8 8V5h8v3M3 13h18",
  設定: "M4 7h16M4 17h16M8 4v6m8 4v6",
  つづきから: "m6 3 14 9-14 9z",
  新しく始める: "M12 3v18M3 12h18",
  大会モード:
    "M7 3h10v5q0 7-5 7t-5-7zM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 3v5m-4 1h8",
  図鑑: "M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
  実績: "M4 20v-5m6 5V9m6 11V5m-12 6 6-6 3 1 6-4",
  身長: "M8 3h8M12 3v18m-4 0h8",
  体重: "M3 7h18v14H3zM7 7a5 5 0 0 1 10 0m-5 3 2-4",
  体脂肪率: "M5 20 19 4M7 4a2 2 0 1 0 .1 0M17 16a2 2 0 1 0 .1 0",
  推定FFM: "m2 14 3-6 4 6 4-10 3 10 4-4",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill={name === "つづきから" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={glyphs[name]} />
    </svg>
  );
}
export function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string | number;
  unit: string;
}) {
  return (
    <div>
      {glyphs[label] && <Icon name={label} />}
      <dt>{label}</dt>
      <dd>
        {value} <small>{unit}</small>
      </dd>
    </div>
  );
}
type Props = {
  c: Career;
  run: ChallengeRun | null;
  legacy: boolean;
  settings: ReactNode;
  error: string;
  begin: (mode: ChallengeMode) => void;
  resume: (tab: string) => void;
  history: () => void;
};
const tabs = ["ホーム", "トレーニング", "食事", "睡眠", "学業", "財政", "設定"];
export function ClubHome({
  c,
  run,
  legacy,
  settings,
  error,
  begin,
  resume,
  history,
}: Props) {
  const [panel, setPanel] = useState(""),
    [face, setFace] = useState("");
  const a = c.athlete,
    b = a.body,
    has = !!run || legacy,
    days = c.progress?.trainingDays ?? 0;
  const ranks = run
    ? run.records.flatMap((r) => (r.show ? [r.show.rank] : []))
    : (c.progress?.results ?? []).map((r) => r.classRank);
  const next = run?.season ? targetEdition(run) : undefined;
  const medals = ranks.filter((r) => r <= 3).length;
  const goal = next?.name ?? (has ? "次の舞台を確認する" : "最初の挑戦を選ぶ");
  const open = (name: string) =>
    name === "ホーム" ? setPanel("") : setPanel(name);
  function stats() {
    return (
      <>
        <section>
          <h2>ステータス</h2>
          <dl>
            <Stat label="身長" value={b.height.toFixed(1)} unit="cm" />
            <Stat label="体重" value={weight(b).toFixed(1)} unit="kg" />
            <Stat label="体脂肪率" value={fatPercent(b).toFixed(1)} unit="%" />
            <Stat
              label="推定FFM"
              value={(weight(b) - b.fat).toFixed(1)}
              unit="kg"
            />
          </dl>
        </section>
        <section>
          <h2>大会成績</h2>
          <dl>
            {[
              ["出場数", ranks.length],
              ["優勝回数", ranks.filter((r) => r === 1).length],
              ["入賞（TOP3）", medals],
            ].map(([l, v]) => (
              <Stat key={l} label={String(l)} value={v} unit="回" />
            ))}
          </dl>
        </section>
        <button
          className="club-goal"
          onClick={() => (has ? resume("contests") : open("新しく始める"))}
        >
          <small>◎ 次の目標</small>
          <strong>{goal} ›</strong>
          {next && (
            <span>開催まであと{Math.ceil((next.date - a.day) / 7)}週</span>
          )}
        </button>
      </>
    );
  }
  return (
    <main className="club">
      <div className="club-world">
        <BodyView
          body={b}
          selected="chest"
          model={c.versions.model}
          hair={a.appearance.hair}
          presentation="club"
          defaultClip="GymIdle"
          awards={medals}
          upgraded={!!c.progress?.homeEquipmentOwned || a.life.money >= 500000}
          onPortrait={setFace}
        />
      </div>
      <header className="club-header">
        <div className="club-player">
          {face && <img src={face} alt="" />}
          <div>
            <b>{has ? a.name : "ゲスト選手"}</b>
            <small>
              Lv.{1 + Math.floor(days / 100)} <span>{days % 100} / 100</span>
            </small>
            <progress
              aria-label="次のレベルまでの練習日数"
              value={days % 100}
              max={100}
            />
          </div>
        </div>
        <nav aria-label="ホームメニュー">
          {tabs.map((t) => (
            <button
              key={t}
              aria-current={(panel || "ホーム") === t ? "page" : undefined}
              disabled={!has && !["ホーム", "設定"].includes(t)}
              onClick={() => open(t)}
            >
              <Icon name={t} />
              {t}
            </button>
          ))}
        </nav>
      </header>
      <div className="club-brand">
        <h1>
          <ClubLogo />
        </h1>
        <p>その選択が、身体になる。</p>
      </div>
      <section className="club-menu" aria-label="ゲームを始める">
        {["つづきから", "新しく始める", "大会モード"].map((s, i) => (
          <button
            key={s}
            disabled={i === 0 && !has}
            className={
              "club-card club-card-" +
              i +
              ((has ? 0 : 1) === i ? " current" : "")
            }
            onClick={() =>
              i === 0
                ? resume("decision")
                : i === 2 && has
                  ? resume("contests")
                  : open(s)
            }
          >
            <Icon name={s} />
            <span>
              <strong>{s}</strong>
              <small>
                {
                  [
                    has
                      ? "現在のキャリアを再開する"
                      : "保存したキャリアがありません",
                    "ゼロから人生を始める",
                    "日本・世界の大会に挑戦する",
                  ][i]
                }
              </small>
            </span>
          </button>
        ))}
        <div className="club-small">
          {["図鑑", "実績", "オプション"].map((s, i) => (
            <button key={s} onClick={() => open(i === 2 ? "設定" : s)}>
              <Icon name={i === 2 ? "設定" : s} />
              <span>
                {s}
                <small>
                  {["データ記録", "トロフィー・称号", "各種設定"][i]}
                </small>
              </span>
            </button>
          ))}
        </div>
      </section>
      <aside className="club-stats">{stats()}</aside>
      <details className="club-mobile-stats">
        <summary>ステータス・大会成績</summary>
        {stats()}
      </details>
      {error && <p role="alert">{error}</p>}
      {panel === "新しく始める" && <PressConference career={c} begin={begin} onClose={() => setPanel("")} />}
      {panel && panel !== "新しく始める" && (
        <ModalSheet title={panel} onClose={() => setPanel("")}>
          {panel === "大会モード" && (
            <div className="club-dialog">
              {panel === "大会モード" && (
                <p>キャリアを始めると、開催日程と出場資格を確認できます。</p>
              )}
              <p>日本編は20回で一区切り。同じ選手で世界編に続けられます。世界挑戦は国内20回＋その後の20回です。</p>
              <button onClick={() => begin("japan")}>日本挑戦 · 20回</button>
              <button onClick={() => begin("world")}>世界挑戦 · 40回</button>
            </div>
          )}
          {panel === "設定" && settings}
          {panel === "図鑑" && (
            <>
              <button onClick={history}>過去のキャリア・従来キャリア</button>
              {PROFILES.map((p) => (
                <details key={p.id}>
                  <summary>{p.title}</summary>
                  <p>{p.challenge}</p>
                </details>
              ))}
            </>
          )}
          {panel === "実績" && (
            <>
              <p>
                出場 {ranks.length} 回 ／ 優勝{" "}
                {ranks.filter((r) => r === 1).length} 回
              </p>
              {run?.records
                .filter((r) => r.show)
                .map((r) => (
                  <p key={r.number}>
                    決断{r.number} · {r.show!.rank}位
                  </p>
                ))}
              <button onClick={history}>過去のキャリア・従来キャリア</button>
            </>
          )}
          {panel === "トレーニング" && (
            <p>
              これまでの練習は{days}日。現在の練習環境は
              {c.progress?.equipment === "home" ? "自宅" : "ジム"}です。
            </p>
          )}
          {panel === "食事" && (
            <p>
              現在の食事計画　{c.plan.calories} kcal ／ たんぱく質{" "}
              {c.plan.protein} g
            </p>
          )}
          {panel === "睡眠" && (
            <p>
              睡眠の計画　{c.plan.sleep}時間 ／ 直近の睡眠　{a.previousSleep}
              時間
            </p>
          )}
          {panel === "学業" && (
            <p>
              {a.profileTitle}。現在の生活で仕事・学業に割く基準時間は週
              {a.life.work}時間です。
            </p>
          )}
          {panel === "財政" && (
            <p>現在の資金　{Math.round(a.life.money).toLocaleString()}円</p>
          )}
          {tabs.slice(1, 6).includes(panel) && (
            <button onClick={() => resume("decision")}>
              キャリアで今期の方針を選ぶ
            </button>
          )}
        </ModalSheet>
      )}
    </main>
  );
}
