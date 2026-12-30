import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
import {ANSWER_DIAGRAMS,diagramForQuestion} from '../src/reborn/answerDiagrams.ts';
const bank=JSON.parse(readFileSync('src/generated/questions.json','utf8'));
const bankIds=new Set(bank.map(q=>q.id));
test('curated diagram IDs are real, unique and only select a defined diagram; question bank remains 348',()=>{
 assert.equal(bankIds.size,348);
 assert.ok(ANSWER_DIAGRAMS.length>=25);
 const ids=ANSWER_DIAGRAMS.flatMap(d=>d.ids);
 assert.equal(ids.length,new Set(ids).size);
 assert.ok(ids.length>=120 && ids.length<bank.length);
 for(const d of ANSWER_DIAGRAMS){
  assert.match(d.source,/^https:\/\/docs\.aws\.amazon\.com\//);
  assert.ok(d.summary.length>40);
  for(const id of d.ids){assert.ok(bankIds.has(id),id);assert.equal(diagramForQuestion(id),d)}
 }
 const unmapped=bank.find(q=>!ids.includes(q.id));
 assert.equal(diagramForQuestion(unmapped.id),undefined);
 assert.equal(diagramForQuestion('unknown'),undefined);
});
test('diagram nodes/arrows stay inside responsive SVG viewboxes',()=>{
 for(const d of ANSWER_DIAGRAMS){
  assert.ok(d.height>=100&&d.height<=330,d.title);
  for(const n of d.nodes){
   assert.ok(n.x>=0&&n.y>=0&&n.x+n.w<=300&&n.y+n.h<=d.height,d.title);
   assert.ok(n.lines.length<=3 && n.h>=40 || n.lines.length===1,d.title);
   for(const line of n.lines){assert.ok(line.trim().length>0,d.title);}
  }
  for(const edge of d.links){
   assert.ok(edge.points.length>=4&&edge.points.length%2===0,d.title);
   for(let j=0;j<edge.points.length;j+=2)assert.ok(edge.points[j]>=0&&edge.points[j]<=300&&edge.points[j+1]>=0&&edge.points[j+1]<=d.height,d.title);
  }
  for(const label of d.labels){assert.ok(label.x>=0&&label.x<=300&&label.y>=0&&label.y<=d.height,d.title)}
 }
});
test('all concept figures SSR to accessible SVG; repeated instances have unique marker/ARIA IDs',async()=>{
 const server=await createServer({configFile:false,server:{middlewareMode:true},appType:'custom',logLevel:'error'});
 try{
  const {default:AnswerDiagram}=await server.ssrLoadModule('/src/reborn/AnswerDiagram.tsx');
  const create=(id)=>React.createElement(AnswerDiagram,{questionId:id,key:id});
  for(const d of ANSWER_DIAGRAMS){
   const html=renderToStaticMarkup(create(d.ids[0]));
   assert.match(html,/<figure class="rb-answer-diagram"/,d.title);
   assert.match(html,/<svg[^>]*viewBox="0 0 300 \d+"[^>]*role="img"[^>]*aria-labelledby=/,d.title);
   assert.ok(html.includes(d.title),d.title);
   assert.ok(html.includes(d.source),d.title);
   assert.match(html,/<title id="[^"]+">/);
   assert.match(html,/<desc id="[^"]+">/);
   assert.match(html,/<polyline/);
  }
  assert.equal(renderToStaticMarkup(create('unknown')),'');
  const first=ANSWER_DIAGRAMS[0].ids[0], second=ANSWER_DIAGRAMS[0].ids[1];
  const html=renderToStaticMarkup(React.createElement('div',null,create(first),create(second)));
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,10);assert.equal(ids.length,new Set(ids).size);
  for(const marker of html.matchAll(/marker-end="url\(#([^"]+)\)"/g))assert.ok(ids.includes(marker[1]));
 }finally{await server.close()}
});
test('public entry uses post-answer-only practice and finish review; exam/question/home do not render diagrams',()=>{
 const entry=readFileSync('src/entry.ts','utf8');
 assert.match(entry,/reborn\/index.tsx/);
 const app=readFileSync('src/reborn/RebornApp.tsx','utf8');
 const answer=app.indexOf("phase==='answer'&&!activeExam&&<div className=\"rb-feedback\"");
 const figure=app.indexOf('<AnswerDiagram questionId={current.id}/>');
 const finish=app.indexOf("screen==='finish'&&round&&");
 const wrong=app.indexOf('grades.filter(g=>!g.correct).map(g=>',finish);
 const review=app.indexOf('<AnswerDiagram questionId={q.id}/>',wrong);
 const insights=app.indexOf("screen==='insights'&&");
 assert.ok(answer>=0&&figure>answer&&figure<finish);
 assert.ok(finish>figure&&wrong>finish&&review>wrong&&review<insights);
 assert.equal((app.match(/<AnswerDiagram\b/g)||[]).length,2);
 assert.ok(app.includes("if(activeExam){advance();return}"));
 assert.ok(app.includes("setPhase('answer');setShowWhy(false);"));
 const css=readFileSync('src/reborn/studyFocus.css','utf8');
 assert.match(css,/\.rb-diagram-svg\{[^}]*width:100%;height:auto/);
 assert.match(css,/\.rb-answer-diagram\{[^}]*min-width:0/);
 assert.match(css,/\.rb-diagram-node\.rb-diagram-good rect\{fill:var\(--study-correct\)/);
});
