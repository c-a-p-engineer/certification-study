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
