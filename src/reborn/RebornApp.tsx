import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,ChartNoAxesColumn,BookOpen,Check,ChevronRight,Clock3,Download,HelpCircle,Home,Menu,Moon,RotateCcw,ShieldCheck,Target,Sun,X} from 'lucide-react';
import bank from '../generated/questions.json';
import type {StudyQuestion} from '../StudyQuestionIntro.tsx';
import {TermsPanel} from '../StudyQuestionIntro.tsx';
import AnswerDiagram from './AnswerDiagram.tsx';
import {readReadingGuide,saveReadingGuide,splitReadingSentences} from '../readingGuide.ts';
import {readTextScale,saveTextScale,shiftTextScale,type TextScale} from '../readability.ts';
import {expandTerms} from '../glossary.ts';
import {applyStudyAttempt,makeAttemptRunId,normalizeAttemptReceipts,type AttemptProgress,type StudyAttempt} from '../studyAttempt.ts';
import {useProgressConflict} from '../useProgressConflict.ts';
import {PROGRESS_SAVE_KEY} from '../progressSync.ts';
import {RESTORE_JOURNAL_KEY,createBackup,parseBackup,restoreBackup,backupPreview,inspectRestoreJournal,recoverInterruptedRestore,validProgress} from '../backup.ts';
import {planDailyFive} from '../dailyFive.ts';
import {dueQuestionIds} from '../studyScheduler.ts';
import {buildDomainIntel} from '../reforgeRadar.ts';
import {readResume,writeResume,RESUME_KEY,type SavedAttempt} from './studyResume.ts';
import {correctIndices,isCorrect,planRound,sessionPercent,shuffled,DOMAINS,type SessionMode,type LearningRound} from './planner.ts';

