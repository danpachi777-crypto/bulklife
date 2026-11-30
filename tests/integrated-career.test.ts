import test from "node:test";
import assert from "node:assert/strict";
import { adoptCalendar } from "../src/core/seasonCircuit";
import {
  newChallenge,
  confirmStrategy,
  runPeriodBatch,
  strategyCandidates,
  nextDecision,
  validateChallenge,
} from "../src/core/challenge";

test("a published training diary creates a later paid job; the fee posts once on completion", () => {
  let r = adoptCalendar(newChallenge("japan", 231, "diary-test"));
  let journal = 0;
  for (let n = 1; n <= 19; n++) {
    const choices = strategyCandidates(r);
    const p =
      choices.find((p) => p.id.endsWith("/journal")) ??
      choices.find((p) => p.id.endsWith("/shoot")) ??
      choices.find((p) => !p.contest)!;
    if (p.id.endsWith("/journal")) journal = n;
    r = confirmStrategy(r, p);
    while (r.job && r.job.end - r.career.athlete.day > 7)
      r = runPeriodBatch(r, 7).run;
    if (p.id.endsWith("/shoot")) {
      assert.ok(journal > 0 && journal < n);
      const other = structuredClone(r);
      other.job!.record.fact!.action = "private";
      const paid = runPeriodBatch(r, 7).run,
        unpaid = runPeriodBatch(other, 7).run;
      assert.equal(
        paid.career.athlete.life.money - unpaid.career.athlete.life.money,
        12000,
      );
      assert.equal(paid.records.at(-1)?.fact?.cause, journal);
      validateChallenge(paid);
      assert.equal(paid.job, null);
      return;
    }
    while (r.job) r = runPeriodBatch(r, 7).run;
    r = nextDecision(r);
  }
  assert.fail("expected a reply to the public diary");
});

test("finishing placement replaces employment terms only on acceptance", () => {
  let r = adoptCalendar(newChallenge("world", 231, "employment-test"));
  let applied = 0;
  for (let n = 1; n <= 35; n++) {
    const choices = strategyCandidates(r);
    const plan =
      choices.find((p) => p.id.endsWith("/applyPost")) ??
      choices.find((p) => p.id.endsWith("/takePost")) ??
      choices.find((p) => !p.contest)!;
    if (plan.id.endsWith("/applyPost")) applied = n;
    r = confirmStrategy(r, plan);
    while (r.job) r = runPeriodBatch(r).run;
    if (plan.id.endsWith("/takePost")) {
      assert.ok(applied > 0 && n > applied);
      assert.equal(r.records.at(-1)?.fact?.cause, applied);
      assert.equal(r.career.progress?.employmentBase.income, 220000);
      assert.equal(r.career.athlete.life.work, 35);
      validateChallenge(r);
      return;
    }
    r = r.status === "result" ? nextDecision(r) : r;
    if (r.status === "japanEnd") r = nextDecision(r);
  }
  assert.fail("expected an answer to the placement application");
});
