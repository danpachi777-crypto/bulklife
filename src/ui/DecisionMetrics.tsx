import { useEffect, useState } from "react";
import { contestField } from "../core/challenge";
import type { ChallengeRun, Strategy } from "../core/challengeTypes";
import { targetEdition } from "../core/seasonCircuit";
import { localPerson, scoreLocal } from "../core/localCompetitions";
import { fatPercent, muscleMass, weight, type Part } from "../core/model";
import { Stat } from "./ClubHome";
import { ModalSheet } from "./ModalSheet";

const regions: [string, Part[]][] = [
  ["胸", ["upperChest", "chest"]],
  ["肩", ["frontDelts", "sideDelts", "rearDelts"]],
  ["腕", ["biceps", "triceps", "forearms"]],
  ["背中", ["lats", "upperBack", "erectors"]],
  ["脚", ["quads", "hamstrings", "calves", "glutes"]],
  ["腹筋", ["abs"]],
];
export function DecisionMetrics({ run }: { run: ChallengeRun }) {
  const a = run.career.athlete,
    b = a.body;
  return (
    <>
      <section>
        <h2>現在の状態</h2>
        <dl>
          <Stat label="身長" value={b.height.toFixed(1)} unit="cm" />
          <Stat label="体重" value={weight(b).toFixed(1)} unit="kg" />
          <Stat label="体脂肪率" value={fatPercent(b).toFixed(1)} unit="%" />
          <Stat
            label="推定FFM"
            value={(weight(b) - b.fat).toFixed(1)}
            unit="kg"
          />
          <Stat label="筋質量" value={muscleMass(b).toFixed(1)} unit="kg" />
          <Stat
            label="疲労"
            value={Math.round(100 * a.systemicFatigue)}
            unit="/100"
          />
          <Stat
            label="所持金"
            value={Math.round(a.life.money).toLocaleString()}
            unit="円"
          />
        </dl>
      </section>
      <section>
        <h2>部位別成長</h2>
        <dl className="muscle-track">
          {regions.map(([name, parts]) => {
            const sum = (map: Record<Part, number>) =>
              parts.reduce((n, p) => n + map[p], 0);
            const kg = sum(b.muscle),
              delta = kg - sum(run.initial.athlete.body.muscle);
            return (
              <div key={name}>
                <dt>{name}</dt>
                <meter
                  min={0}
                  max={sum(b.capacity)}
                  value={kg}
                  aria-label={name + "の筋質量と成長上限"}
                />
                <dd>
                  {delta >= 0 ? "+" : ""}
                  {delta.toFixed(2)} kg
                </dd>
              </div>
            );
          })}
        </dl>
        <small>初日との差 · ゲージは個人の成長上限比</small>
      </section>
    </>
  );
}
type Estimate = { days:number; period:number; training:number; minutes:number; short:number; missed:number;
  food:number; prep:number; reasons?:{energy:number;protein:number;execution:number}; options:import("./strategyForecast.worker").ForecastOption[]; values:number[] };
