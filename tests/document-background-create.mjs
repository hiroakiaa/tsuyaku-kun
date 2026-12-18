import assert from 'node:assert/strict';import {documents,documentStorage} from '../server/documents.js';
let alarm=null;
const rows=new Map(),storage={getAlarm:async()=>alarm,setAlarm:async value=>{alarm=value;},get:async key=>Array.isArray(key)?new Map(key.map(k=>[k,rows.get(k)])):rows.get(key),put:async(key,value)=>typeof key==='object'?Object.entries(key).forEach(([k,v])=>rows.set(k,v)):rows.set(key,value),delete:async key=>Array.isArray(key)?key.forEach(k=>rows.delete(k)):rows.delete(key),list:async({prefix})=>new Map([...rows].filter(([k])=>k.startsWith(prefix))),transaction:async fn=>fn(storage)};
const pages=['The entry fee is 1200 yen.', 'A'.repeat(1900)+' The library opens on May 13. '+'B'.repeat(1900),'Rain changes the meeting room.'];
const savedFetch=globalThis.fetch;let release,started,calls=0,answerCalls=0;const gate=new Promise(r=>release=r),seen=new Promise(r=>started=r),jobs=[];
const env={OPENAI_DOCUMENT_QA_KEY:'test',backgroundBudgetCleanup:job=>jobs.push(job),ROOMS:{idFromName:name=>name,get:name=>({fetch:async(url,options)=>name.startsWith('document:')?documentStorage(new Request(url,options),storage,env):Response.json({ok:true})})}};
globalThis.fetch=async(_url,{body})=>{const payload=JSON.parse(body);
const {資料:sent,質問:question}=JSON.parse(payload.messages.at(-1).content);
if(question){
 answerCalls++;
 assert.deepEqual([...new Set(sent.map(p=>p.page))],[2]);
 return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({items:[
  {label:'Library opening',answer:'May 13',sources:[{page:2,quote:'The library opens on May 13.'}]},
 ]})}}]});
}
calls++;
assert.deepEqual(sent.map(({page,text})=>({page,text})),pages.map((text,i)=>({page:i+1,text})));
assert.ok(body.includes('The library opens on May 13.'));assert.doesNotMatch(body,/image_url|data:image/);started();await gate;return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({items:[{label:'Fee',text:'The entry fee is 1200 yen.',source:{page:1,quote:'The entry fee is 1200 yen.'}}],toc:[{title:'Entry fee',page:1}],topics:[{term:'Library opening',source:{page:2,quote:'The library opens on May 13.'}},{term:'Fabricated',source:{page:3,quote:'The library opens on May 13.'}}]})}}]});};
try{const form=new FormData();form.set('title','Fictional fee');form.set('pdf',new File(['%PDF-1.7 fixture'],'fixture.pdf',{type:'application/pdf'}));form.set('pages',JSON.stringify(pages));const created=await Promise.race([documents(new Request('https://test/documents',{method:'POST',body:form}),env,{uid:'owner'}),new Promise((_,reject)=>setTimeout(()=>reject(Error('Creation waited for overview')),2000))]);assert.equal(created.status,201);const {id}=await created.json();await Promise.all(jobs);assert.ok(alarm,'Document analysis scheduled');
const job=documentStorage(new Request('https://room/document/summary',{method:'POST'}),storage,env);
jobs.push(job);
await seen;assert.equal(calls,1,'Only the background overview uses the model');const before=await(await documents(new Request('https://test/documents/'+id),env,{uid:'owner'})).json();assert.equal(before.summaryReady,false);assert.equal(before.analysisReady,false);release();await Promise.all(jobs);const after=await(await documents(new Request('https://test/documents/'+id),env,{uid:'owner'})).json();assert.equal(after.summaryReady,true);assert.equal(after.analysisReady,true);assert.equal(rows.get('document-topics').topics.length,1);assert.equal(after.items[0].source.page,1);assert.deepEqual(after.toc,[{title:'Entry fee',page:1}]);assert.equal(calls,1,'Opening again reuses the completed overview and TOC');const {topicPassages}=await import('../server/document-analysis.js');
const index=rows.get('document').index;
const {topics}=rows.get('document-topics');
const selected=topicPassages(topics,pages,index,'Library opening?');
assert.deepEqual([...new Set(selected.map(p=>p.page))],[2]);
assert.ok(selected.map(p=>p.text).join('').includes('May 13'));
assert.equal(topicPassages(topics,pages,index,'Library opening and the entry fee?'),null);
assert.equal(topicPassages(topics,pages,index,'Fabricated?'),null);
const answered=await documents(new Request('https://test/documents/'+id+'/ask',{method:'POST',body:JSON.stringify({question:'Library opening?'})}),env,{uid:'owner'});
assert.equal(answered.status,200);
assert.equal((await answered.json()).items[0].evidence[0].page,2);
assert.equal(answerCalls,1);
const internal=()=>documentStorage(new Request('https://room/document/data',{headers:{'X-Document-Viewer':'owner','X-Document-Analysis':'1'}}),storage,env);
assert.equal((await (await internal()).json()).documentTopics.length,1);
rows.get('document').revision=1;
assert.equal((await (await internal()).json()).documentTopics,undefined);
console.log('PASS whole pages are read once in the background, with source-verified topics reused only for the matching revision');}finally{release();await Promise.allSettled(jobs);globalThis.fetch=savedFetch;}
