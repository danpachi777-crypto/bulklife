import { confirmStrategy, runPeriodBatch, periodDays } from "../core/challenge";
import type { ChallengeRun, Strategy } from "../core/challengeTypes";
import { weight, fatPercent, muscleMass } from "../core/model";

self.onmessage = ({
  data,
}: {
  data: { run: ChallengeRun; plan: Strategy };
}) => {
  try {
    const a = data.run.career.athlete;
    const days = Math.min(7, periodDays(data.run));
    const result = runPeriodBatch(confirmStrategy(data.run, data.plan), days)
      .run.career.athlete;
    self.postMessage({
      days,
      values: [
        weight(result.body) - weight(a.body),
        fatPercent(result.body) - fatPercent(a.body),
        (result.systemicFatigue - a.systemicFatigue) * 100,
        result.life.money - a.life.money,
        muscleMass(result.body) - muscleMass(a.body),
      ],
    });
  } catch {
    self.postMessage({ error: true });
  }
};