export function Forecast({
  run,
  plan,
  valid, choose, editFood,
}: {
  run: ChallengeRun;
  plan: Strategy | null;
  valid: boolean;
  editFood:()=>void;
  choose:(plan:Strategy)=>void;
}) {
  const [result, setResult] = useState<{
    plan: Strategy;
    run: ChallengeRun;
    value: Estimate | null;
  }>();
  useEffect(() => {
    if (!plan || !valid) return;
    const worker = new Worker(
      new URL("./strategyForecast.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (e) =>
      setResult({ plan, run, value: e.data.error ? null : e.data });
    worker.onerror = () => setResult({ plan, run, value: null });
    worker.postMessage({ plan, run });
    return () => worker.terminate();
  }, [run, plan, valid]);
  const ready = result?.plan === plan && result?.run === run,
    estimate = ready ? result.value : null;
  return (
    <section className="plan-forecast" aria-live="polite">
      <h3>
        {estimate
          ? "最初の" + estimate.days + "日間の見込み"
          : "選択後の見込み"}
      </h3>
      {estimate ? (
        <><p>今回の{estimate.period}日間のうち、最初の{estimate.days}日で筋トレ{estimate.training}回・{estimate.minutes}分。
          {estimate.training===0 && (estimate.missed?"勤務・通勤・睡眠などで予定曜日に時間が取れません。":"休養や現在の予定により筋トレ実施は0回です。")}</p>
        {estimate.short>0 && <p>現行の食事は1日約{estimate.food}円・準備{estimate.prep}分。最初の{estimate.days}日でエネルギー不足{estimate.reasons?.energy}日、たんぱく質不足{estimate.reasons?.protein}日、予定量に届かない日{estimate.reasons?.execution}日。</p>}
        {estimate.short>0 && !estimate.options.some(o=>o.patch.autoFood) && <p>自動献立の変更だけで不足日数が減る案はありません。<button onClick={editFood}>食品と量を調整する</button></p>}
        {estimate.options.map(o=><div key={o.label}><p>{o.label}場合：筋トレ{estimate.training}→{o.days}回（{o.minutes}分）。
          {o.patch.autoFood? "食費 "+estimate.food+"→"+o.food+"円/日、準備 "+estimate.prep+"→"+o.prep+"分/日、不足 "+estimate.short+"→"+o.short+"日。":"期間冒頭の資金差 "+Math.round(o.income).toLocaleString("ja-JP")+"円。"}
          </p><button onClick={()=>plan&&choose({...plan,...o.patch})}>{o.label}案を採用</button></div>)}
        <dl>
          {["体重", "体脂肪率", "疲労", "資金", "筋質量"].map((s, i) => {
            const n = estimate.values[i];
            return (
              <div key={s}>
                <dt>{s}</dt>
                <dd
                  data-direction={
                    (i === 2 ? n > 0 : i === 3 ? n < 0 : false)
                      ? "cost"
                      : undefined
                  }
                >
                  {(Math.abs(n) < (i === 3 || i === 2 ? 0.5 : 0.005)
                    ? 0
                    : n
                  ).toLocaleString("ja-JP", {
                    signDisplay: "exceptZero",
                    maximumFractionDigits: i === 3 || i === 2 ? 0 : 2,
                  })}
                  <small>{["kg", "pt", "", "円", "kg"][i]}</small>
                </dd>
              </div>
            );
          })}
        </dl></>
      ) : (
        <small>
          {!plan
            ? "方針を選ぶと試算します"
            : !valid
              ? "実行条件を確認してください"
              : ready
                ? "試算を利用できません"
                : "試算中…"}
        </small>
      )}
    </section>
  );
}
export function Rivals({ run }: { run: ChallengeRun }) {
  const [selected, setSelected] = useState("");
  const meet = run.season ? targetEdition(run) : undefined;
  const field = meet ? contestField(run, meet.tier, meet) : run.rivals;
  const rival = field.find((x) => x.id === selected) ?? field[0];
  if (!rival) return null;
  const c = rival.career,
    p = run.career;
  const history = run.records.flatMap((x) => {
    const peer = x.show?.standings.find((s) => s.id === rival.id);
    return peer && x.show ? [{ n: x.number, peer, show: x.show }] : [];
  });
  const playerScore = scoreLocal(localPerson(p), !!run.origin),
    opponentScore = scoreLocal(localPerson(c), !!run.origin);
  return (
    <>
      <button className="rival-link" onClick={() => setSelected(rival.id)}>
        対戦候補 · {rival.name} ›
      </button>
      {selected && (
        <ModalSheet title="ライバル比較" onClose={() => setSelected("")}>
          <label>
            大会の対戦候補
            <select
              value={rival.id}
              onChange={(e) => setSelected(e.target.value)}
            >
              {field.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            {meet?.name} · 得意なスタイルは「{rival.style}」
          </p>
          <table className="rival-scores">
            <thead>
              <tr>
                <th>比較項目</th>
                <th>{p.athlete.name}</th>
                <th>{rival.name}</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["身長 cm", p.athlete.body.height, c.athlete.body.height],
                ["体重 kg", weight(p.athlete.body), weight(c.athlete.body)],
                [
                  "筋質量 kg",
                  muscleMass(p.athlete.body),
                  muscleMass(c.athlete.body),
                ],
                ["バランス", playerScore.balance, opponentScore.balance],
                ["仕上がり", playerScore.condition, opponentScore.condition],
                ["ポージング", playerScore.posing, opponentScore.posing],
              ].map(([label, l, r]) => (
                <tr key={label}>
                  <th>{label}</th>
                  <td>{Number(l).toFixed(1)}</td>
                  <td>{Number(r).toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            対戦候補は今の大会と決定済みの日程から選出。正式な対戦結果は当日の記録に残ります。
          </p>
          <p>
            初日からの筋質量変化{" "}
            {(muscleMass(c.athlete.body) - muscleMass(c.initial.body)).toFixed(
              2,
            )}{" "}
            kg
          </p>
          <h3>
            直接対決 · {history.filter((h) => h.show.rank < h.peer.rank).length}
            勝 {history.filter((h) => h.show.rank > h.peer.rank).length}敗
          </h3>
          {history.length ? (
            history.map((h) => (
              <p key={h.n}>
                決断{h.n} · 自分 {h.show.rank}位 ／ {rival.name} {h.peer.rank}位
              </p>
            ))
          ) : (
            <p>初対戦を待っています。</p>
          )}
        </ModalSheet>
      )}
    </>
  );
}
