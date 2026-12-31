import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createUiFixture} from './browser-fixture.mjs';
import {TranslationRoom} from '../server/worker.js';

const fixture=await createUiFixture(),{origin,browser}=fixture;
const target=process.env.BOARD_SCREENSHOT_DIR;
if(target)await fs.mkdir(target,{recursive:true});
const screenshot=(page,name)=>target&&page.screenshot({path:path.join(target,name+'.png'),animations:'disabled'});
const meta={mode:'lesson',id:'1'.repeat(32),owner:'teacher',key:'a'.repeat(32),code:'1234',unit:'数学',expires:Date.now()+86400000};
const db=new Map([['room',meta]]),socketList=[],errors=[],requests=[],captionJobs=[];
const state={get:async key=>structuredClone(db.get(key)),put:async(key,value)=>db.set(key,structuredClone(value)),
  list:async({prefix})=>new Map([...db].filter(([key])=>key.startsWith(prefix))),getAlarm:async()=>null,setAlarm:async()=>{}};
const room=new TranslationRoom({storage:state,getWebSockets:()=>socketList,waitUntil:job=>captionJobs.push(job)},{});
const board=room.boardService();
let captures=0;
board.recognize=async()=>++captures===1?'2x + 3 = 11':'2x + 3 = 11\n2x = 8\nx = 4';
board.compose=async({language,board,speech,prior})=>({
  board:prior|| (language==='English'?'Equation\n':language==='Spanish'?'Ecuación\n':'方程式\n')+board,
  summary:speech ? (language==='English'?'Subtract 3 from both sides to get 2x = 8.':
    language==='Spanish'?'Resta 3 en ambos miembros para obtener 2x = 8.':'両辺から3を引くと、2x = 8 になります。') : '',
});
const userId='b'.repeat(32);
const teacherId='c'.repeat(32);
async function join(teacher,language,viewport) {
  const context=await browser.newContext({viewport});
  await fixture.setup(context);
  await context.addInitScript(({teacher,language})=>{
    localStorage.setItem('tsuyaku-display-language',language);
    window.mockCameraCalls=0;
    if(!teacher)return;
    window.boardStage=1;
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async({video})=>{
      assertVideo(video);
      window.mockCameraCalls++;
      const canvas=document.createElement('canvas');
      canvas.width=960;canvas.height=540;
      const ctx=canvas.getContext('2d');
      const draw=()=>{
        ctx.fillStyle='#b69365';ctx.fillRect(0,0,960,540);
        const bg=ctx.createLinearGradient(0,0,960,540);
        bg.addColorStop(0,'#304f42');bg.addColorStop(1,'#152d28');
        ctx.fillStyle=bg;ctx.fillRect(16,16,928,508);
        ctx.fillStyle='#f8eccf';ctx.font='bold 48px sans-serif';ctx.fillText('一次方程式',100,100);
        ctx.fillStyle='#b6e7ff';ctx.font='bold 80px monospace';ctx.fillText('2x + 3 = 11',100,244);
        if(window.boardStage>1){
          ctx.fillStyle='#fff0a9';ctx.fillText('2x = 8',100,355);
          ctx.fillStyle='#e7ffe8';ctx.fillText('x = 4',100,465);
        }
      };
      draw();
      const stream=canvas.captureStream(15),track=stream.getVideoTracks()[0];
      const timer=setInterval(()=>{if(track.readyState!=='live')clearInterval(timer);else draw();},60);
      window.mockCameraTrack=track;
      return stream;
      function assertVideo(value){if(!value)throw Error('Expected teacher video request');}
    },configurable:true});
  },{teacher,language});
  await context.routeWebSocket('**/rooms/*/socket',socket=>{
    let ws;
    socket.onMessage(async raw=>{
      try{
        const data=JSON.parse(String(raw));
        requests.push({teacher,type:data.type});
        if(data.type==='auth'){
          if(data.key!==meta.key)throw Error('Unexpected fixture room key');
          let a={id:teacher?teacherId:userId,uid:teacher?'teacher':userId,role:teacher?'teacher':'guest',
            name:teacher?'先生':'生徒',language,viewLanguage:language,expires:Date.now()+3600000,window:Date.now(),count:0};
          ws={deserializeAttachment:()=>a,serializeAttachment:value=>{a=value;},send:text=>socket.send(text),close(){}};
          socketList.push(ws);
          await room.readyParticipant(ws,await room.info());
        } else if(ws) await room.webSocketMessage(ws,raw);
      } catch(error){errors.push(error.message);}
    });
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  await page.goto(origin);
  await page.locator('#microphone:not([disabled])').waitFor();
  if(teacher)return page;
  await page.locator('#tab-lesson').click();
  await page.locator('#lesson-role-student').click();
  await page.locator('#lesson-language').selectOption(language);
  await page.locator('#lesson-code-input').fill('1234');
  await page.locator('#join-lesson').click();
  await page.locator('#lesson-room-code').filter({hasText:'1234'}).waitFor();
  return page;
}
async function speech(id,ja,en) {
  const sequence=[...db.keys()].filter(key=>key.startsWith('caption:')).length+1;
  const record={id:teacherId+'_'+id,at:Date.now(),sequence,source:'ja',speaker:'先生',text:ja,final:true,
    status:'ready',translations:{ja,en}};
  await state.put('caption:'+record.id,record);
  room.broadcast({type:'translation',...record});
}

try {
  const teacher=await join(true,'ja',{width:1030,height:780});
  await teacher.locator('#admin').click();
  await teacher.getByLabel('新しい管理者パスワード',{exact:true}).fill('test-only-board');
  await teacher.getByLabel('もう一度入力',{exact:true}).fill('test-only-board');
  await teacher.locator('#modal-body button[type=submit]').click();
  await teacher.locator('.admin-tabs button').filter({hasText:'設定'}).click();
  await teacher.locator('#modal details summary').getByText('授業モード',{exact:true}).click();
  const toggle=teacher.getByRole('checkbox',{name:'黒板撮影and要約'});
  assert.equal(await toggle.isChecked(),false);
  await screenshot(teacher,'01-admin-off');
  await teacher.locator('#modal-close').click();
  await teacher.locator('#tab-lesson').click();
  await teacher.locator('#lesson-role-teacher').click();
  await teacher.locator('#lesson-room-code').filter({hasText:'1234'}).waitFor();
  const student=await join(false,'en',{width:430,height:870});
  await speech('off','今日は一次方程式を解きます。','Today we will solve a linear equation.');
  await student.getByText('Today we will solve a linear equation.',{exact:true}).waitFor();
  assert.equal(await student.locator('.lesson-board-open').count(),0);
  assert.equal(await teacher.evaluate(()=>mockCameraCalls),0);
  assert.ok(!requests.some(request=>request.type.startsWith('board_')));
  assert.ok(!(await room.info()).board);
  await screenshot(student,'02-student-off');

  await teacher.locator('#admin').click();
  await teacher.locator('.admin-tabs button').filter({hasText:'設定'}).click();
  await teacher.locator('#modal details summary').getByText('授業モード',{exact:true}).click();
  await toggle.check();
  await teacher.locator('#modal-close').click();
  await teacher.getByRole('button',{name:'黒板カメラを開始'}).click();
  await teacher.getByText('黒板の画像を送信しました。',{exact:true}).waitFor();
  await speech('first','両辺から3を引きます。','Subtract 3 from both sides.');
  await student.locator('.lesson-board-open').last().click();
  await student.locator('.lesson-board-detail').getByText(/次の撮影または授業終了時/).waitFor();
  await student.locator('.lesson-board-detail').getByText(/Equation/).waitFor();
  await screenshot(student,'03-student-latest');
  await student.locator('#modal-close').click();
  await screenshot(teacher,'04-teacher-camera');

  await teacher.evaluate(()=>{window.boardStage=2;});
  await new Promise((resolve,reject)=>{
    const started=Date.now();
    const timer=setInterval(()=>{
      if(captures>=2||Date.now()-started>24000){
        clearInterval(timer);
        captures>=2?resolve():reject(Error('Second capture did not occur'));
      }
    },100);
  });
  await speech('second','両辺を2で割ると、xは4です。','Divide both sides by 2. The solution is x = 4.');
  await student.locator('.caption').filter({hasText:'Subtract 3 from both sides.'}).getByRole('button',{name:'黒板と区間要約'}).click();
  await student.getByText('Subtract 3 from both sides to get 2x = 8.',{exact:true}).waitFor();
  assert.ok(await student.locator('.lesson-board-detail img').evaluate(image=>image.complete&&image.naturalWidth>0));
  await screenshot(student,'05-student-historical');
  const viewport=student.locator('.lesson-board-image-viewport');
  const zoom=student.locator('.lesson-board-image-controls output');
  const zoomIn=student.getByRole('button',{name:'黒板画像を拡大',exact:true});
  await zoomIn.click();
  await zoomIn.click();
  assert.match(await zoom.innerText(),/^182%$/);
  const center=await viewport.boundingBox();
  await student.mouse.move(center.x+center.width/2,center.y+center.height/2);
  await student.mouse.down();
  await student.mouse.move(center.x+center.width/2-65,center.y+center.height/2-28,{steps:6});
  await student.mouse.up();
  const before=await viewport.evaluate(node=>({left:node.scrollLeft,top:node.scrollTop}));
  assert.ok(before.left>0 && before.top>0);
  room.broadcast({type:'board_update'});
  await student.waitForTimeout(700);
  assert.equal(await zoom.innerText(),'182%');
  assert.deepEqual(await viewport.evaluate(node=>({left:node.scrollLeft,top:node.scrollTop})),before);
  await screenshot(student,'06-student-zoom');
  await student.getByRole('button',{name:'黒板画像を全体表示に戻す',exact:true}).click();
  assert.equal(await zoom.innerText(),'100%');
  const session=await student.context().newCDPSession(student);
  const x=Math.round(center.x+center.width/2),y=Math.round(center.y+center.height/2);
  const touch=(type,distance)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:distance?[{x:x-distance,y,id:1},{x:x+distance,y,id:2}]:[]});
  await touch('touchStart',35);
  for(const distance of [42,50,60,72])await touch('touchMove',distance);
  await touch('touchEnd',0);
  assert.ok(Number.parseInt(await zoom.innerText(),10)>=175,'Two-finger gesture zooms the preview');
  await student.getByRole('button',{name:'黒板画像を縮小',exact:true}).click();
  assert.ok(Number.parseInt(await zoom.innerText(),10)<175);
  await student.getByRole('button',{name:'黒板画像を全体表示に戻す',exact:true}).click();
  assert.equal(await zoom.innerText(),'100%');
  await student.locator('#modal-close').click();
  await teacher.locator('#lesson-role-back').click();
  await teacher.locator('#modal-body').getByRole('button',{name:/授業をおわる/}).click();
  await student.getByText(/授業が終了しました。発言から黒板/).waitFor();
  await student.locator('.lesson-board-open').last().click();
  await student.locator('.lesson-board-detail').getByText(/x = 4/).waitFor();
  await screenshot(student,'07-student-ended');
  assert.equal(await teacher.evaluate(()=>mockCameraTrack.readyState),'ended');
  assert.ok(!requests.some(request=>!request.teacher&&request.type==='board_capture'));
  assert.deepEqual(errors,[]);
  console.log('PASS real admin/lesson UI and room service with synthetic camera, OCR/AI and transport');
} finally {
  await browser.close();
}
