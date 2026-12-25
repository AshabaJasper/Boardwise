// Run locally with Node.js after installing the locked dependencies.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {explain,scan,illegal} from '../tutor.js';
const read = name=>JSON.parse(fs.readFileSync(new URL('../content/'+name+'.json',import.meta.url),'utf8'));
const chapters=read('lessons'), drills=read('puzzles'), study=read('kh7');
const play=(board,u)=>{
  assert.match(u,/^[a-h][1-8][a-h][1-8][qrbn]?$/);
  const m=board.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
  assert.equal(m.lan,u);
  return m.san;
};
let steps=0, learner=0, plies=0;
const lessons=chapters.flatMap(c=>c.lessons);
assert.equal(new Set(lessons.map(x=>x.fen+" "+x.steps.map(s=>s.move).join(" "))).size,lessons.length);
assert.equal(new Set(lessons.map(x=>x.id)).size,lessons.length);
for(const l of lessons){
 const b=new Chess(l.fen);assert(l.steps.length&&l.intro&&l.title&&l.takeaway);
 for(const [i,s] of l.steps.entries()){
   assert(!b.isGameOver(),l.title+' is already over at '+i);
   assert(s.why);
   if(!s.auto){learner++;assert(s.prompt&&s.hint)}
   if(s.any) for(const u of s.any){assert.equal(i,l.steps.length-1);play(new Chess(b.fen()),u)}
   play(b,s.move);steps++;
 }
}
assert.equal(drills.length,1200);
assert.equal(new Set(drills.map(x=>x.id)).size,drills.length);
assert.equal(new Set(drills.map(x=>x.fen)).size,drills.length);
for(const d of drills){
 assert.equal(d.moves.length%2,1);
 const b=new Chess(d.fen);
 for(const u of d.moves){assert(!b.isGameOver(),d.id);play(b,u);plies++}
 if(d.themes.includes('mate'))assert(b.isCheckmate(),d.id);
}
assert.equal(new Chess(study.fen).moves().join(' '),'Rd8');
for(const x of study.branches){
 const b=new Chess(study.fen);
 for(let i=0;i<x.moves.length;i++)assert.equal(play(b,x.moves[i]),x.san[i]);
 assert(b.isCheckmate());
}
assert.equal(scan(study.fen).length,3);
assert(explain(study.fen,'d6d8').length>10);
assert(illegal(lessons[0].fen,'d4','e5').length>10);
console.log({chapters:chapters.length,lessons:lessons.length,steps,learner,puzzles:drills.length,plies,tenMoveDrills:drills.filter(d=>d.moves.length===19).length,checkmates:study.branches.length});
