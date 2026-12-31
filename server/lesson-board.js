export const BOARD_MAX_IMAGE=160000;
const MAX_FRAMES=24;
const MIN_INTERVAL=9500;
const imagePattern=/^\/9j\/[A-Za-z0-9+/]*={0,2}$/u;

export class LessonBoard {
  constructor({storage,info,participants,broadcast,send,background,recognize,compose,languages,visible=()=>true,exclusive=task=>task(),now=Date.now}) {
    Object.assign(this,{storage,info,participants,broadcast,send,background,recognize,compose,languages,visible,exclusive,now});
    this.tasks=new Map();
    this.cameraJobs=new Map();
    this.generation=Promise.resolve();
  }

  state(room) {
    return room.board?.enabled ? {type:'board_state',enabled:true,teacher:room.board.teacher,ended:!!room.ended} : null;
  }

  async configure(room, actor, enabled) {
    if (room.ended || actor.role!=='teacher' || actor.uid!==room.owner || typeof enabled!=='boolean') return;
    if (Boolean(room.board?.enabled)===enabled) return;
    const board={...room.board,enabled,teacher:actor.id,epoch:(room.board?.epoch??0)+1,latest:null};
    await this.storage.put('room',{...room,board});
    if (!enabled) {
      for (const controller of this.cameraJobs.values()) controller.abort();
      const current=room.board.latest && await this.storage.get('board:'+room.board.latest);
      if (current && !current.end) await this.storage.put('board:'+current.id,{...current,end:this.now(),paused:true});
    }
    this.broadcast(enabled ? this.state({...room,board}) : {type:'board_state',enabled:false});
  }

  async capture(room,actor,{image,id}) {
    if (room.ended || !room.board?.enabled || actor.role!=='teacher' || actor.uid!==room.owner) return;
    const {epoch,latest,count=0,lastAt=0}=room.board;
    const at=this.now();
    if (typeof id!=='string' || !/^[a-f0-9-]{36}$/u.test(id) || typeof image!=='string' ||
        image.length<100 || image.length>BOARD_MAX_IMAGE || image.length%4 || !imagePattern.test(image) ||
        count>=MAX_FRAMES || at-lastAt<MIN_INTERVAL || this.cameraJobs.size ||
        await this.storage.get('board:'+id)) return;
    const previous=latest && await this.storage.get('board:'+latest);
    if (previous?.image===image) return;
    const frame={id,image,at,epoch,ocr:'pending'};
    await this.storage.put('board:'+id,frame);
    await this.storage.put('room',{...room,board:{...room.board,latest:id,count:count+1,lastAt:at}});
    if (previous) await this.finish(previous,at,actor.id);
    this.broadcast({type:'board_update'});
    const controller=new AbortController();
    this.cameraJobs.set(id,controller);
    this.background(this.read(frame,actor.uid,controller).finally(()=>this.cameraJobs.delete(id)));
  }

  async active(epoch) {
    const room=await this.info();
    return !!room?.board?.enabled && room.board.epoch===epoch && room.expires>this.now();
  }

  async read(frame,uid,controller) {
    let result;
    try {
      if (!await this.active(frame.epoch) || controller.signal.aborted) return;
      const text=(await this.recognize(frame,uid,controller.signal)).trim().slice(0,4000);
      result={ocr:text?'ready':'blank',text};
    } catch {
      result={ocr:'failed'};
    }
    await this.exclusive(async()=>{
      if (!await this.active(frame.epoch) || controller.signal.aborted) return;
      const current=await this.storage.get('board:'+frame.id);
      if (!current) return;
      const updated={...current,...result};
      await this.storage.put('board:'+frame.id,updated);
      this.broadcast({type:'board_update'});
      this.prepare(updated);
    });
  }

  async finish(frame,end,teacher) {
    if (!frame || frame.end) return;
    const captions=await this.storage.list({prefix:'caption:',limit:3000});
    const utterances=[...captions.values()]
      .filter(caption=>caption.final && caption.id.startsWith(teacher+'_') && caption.at>=frame.at && caption.at<end)
      .sort((a,b)=>a.at-b.at);
    const speech=[...new Map(utterances.map(caption=>[caption.liveAudience?caption.id.slice(0,caption.id.lastIndexOf('_')):caption.id,caption.text])).values()].join('\n');
    const updated={...(await this.storage.get('board:'+frame.id)??frame),end,speech:speech.slice(0,6500),speechTruncated:speech.length>6500};
    await this.storage.put('board:'+frame.id,updated);
    this.prepare(updated);
  }

