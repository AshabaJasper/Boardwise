// Run the supplied engine over UCI, without a development server or global installation.
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const exe = fileURLToPath(new URL('../engine/stockfish-19-lite-single.js',import.meta.url));
const engine = spawn(process.execPath,[exe],{stdio:['pipe','pipe','inherit'],windowsHide:true});
const lines = createInterface({input:engine.stdout});
const timeout = setTimeout(()=>{console.error('Engine timeout');engine.kill();process.exitCode=1},30000);
const send = command=>engine.stdin.write(command+'\n');
let ok=false;
engine.once('exit',()=>{clearTimeout(timeout);if(!ok)process.exitCode=1});
send('uci');
for await (const line of lines) {
  if(line.startsWith('id name'))console.log(line);
  if(line==='uciok') send('isready');
  if(line==='readyok') {
    send('position fen k3Q2K/pp6/N2r4/5n2/8/8/b4PPb/7r b - - 0 1');
    send('go depth 8');
  }
  if(line.startsWith('bestmove ')){
    assert.equal(line.split(' ')[1],'d6d8');
    ok=true;console.log('Engine OK. Black blocks the queen with Rd8.');
    send('quit');engine.stdin.end();break;
  }
}
