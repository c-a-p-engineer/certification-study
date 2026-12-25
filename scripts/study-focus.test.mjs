import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {RESUME_KEY,readResume,writeResume} from '../src/reborn/studyResume.ts';

const mk=(id,answer,answers)=>({id,domain:'セキュリティ',question:id,choices:['A','B','C','D','E'],answer,answers,explanation:'解説'});
const bank=[mk('saa-001',2),mk('saa-002',undefined,[1,3])];
const runId='test-run-id';
const answer0=runId+':0:'+bank[0].id;
const answer1=runId+':1:'+bank[1].id;
const base={round:{mode:'daily',questions:bank,reasons:{'saa-001':'復習'}},domain:'セキュリティ',seed:12345,runId,index:0,phase:'question',chosen:[],attempts:[]};
const first={id:bank[0].id,chosen:[2],correct:true,xp:120};
function memory(){
 const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,val)=>{map.set(key,val)}};
}
test('practice can resume on the same question and preserve original IDs, choices, seed and accepted answers',()=>{
 const store=memory(),save={...base,index:1,chosen:[3],attempts:[first]};
 writeResume(store,save);
 assert.deepEqual(readResume(store,bank,[answer0]),save);
 assert.equal(readResume(store,bank,[]),null);
 assert.equal(readResume(store,bank,[answer0,answer1]),null,'committed answer against stale cursor must not be offered again');
 assert.equal(readResume(store,bank.slice(0,1),[answer0]),null,'a question removed from a newer bank invalidates only the resume');
});
test('a saved feedback screen restores the graded answer without replaying grading',()=>{
 const store=memory(),save={...base,phase:'answer',attempts:[first]};
 writeResume(store,save);
 assert.deepEqual(readResume(store,bank,[answer0]),save);
 assert.equal(readResume(store,bank,[]),null);
 const invalid={...save,attempts:[{...first,correct:false}]};
 writeResume(store,invalid);assert.equal(readResume(store,bank,[answer0]),null);
});
test('exams never write a practice resume; corrupt optional record does not touch progress',()=>{
 const store=memory();store.setItem('history','untouched');store.setItem(RESUME_KEY,'nonsense');
 writeResume(store,{...base,round:{...base.round,mode:'exam'}});
 assert.equal(store.getItem(RESUME_KEY),'nonsense');
 assert.equal(readResume(store,bank,[answer0]),null);
 assert.equal(store.getItem('history'),'untouched');
});
test('the source and build no longer use Three.js, model files, loaders or vendor tasks',()=>{
 const pkg=JSON.parse(readFileSync('package.json','utf8'));
 assert.ok(!pkg.dependencies.three);
 assert.ok(!pkg.devDependencies['@types/three']);
 assert.doesNotMatch(pkg.scripts.build,/vendor:3d|test:[^ ]*3d/);
 assert.doesNotMatch(readFileSync('index.html','utf8'),/3D|WebGL/);
 const files=readdirSync('src',{recursive:true}).filter(p=>/\.(?:ts|tsx)$/.test(p));
 for(const f of files)assert.doesNotMatch(readFileSync('src/'+f,'utf8'),/WebGLRenderer|GLTFLoader|from ['"]three|\.glb\b/,f);
});

test('learning-only attempts preserve historical RPG fields without awarding anything',async()=>{
 const {applyStudyAttempt}=await import('../src/studyAttempt.ts');
 const legacy={xp:950,best:12,enemyCampaign:{marker:'past campaign'},retrievalRewards:{marker:'past reward'},dailyContracts:{marker:'past contract'},equippedRelic:'past relic'};
 const base={answered:0,correct:0,mistakes:[],domains:{},reviews:{},...legacy};
 const event={attemptId:'focused-run-1',questionId:'saa-001',domain:'セキュリティ',correct:true,combo:50,boss:true,mode:'daily',at:1767033000000};
 const a=applyStudyAttempt(base,event,'study');
 assert.ok(a.reward.credited);
 assert.equal(a.reward.totalXp,0);
 assert.equal(a.reward.campaign,null);
 for(const [key,value] of Object.entries(legacy))assert.deepEqual(a.progress[key],value,key);
 assert.equal(a.progress.answered,1);
 assert.equal(a.progress.correct,1);
 assert.equal(a.progress.answerHistory.length,1);
 assert.ok(a.progress.reviews['saa-001']);
 assert.equal(applyStudyAttempt(a.progress,event,'study').reward.credited,false);
 assert.equal(applyStudyAttempt(a.progress,{...event,attemptId:'focused-exam-1',mode:'exam'},'study').progress.answered,1);
});

test('study home overrides the legacy desktop split and reserves a flexible text column beside icons',()=>{
 const css=readFileSync('src/reborn/studyFocus.css','utf8');
 assert.match(css,/\.rb-page\.rb-study-home\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.rb-study-modes\s+\.rb-mode\{[^}]*grid-template-columns:auto minmax\(0,1fr\) auto/);
 assert.match(css,/@media\(max-width:540px\)\{\.rb-study-modes\{grid-template-columns:1fr\}/);
});
