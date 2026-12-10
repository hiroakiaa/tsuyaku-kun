import assert from 'node:assert/strict';
import {nonSpeechReason} from '../web/speech-filter.js';
import {createBrowserRecognition} from '../web/caption-browser.js';
import {createServerRecognition} from '../web/caption-server.js';
const reactions=['ああ','あー','あ～','あっ','アア。','ほう','ほぉ','ホー！','お～','おー','オオ！','へえ','へぇ','ヘー','ああ、ああ'];
const replies=['はい','いいえ','ええ','うん','ん？','そうです','了解です','ああ、明日は休みです。','おお、ありがとうございます。','ほうが良いです','あほう','おーい','方法','青','法','あいうえお'];
for(const language of ['ja','ja-easy'])for(const text of reactions)assert.equal(nonSpeechReason({text},language),'nonverbal',text);
for(const text of replies)assert.equal(nonSpeechReason({text},'ja'),null,text);
assert.equal(nonSpeechReason({text:'ああ'},'en'),null);
let native;class Native{constructor(){native=this;}start(){}abort(){}}
const diagnostics=[],events=[],R=createBrowserRecognition({language:'ja',Native,onDiagnostic:r=>diagnostics.push(r)}),browser=new R();
browser.onresult=e=>events.push(e.results[e.resultIndex][0].transcript);browser.start();
function send(text,index){const row=[{transcript:text}];row.isFinal=true;native.onresult({resultIndex:index,results:{length:index+1,[index]:row}});}
reactions.forEach(send);send('はい',reactions.length);send('いいえ',reactions.length+1);browser.abort();
assert.equal(diagnostics.filter(d=>d.code==='filtered'&&d.filterReason==='nonverbal').length,reactions.length);
assert.ok(events.includes('はい'));assert.ok(events.includes('いいえ'));assert.ok(events.every(t=>!reactions.includes(t)));
for(const text of ['ああ','ほう','お～','はい']){
 const observed=[],delivered=[],Server=createServerRecognition({endpoint:'https://example.test/transcribe?language=ja',getStream:()=>null,getToken:async()=>'',Context:class{},Worklet:class{},onDiagnostic:r=>observed.push(r),fetcher:async()=>({ok:true,status:200,json:async()=>({text})})});
 const r=new Server();r.active=true;r.onresult=e=>delivered.push(e.results[e.resultIndex][0].transcript);r.queue.push({samples:new Int16Array(16000),at:Date.now()});await r.drain();r.abort();
 if(text==='はい')assert.ok(delivered.includes(text));else{assert.equal(delivered.length,0);assert.ok(observed.some(d=>d.filterReason==='nonverbal'));}
}
console.log('PASS standalone Japanese vocal reactions filtered on browser/server recognition; replies and sentences preserved');

const {createRealtimeRecognition}=await import('../web/realtime-recognition.js');
{const events=[],diagnostics=[],R=createRealtimeRecognition({candidates:['ja','en'],onDiagnostic:d=>diagnostics.push(d)}),r=new R();r.active=true;r.onresult=e=>events.push(e.results[e.resultIndex][0].transcript);for(const [id,text]of ['ああ','ほう','お～','はい','いいえ','ああ、明日は休みです。'].entries())r.emit({id,text,language:'ja'},{});assert.deepEqual(events,['はい','いいえ','ああ、明日は休みです。']);assert.equal(diagnostics.filter(d=>d.filterReason==='nonverbal').length,3);}
console.log('PASS streaming recognition uses the same reaction filter');