type Progress=AttemptProgress;
type Screen='home'|'quiz'|'finish'|'insights'|'settings';
type Grade=SavedAttempt;
const QUESTIONS=bank as StudyQuestion[];
const EMPTY:Progress={xp:0,best:0,answered:0,correct:0,mistakes:[],domains:{},reviews:{}};
function readProgress():{value:Progress;blocked:boolean}{
 try{
  if(localStorage.getItem(RESTORE_JOURNAL_KEY)!==null)return {value:EMPTY,blocked:true};
  const raw=localStorage.getItem(PROGRESS_SAVE_KEY);
  if(raw===null)return {value:EMPTY,blocked:false};
  const parsed=JSON.parse(raw) as Partial<Progress>;
  const merged={...EMPTY,...parsed,reviews:parsed.reviews??{},domains:parsed.domains??{},mistakes:parsed.mistakes??[],attemptReceipts:normalizeAttemptReceipts(parsed.attemptReceipts)};
  if(!validProgress({...parsed,...merged}))return {value:EMPTY,blocked:true};
  return {value:merged as Progress,blocked:false};
 }catch{return {value:EMPTY,blocked:true}}
}
const fmt=(n:number)=>new Intl.NumberFormat('ja-JP').format(n);
const alpha=(n:number)=>String.fromCharCode(65+n);
function downloadBackup(){
 const json=JSON.stringify(createBackup(localStorage),null,2);
 const file=new Blob([json],{type:'application/json'});
 const url=URL.createObjectURL(file);
 const a=document.createElement('a');a.href=url;a.download='saa-study-backup-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function RebornApp(){
 const [{value:initial,blocked:initialBlocked}]=useState(readProgress);
 const [progress,setProgress]=useState<Progress>(initial);
 const {issue,readonlyRef,saveEmergency,whenSaved}=useProgressConflict(progress,initialBlocked);
 const [screen,setScreen]=useState<Screen>('home');
 const [resumeAvailable,setResumeAvailable]=useState(()=>!initialBlocked&&Boolean(typeof localStorage!=='undefined'&&readResume(localStorage,QUESTIONS,initial.attemptReceipts)));
 const [round,setRound]=useState<LearningRound|null>(null);
 const [index,setIndex]=useState(0);
 const [chosen,setChosen]=useState<number[]>([]);
 const [readingGuide,setReadingGuide]=useState(readReadingGuide);
 const [textScale,setTextScale]=useState<TextScale>(readTextScale);
 const [phase,setPhase]=useState<'question'|'answer'>('question');
 const [grades,setGrades]=useState<Grade[]>([]);
 const [sessionSeed,setSessionSeed]=useState(0);
 const [runId,setRunId]=useState(makeAttemptRunId);
 const [domain,setDomain]=useState<string>(DOMAINS[0]);
 const [error,setError]=useState('');
 const [showWhy,setShowWhy]=useState(false);
 const [restorePreview,setRestorePreview]=useState<ReturnType<typeof backupPreview>|null>(null);
 const [restoreError,setRestoreError]=useState('');
 const [restoreRaw,setRestoreRaw]=useState<string|null>(null);
 const [restoreJournal,setRestoreJournal]=useState(()=>{try{return inspectRestoreJournal(localStorage)}catch{return {state:'unavailable' as const,message:'保存領域を開けません'}}});
 const [timeLeft,setTimeLeft]=useState(130*60);
 const [menuOpen,setMenuOpen]=useState(false);
 const locked=useRef(false);
 const feedbackRef=useRef<HTMLDivElement|null>(null);
 const promptRef=useRef<HTMLHeadingElement|null>(null);
 const due=dueQuestionIds(progress.reviews??{},QUESTIONS.map(q=>q.id)).length;
 const daily=useMemo(()=>planDailyFive(QUESTIONS,progress.reviews,progress.mistakes,progress.answerHistory),[progress.reviews,progress.mistakes,progress.answerHistory]);
 const intel=useMemo(()=>buildDomainIntel(QUESTIONS,progress.answerHistory,progress.reviews,progress.mistakes),[progress.answerHistory,progress.reviews,progress.mistakes]);
 const current=round?.questions[index];
 const activeExam=round?.mode==='exam';
 const [studyTheme,setStudyTheme]=useState<'dark'|'light'>(()=>typeof document!=='undefined'&&document.documentElement.dataset.studyTheme==='light'?'light':'dark');
 function toggleStudyTheme(){
  const next=studyTheme==='dark'?'light':'dark';
  document.documentElement.dataset.studyTheme=next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',next==='light'?'#f3f3ed':'#10161a');
  try{localStorage.setItem('cert-overdrive-study-theme-v1',next)}catch{}
  setStudyTheme(next);
 }
 const answerOrder=useMemo(()=>current?shuffled(current.choices.map((_,i)=>i),sessionSeed+index*97+5):[],[current,sessionSeed,index]);
 const correctTotal=grades.filter(x=>x.correct).length;
 const canWrite=!initialBlocked&&!readonlyRef.current&&!issue;
 useEffect(()=>{
  if(screen!=='quiz'||phase!=='answer'||activeExam)return;
  const panel=feedbackRef.current;
  panel?.focus({preventScroll:true});
  if(panel){const top=panel.getBoundingClientRect().top;if(top<62||top>window.innerHeight-84)panel.scrollIntoView({block:'start',behavior:'auto'});}
 },[screen,phase,index,activeExam]);
 useEffect(()=>{
  if(screen!=='quiz'||phase!=='question'||!promptRef.current)return;
  const heading=promptRef.current, rect=heading.getBoundingClientRect();
  heading.focus({preventScroll:true});
  if(rect.top<60||rect.top>window.innerHeight-100)heading.scrollIntoView({block:'start',behavior:'auto'});
 },[screen,phase,index]);
 useEffect(()=>{
  if(screen!=='quiz'||!round||round.mode==='exam'||!canWrite)return;
  let stale=false;
  void whenSaved().then(()=>{
   if(stale||readonlyRef.current)return;
   try{
    writeResume(localStorage,{round,domain,seed:sessionSeed,runId,index,phase,chosen,attempts:grades});
    setResumeAvailable(true);
   }catch{ /* No effect on normal records or in-memory study. */ }
  });
  return()=>{stale=true};
 },[round,domain,sessionSeed,runId,index,phase,chosen,grades,canWrite]);
 useEffect(()=>{
  if(screen!=='quiz'||!activeExam)return;
  if(timeLeft<=0){setScreen('finish');return}
  const timer=window.setInterval(()=>setTimeLeft(Math.max(0,Math.ceil((examDeadline.current-Date.now())/1000))),1000);
  return()=>window.clearInterval(timer);
 },[screen,activeExam,timeLeft<=0]);
 const examDeadline=useRef(0);
 async function previewImport(file:File|undefined){
  setRestorePreview(null);setRestoreRaw(null);setRestoreError('');if(!file)return;
  try{if(file.size>8*1024*1024)throw new Error('ファイルが大きすぎます');const raw=await file.text();const data=parseBackup(raw);setRestorePreview(backupPreview(data));setRestoreRaw(raw)}catch(err){setRestoreError(err instanceof Error?err.message:'バックアップが不正です')}
 }
 function confirmImport(){
  if(!restoreRaw)return;
  if(!window.confirm('この端末の学習記録を、選択したバックアップの内容に置き換えます。現在のデータを先にエクスポートしましたか？'))return;
  try{restoreBackup(parseBackup(restoreRaw),localStorage);localStorage.removeItem(RESUME_KEY);window.location.reload()}catch(err){setRestoreError(err instanceof Error?err.message:'復元に失敗しました')}
 }
 function recoverRestore(){
  try{const recovered=recoverInterruptedRestore(localStorage);if(!recovered)throw new Error('復元ジャーナルが見つかりません');window.location.reload()}catch(err){setRestoreError(err instanceof Error?err.message:'復旧に失敗しました')}
 }
 function start(mode:SessionMode,selectedDomain?:string){
  if(!canWrite){setError('安全のため学習を開始できません。保存状態を確認してください。');return}
  if(screen==='home'&&resumeAvailable&&mode!=='exam'&&!window.confirm('中断中の演習を、新しい演習に置き換えますか？ これまでの回答記録は残ります。'))return;
  const seed=Date.now(),plan=planRound(QUESTIONS,{reviews:progress.reviews,mistakes:progress.mistakes,answerHistory:progress.answerHistory},mode,seed,selectedDomain);
  if(!plan.questions.length){setError('この条件で出題できる問題がありません。別のモードを選んでください。');return}
  setError('');setRound(plan);setSessionSeed(seed);setRunId(makeAttemptRunId());setIndex(0);setChosen([]);setGrades([]);
  setPhase('question');setShowWhy(false);locked.current=false;setTimeLeft(130*60);
  if(mode==='exam')examDeadline.current=Date.now()+130*60*1000;
  setScreen('quiz');setMenuOpen(false);
 }
 function selectAnswer(id:number){
  if(phase!=='question'||locked.current||!current||!canWrite)return;
  if(current.answers){
   setChosen(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  }else{
   // One tap = one answer. Do not read the still-stale React chosen state.
   commit([id]);
  }
 }
 function commit(answered:readonly number[]=chosen){
  if(!current||!round||!answered.length||phase!=='question'||locked.current||!canWrite)return;
  locked.current=true;
  const correct=isCorrect(current,answered);
  const event:StudyAttempt={attemptId:runId+':'+index+':'+current.id,questionId:current.id,domain:current.domain,correct,combo:0,difficulty:current.difficulty,mode:activeExam?'exam':'daily',boss:false,at:Date.now()};
  const preview=applyStudyAttempt(progress,event,'study');
  if(!preview.reward.credited){locked.current=false;setError('回答を保存できませんでした。他のタブとの競合を確認してください。');return}
  setProgress(p=>applyStudyAttempt(p,event,'study').progress);
  setGrades(prev=>[...prev,{id:current.id,chosen:[...answered],correct,xp:0}]);
  setError('');
  if(activeExam){advance();return}
  setPhase('answer');setShowWhy(false);
 }
 function advance(){
  if(!round)return;
  if(index+1>=round.questions.length){if(round.mode!=='exam'){try{localStorage.removeItem(RESUME_KEY)}catch{}setResumeAvailable(false)}setScreen('finish');return}
  setIndex(v=>v+1);setChosen([]);setPhase('question');setShowWhy(false);locked.current=false;
 }
 function reviewMistakes(){
  if(!round||!canWrite)return;
  if(activeExam&&resumeAvailable&&!window.confirm('中断中の演習を、模試の間違い直しに置き換えますか？ これまでの回答記録は残ります。'))return;
  const mistakes=new Set(grades.filter(g=>!g.correct).map(g=>g.id));
  const questions=round.questions.filter(q=>mistakes.has(q.id)).slice(0,5);
  if(!questions.length)return;
  setRound({mode:'weak',questions,reasons:{}});setSessionSeed(Date.now());setRunId(makeAttemptRunId());
  setIndex(0);setGrades([]);setChosen([]);setPhase('question');setShowWhy(false);
  locked.current=false;setError('');setScreen('quiz');
 }
 function resumeStudy(){
  if(!canWrite)return;
  let saved=null;
  try{saved=readResume(localStorage,QUESTIONS,progress.attemptReceipts)}catch{}
  if(!saved){setResumeAvailable(false);setError('前の演習を再開できません。保存済みの学習記録は残っています。');return}
  setRound(saved.round);setDomain(saved.domain);setSessionSeed(saved.seed);setRunId(saved.runId);setIndex(saved.index);
  setPhase(saved.phase);setChosen(saved.chosen);setGrades(saved.attempts);setShowWhy(false);
  locked.current=saved.phase==='answer';setError('');setMenuOpen(false);setScreen('quiz');
 }
 function leaveQuiz(){
  if(activeExam){if(!window.confirm('模擬試験の途中経過は再開できません。ホームに戻りますか？'))return;quit();return}
  if(!round||!canWrite){quit();return}
  void whenSaved().then(()=>{
   try{
    if(readonlyRef.current){setError('保存状態を確認するまで中断できません。');return}
    writeResume(localStorage,{round,domain,seed:sessionSeed,runId,index,phase,chosen,attempts:grades});
    setResumeAvailable(true);quit();
   }catch{setError('途中経過を保存できません。ブラウザの空き容量、または保存設定を確認してください。')}
  });
 }
 function quit(){setScreen('home');setRound(null);setError('');locked.current=false}
 function nav(next:Screen){setScreen(next);setMenuOpen(false);setError('')}
 function toggleReading(){setReadingGuide(value=>{saveReadingGuide(!value);return !value})}
 function resizeText(direction:-1|1){setTextScale(value=>{const next=shiftTextScale(value,direction);saveTextScale(next);return next})}
 const recallDueText=daily.eligibleDue>0?'復習する問題あり':'新しい問題からスタート';
 return <div className={'reborn rb-study-shell rb-reading-'+textScale}>
  <header className="rb-header">
   <button className="rb-logo" type="button" onClick={screen==='quiz'?leaveQuiz:quit} aria-label="ホームへ"><span className="rb-mark"><BookOpen size={20}/></span><span><strong>AWS SAA 学習</strong><small>Solutions Architect – Associate</small></span></button>
   <div className="rb-header-right"><button className="rb-theme-toggle" type="button" onClick={toggleStudyTheme} aria-label={studyTheme==='dark'?'ライトモードに切り替え':'ダークモードに切り替え'} title={studyTheme==='dark'?'ライトモードに切り替え':'ダークモードに切り替え'}>{studyTheme==='dark'?<Sun size={20}/>:<Moon size={20}/>}</button><button className="rb-icon rb-hamburger" type="button" onClick={()=>setMenuOpen(v=>!v)} aria-label="メニュー" aria-expanded={menuOpen}>{menuOpen?<X size={22}/>:<Menu size={22}/>}</button></div>
  </header>
  {menuOpen&&<nav className="rb-menu" aria-label="追加メニュー"><button onClick={screen==='quiz'?leaveQuiz:()=>nav('home')}>ホーム</button><button onClick={()=>nav('insights')} disabled={screen==='quiz'}>成長の記録</button><button onClick={()=>nav('settings')} disabled={screen==='quiz'}>設定・バックアップ</button></nav>}
  <main className="rb-main">
   {(initialBlocked||issue)&&<section className="rb-alert" role="alert"><h2>学習記録の保存を保護しています</h2><p>{issue?.message??'復旧中のデータ、または読み込めない保存データが検出されました。既存記録を上書きしません。'}</p><button onClick={saveEmergency}>確認用の緊急退避JSONを保存</button><button onClick={()=>nav('settings')}>復旧とバックアップを開く</button></section>}
   {error&&<p className="rb-error" role="alert">{error}</p>}
   {screen==='home'&&<div className="rb-page rb-study-home">
    <section className="rb-study-hero" aria-labelledby="study-title">
     <p className="rb-study-overline">SAA-C03 · {fmt(QUESTIONS.length)}問</p>
     <h1 id="study-title">AWS SAAを学ぶ</h1>
     <p>1問ずつ解いて、正解の理由を確認できます。</p>
     <button type="button" className="rb-start rb-study-main" disabled={!canWrite||(!resumeAvailable&&!daily.questions.length)} onClick={resumeAvailable?resumeStudy:()=>start('daily')}>{resumeAvailable?'続きから':'今日の5問を始める'}<ArrowRight size={18}/></button>
     <small>{resumeAvailable?'中断した通常演習に戻ります。':recallDueText}</small>
    </section>
    <section className="rb-study-modes" aria-label="他の学び方">
     <button className="rb-mode" disabled={!canWrite||progress.mistakes.length===0} onClick={()=>start('weak')}><span className="rb-mode-icon"><Target size={23}/></span><span><strong>苦手を復習する</strong><small>{progress.mistakes.length?fmt(progress.mistakes.length)+'問のうち最大5問':'間違えた問題がここに入ります'}</small></span><ChevronRight size={18}/></button>
     <details className="rb-study-details"><summary><BookOpen size={21}/><span>分野を選ぶ</span><ChevronRight size={18}/></summary><div className="rb-domain-block"><div className="rb-domains">{DOMAINS.map(d=><button key={d} className={domain===d?'is-active':''} aria-pressed={domain===d} onClick={()=>setDomain(d)}>{d}</button>)}</div><button className="rb-secondary" onClick={()=>start('domain',domain)} disabled={!canWrite}>この分野を10問解く <ArrowRight size={17}/></button></div></details>
     <button className="rb-mode" disabled={!canWrite} onClick={()=>start('mix')}><span className="rb-mode-icon"><BookOpen size={23}/></span><span><strong>ランダム演習</strong><small>4分野から5問</small></span><ChevronRight size={18}/></button>
     <button className="rb-mode" disabled={!canWrite} onClick={()=>start('exam')}><span className="rb-mode-icon"><Clock3 size={23}/></span><span><strong>65問の模擬試験</strong><small>130分 · 正誤と解説は試験のあと</small></span><ChevronRight size={18}/></button>
    </section>
    <section className="rb-summary" aria-label="現在の進捗"><div><span>解答した回数</span><strong>{fmt(progress.answered)}</strong></div><div><span>正答率（履歴）</span><strong>{progress.answered?sessionPercent(progress.correct,progress.answered)+'%':'—'}</strong></div><div><span>復習期限が来た問題</span><strong>{fmt(due)}<small>問</small></strong></div></section>
   </div>}
   {screen==='quiz'&&round&&current&&<div className="rb-quiz">
    <div className="rb-quiz-top"><button className="rb-back" type="button" onClick={leaveQuiz}><ArrowLeft size={18}/> {activeExam?'模試を終了':'中断してホームへ'}</button>{activeExam&&<span className="rb-clock"><Clock3 size={16}/> {Math.floor(timeLeft/60)}:{String(timeLeft%60).padStart(2,'0')}</span>}</div>
    <div className="rb-progress-head"><span>{activeExam?'模擬試験':round.mode==='daily'?'今日の5問':round.mode==='weak'?'苦手の復習':round.mode==='domain'?'分野別演習':'ランダム演習'}</span><div className="rb-study-counter"><strong>{index+1} / {round.questions.length}</strong></div></div>
    <div className="rb-track" role="progressbar" aria-label="進行度" aria-valuemin={0} aria-valuemax={round.questions.length} aria-valuenow={index+(phase==='answer'?1:0)}><span style={{width:(index+(phase==='answer'?1:0))/round.questions.length*100+'%'}}/></div>
    <article className="rb-question" key={current.id}>
     <div className="rb-question-meta"><span>{current.domain}</span><span>問題ID {current.id}</span></div>
     {phase==='question'?<>
     <div className="rb-reading-toolbar" role="group" aria-label="問題文を読みやすくする"><button type="button" className="rb-reading-toggle" aria-pressed={readingGuide} onClick={toggleReading}><BookOpen size={16}/> {readingGuide?'通常表示':'文ごとに読む'}</button><span className="rb-font-controls"><button type="button" aria-label="文字を小さくする" disabled={textScale==='compact'} onClick={()=>resizeText(-1)}>A−</button><button type="button" aria-label="文字を大きくする" disabled={textScale==='extra'} onClick={()=>resizeText(1)}>A＋</button></span></div>
     <h1 ref={promptRef} tabIndex={-1} className={readingGuide?'rb-sentence-mode':undefined}>{readingGuide?<span className="rb-reading-sentences">{splitReadingSentences(current.question).map((part,i)=><span key={i} className="rb-reading-sentence">{part}</span>)}</span>:current.question}</h1>
     <div className="rb-question-extra"><TermsPanel question={current} compact/></div>
     </>:<details className="rb-review-prompt"><summary>問題文を確認する</summary><p>{current.question}</p><div className="rb-question-extra"><TermsPanel question={current} compact/></div></details>}
     {phase==='question'&&<><p className="rb-answer-note">{current.answers?'複数選択：答えを選んでから確定してください。':activeExam?'答えをタップすると次の問題に進みます。':'答えをタップすると、すぐに正解と解説が出ます。'}</p><div className="rb-options" role="group" aria-label="解答の選択肢">{answerOrder.map((original,pos)=><button key={original} type="button" className={chosen.includes(original)?'selected':''} aria-pressed={chosen.includes(original)} onClick={()=>selectAnswer(original)} disabled={!canWrite}><span className="rb-letter">{alpha(pos)}</span><span className="rb-choice-text">{readingGuide?<span className="rb-choice-sentences">{splitReadingSentences(current.choices[original]).map((part,i)=><span key={i}>{part}</span>)}</span>:current.choices[original]}</span><span className="rb-select-sign">{chosen.includes(original)?<Check size={20}/>:<span/>}</span></button>)}</div>{current.answers&&<button className="rb-start rb-submit" disabled={!chosen.length||!canWrite} onClick={()=>commit()}>{activeExam?'選択した答えを確定して次へ':'選択した答えを確定する'} <ArrowRight size={18}/></button>}</>}
     {phase==='answer'&&!activeExam&&<div className="rb-feedback" ref={feedbackRef} role="status" tabIndex={-1}><div className={'rb-verdict '+(grades[grades.length-1]?.correct?'correct':'wrong')}><span>{grades[grades.length-1]?.correct?'正解':'復習が必要'}</span></div><section className="rb-answer-detail"><h2>正解はこちら</h2>{correctIndices(current).map(i=><div className="rb-correct-choice" key={i}><span>{alpha(answerOrder.indexOf(i))}</span><p>{current.choices[i]}</p></div>)}<h2>なぜこれが正解？</h2><p className={readingGuide?'rb-explanation-sentences':undefined}>{readingGuide?splitReadingSentences(expandTerms(current.explanation)).map((part,i)=><span key={i}>{part}</span>):expandTerms(current.explanation)}</p><AnswerDiagram questionId={current.id}/>{current.distractorReasons?.length===current.choices.length&&<div className="rb-comparison"><button className="rb-secondary" aria-expanded={showWhy} onClick={()=>setShowWhy(v=>!v)}>{showWhy?'比較を閉じる':'他の選択肢が違う理由を確認する'}</button>{showWhy&&answerOrder.map(i=><div key={i}><strong>{alpha(answerOrder.indexOf(i))}. {current.choices[i]}</strong><p>{expandTerms(current.distractorReasons![i])}</p></div>)}</div>}<a href={current.reference} target="_blank" rel="noopener noreferrer">AWS公式資料で確認する</a></section><button className="rb-start rb-submit" onClick={advance}>{index+1===round.questions.length?'結果を見る':'次の問題へ'} <ArrowRight size={20}/></button></div>}
    </article>
   </div>}
   {screen==='finish'&&round&&<div className="rb-finish"><h1>{activeExam?'模擬試験終了':'演習結果'}</h1><p>正解できた問題と、これから覚える問題が分かりました。</p><div className="rb-result-score"><strong>{correctTotal}<small> / {round.questions.length}</small></strong><span>正解 · {sessionPercent(correctTotal,round.questions.length)}%</span></div>{!activeExam&&<div className="rb-finish-stats"><span>復習したい問題 <strong>{grades.filter(g=>!g.correct).length}</strong></span></div>}<div className="rb-finish-review"><h2>復習のポイント</h2>{grades.filter(g=>!g.correct).length===0?<p>{grades.length===round.questions.length?'全問正解。翌日以降に思い出せるか確かめましょう。':grades.length?'回答した問題はすべて正解です。未回答 '+(round.questions.length-grades.length)+'問。':'未回答で終了しました。'}</p>:grades.filter(g=>!g.correct).map(g=>{const q=round.questions.find(x=>x.id===g.id)!;return <details key={g.id}><summary>{q.domain} · {q.id} <ChevronRight size={16}/></summary><p>{q.question}</p><p><strong>正解：</strong>{correctIndices(q).map(i=>q.choices[i]).join(' ／ ')}</p><p>{expandTerms(q.explanation)}</p><AnswerDiagram questionId={q.id}/><a href={q.reference} target="_blank" rel="noopener noreferrer">公式資料を見る</a></details>})}</div>{activeExam&&<p className="rb-disclaimer">非公式の練習試験です。正答率はAWS本試験の換算スコア・合格予測ではありません。新画面の模試途中経過は保存されません。</p>}<button className="rb-start" onClick={quit}>今日はここで終了 <Check size={20}/></button>{grades.some(g=>!g.correct)&&<button className="rb-secondary" onClick={reviewMistakes} disabled={!canWrite}>今回の間違いを解き直す（最大5問）</button>}<button className="rb-secondary" onClick={()=>start(round.mode,round.mode==='domain'?domain:undefined)}>別の問題にも挑戦</button></div>}
   {screen==='insights'&&<div className="rb-simple-page"><button className="rb-back" onClick={()=>nav('home')}><ArrowLeft size={18}/> ホームへ</button><div className="rb-section-heading"><h1>成長の記録</h1><p>保存済みの回答から、正解数と復習の目安を表示します。</p></div><div className="rb-summary rb-insights-total"><div><span>解答した回数</span><strong>{fmt(progress.answered)}</strong></div><div><span>正解した回数</span><strong>{fmt(progress.correct)}</strong></div><div><span>次の復習</span><strong>{fmt(due)}<small>問</small></strong></div></div><h2 className="rb-subtitle">4分野の状況</h2><div className="rb-intel">{intel.map(item=><div key={item.domain} className="rb-intel-item"><div><strong>{item.domain}</strong><small>{item.hasHistory?'履歴内で観測 '+item.observed+' / '+item.available+' 問':'回答ログ未観測'}</small></div><div className="rb-meter"><span style={{width:(item.available?item.observed/item.available*100:0)+'%'}}/></div><p>期限到来 {item.due}問 · 苦手 {item.weak}問 · 別日復習成功 {item.hasHistory?item.delayedRecall+'問':'未観測'}</p></div>)}</div><p className="rb-disclaimer">ログのない過去の学習を推測していません。定着や合格確率を示すものではありません。</p></div>}
   {screen==='settings'&&<div className="rb-simple-page"><button className="rb-back" onClick={()=>nav('home')}><ArrowLeft size={18}/> ホームへ</button><div className="rb-section-heading"><h1>設定とデータ</h1></div><section className="rb-setting-card"><h2>表示</h2><button className="rb-secondary" type="button" onClick={toggleStudyTheme}>{studyTheme==='dark'?'ライトモードに切り替え':'ダークモードに切り替え'}</button></section><section className="rb-setting-card"><h2>バックアップ</h2><p>学習記録はこの端末内にあります。定期的なJSON保存を推奨します。</p><button className="rb-secondary" onClick={downloadBackup}><Download size={19}/> データを保存する</button><div className="rb-restore"><label htmlFor="rb-backup-import">バックアップJSONを読み込む</label><input id="rb-backup-import" type="file" accept="application/json,.json" onChange={e=>{void previewImport(e.target.files?.[0])}}/>{restorePreview&&<div className="rb-restore-preview"><strong>復元内容を確認</strong><p>保存日：{restorePreview.date}<br/>解答：{restorePreview.answered}問 ／ 正解：{restorePreview.correct}問</p><button className="rb-secondary" type="button" onClick={confirmImport}>内容を確認して復元する</button></div>}{restoreJournal.state==='recoverable'&&<button className="rb-secondary" type="button" onClick={recoverRestore}>中断された復元を元に戻す</button>}{restoreJournal.state==='invalid'&&<p role="alert">復元記録が破損しています。上書きせずに記録の退避をしてください。</p>}{restoreError&&<p role="alert">{restoreError}</p>}</div></section><section className="rb-setting-card"><h2>AWS試験情報</h2><p>模擬試験はホームから開始できます。既存の保存済み学習記録は削除されません。</p><a href="https://docs.aws.amazon.com/ja_jp/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html" target="_blank" rel="noopener noreferrer">AWS公式SAA試験ガイド <ArrowRight size={16}/></a></section></div>}
  </main>
  {screen!=='quiz'&&<nav className="rb-bottom-nav" aria-label="メインナビ"><button className={screen==='home'?'active':''} aria-current={screen==='home'?'page':undefined} onClick={()=>nav('home')}><Home size={21}/><span>ホーム</span></button><button className={screen==='insights'?'active':''} aria-current={screen==='insights'?'page':undefined} onClick={()=>nav('insights')}><ChartNoAxesColumn size={21}/><span>成長</span></button><button className={screen==='settings'?'active':''} aria-current={screen==='settings'?'page':undefined} onClick={()=>nav('settings')}><ShieldCheck size={21}/><span>設定</span></button></nav>}
 </div>;
}
