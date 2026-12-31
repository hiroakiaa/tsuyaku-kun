import {createBoardImageViewer} from './lesson-board-image-viewer.js';
import {boardMotion} from './lesson-board-motion.js';

const preference='tsuyaku-lesson-board-v1';
const make=(tag,text)=>{
  const node=document.createElement(tag);
  if (text) node.textContent=text;
  return node;
};

export function createLessonBoard({send,context,modal,records,elements,tools,motion=boardMotion,sampleInterval=400}) {
  let setting=false;
  try { setting=localStorage.getItem(preference)==='on'; } catch {}
  let state, stream, timer, captureEpoch=0, viewing, cameraButton, preview, notice, refresh;
  const stop=()=>{
    captureEpoch++;
    clearInterval(timer);
    stream?.getTracks().forEach(track=>track.stop());
    stream=null;
    if (preview) { preview.srcObject=null; preview.hidden=true; }
    if (cameraButton) {
      cameraButton.disabled=false;
      cameraButton.textContent='黒板カメラを開始';
    }
  };
  const closeView=()=>{
    clearTimeout(refresh);
    if (viewing?.panel.isConnected && viewing.panel.closest('dialog')?.open) viewing.panel.closest('dialog').close();
    viewing?.viewer?.destroy();
    viewing=null;
  };
  const request=()=>{
    if (!viewing?.panel.isConnected || !viewing.panel.closest('dialog')?.open) return;
    const {id,body}=viewing;
    viewing.requestId=crypto.randomUUID();
    if (!send({type:'board_view',id,requestId:viewing.requestId})) body.replaceChildren(make('p','黒板情報に接続できません。'));
  };
  function caption(article,record) {
    if (!state?.enabled || !record?.final || !record.id.startsWith(state.teacher+'_')) return;
    if (article.querySelector('.lesson-board-open')) return;
    const button=make('button','黒板と区間要約');
    button.type='button';
    button.className='secondary lesson-board-open';
    button.setAttribute('data-ui-ignore','');
    const open=()=>{
      const panel=make('section');
      panel.className='lesson-board-detail';
      viewing?.viewer?.destroy();
      const body=make('div');
      body.className='lesson-board-text';
      body.append(make('p','黒板情報を読み込んでいます…'));
      panel.append(body);
      const current={id:record.id,panel,body};
      viewing=current;
      modal('黒板と区間要約',panel);
      panel.closest('dialog')?.addEventListener('close',()=>{
        current.viewer?.destroy();
        if(viewing===current){clearTimeout(refresh);viewing=null;}
      },{once:true});
      request();
    };
    button.onclick=open;
    captionEvents.get(article)?.abort();
    article.addEventListener('click',event=>{
      if (state?.enabled && article.contains(button) && !event.target.closest('button,a,input,select,textarea,summary') &&
          !String(window.getSelection())) open();
    },{signal:installCaptionSignal(article)});
    article.append(button);
  }
  const captionEvents=new WeakMap();
  function installCaptionSignal(article) {
    const controller=new AbortController();
    captionEvents.set(article,controller);
    return controller.signal;
  }

  async function start() {
    if (!state?.enabled || state.ended || !setting || !context().teacher) return;
    if (stream) { stop(); return; }
    const epoch=++captureEpoch;
    cameraButton.disabled=true;
    try {
      const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
      if (epoch!==captureEpoch || !context().teacher || !state?.enabled || state.ended) {
        camera.getTracks().forEach(track=>track.stop());
        return;
      }
      stream=camera;
      camera.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if (stream===camera) stop();},{once:true}));
      preview.srcObject=camera;
      preview.hidden=false;
      await preview.play();
      if (epoch!==captureEpoch) return;
      const sample=make('canvas'), full=make('canvas');
      sample.width=96;
      sample.height=54;
      const small=sample.getContext('2d',{willReadFrequently:true}), image=full.getContext('2d');
      const detect=motion({minIntervalMs:18000});
      timer=setInterval(()=>{
        if (preview.readyState<2 || !preview.videoWidth || document.visibilityState!=='visible') return;
        small.drawImage(preview,0,0,sample.width,sample.height);
        const rgba=small.getImageData(0,0,sample.width,sample.height).data;
        const pixels=Uint8Array.from({length:rgba.length/4},(_,i)=>Math.round(.299*rgba[i*4]+.587*rgba[i*4+1]+.114*rgba[i*4+2]));
        if (!detect(pixels,performance.now())) return;
        const scale=Math.min(1,1120/Math.max(preview.videoWidth,preview.videoHeight));
        full.width=Math.round(preview.videoWidth*scale);
        full.height=Math.round(preview.videoHeight*scale);
        image.drawImage(preview,0,0,full.width,full.height);
        let jpeg=full.toDataURL('image/jpeg',.75).split(',')[1];
        if (jpeg.length>160000) jpeg=full.toDataURL('image/jpeg',.46).split(',')[1];
        notice.textContent=jpeg.length<=160000 && send({type:'board_capture',id:crypto.randomUUID(),image:jpeg})
          ? '黒板の画像を送信しました。' : '画像を送信できませんでした。';
      },sampleInterval);
      cameraButton.textContent='黒板カメラを停止';
      cameraButton.disabled=false;
      notice.textContent='黒板だけが映るようにカメラを固定してください。';
    } catch {
      if (epoch===captureEpoch) {
        stop();
        notice.textContent='黒板カメラを開始できませんでした。カメラの許可と接続を確認してください。';
      }
    }
  }

  function paint(next) {
    state=next?.enabled ? next : null;
    if (!state || state.ended) {
      stop();
      cameraButton?.closest('.lesson-board-tools')?.remove();
      cameraButton=null;
    }
    if (!state) {
      closeView();
      for (const article of elements.values()) {
        const button=article.querySelector('.lesson-board-open');
        if (!button) continue;
        captionEvents.get(article)?.abort();
        captionEvents.delete(article);
        button.remove();
      }
      return;
    }
    if (!state.ended && setting && context().teacher && !cameraButton) {
      const controls=make('div');
      controls.className='lesson-board-tools';
      cameraButton=make('button','黒板カメラを開始');
      cameraButton.type='button';
      cameraButton.className='secondary';
      cameraButton.setAttribute('data-ui-ignore','');
      cameraButton.onclick=()=>void start();
      preview=make('video');
      preview.muted=true;
      preview.playsInline=true;
      preview.hidden=true;
      notice=make('p');
      notice.setAttribute('role','status');
      const cameraActions=make('div');
      cameraActions.className='lesson-board-camera-actions';
      cameraActions.append(cameraButton,notice);
      controls.append(cameraActions,preview);
      tools().append(controls);
    }
    for (const [id,article] of elements) caption(article,records.get(id));
  }

  return {
    setPreference(enabled) {
      setting=enabled;
      if (!enabled && context().teacher) paint(null);
    },
    ready(board) {
      if (!board && !setting) return;
      paint(board);
      if (context().teacher && !context().ended && setting!==Boolean(board?.enabled)) send({type:'board_config',enabled:setting});
    },
    receive(data) {
      if (data.type==='board_state') paint(data);
      if (data.type==='board_update' && viewing) {
        clearTimeout(refresh);
        refresh=setTimeout(request,350);
      }
      if (data.type!=='board_detail' || !state?.enabled || data.captionId!==viewing?.id || data.requestId!==viewing?.requestId || !viewing.panel.isConnected) return;
      const {panel,body}=viewing;
      if (data.status==='caption-pending') { body.replaceChildren(make('p','発言の受信を待っています。')); return; }
      if (data.status==='before') { body.replaceChildren(make('p','この発言は最初の黒板撮影より前です。')); return; }
      const date=at=>new Date(at).toLocaleTimeString();
      if (!viewing.period) {
        viewing.period=make('p');
        viewing.period.className='lesson-board-period';
        panel.prepend(viewing.period);
      }
      viewing.period.textContent=date(data.at)+(data.end?' ～ '+date(data.end):' ～ 最新の区間');
      if(data.image) {
        if(!viewing.viewer) {
          viewing.viewer=createBoardImageViewer();
          body.before(viewing.viewer.element);
        }
        viewing.viewer.show(data.image);
      }
      body.replaceChildren(
        make('h3','板書の訳'),make('p',data.board||({failed:'板書を読み取れませんでした。',blank:'板書の文字が見つかりませんでした。'}[data.ocr]||
          (data.status==='failed'?'板書を翻訳できませんでした。':'黒板を処理しています…'))),
        make('h3','区間の要約'),make('p',data.summary||
          (data.status==='paused'?'撮影が停止された区間です。':!data.end?'次の撮影または授業終了時に要約します。':
            data.status==='failed'?'要約を作成できませんでした。':['empty','ready'].includes(data.status)?'区間に要約できる内容がありません。':'要約を準備しています…')));
      if (data.speechTruncated) body.append(make('p','長い区間のため、要約には発言の先頭部分を使用しました。'));
    },
    caption,
    languageChanged(){ if (viewing) request(); },
    ended(){ if (state?.enabled) paint({...state,ended:true}); },
    active:()=>!!state?.enabled,
    stop,
    reset(){ if (state || viewing) paint(null);  },
  };
}
