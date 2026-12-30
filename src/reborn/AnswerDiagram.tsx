import React,{useId} from 'react';
import {diagramForQuestion} from './answerDiagrams.ts';

export default function AnswerDiagram({questionId}:{questionId:string}){
 const diagram=diagramForQuestion(questionId);
 const prefix=useId();
 if(!diagram)return null;
 const markerId=(tone:string)=>prefix+'-'+tone;
 const nodeClass=(tone:string)=>'rb-diagram-node rb-diagram-'+tone;
 return <figure className="rb-answer-diagram" data-diagram={questionId}>
  <figcaption><span>図で理解する</span><strong>{diagram.title}</strong></figcaption>
  <svg className="rb-diagram-svg" viewBox={'0 0 300 '+diagram.height} role="img" aria-labelledby={prefix+'-title '+prefix+'-desc'} xmlns="http://www.w3.org/2000/svg">
   <title id={prefix+'-title'}>{diagram.title}</title>
   <desc id={prefix+'-desc'}>{diagram.summary}</desc>
   <defs>{(['neutral','good','warn'] as const).map(tone=><marker key={tone} id={markerId(tone)} markerWidth="5" markerHeight="5" refX="4.5" refY="2.5" orient="auto" markerUnits="strokeWidth"><path d="M0 0L5 2.5L0 5Z" className={'rb-diagram-arrow rb-diagram-'+tone}/></marker>)}</defs>
   {diagram.links.map((edge,i)=><polyline key={i} points={Array.from({length:edge.points.length/2},(_,j)=>edge.points.slice(j*2,j*2+2).join(',')).join(' ')} className={'rb-diagram-link rb-diagram-'+edge.tone} fill="none" markerEnd={'url(#'+markerId(edge.tone)+')'} strokeDasharray={edge.dash?'5 4':undefined}/>)}
   {diagram.nodes.map((node,i)=><g key={i} className={nodeClass(node.tone)}>
    <rect x={node.x} y={node.y} width={node.w} height={node.h} rx="8"/>
    <text x={node.x+node.w/2} y={node.y+node.h/2} textAnchor="middle" dominantBaseline="central" className={node.w<150?'rb-diagram-small':'rb-diagram-large'}>
     {node.lines.map((line,j)=><tspan key={j} x={node.x+node.w/2} dy={j===0?-(node.lines.length-1)*9:18}>{line}</tspan>)}
    </text>
   </g>)}
   {diagram.labels.map((label,i)=><text className={'rb-diagram-label rb-diagram-'+label.tone} x={label.x} y={label.y} textAnchor="middle" key={i}>{label.text}</text>)}
  </svg>
  <p className="rb-diagram-note">{diagram.summary}</p>
  <a href={diagram.source} target="_blank" rel="noopener noreferrer">図の参考：AWS公式資料</a>
 </figure>;
}
