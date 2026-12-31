import assert from 'node:assert/strict';
import {TranslationRoom} from '../server/worker.js';
import {boardMotion} from '../web/lesson-board-motion.js';

const baseline=new Uint8Array(96*54).fill(42);
const ink=baseline.slice();
ink.fill(210,200,340);
const moving=baseline.slice();
moving.fill(98,3000,4200);
const jitter=baseline.map(value=>value+14);
const detect=boardMotion();
assert.equal(detect(baseline,0),false);
assert.equal(detect(baseline,2500),true);
assert.equal(detect(jitter,12000),false);
assert.equal(detect(jitter,14600),false,'uniform light change');
assert.equal(detect(moving,15000),false);
assert.equal(detect(baseline,15600),false,'a person passes briefly');
assert.equal(detect(baseline,18300),false);
assert.equal(detect(ink,20000),false);
assert.equal(detect(ink,22500),true,'stable board addition');
assert.equal(detect(ink,40000),false,'identical stable frame');

function roomFixture(mode='lesson'){
  let alarm,now=Date.now();
  const entries=new Map([['room',{id:'fixture',mode,owner:'teacher',expires:now+600000,unit:'数学'}]]);
  const writes=[],jobs=[],sockets=[];
  const storage={
    get:async key=>structuredClone(entries.get(key)),
    put:async(key,value)=>{writes.push(key);entries.set(key,structuredClone(value));},
    list:async({prefix})=>new Map([...entries].filter(([key])=>key.startsWith(prefix))),
    getAlarm:async()=>alarm,setAlarm:async value=>{alarm=value;},
    deleteAll:async()=>entries.clear(),
  };
  const ctx={storage,getWebSockets:()=>sockets,waitUntil:task=>jobs.push(task)};
  const room=new TranslationRoom(ctx,{});
  const socket=(id,uid,role,language)=>{
    let state={id,uid,role,language,viewLanguage:language,expires:now+300000,window:now,count:0,name:uid};
    const messages=[];
    const ws={
      deserializeAttachment:()=>state,serializeAttachment:next=>{state=next;},
      send:data=>messages.push(JSON.parse(data)),close:()=>{state.left=true;},
    };
    sockets.push(ws);
    return {ws,messages,last:type=>messages.filter(message=>message.type===type).at(-1)};
  };
  const teacher=socket('teacher','teacher','teacher','ja');
  const en=socket('student1','student1','guest','en');
  return {
    entries,writes,socket,room,teacher,en,storage,
    get now(){return now;},advance(ms){now+=ms;},
    send:(source,data)=>room.webSocketMessage(source.ws,JSON.stringify(data)),
    async flush(){while(jobs.length)await Promise.all(jobs.splice(0));},
  };
}
const image=token=>'/9j/'+token.repeat(40000);
const capture=(image,num)=>({type:'board_capture',image,id:'00000000-0000-4000-8000-'+String(num).padStart(12,'0')});

{
  const {room,teacher,en,send,flush,entries,writes}=roomFixture();
  room.boardService=()=>{throw Error('OFF must not instantiate the board service');};
  await send(teacher,{type:'board_config',enabled:false});
  await send(en,{type:'board_config',enabled:true});
  await send(teacher,{type:'caption',id:'hello',text:'こんにちは。',final:true,kind:'text'});
  await flush();
  assert.equal(en.last('translation').status,'ready');
  assert.equal(entries.get('room').board,undefined);
  assert.ok(!writes.some(key=>key.startsWith('board')));
  assert.ok(!en.messages.some(message=>message.type.startsWith('board')));
  await send(teacher,{type:'end'});
  assert.deepEqual(en.last('ended'),{type:'ended'});
}
{
  const {room,teacher,entries,send}=roomFixture('interpreter');
  await send(teacher,{type:'board_config',enabled:true});
  assert.equal(entries.get('room').board,undefined);
  assert.equal(room.board,undefined);
}

