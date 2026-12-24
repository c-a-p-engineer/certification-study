import type {StudyQuestion} from '../StudyQuestionIntro.tsx';
import {DOMAINS,isCorrect,validQuestion,type LearningMode,type LearningRound} from './planner.ts';

export const RESUME_KEY='cert-overdrive-study-resume-v1';
export type SavedAttempt={id:string;chosen:number[];correct:boolean;xp:number};
export type Resume={round:LearningRound;domain:string;seed:number;runId:string;index:number;phase:'question'|'answer';chosen:number[];attempts:SavedAttempt[]};
type StorageReader=Pick<Storage,'getItem'>;
type StorageWriter=Pick<Storage,'setItem'>;
const modes:readonly LearningMode[]=['daily','weak','domain','mix'];
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const picks=(v:unknown,q:StudyQuestion):v is number[]=>Array.isArray(v)&&v.length<=(q.answers?q.choices.length:1)&&new Set(v).size===v.length&&v.every(x=>Number.isSafeInteger(x)&&x>=0&&x<q.choices.length);
export function readResume(storage:StorageReader,bank:readonly StudyQuestion[],receipts:readonly string[]=[]):Resume|null{
 try{
  const raw=storage.getItem(RESUME_KEY);if(!raw||raw.length>20000)return null;
  const v:unknown=JSON.parse(raw);if(!record(v)||v.version!==1||!modes.includes(v.mode as LearningMode))return null;
  const mode=v.mode as LearningMode;
  const domain=typeof v.domain==='string'&&DOMAINS.some(d=>d===v.domain)?v.domain:DOMAINS[0];
  if(typeof v.runId!=='string'||!/^[\w-]{6,70}$/.test(v.runId)||typeof v.seed!=='number'||!Number.isSafeInteger(v.seed)||v.seed<0)return null;
  const runId=v.runId;
  if(!Array.isArray(v.questionIds)||!v.questionIds.length||v.questionIds.length>(mode==='domain'?10:5)||new Set(v.questionIds).size!==v.questionIds.length)return null;
  const index=v.index, phase=v.phase;
  if(typeof index!=='number'||!Number.isInteger(index)||index<0||index>=v.questionIds.length||(phase!=='question'&&phase!=='answer'))return null;
  const lookup=new Map(bank.map(q=>[q.id,q]));
  const questions=v.questionIds.map(id=>typeof id==='string'?lookup.get(id):undefined);
  if(!questions.every((q):q is StudyQuestion=>!!q&&validQuestion(q)&&(mode!=='domain'||q.domain===domain)))return null;
  if(!picks(v.chosen,questions[index])||!Array.isArray(v.attempts)||v.attempts.length!==index+(phase==='answer'?1:0))return null;
  const attempts:SavedAttempt[]=[];
  for(const [i,item] of v.attempts.entries()){
   const q=questions[i];
   if(!record(item)||item.id!==q.id||!picks(item.chosen,q)||!item.chosen.length||item.correct!==isCorrect(q,item.chosen)||typeof item.xp!=='number'||!Number.isSafeInteger(item.xp)||item.xp<0||item.xp>10000)return null;
   if(!receipts.includes(runId+':'+i+':'+q.id))return null;
   attempts.push({id:q.id,chosen:item.chosen,correct:item.correct as boolean,xp:item.xp});
  }
  // Reject stale cursor if an answer was committed but the navigation snapshot did not finish.
  if(phase==='question'&&receipts.includes(runId+':'+index+':'+questions[index].id))return null;
  const reasons:Record<string,string>={};
  const details=v.reasons;
  if(record(details))for(const q of questions){const hint=details[q.id];if(typeof hint==='string'&&hint.length<300)reasons[q.id]=hint;}
  return {round:{mode,questions,reasons},domain,seed:v.seed,runId,index,phase,chosen:v.chosen,attempts};
 }catch{return null}
}
export function writeResume(storage:StorageWriter,value:Resume){
 const {round,...rest}=value;
 if(round.mode==='exam')return;
 storage.setItem(RESUME_KEY,JSON.stringify({version:1,mode:round.mode,questionIds:round.questions.map(q=>q.id),reasons:round.reasons,...rest}));
}