  async end(room) {
    const latest=room.board?.enabled && room.board.latest && await this.storage.get('board:'+room.board.latest);
    if (latest) await this.finish(latest,this.now()+1,room.board.teacher);
  }

  prepare(frame) {
    for (const language of new Set(this.participants()
      .filter(({a})=>a.expires>this.now()).map(({a})=>a.viewLanguage||a.language))) {
      this.background(this.result(frame,language));
    }
  }

  async result(frame,language) {
    if (!this.languages.has(language) || frame.paused || frame.ocr==='pending') return;
    const final=Boolean(frame.end);
    if (!frame.text && (!final || !frame.speech)) return;
    const key='board-result:'+frame.id+':'+language+(final?':final':':open');
    if (this.tasks.has(key)) return this.tasks.get(key);
    const task=this.generation.then(async()=>{
      if (await this.storage.get(key) || !await this.active(frame.epoch)) return;
      const live=()=>this.active(frame.epoch);
      const earlier=final && await this.storage.get('board-result:'+frame.id+':'+language+':open');
      let result;
      try {
        result=await this.compose({language:this.languages.get(language),board:frame.text||'',
          speech:final?frame.speech:null,prior:earlier?.board||'',live});
        if ((frame.text && !result.board?.trim()) || (final && frame.speech && !result.summary?.trim())) throw Error();
        result={board:result.board?.slice(0,6500)||'',summary:final?result.summary?.slice(0,2600)||'':''};
      } catch {
        result={failed:true,board:earlier?.board||''};
      }
      if (!await live()) return;
      await this.storage.put(key,result);
      for (const {ws,a} of this.participants()) {
        if (a.expires>this.now() && (a.viewLanguage||a.language)===language) this.send(ws,{type:'board_update'});
      }
    }).finally(()=>this.tasks.delete(key));
    this.tasks.set(key,task);
    this.generation=task.catch(()=>{});
    return task.catch(()=>{});
  }

  async view(room,a,ws,captionId,requestId) {
    if (!room.board?.enabled || typeof captionId!=='string' || !captionId.startsWith(room.board.teacher+'_') ||
        captionId.length>140 || typeof requestId!=='string' || requestId.length>40 || a.left || a.pending || a.expires<=this.now()) return;
    const caption=await this.storage.get('caption:'+captionId);
    if (!caption?.final) return this.send(ws,{type:'board_detail',captionId,requestId,status:'caption-pending'});
    if (!this.visible(a,caption)) return;
    const language=a.viewLanguage||a.language;
    const frames=[...(await this.storage.list({prefix:'board:'})).values()];
    const frame=frames.filter(frame=>frame.at<=caption.at && (!frame.end || caption.at<frame.end))
      .sort((x,y)=>y.at-x.at)[0];
    const current=await this.info();
    if (!current?.board?.enabled || current.expires<=this.now() || ws.deserializeAttachment().left) return;
    if (!frame) return this.send(ws,{type:'board_detail',captionId,requestId,status:'before'});
    const key='board-result:'+frame.id+':'+language;
    const translated=await this.storage.get(key+(frame.end?':final':':open'));
    const earlier=!translated && frame.end && await this.storage.get(key+':open');
    const stillAllowed=await this.info();
    if (!stillAllowed?.board?.enabled || stillAllowed.board.epoch!==room.board.epoch || stillAllowed.expires<=this.now()) return;
    this.send(ws,{type:'board_detail',captionId,requestId,image:frame.image,at:frame.at,end:frame.end,
      speechTruncated:frame.speechTruncated,ocr:frame.paused&&frame.ocr==='pending'?'failed':frame.ocr,
      status:translated?.failed?'failed':translated?'ready':frame.paused?'paused':
        frame.ocr==='pending'||frame.text||frame.speech?'pending':'empty',
      board:translated?.board||earlier?.board,summary:translated?.summary});
    if (!translated) this.background(this.result(frame,language));
  }
}