{
  const f=roomFixture();
  const {room,teacher,en,send,entries,flush}=f;
  const second=f.socket('student2','student2','guest','en');
  const es=f.socket('student3','student3','guest','es');
  const service=room.boardService();
  service.now=()=>f.now;
  const ocr=[],generations=[];
  let cancelRead=false;
  service.recognize=async(frame,_,signal)=>{
    ocr.push(frame);
    if (cancelRead) return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
    return frame.image===image('A')?'2x + 3 = 11':'2x = 8 → x = 4';
  };
  service.compose=async input=>{
    generations.push(input);
    return {board:input.prior || input.language+' '+input.board,summary:input.speech?input.language+' '+input.speech:''};
  };
  const addCaption=(id,text)=>{
    const caption={id,at:f.now,final:true,text};
    entries.set('caption:'+id,caption);
  };
  const view=async (peer,id)=>{
    await send(peer,{type:'board_view',id,requestId:'request-'+id});
    return peer.last('board_detail');
  };
  addCaption('teacher_intro','はじめに方程式を説明します。');
  f.advance(1000);
  await send(teacher,{type:'board_config',enabled:true});
  assert.equal(en.last('board_state').teacher,'teacher');
  await send(en,capture(image('A'),1));
  assert.equal(ocr.length,0,'student cannot upload');
  await send(teacher,capture(image('A'),1));
  await flush();
  assert.equal((await view(en,'teacher_intro')).status,'before');
  f.advance(2000);
  addCaption('teacher_step','両辺から3を引きます。');
  addCaption('student1_private','生徒の発言は要約対象外。');
  const latest=await view(en,'teacher_step');
  assert.equal(latest.image,image('A'));
  assert.equal(latest.board,'English 2x + 3 = 11');
  assert.equal(latest.end,undefined);
  assert.equal(latest.summary,'');
  assert.equal((await view(second,'teacher_step')).board,latest.board);
  assert.match((await view(es,'teacher_step')).board,/Spanish/);
  assert.equal(generations.filter(job=>job.language==='English').length,1);
  assert.ok(en.messages.filter(item=>item.type==='board_detail').every(item=>!String(item.board).includes('Spanish')));
  f.advance(18000);
  await send(teacher,capture(image('A'),2));
  assert.equal(ocr.length,1,'same JPEG cannot be stored twice');
  await send(teacher,capture(image('B'),2));
  await flush();
  const old=await view(en,'teacher_step');
  assert.equal(old.image,image('A'));
  assert.match(old.summary,/English 両辺から3を引きます/);
  assert.ok(!old.summary.includes('生徒の発言'));
  f.advance(2000);
  addCaption('teacher_finish','両辺を2で割ると、xは4です。');
  assert.equal((await view(es,'teacher_finish')).image,image('B'));
  await send(teacher,{type:'end'});
  await flush();
  assert.equal(en.last('ended').board,true);
  assert.match((await view(es,'teacher_finish')).summary,/Spanish 両辺を2で割る/);
  assert.equal(generations.filter(job=>job.language==='English' && job.speech?.includes('両辺から')).length,1);
  entries.get('room').expires=0;
  await room.alarm();
  assert.equal(entries.size,0,'board data obeys room expiry');
}
{
  const f=roomFixture();
  const {room,teacher,en,send,entries,flush}=f;
  const service=room.boardService();
  service.now=()=>f.now;
  let started=false,aborted=false,generated=0;
  let ready;
  const ocrStarted=new Promise(resolve=>{ready=resolve;});
  service.recognize=async(_frame,_uid,signal)=>new Promise((_resolve,reject)=>{
    started=true;
    signal.addEventListener('abort',()=>{aborted=true;reject(signal.reason);},{once:true});
    ready();
  });
  service.compose=async()=>{generated++;return {board:'text'};};
  await send(teacher,{type:'board_config',enabled:true});
  await send(teacher,capture(image('A'),1));
  await ocrStarted;
  await send(teacher,{type:'board_config',enabled:false});
  await flush();
  assert.ok(started&&aborted);
  assert.equal(generated,0);
  assert.equal(en.last('board_state').enabled,false);
  assert.equal(entries.get('room').board.enabled,false);
  assert.ok(entries.get('board:'+capture(image('A'),1).id).paused);
}
{
  const f=roomFixture();
  const {room,teacher,en,send,entries,flush}=f;
  const service=room.boardService();
  service.now=()=>f.now;
  service.recognize=async()=>{throw Error('synthetic OCR failure');};
  service.compose=async()=>{throw Error('synthetic summary provider failure');};
  await send(teacher,{type:'board_config',enabled:true});
  await send(teacher,capture(image('A'),1));
  await flush();
  f.advance(500);
  entries.set('caption:teacher_failed',{id:'teacher_failed',at:f.now,final:true,text:'xは4です。'});
  await send(en,{type:'board_view',id:'teacher_failed',requestId:'failed'});
  assert.equal(en.last('board_detail').ocr,'failed');
  assert.equal(en.last('board_detail').image,image('A'));
  await send(teacher,{type:'end'});
  await flush();
  await send(en,{type:'board_view',id:'teacher_failed',requestId:'failed-summary'});
  assert.equal(en.last('board_detail').status,'failed');
}
console.log('PASS synthetic motion, OFF caption compatibility, owner-only upload, interval match, per-language reuse, end, OFF cancellation and room expiry');
