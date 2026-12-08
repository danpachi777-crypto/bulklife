import { confirmStrategy, runPeriodBatch, periodDays, inspectStrategy } from "../core/challenge";
import type { ChallengeRun, Strategy } from "../core/challengeTypes";
import { weight, fatPercent, muscleMass } from "../core/model";
import { nutritionPlan } from "../core/nutrition";
import { pendingEdition,targetEdition } from "../core/seasonCircuit";

function week(run:ChallengeRun, plan:Strategy, days:number) {
  let next=confirmStrategy(run,plan);
  const batch=runPeriodBatch(next,days);
  next=batch.run;
  const stats=(next.job?.record ?? next.records.at(-1)!).stats;
  return {athlete:next.career.athlete, days:stats.trainingDays, minutes:Math.round(stats.minutes),
    reasons:stats.foodDays, short:stats.shortDays, food:Math.round(stats.food/days),
    prep:Math.round(nutritionPlan(next.career).prep*60), missed:stats.missedTimeDays??0};
}
export interface ForecastOption {label:string; patch:Partial<Strategy>; days:number; minutes:number; food:number; prep:number; short:number; income:number}
self.onmessage = ({data}:{data:{run:ChallengeRun;plan:Strategy}}) => {
  try {
    const {run,plan}=data, period=periodDays(run), days=Math.min(7,period);
    const a=run.career.athlete, base=week(run,plan,days), b=base.athlete;
    const options:ForecastOption[]=[];
    function compare(label:string,patch:Partial<Strategy>,kind:"food"|"time"){
      const changed={...plan,...patch};
      if(inspectStrategy(run,changed).errors.length)return;
      const v=week(run,changed,days);
      if(kind==="food"? v.short>=base.short : v.days<=base.days && !patch.workRatio)return;
      options.push({label,patch,days:v.days,minutes:v.minutes,food:v.food,prep:v.prep,short:v.short,income:v.athlete.life.money-b.life.money});
    }
    if(plan.autoTraining && base.days===0) {
      compare("土曜に移す",{weekdays:[5]},"time");
      if(!options.length)compare("日曜に移す",{weekdays:[6]},"time");
    }
    const meet=run.season?targetEdition(run):undefined;
    if(plan.workRatio>.65 && meet && (pendingEdition(run)||a.life.money>=meet.fee+meet.travel))
      compare("勤務を減らす",{workRatio:Math.max(.5,Math.round((plan.workRatio-.2)*100)/100)},"time");
    if(base.short) {
      compare("自炊中心で組み直す",{foodStyle:"budget",autoFood:true},"food");
      compare("食費上限を上げて自炊する",{foodStyle:"budget",budget:Math.min(2500,Math.max(1600,plan.budget+400)),autoFood:true},"food");
      if(!options.some(x=>x.patch.autoFood))compare("調理時間を短くする",{foodStyle:"quick",budget:Math.min(2500,Math.max(plan.budget,1800)),autoFood:true},"food");
    }
    self.postMessage({days,period,training:base.days,minutes:base.minutes,food:base.food,prep:base.prep,short:base.short,reasons:base.reasons,missed:base.missed,options,
      values:[weight(b.body)-weight(a.body),fatPercent(b.body)-fatPercent(a.body),(b.systemicFatigue-a.systemicFatigue)*100,b.life.money-a.life.money,muscleMass(b.body)-muscleMass(a.body)]});
  } catch { self.postMessage({error:true}); }
};
