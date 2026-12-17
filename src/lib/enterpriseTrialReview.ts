/** Ordered, deterministic v0.5.7 rules. Notes never enter the decision engine. */
export const GUIDE_VERSION = "v0.5.7";
export type Selections = [number, number, number, number];
export const fields = [
['1. Who keeps using the workflow?','I haven’t checked','One person','Several people on one team','People across multiple teams','Nobody has come back'],
['2. Has the buyer confirmed a useful outcome?','I’m unsure','Yes','No'],
['3. What’s holding up the rollout?','We haven’t confirmed it','The buyer confirmed a staffing gap','A different issue','The project is on hold'],
['4. Can someone on each side review a plan within 48–72 hours?','I’m unsure','Yes, both owners agreed','No']];
export function decide([u,v,b,o]: Selections): [string, string, string]{
if(!u)return ['Check product activity first','We don’t know how far usage has spread.','Compare recent use with the start of the trial by person and team. If you lack data, ask the champion to walk you through the last two uses.'];
if(b===3)return ['Find out what would reopen the project','The buyer has put it on hold.','Agree on a trigger and a date to reconnect before preparing a plan.'];
if(b===2)return ['Follow the blocker the buyer named','A rollout plan may solve the wrong problem.','Ask who can resolve the issue and what they need to decide.'];
if(u===4)return ['Find out why people stopped','Nobody returned to the workflow.','Walk through the last attempt with a trial user. Where did it stop being useful?'];
if(u===1)return ['Test the workflow with 2+ users.','You’ve seen one person use it repeatedly.','If the work is shared, ask your champion who else relies on it. See whether they can complete a real task together and repeat it. If one person normally does the work, check whether the team uses the result.'];
if(v!==1)return ['Check what improved','Shared usage alone doesn’t tell you what the buyer gained.','Ask the team to show one result they’d want to repeat.'];
if(!b)return ['Ask what’s holding them back','Your buyer hasn’t confirmed a staffing gap.','Ask what would need to happen for the next team to start.'];
if(o!==1)return ['Find someone who can review the plan','The team sees value, but review capacity is unclear.','Have your AE agree on a buyer contact, an internal lead and a workable review date.'];
return ['Build and share a custom rollout plan within 48–72 hours','The buyer sees value, staffing is the obstacle and both sides can review a plan.',(u===2?'Start with the active team. Choose one adjacent team for a small pilot.':'Ask the teams already using it which steps they can share across groups.')+' Have your AE and implementation lead outline who does what, hours needed from the buyer, support you can provide and a first milestone. Send it to the buyer and ask them to confirm an owner and start date. If neither is agreed, revisit the constraint before expanding.']}

/** Questions where a different single answer changes the recommendation. Derived from decide(); adds no rule. */
export function sensitiveFields(x: Selections): number[] {
  const title = decide(x)[0];
  return fields.map((_, i) => i).filter(i => fields[i].slice(1).some((_, v) => {
    const y = [...x] as Selections; y[i] = v;
    return decide(y)[0] !== title;
  }));
}
