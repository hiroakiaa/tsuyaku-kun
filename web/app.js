import {connectionOperation} from './network.js';
import {installPreviewOnlyGestures} from './preview-only-gestures.js?v=20261119-preview-only-1';
installPreviewOnlyGestures();
import {costOf} from './usage.js?v=20261112-display-benchmark-1';
import {schoolUsageMetrics} from './admin-adoption-report.js?v=20261114-lesson-report';
import {createLiveSummary} from './live-summary.js?v=20261113-summary-dialog-1';
import {createLiveCaptionBuffer} from './live-caption-buffer.js?v=20261112-display-benchmark-1';
import {startLiveTranslation} from './live-translation-face.js?v=20261112-display-benchmark-1';
import {liveTranslationEnabled,disableLiveTranslation} from './live-translation-setting.js?v=20261112-display-benchmark-1';
import {RecognitionNoiseGuard} from './recognition-noise-guard.js?v=20261112-display-benchmark-1';
import {isRecognitionLanguage} from './language-registry.js?v=20261103-analysis-stages-1';
import {fillLanguageOptions,installLanguageSearch} from './language-picker.js?v=20261103-analysis-stages-1';
import {faceTranslationTargets} from './economy-policy.js?v=20261113-secure-admin-1';
import {createRealtimeRecovery} from './realtime-recovery.js?v=20261112-display-benchmark-1';
import {createRealtimeRecognition} from './realtime-recognition.js?v=20261112-display-benchmark-1';
import {createAiGate} from './ai-gate.js?v=20261029-faithful-pipeline-1';
import {localIcon,installLocalIcons} from './icons.js?v=admin-refresh';
installLocalIcons(document);
import {compactFaceCaption} from './face-caption.js?v=20261103-analysis-stages-1';
import {speechSide} from './two-language.js?v=20261029-communication50-1';
import {createSpeechInputGate} from './speech-input-gate.js?v=20261029-two-language-1';
import {guardedStorage} from './storage-access.js?v=20261024-usability20-4';
const localStorage=guardedStorage(()=>globalThis.localStorage);
const sessionStorage=guardedStorage(()=>globalThis.sessionStorage);
import {installFormTask} from './form-task.js?v=20261024-usability20-3';
import {safeSocketSend,microphoneHelp,participantLabel} from './session-reliability.js?v=20261022-billing-auto-1';
import {singleFlight,installLazyAction} from './async-ui.js?v=20261103-analysis-stages-1';
import {lessonCode,installModalFeedback,backdropClick,updateMode,searchBounds,resilientPreferences} from './entry-feedback.js?v=20261112-display-benchmark-1';
import {deviceCheckPanel,microphoneUnavailable} from './device-check.js?v=20261021-text-chat-1';
import {CaptionDelivery,deliveryLabel} from './caption-delivery.js?v=20261112-display-benchmark-1';
import {installPhotoTranslate} from './photo-translate.js?v=20261119-hide-overflow-note';
import {refreshEnglishGuides,applyEnglishLabels} from './ui-english.js?v=20261029-two-language-1';
import {SharedWordUsage} from './shared-word-usage.js?v=20261104-student-simple-2';
import {installConversationUI,createWaitingBubble} from './conversation-ui.js?v=20261103-pipeline-latency-1';
import {guardCaptionTranslation,hasInternalMarker,needsTranslationReview} from './translation-safety.js?v=20261029-faithful-pipeline-1';
import {inspectTranslations,qualityMessage} from './translation-quality.js?v=20261112-display-benchmark-1';
import {IdleWatch} from './idle-watch.js?v=20261008-safety-1';
import {recordResource,recordPause,recordResume} from './resource-usage.js?v=20261104-student-simple-2';
import {mayReconnect} from './resource-policy.js';
import {TranslationMemory} from './translation-memory.js?v=20261103-analysis-stages-1';
import {ReviewedStore} from './reviewed-store.js';
import {FrequentSources} from './frequent-sources.js?v=20261103-analysis-stages-1';
import {schoolPhraseList} from './school-phrases.js?v=20261103-analysis-stages-1';
import {PersonalPhrases} from './personal-phrases.js?v=20261007-learning-1';
import {recognitionHints} from './recognition-hints.js?v=20261007-progressive-1';
import {acquireMicrophone,needsMicrophoneRefresh} from './microphone.js?v=20261029-ios-mic-recovery-1';
import {UsageLedger,WordUsage} from './usage.js?v=20261104-student-simple-2';
import {CloudSpeechPlayer,createSpeechCache} from './cloud-speech-player.js?v=20261103-pipeline-latency-1';
import {latencyFromTiming,retryDelay} from './diagnostics.js?v=20261103-speech-activity-1';
import {config} from './config.js';
import {ConnectionDiary,speechConnectionNeedsCheck,connectionFailure,requestJson,probeNetwork,isTransportFailure,translationFailureSummary,explainConnection as explainRecentConnection} from './network.js?v=20261112-display-benchmark-1';
import {catalog as seed} from '../server/catalog.js?v=20261020-dictionary-voice-1';
import {translationField,translationOf,spokenLanguage,supplementCatalog} from './core.js?v=20261029-communication50-1';
import {selectableCatalog} from './selectable-catalog.js';
import {speakerCaption,speakerInfo} from './face-mode.js?v=20261006-school-1';
import {callCaptionLanguages,chatCaptionLanguages,isDisplayableCaption} from './call-mode.js?v=20261021-chat-bubbles-1';
import {listHistory as storedHistory} from './history.js?v=20261006-school-1';
const listHistory=()=>localStorage.getItem('tsuyaku-device-mode')==='personal'?storedHistory():Promise.resolve([]);
import {createServerRecognition,encodeWav} from './caption-server.js?v=20261112-display-benchmark-1';
import {createBrowserRecognition} from './caption-browser.js?v=20261112-display-benchmark-1';
const browserSpeechUnavailable=new Set();let recognitionKind=null,conversationUI,realtimeUnavailable=false;
let speedAuthorized=false;localStorage.setItem('tsuyaku-recognition-speed-v1','economy');
const preferRealtime=()=>speedAuthorized;
const idleWatch=new IdleWatch({onWarn:()=>{ledger.event('idle_warning');message('発話がないため、15秒後にマイクを停止します。');const keep=el('button','続ける');keep.onclick=()=>{idleWatch.continue();message('');ledger.event('idle_continue');};$('#message').append(keep);clearTimeout(messageTimer);},onStop:()=>pauseConversation('idle'),onDiagnostic:code=>ledger.event(code)});
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const recognitionSpeedButton=document.createElement('button');recognitionSpeedButton.id='recognition-speed';recognitionSpeedButton.className='recognition-speed';recognitionSpeedButton.type='button';recognitionSpeedButton.setAttribute('role','switch');recognitionSpeedButton.setAttribute('data-ui-ignore','');recognitionSpeedButton.innerHTML="<span>節約</span><span class=\"speed-track\" aria-hidden=\"true\"><span></span></span><span>速度</span>";
function readCatalogCache(){try{const saved=JSON.parse(localStorage.getItem('tsuyaku-catalog-v1'));if(saved&&Array.isArray(saved.languages)&&Array.isArray(saved.phrases)&&Array.isArray(saved.terms)&&Array.isArray(saved.glossary))return supplementCatalog(saved,seed);}catch{}return seed;}
let catalog=selectableCatalog(readCatalogCache()),authApi,firebaseApp,authInstance,authObserving=false,user,socket,room,selfId,role,localStream,recognition,restarting=false,recognitionRetries=0,recognitionRetryTimer,sessionEpoch=0,mic=false,participants=[],tab='face',intentionalClose=false,refreshTimer,reconnectTimer,heartbeat;
let lessonParticipantsExpanded=false,latestParticipantSummary={active:0,peak:0,languages:{}};
const faceDrafts=new Map();let roomExpiryTimer;let faceSide='self';let reconnectAttempts=0,recoveryStartedAt=null,lessonCaptionRecoveryAt=null,connectedAt=null,authTimer;const localTimings=new Map();
const captionDelivery=new CaptionDelivery();
const records=new Map(),elements=new Map(),pending=new Map();
const sharedWords=new SharedWordUsage(localStorage,{api,catalog:()=>seed});
let schoolSyncRunning=false;
const schoolSyncSent=new Map();
const schoolCalendar=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit'});
async function syncSchoolUsage(){
 if(schoolSyncRunning)return;
 if(!navigator.onLine)return;
 schoolSyncRunning=true;
 try{
  const rows=ledger.list().filter(row=>row.monthlyUsage===true&&(row.captionCount>0||row.micSeconds>0||row.lessonDisplayedCaptions>0||row.lessonRecovery?.reconnects>0||row.lessonRecovery?.captionRecoveries>0))
   .map(row=>({id:row.id,mode:row.mode,month:schoolCalendar.format(row.startedAt),...schoolUsageMetrics({
     ...row,inputTokens:row.schoolInputTokens||0,outputTokens:row.schoolOutputTokens||0
   },costOf)}));
  const pending=rows.filter(row=>schoolSyncSent.get(row.id)!==JSON.stringify(row));
  if(!pending.length)return;
  await api('/school-usage',{action:'submit',rows:pending});
  for(const row of pending)schoolSyncSent.set(row.id,JSON.stringify(row));
  if(schoolSyncSent.size>400)schoolSyncSent.clear();
 }catch{}finally{schoolSyncRunning=false;}
}
setInterval(syncSchoolUsage,60000);
window.addEventListener('pageshow',syncSchoolUsage);
const wordUsage=new WordUsage(localStorage);const ledger=new UsageLedger(localStorage,()=>Date.now(),sessionStorage),connections=new ConnectionDiary(localStorage);ledger.setClientRevision(new URL(import.meta.url).searchParams.get('ui'));
const showModalFeedback=installModalFeedback({dialog:$('#modal'),message:$('#message'),resolveFocus:referenceReturnFocus});
const lessonBoardPreference='tsuyaku-lesson-board-v1';
let lessonBoard, lessonBoardLoad;
function lessonBoardEnabled(){try{return localStorage.getItem(lessonBoardPreference)==='on';}catch{return false;}}
function loadLessonBoard(){
  return lessonBoardLoad??=import('./lesson-board.js?v=prototype-1').then(({createLessonBoard})=>
    lessonBoard=createLessonBoard({send,modal,records,elements,tools:()=>$('#lesson-toolbar'),
      context:()=>({teacher:room?.mode==='lesson'&&role==='teacher',ended:room?.boardReview===true})}),
  ).catch(error=>{lessonBoardLoad=null;throw error;});
}
function lessonBoardSetting(el){
  const label=el('label',undefined,'admin-check'),input=el('input');
  input.type='checkbox';
  input.checked=lessonBoardEnabled();
  input.onchange=()=>{
    const wasEnabled=lessonBoardEnabled();
    try{localStorage.setItem(lessonBoardPreference,input.checked?'on':'off');}catch{}
    lessonBoard?.setPreference(input.checked);
    if(room?.mode!=='lesson'||role!=='teacher'||room.boardReview||connectedAt===null)return;
    if(input.checked||wasEnabled)send({type:'board_config',enabled:input.checked});
  };
  label.append(input,el('span','黒板撮影and要約'));
  return label;
}
let messageTimer;const message=text=>{clearTimeout(messageTimer);const n=$('#message');n.textContent=text;n.hidden=!text;if(text)messageTimer=setTimeout(()=>{n.replaceChildren();n.hidden=true;},6000);};
installLazyAction($('#admin'),async attempt=>{const {installAdmin}=await import('./admin.js?v=20261118-document-library-321&lesson-board=1'+(attempt>1?'&retry='+attempt:''));installAdmin({wordUsage,sharedWords,api,createRecognitionSettings,lessonBoardSetting,showFrequentSources:()=>frequentButton.onclick(),getConversationState:()=>conversationState(),getBudgetScenario:()=>currentBudgetScenario(),button:$('#admin'),modal,el,ledger,download,currentRecords:()=>[...records.values()],connectionHistory:()=>connections.list(),deliveryDiagnostics:()=>captionDelivery.export(),connectionAnalysis:()=>explainConnection(connections.list(),{authentication:user?'ready':'unavailable',online:navigator.onLine,sessions:ledger.list()}),checkConnection:showNetworkDiagnostics,message});},{onError:()=>message('管理画面を読み込めませんでした。接続を確認して、もう一度ひらいてください。')});
const lessonCaptionWaiting='再接続しました。次の字幕を待っています。';
const status=text=>{$('#connection').textContent=text;connectionHint(text);};
function connectionHint(text){let box=$('#connection-hint');const show=room&&!room.local&&/再接続|切れ|停止|接続でき|別のタブ/.test(text);if(!box&&show){box=el('div',undefined,'connection-hint');box.id='connection-hint';box.setAttribute('role','status');const note=el('span'),retry=el('button','再接続','secondary');retry.onclick=retryConnection;box.append(note,retry);$('#live .live-tools').prepend(box);}if(box){box.hidden=!show;box.firstChild.textContent=text;const retry=box.querySelector('button');retry.hidden=text===lessonCaptionWaiting;retry.disabled=!navigator.onLine||room?.joinBlocked===true;}}
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;if(tag==='button'&&text){const icons={'接続を確認':'network-wired','再試行':'rotate-right','リンクをコピー':'copy','ひらく':'book-open','候補として送る':'plus','授業をおわる':'stop','じぶんだけホームにもどる':'door-open'};if(icons[text])n.prepend(icon(icons[text]));}return n;}
function resetGuestInvitation(){ $('#guest-japanese-toggle')?.remove();$('#modal').classList.remove('guest-invitation');$('#modal-title').removeAttribute('data-ui-ignore');$('#modal-close').setAttribute('aria-label','閉じる');}
function modal(title,content){stopModalSpeech();resetGuestInvitation();const trigger=document.activeElement;delete $('#modal').dataset.kind;$('#modal-title').textContent=title;$('#modal-reading')?.remove();$('#modal-body').replaceChildren(content);$('#modal').showModal();showModalFeedback(trigger);}

let callStarted=false;
let microphoneListRoom=null,microphoneListRequest=0;
async function refreshLessonMicrophones(){
 const activeRoom=room,request=++microphoneListRequest;
 const field=$('#lesson-microphone-option'),select=$('#lesson-microphone-device');
 if(activeRoom?.mode!=='lesson'||role!=='teacher'){field.hidden=true;return;}
 let devices;
 try{devices=await navigator.mediaDevices?.enumerateDevices?.();}catch{return;}
 if(request!==microphoneListRequest||room!==activeRoom||role!=='teacher')return;
 const inputs=(devices||[]).filter(device=>device.kind==='audioinput'&&device.deviceId&&device.deviceId!=='default'&&device.deviceId!=='communications');
 const selected=select.value;
 select.replaceChildren(new Option('端末の既定',''),...inputs.map((device,index)=>new Option(device.label||'マイク '+(index+1),device.deviceId)));
 const missing=Boolean(selected)&&!inputs.some(device=>device.deviceId===selected);
 if(missing){
  const unavailable=new Option('接続されていないマイク',selected);
  unavailable.disabled=true;
  select.add(unavailable);
  message('選んだマイクが外れました。入力マイクを確認してください。');
 }
 select.value=selected;
 select.dataset.unavailable=String(missing);
 field.hidden=!missing&&inputs.length<2;
}
function updateLiveActions(){
 if(room?.boardReview){
  for(const selector of ['#microphone','#text-toggle','#text-form'])$(selector).hidden=true;
  return;
 }
 const teacherRoom=room?.mode==='lesson'&&role==='teacher'?room:null;
 if(teacherRoom!==microphoneListRoom){microphoneListRoom=teacherRoom;void refreshLessonMicrophones();}
 $('#lesson-microphone-device').disabled=mic||microphoneStarting;
 $('#leave').hidden=!room||room.mode==='face'||(room.mode==='interpreter'&&!callStarted)||room.mode==='lesson';if(room?.mode==='lesson'){$('#lesson-toolbar').hidden=false;$('#lesson-role-back').hidden=false;}
 $('#text-form').hidden=false;$('#text-toggle').hidden=false;$('#microphone').hidden=room?.mode==='lesson'&&role!=='teacher';
 $('#lesson-single-speech-option').hidden=room?.mode!=='lesson'||role!=='teacher';
 const isolationField=$('#lesson-voice-isolation-option');
 isolationField.hidden=$('#lesson-single-speech-option').hidden||navigator.mediaDevices?.getSupportedConstraints?.().voiceIsolation!==true;
 $('#lesson-voice-isolation').disabled=mic||microphoneStarting;
 $('#lesson-hold-option').hidden=$('#lesson-single-speech-option').hidden||!$('#lesson-single-speech').checked;
 $('#lesson-review-option').hidden=$('#lesson-single-speech-option').hidden||!$('#lesson-single-speech').checked;
 if(!room)return;

 const endingLesson=room.mode==='lesson';const endLabel=endingLesson?'授業をおわる':room.mode==='interpreter'?'チャットをおわる':room.mode==='face'?'会話をおわる':'もどる';paintButton($('#leave'),endLabel,'door-open');$('#leave').setAttribute('aria-label',endLabel);
}

let modalPointerOutside=false;$('#modal').onpointerdown=e=>{modalPointerOutside=backdropClick(e,$('#modal'));};$('#modal-close').onclick=()=>$('#modal').close();$('#modal').addEventListener('close',resetGuestInvitation);$('#modal').onclick=e=>{if(modalPointerOutside&&backdropClick(e,$('#modal')))$('#modal').close();modalPointerOutside=false;};
function label(text,input){const n=el('label',text);n.append(input);return n;}
function options(select,selected){fillLanguageOptions(select,catalog.languages,selected);}
const languagePreferences=resilientPreferences(()=>localStorage);
const sharedLanguageIds=['face-other-language','lesson-language'];
function sharedLanguage(){const value=languagePreferences.getItem('tsuyaku-display-language')||languagePreferences.getItem('view-language')||languagePreferences.getItem('face-other-language')||'pt';return catalog.languages.some(l=>l.code===value)?value:'pt';}
function speakingLanguage(){const value=languagePreferences.getItem('tsuyaku-speaking-language')||languagePreferences.getItem('face-self-language')||'ja';return catalog.languages.some(l=>l.code===value)?value:'ja';}
function setSpeakingLanguage(value){if(!catalog.languages.some(l=>l.code===value))return;languagePreferences.setItem('tsuyaku-speaking-language',value);for(const id of ['face-self-language','source-language']){$('#'+id).value=value;languagePreferences.setItem(id,value);}if(room?.mode==='interpreter'){renderParticipants();send({type:'language',language:value});for(const record of [...records.values()])renderCaption(record);if(mic)startRecognition();if(typeof message==='function')message('言語を変更しました。これからの発言に適用します。過去の発言を追加翻訳することはありません。');}}
function setSharedLanguage(value,notify=true){if(!catalog.languages.some(l=>l.code===value))return;languagePreferences.setItem('tsuyaku-display-language',value);for(const id of sharedLanguageIds){$('#'+id).value=value;languagePreferences.setItem(id,value);}renderReferences();if(room?.mode==='lesson'&&role!=='teacher'){if(notify&&selfId)send({type:'participant_language',to:selfId,language:value});for(const record of [...records.values()])renderCaption(record);lessonBoard?.languageChanged();}}
let chatEnglishOverride;
function chatEnglishVisible(){if(chatEnglishOverride!==undefined)return chatEnglishOverride;try{return localStorage.getItem('tsuyaku-chat-english-v1')!=='off';}catch{return true;}}
function setChatEnglish(visible,id){chatEnglishOverride=visible;try{localStorage.setItem('tsuyaku-chat-english-v1',visible?'on':'off');}catch{}const captions=$('#captions'),scroll=captions.scrollTop;speechPlayer.stop();for(const r of [...records.values()])renderCaption(r);conversationUI?.syncDisplay();captions.scrollTop=scroll;elements.get(id)?.querySelector('.chat-english-option input')?.focus({preventScroll:true});}
let chatWaiting=false,chatRequests=[],chatWaitNotice='';
function chatPerson(side,language){const card=el('div',undefined,'participant chat-person');card.dataset.chatSide=side;const symbol=el('span',undefined,'chat-person-icon');symbol.append(icon('user'));const copy=el('div',undefined,'chat-person-copy'),name=side==='self'?'自分':'相手',entry=catalog.languages.find(l=>l.code===language);copy.append(el('small',name,'chat-person-label'),el('strong',entry?.labelJa||(side==='self'?language:'参加を待っています'),'chat-person-language'));card.append(symbol,copy);if(side==='self'){const select=el('select');select.id='chat-self-language';select.setAttribute('aria-label','自分の言語を変更');options(select,language);select.onchange=()=>{setSpeakingLanguage(select.value);$('#chat-self-language')?.focus({preventScroll:true});};card.append(select,icon('chevron-down'));}return card;}
function chatAccess(waiting){chatWaiting=waiting;for(const selector of ['#microphone','#text-input','#text-form button','#text-toggle'])$(selector).disabled=waiting;if(waiting){stopRecognition();mic=false;ledger.microphone(false);localStream?.getAudioTracks().forEach(t=>t.enabled=false);}}
function groupRequestList(){const list=el('div',undefined,'chat-request-list');list.setAttribute('aria-live','polite');for(const request of chatRequests){const row=el('div',undefined,'chat-request-row');row.append(el('span',participantLabel(request.name,request.id)+' · '+(catalog.languages.find(l=>l.code===request.language)?.labelJa||request.language)));for(const [text,allow]of [['参加を承認',true],['見送る',false]]){const button=el('button',text,'secondary');button.type='button';button.dataset.request=request.id;button.dataset.allow=String(allow);button.onclick=()=>{if(button.disabled)return;if(send({type:'chat_admit',to:request.id,allow})){row.setAttribute('aria-busy','true');for(const action of row.querySelectorAll('button'))action.disabled=true;}else{let notice=row.querySelector('.chat-action-feedback');if(!notice){notice=el('p',undefined,'chat-action-feedback small');notice.setAttribute('role','status');row.append(notice);}notice.textContent='送信できませんでした。接続を確認して、もう一度押してください。';}};row.append(button);}list.append(row);}return list;}
function groupPeople(){const people=el('div',undefined,'chat-group-people');for(const p of participants){const row=el('div',undefined,'chat-group-person');row.append(icon('user'),el('span',(p.id===selfId?'自分 · ':'')+participantLabel(p.name,p.id)),el('small',catalog.languages.find(l=>l.code===p.language)?.labelJa||p.language));people.append(row);}return people;}
function refreshGroupPanel(){if(!['chat-group','chat-group-invite'].includes($('#modal').dataset.kind))return;const focused=document.activeElement?.dataset,requestId=focused?.request,allow=focused?.allow;const list=$('#modal-body .chat-request-list');if(list){list.replaceWith(groupRequestList());if(requestId)for(const b of $('#modal-body [data-request]'))if(b.dataset.request===requestId&&b.dataset.allow===allow)b.focus({preventScroll:true});}const people=$('#modal-body .chat-group-people');const ownerStatus=$('#modal-body .chat-owner-status');if(ownerStatus)ownerStatus.hidden=role==='teacher'||participants.some(p=>p.role==='teacher');if(people){people.replaceWith(groupPeople());$('#modal-title').textContent='参加者 '+participants.length+' / 5人';}}
function showChatGroup(){if(!room?.groupChat)return;const activeRoom=room,content=el('div',undefined,'chat-group-panel'),people=groupPeople();content.append(people,el('p','同じ招待リンクで、最大5人まで参加できます。','small'));const ownerStatus=el('p','作成者が不在です。新しい参加者の承認は、作成者が戻ってから行えます。','chat-owner-status small');ownerStatus.hidden=role==='teacher'||participants.some(p=>p.role==='teacher');content.append(ownerStatus);const own=participants.find(p=>p.id===selfId);if(own){const form=el('form',undefined,'chat-name-form'),name=el('input');name.value=own.name;name.maxLength=20;name.setAttribute('aria-label','表示名（本名でなくても大丈夫です）');name.autocomplete='off';const save=el('button','名前を変更','secondary');save.type='submit';name.id='chat-display-name';const nameLabel=el('label','表示名（任意）');nameLabel.htmlFor=name.id;const controls=el('div',undefined,'chat-name-controls');controls.append(name,save);form.append(nameLabel,controls);const notice=el('p',undefined,'chat-action-feedback small');notice.setAttribute('role','status');notice.hidden=true;form.append(notice);name.autocomplete='nickname';name.oninput=()=>{name.removeAttribute('aria-invalid');notice.hidden=true;};form.onsubmit=e=>{e.preventDefault();const value=name.value.trim();notice.hidden=false;if(!value){name.setAttribute('aria-invalid','true');notice.textContent='表示名を入力してください。';name.focus();return;}if(value===(participants.find(p=>p.id===selfId)?.name||'').trim()){notice.textContent='同じ名前です。';return;}notice.textContent=send({type:'chat_name',name:value})?'名前の変更を送信しました。':'送信できませんでした。接続を確認して、もう一度変更してください。';};content.append(form);}if(role==='teacher'){const invite=el('button','QRコード・リンクで招待','secondary chat-invite-action');invite.type='button';invite.onclick=()=>{if(room!==activeRoom)return;const box=el('div',undefined,'chat-qr-dialog'),canvas=el('canvas'),link=el('input'),copy=el('button','リンクをコピー','secondary');canvas.className='chat-qr-large';link.value=inviteLink();link.readOnly=true;link.setAttribute('aria-label','招待リンク');copy.onclick=async()=>{try{await navigator.clipboard.writeText(link.value);copy.textContent='コピーしました';}catch{link.focus();link.select();copy.textContent='リンクを選択しました';message('選択したリンクを手動でコピーしてください。');}};const back=el('button','参加者にもどる','secondary');back.onclick=showChatGroup;box.append(groupRequestList(),canvas,link,copy,el('p','参加リクエストは作成者の承認後に入室します。','small'),back);modal('参加用QRコード',box);$('#modal').dataset.kind='chat-group-invite';void qrModule.then(m=>m?.drawQr(canvas,link.value)).catch(()=>{});};content.append(invite,groupRequestList());}modal('参加者 '+participants.length+' / 5人',content);$('#modal').dataset.kind='chat-group';}
function renderChatParticipants(){const list=$('#participants');list.classList.remove('lesson-participants');list.classList.add('chat-participants');if(chatWaiting){const waiting=el('div',chatWaitNotice||'作成者の参加承認を待っています… / Waiting for approval','chat-waiting');waiting.setAttribute('role','status');const cancel=el('button','参加をとりやめる','secondary');cancel.onclick=()=>void leave(true);waiting.append(cancel);list.replaceChildren(waiting);return;}const others=participants.filter(p=>p.id!==selfId),other=others[0],left=chatPerson('other',other?.language);if(room?.groupChat){left.setAttribute('role','button');left.tabIndex=0;left.setAttribute('aria-label','参加者と招待を開く');left.onclick=showChatGroup;left.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();showChatGroup();}};left.querySelector('.chat-person-label').textContent=others.length>1?'参加者 '+participants.length+'人':other?.name||'相手';if(others.length>1)left.querySelector('.chat-person-language').textContent=role==='teacher'?'一覧・招待':'一覧を見る';if(role==='teacher'&&chatRequests.length){left.classList.add('chat-approval-needed');left.append(el('span',String(chatRequests.length)+'件の参加希望','chat-request-badge'));left.setAttribute('aria-label',chatRequests.length+'件の参加希望・参加者と招待を開く');}else left.append(icon('chevron-down'));}list.replaceChildren(left,chatPerson('self',$('#source-language').value));}
function renderParticipants(){if(room?.mode==='interpreter'){renderChatParticipants();return;}const list=$('#participants');list.classList.remove('chat-participants');list.classList.toggle('lesson-participants',room?.mode==='lesson');if(room?.mode==='lesson'&&role!=='teacher'){const waiting=!participants.some(p=>p.role==='teacher');list.hidden=!waiting;list.replaceChildren();if(waiting)list.append(el('small','先生の接続を待っています。字幕履歴はそのまま読めます。','lesson-waiting'));return;}list.hidden=false;const visibleParticipants=room?.mode==='lesson'?participants.filter(p=>p.role!=='teacher'):participants;list.setAttribute('aria-label',room?.mode==='lesson'?'参加者 '+visibleParticipants.length+'人':'参加者');if(room?.mode==='lesson'&&!visibleParticipants.length){list.replaceChildren(el('small','参加者を待っています。ルームIDを伝えてください。','lesson-waiting'));return;}const nodes=[];let shown=visibleParticipants;if(room?.mode==='lesson'){const summary=el('div',undefined,'lesson-participant-summary'),counts=el('div',undefined,'lesson-language-counts');summary.append(el('strong','接続 '+(latestParticipantSummary.active||participants.length)+'人'));for(const [code,count]of Object.entries(latestParticipantSummary.languages||{}).sort((a,b)=>b[1]-a[1]))counts.append(el('span',(catalog.languages.find(l=>l.code===code)?.labelJa||code)+' '+count+'人'));summary.append(counts);nodes.push(summary);if(visibleParticipants.length>8&&!lessonParticipantsExpanded)shown=visibleParticipants.slice(0,8);}for(const p of shown){const name=(p.id===selfId?'あなた':p.name)+(p.role==='teacher'&&room?.mode==='lesson'?'・先生':'');if(room?.mode!=='lesson'){const item=el('span',name,'participant');item.append(el('small',p.id===selfId?'接続中':'参加中','participant-connection'));nodes.push(item);continue;}const row=el('div',undefined,'participant'),select=el('select');row.dataset.participantId=p.id;options(select,p.role==='teacher'?'ja':p.viewLanguage||p.language);select.setAttribute('aria-label',name+'の表示言語');select.disabled=p.role==='teacher'||(role!=='teacher'&&p.id!==selfId);select.onchange=()=>{if(room?.mode==='lesson')send({type:'participant_language',to:p.id,language:select.value});};const identity=el('div',undefined,'participant-identity');identity.append(el('span',name,'participant-name'),el('small',p.role==='teacher'?'先生のことばを配信':p.id===selfId?'あなたの表示言語':'翻訳を受信','participant-connection'));row.append(identity,select);nodes.push(row);}if(room?.mode==='lesson'&&visibleParticipants.length>8){const toggle=el('button',lessonParticipantsExpanded?'一覧を閉じる':'全員を見る（'+visibleParticipants.length+'人）','participant-list-toggle');toggle.type='button';toggle.onclick=()=>{lessonParticipantsExpanded=!lessonParticipantsExpanded;renderParticipants();};nodes.push(toggle);}list.replaceChildren(...nodes);}
function nativeLanguageOptions(select,selected){select.dataset.languageNative='true';options(select,selected);for(const option of select.options){const language=catalog.languages.find(l=>l.code===option.value);option.textContent=(language?.labelNative||language?.labelJa||option.value)+(!language?.recognition&&option.value!=='ja-easy'?' · Text':'');}}
function fillLanguages(){for(const id of ['face-self-language','source-language'])options($('#'+id),speakingLanguage());const value=sharedLanguage();for(const id of sharedLanguageIds)options($('#'+id),value);nativeLanguageOptions($('#lesson-language'),value);}
fillLanguages();for(const id of ['face-self-language','source-language',...sharedLanguageIds].filter(id=>id!=='lesson-language'))installLanguageSearch($('#'+id),()=>catalog.languages);$('#text-input').dir='auto';options($('#face-language'),speakingLanguage());for(const id of sharedLanguageIds)$('#'+id).onchange=()=>setSharedLanguage($('#'+id).value);for(const id of ['face-self-language','source-language'])$('#'+id).onchange=()=>setSpeakingLanguage($('#'+id).value);
function faceAutomatic(){return localStorage.getItem('tsuyaku-face-auto-language')!=='off';}
function createRecognitionSettings(){const content=el('section');content.append(el('h3','音声認識の設定（この端末）'));const auto=el('input');auto.type='checkbox';auto.id='face-auto-language';auto.checked=faceAutomatic();const fast=recognitionSpeedButton;fast.disabled=!auto.checked;paintRecognitionSpeed();auto.onchange=()=>{localStorage.setItem('tsuyaku-face-auto-language',auto.checked?'on':'off');fast.disabled=!auto.checked;updateFace();speechPlayer.stop();stopRecognition(true);if(mic)startRecognition();};const choice=label('話す言語を自動判定',auto);content.append(choice,el('h4','節約／速度（速度優先は試験機能）'),fast,el('p','速度優先は音声入力の対応言語で使えます。言語に応じてリアルタイム認識か、短い区間の高速認識を使います。速さ・認識精度は言語や環境で異なります。リアルタイム方式は無音中も費用がかかります。OFFにすると節約方式です。節約は選んだ2言語だけを翻訳し、補助の英語訳は追加しません。','small'));content.append(el('p','追加言語は文字翻訳に対応しています。音声入力は対応済み言語のみです。対面の自動判定で別の言語が見つかると、候補から選べます。判定できない場合は一覧から選んでください。','small'));return content;}
function showLanguageOptions(suggestions=[],candidateValid=null){const content=el('div',undefined,'language-panel'),spoken=el('select'),display=el('select');options(spoken,speakingLanguage());options(display,sharedLanguage());spoken.onchange=()=>{if(room?.mode==='face'){speechPlayer.stop();stopRecognition(true);}setSpeakingLanguage(spoken.value);if(room?.mode==='face'){updateFace();if(mic)startRecognition();}};display.onchange=()=>{if(room?.mode==='face'){speechPlayer.stop();stopRecognition(true);}setSharedLanguage(display.value);if(room?.mode==='face'){updateFace();if(mic)startRecognition();}for(const record of [...records.values()])renderCaption(record);};if(room?.mode==='interpreter'){nativeLanguageOptions(spoken,speakingLanguage());content.append(label('じぶんが話すことば / Your language',spoken),el('p','相手の言語ではなく、あなたが話す言語を選んでください。','small'));}else if(room?.mode==='lesson'&&role!=='teacher'){nativeLanguageOptions(display,sharedLanguage());content.append(label('じぶんのことば / Your language',display),el('p','先生のことばをこの言語で読み、文字入力もこの言語で送ります。','small'));}else if(room?.mode==='face'||tab==='face'){content.append(label('自分の言語',spoken),label('相手の言語',display));}else content.append(label('自分の言語',spoken),label('相手の言語',display));if(Array.isArray(suggestions)&&suggestions.length&&(room?.mode==='face'||tab==='face')){const proposed=el('div',undefined,'language-suggestions');proposed.append(el('p','聞こえた言語の候補です。話す人の言語を選び、もう一度話してください。','small'));for(const code of suggestions){const found=catalog.languages.find(l=>l.code===code);if(!found)continue;for(const [select,side] of [[spoken,'自分'],[display,'相手']]){const button=el('button',side+'の言語を'+found.labelJa+'にする');button.type='button';button.onclick=()=>{if(typeof candidateValid==='function'&&!candidateValid()){$('#modal').close();message('古い言語候補です。もう一度話すか、右上から言語を選んでください。');return;}select.value=code;select.onchange();$('#modal').close();message(isRecognitionLanguage(code)?'言語を変更しました。もう一度話してください。':'この言語は文字入力で利用できます。');};proposed.append(button);}}content.prepend(proposed);}modal('言語を選ぶ',content);}
function paintRecognitionSpeed(){const b=recognitionSpeedButton;const fast=preferRealtime();b.setAttribute('aria-checked',String(fast));b.setAttribute('aria-label','速度重視');b.title=fast?'速度重視：音声入力の対応言語で利用できます。言語に合わせてリアルタイム認識・短区間の高速認識を使います。':'節約：発話を区切って認識し、選んだ2言語だけを翻訳します';}
function applySpeedMode(fast){speedAuthorized=fast;localStorage.setItem('tsuyaku-recognition-speed-v1',fast?'fast':'economy');localStorage.setItem('tsuyaku-face-auto-language','on');realtimeUnavailable=false;paintRecognitionSpeed();if(room?.mode==='face'){speechPlayer.stop();stopRecognition(true);updateFace();if(mic)startRecognition();}}
function requestSpeedMode(fast){if(!fast){applySpeedMode(false);return;}const form=el('form'),notice=el('p','速度モードはAIの利用量が増える場合があります。必要なときだけ使用してください。'),submit=el('button','速度モードにする'),cancel=el('button','キャンセル');submit.type='submit';cancel.type='button';form.append(notice,submit,cancel);cancel.onclick=()=>$('#modal').close();form.onsubmit=e=>{e.preventDefault();applySpeedMode(true);$('#modal').close();};modal('速度モードの確認',form);$('#modal').dataset.kind='speed-confirmation';$('#modal').addEventListener('close',()=>{(recognitionSpeedButton.isConnected?recognitionSpeedButton:$('#admin')).focus({preventScroll:true});},{once:true});}
recognitionSpeedButton.onclick=()=>requestSpeedMode(!preferRealtime());
paintRecognitionSpeed();
$('#language-options').onclick=showLanguageOptions;
const photoButton=el('button');photoButton.id='photo-translate-open';photoButton.type='button';photoButton.setAttribute('aria-label','写真を翻訳');photoButton.title='写真を翻訳';photoButton.append(icon('camera'));$('#language-options').before(photoButton);
installPhotoTranslate({button:photoButton,api,modal,el,languages:()=>catalog.languages,viewLanguage:sharedLanguage,speechControls,updateSpeechControls});
$('#lesson-language').onchange=e=>setSharedLanguage(e.target.value);
let lessonRole=null,lessonSelectionEpoch=0;
function chooseLessonRole(next){const changed=lessonRole!==next;lessonSelectionEpoch++;lessonRole=next;if(changed&&next==='student'){$('#lesson-code-input').removeAttribute('aria-invalid');$('#join-status').textContent='';}$("#lesson-toolbar").hidden=!next;const codeEntry=$("#lesson-code-entry");if(codeEntry)codeEntry.hidden=next!=="student"||room?.mode==="lesson";$("#lesson-language-entry").hidden=next!=="student";$("#lesson-role-picker").hidden=!!next;$("#lesson-role-back").hidden=!next;$("#teacher-entry").hidden=next!=="teacher";$("#student-entry").hidden=next!=="student";$("#join-lesson-form").hidden=next!=="student";$("#lesson-role-teacher").setAttribute("aria-pressed",String(next==="teacher"));$("#lesson-role-student").setAttribute("aria-pressed",String(next==="student"));}
$("#lesson-role-teacher").onclick=()=>{chooseLessonRole("teacher");void create("lesson",{automatic:true});};$("#lesson-role-student").onclick=()=>chooseLessonRole("student");
$('#lesson-role-back').onclick=async()=>{if(room?.mode==='lesson'&&role==='teacher'){requestLeave();return;}chooseLessonRole(null);if(room?.mode==='lesson')await leave(false);$('#live').hidden=true;};
let referenceTab='phrases';
const searchPopover=el('div',undefined,'dictionary-search-popover');searchPopover.id='dictionary-search-popover';searchPopover.setAttribute('popover','manual');document.body.append(searchPopover);for(const area of $$('.dictionary-search'))searchPopover.append(area);let searchCloseTimer;
function positionDictionarySearch(){const viewport=window.visualViewport||{width:innerWidth,height:innerHeight,offsetLeft:0,offsetTop:0},bounds=searchBounds($('#dictionary-search-toggle').getBoundingClientRect(),viewport);searchPopover.classList.toggle('short-viewport',bounds.maxHeight<96);for(const [key,value]of Object.entries(bounds))searchPopover.style[key]=value+'px';}
function setDictionarySearch(open,focus=false){clearTimeout(searchCloseTimer);const toggle=$('#dictionary-search-toggle');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'検索を閉じる':'検索を開く');if(open){positionDictionarySearch();if(searchPopover.showPopover){if(!searchPopover.matches(':popover-open'))searchPopover.showPopover();}else searchPopover.classList.add('popover-fallback');searchPopover.getBoundingClientRect();}for(const area of $$('.dictionary-search')){const active=area.contains($('#'+(referenceTab==='phrases'?'phrase':'term')+'-search'));area.hidden=!active;area.classList.toggle('is-open',open&&active);area.inert=!open||!active;}if(open&&focus)$('#'+(referenceTab==='phrases'?'phrase':'term')+'-search').focus({preventScroll:true});if(!open)searchCloseTimer=setTimeout(()=>{searchPopover.hidePopover?.();searchPopover.classList.remove('popover-fallback');},280);}
const repositionSearch=()=>{if($('#dictionary-search-toggle').getAttribute('aria-expanded')==='true')positionDictionarySearch();};window.addEventListener('resize',repositionSearch);window.visualViewport?.addEventListener('resize',repositionSearch);window.visualViewport?.addEventListener('scroll',repositionSearch);
document.addEventListener('pointerdown',e=>{if($('#dictionary-search-toggle').getAttribute('aria-expanded')==='true'&&!searchPopover.contains(e.target)&&!$('#dictionary-search-toggle').contains(e.target))setDictionarySearch(false);});
$('#dictionary-search-toggle').onclick=()=>setDictionarySearch($('#dictionary-search-toggle').getAttribute('aria-expanded')!=='true',true);
for(const area of $$('.dictionary-search'))area.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();setDictionarySearch(false);$('#dictionary-search-toggle').focus();}});
setDictionarySearch(false);
function chooseReferenceTab(next){referenceTab=next;if($('#dictionary-search-toggle').getAttribute('aria-expanded')==='true')setDictionarySearch(true);for(const button of $$('[data-reference-tab]')){const active=button.dataset.referenceTab===next;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;}$('#panel-phrases').hidden=next!=='phrases';$('#panel-terms').hidden=next!=='terms';}
for(const button of $$('[data-reference-tab]')){button.onclick=()=>chooseReferenceTab(button.dataset.referenceTab);button.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'phrases':e.key==='End'?'terms':referenceTab==='phrases'?'terms':'phrases';chooseReferenceTab(next);$('[data-reference-tab="'+next+'"]').focus();};}
function setTab(next){if(next==="student")next="lesson";if(next==='lesson'&&!room&&tab!=='lesson')chooseLessonRole(null);tab=next;paintRecognitionSpeed();if(next!=='words')setDictionarySearch(false);$('#dictionary-search-toggle').hidden=next!=='words';$$('[data-tab]').forEach(b=>{const active=b.dataset.tab===next;b.setAttribute('aria-selected',active);b.tabIndex=active?0:-1;$('#panel-'+b.dataset.tab).hidden=!active;});$('#live').hidden=!room||room.mode!==next;if(room?.mode===next){mountConversation(next);updateFace();updateLiveActions();}if(next==='words')chooseReferenceTab(referenceTab);renderReferences();conversationUI?.refresh();}
function mountConversation(mode){if(mode!=='interpreter'){const invite=$('#call-invite');invite.hidden=true;invite.replaceChildren();delete invite.dataset.room;}const panel=$('#panel-'+mode);panel.append($('#live'));const entry=panel.querySelector('.entry-card');if(entry&&mode!=='lesson')entry.hidden=true;if(mode!=='lesson')$('#lesson-toolbar').hidden=true;if(mode==='lesson'){$('#live>.live-tools').prepend($('#lesson-toolbar'));for(const id of ['lesson-role-picker','teacher-entry','student-entry'])$('#'+id).hidden=true;$('#lesson-role-back').hidden=false;}}
const qrModule=import('./qr.js?v=20261119-minimum-fit').catch(()=>null);
const roomLiveCaptions=new Map();
const liveSummary=createLiveSummary({el,api,record:(type,data)=>ledger.recordLiveSummary(type,data),captions:()=>$("#captions"),language:()=>room?.mode==="face"?$("#face-self-language").value:room?.mode==="lesson"?sharedLanguage():currentSource()});
const receivedLiveSummaryOffsets=new Map();
function resetConversationContents(){liveSummary.reset();receivedLiveSummaryOffsets.clear();for(const caption of roomLiveCaptions.values()){clearTimeout(caption.timer);caption.panel.remove();}roomLiveCaptions.clear();faceDrafts.clear();setTextComposer(false);const empty=el('div',undefined,'empty');empty.id='empty-caption';empty.append(icon('comments'),el('h2','話したことばが、ここに。'));$('#captions').replaceChildren(empty);$('#text-input').value='';if(typeof refreshEnglishGuides==='function')refreshEnglishGuides($('#captions'));}
function showConversationPreparation(mode){paintButton($('#microphone'),'準備中','spinner');
 $('#leave').hidden=true;const endLabel=mode==='interpreter'?'チャットをおわる':'会話をおわる';paintButton($('#leave'),endLabel,'door-open');$('#leave').setAttribute('aria-label',endLabel);$('#text-input').value='';const empty=el('div',undefined,'empty'),symbol=icon('comments');empty.id='empty-caption';symbol.classList.add('speech-symbol');empty.append(symbol,el('h2','話したことばが、ここに。'));$('#captions').replaceChildren(empty);if(mode==='face'){showFacePreparation();return;}mountConversation('interpreter');$('#panel-interpreter').hidden=false;$('#live').hidden=false;$('#face-controls').hidden=true;$('#participants').hidden=true;$('#invite').hidden=true;document.body.classList.add('mode-active');document.body.dataset.activeMode='interpreter';const n=$('#call-invite');n.hidden=false;n.replaceChildren();delete n.dataset.room;const preparing=el('div','接続を準備しています','invite-preparing');preparing.setAttribute('role','status');n.append(preparing);$('#text-input').placeholder='ことばを入力して送る';for(const selector of ['#text-input','#text-form button','#microphone'])$(selector).disabled=true;}
function offerFaceStartupRecovery(){
 const activation=modeActivation;
 setTimeout(()=>{
  if(activation!==modeActivation||tab!=='face'||room||$('#microphone').getAttribute('aria-busy')!=='true')return;
  message('起動に時間がかかっています。');
  clearTimeout(messageTimer);
  const reopen=el('button','アプリを開き直す');
  reopen.type='button';
  reopen.onclick=()=>location.replace(freshAppUrl());
  $('#message').append(reopen);
 },10000);
}
function showFacePreparation(){offerFaceStartupRecovery();paintButton($('#microphone'),'準備中','spinner');mountConversation('face');$('#panel-face').hidden=false;$('#live').hidden=false;$('#face-controls').hidden=false;$('#participants').hidden=true;$('#invite').hidden=true;document.body.classList.add('mode-active');document.body.dataset.activeMode='face';renderFaceLanguages();for(const selector of ['#face-language','#face-listening-language','#switch-speaker','#text-input','#text-form button','#microphone'])$(selector).disabled=true;}
function enableConversationControls(){if($('#microphone').getAttribute('aria-busy')==='true')paintButton($('#microphone'),'マイクをONにする','microphone');for(const selector of ['#face-language','#face-listening-language','#switch-speaker','#text-input','#text-form button','#microphone'])$(selector).disabled=false;}
// Each inactive conversation owns at most one fresh, microphone-free connection.
const preparedConversations=new Map();let pageClosing=false;
function rememberCall(){if(room?.joinBlocked)return;try{if(['face','interpreter'].includes(room?.mode))sessionStorage.setItem('tsuyaku-call-resume',JSON.stringify({id:room.id,key:room.key,mode:room.mode,local:room.local===true,creator:room.creator===true,expires:room.expires||Date.now()+12*3600000,callStarted,ledgerId:ledger.current?.id}));}catch{}}
function readCallResume(){try{const r=JSON.parse(sessionStorage.getItem('tsuyaku-call-resume')||'null');if(['face','interpreter'].includes(r?.mode)&&(r.local===true&&r.mode==='face'||/^[a-f0-9]{32}$/.test(r.id||'')&&/^[a-f0-9]{32}$/.test(r.key||''))&&Number.isFinite(r.expires)&&r.expires>Date.now())return {...r,resumePaused:true};sessionStorage.removeItem('tsuyaku-call-resume');}catch{}return null;}

function disposePreparation(prepared){clearInterval(prepared?.heartbeat);clearTimeout(prepared?.expiry);if(prepared?.ws&&prepared.ws.readyState<2)prepared.ws.close();}
function conversationAuth(r,t){const language=r.mode==='lesson'?(r.creator?'ja':sharedLanguage()):speakingLanguage();return {type:'auth',chatProtocol:1,displayName:r.displayName,token:t,key:r.key,name:(catalog.languages.find(l=>l.code===language)?.labelJa||'ことば')+'の参加者',viewLanguage:r.mode==='face'?sharedLanguage():language,language};}
function prepareConversation(mode){
 const existing=preparedConversations.get(mode);if(existing)return existing.promise;
 const entry={controller:new AbortController()};preparedConversations.set(mode,entry);
 entry.promise=(async()=>{
  const r={...await api('/rooms',{mode,groupChat:mode==='interpreter',unit:'数学'},{signal:entry.controller.signal}),creator:true};
  const t=await token();if(pageClosing||document.visibilityState!=='visible'||preparedConversations.get(mode)!==entry)throw Error('接続の準備を取り消しました。');recordResource('socketOpen');const ws=new WebSocket(config.api.replace(/^http/,'ws')+'/rooms/'+r.id+'/socket');
  const prepared={room:r,ws,messages:[],createdAt:Date.now()};entry.prepared=prepared;
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>{disposePreparation(prepared);reject(Error('接続の準備に時間がかかっています。'));},12000);
   const fail=()=>{clearTimeout(timeout);reject(Error('接続を準備できませんでした。'));};
   ws.onopen=()=>{if(pageClosing||document.visibilityState!=='visible'||preparedConversations.get(mode)!==entry){disposePreparation(prepared);fail();return;}ws.send(JSON.stringify(conversationAuth(r,t)));};
   ws.onerror=fail;ws.onclose=fail;
   ws.onmessage=e=>{try{const data=JSON.parse(e.data);if(data.type==='error'){fail();return;}
    if(data.type==='ready'){prepared.messages.push(data);clearTimeout(timeout);resolve();}
    else if(data.type==='participants'){prepared.messages=prepared.messages.filter(m=>m.type!=='participants');prepared.messages.push(data);}
   }catch{fail();}};
  });
  ws.onerror=()=>{};ws.onclose=()=>{disposePreparation(prepared);if(preparedConversations.get(mode)===entry)preparedConversations.delete(mode);};
  if(document.visibilityState!=='visible'||preparedConversations.get(mode)!==entry){disposePreparation(prepared);throw Error('接続の準備を取り消しました。');}prepared.heartbeat=setInterval(()=>{if(ws.readyState===1)ws.send(JSON.stringify({type:'ping'}));},25000);
  prepared.expiry=setTimeout(()=>{if(preparedConversations.get(mode)===entry){preparedConversations.delete(mode);disposePreparation(prepared);}},10*60000);
  return prepared;
 })().catch(error=>{disposePreparation(entry.prepared);if(preparedConversations.get(mode)===entry)preparedConversations.delete(mode);throw error;});
 return entry.promise;
}
async function takeConversation(mode){const prepared=await prepareConversation(mode);if(prepared.ws.readyState!==1){preparedConversations.delete(mode);disposePreparation(prepared);throw Error('接続できませんでした。タブを選び直してください。');}preparedConversations.delete(mode);clearInterval(prepared.heartbeat);clearTimeout(prepared.expiry);return prepared;}
function warmConversation(){ /* Network preparation only runs for the selected mode. */ }
const roomPreparations=new Map();
let requestedMode='face',modeActivation=0,modeTransition=Promise.resolve();
function activateTab(next){if(next==='student')next='lesson';requestedMode=next;const activation=++modeActivation;if(next!==tab){sessionEpoch++;}modeTransition=modeTransition.catch(showConnectionError).then(async()=>{if(activation!==modeActivation)return;if(room&&room.mode!==next){const previous=room.mode;await leave(false);}if(activation!==modeActivation)return;if(!room){await exitModeFullscreen();history.replaceState(null,'',location.pathname);}setTab(next);if(next==='interpreter'&&!room){const cached=preparedConversations.get(next)?.prepared;if(!cached||cached.ws.readyState!==1)showConversationPreparation(next);}if(['face','interpreter'].includes(next)&&tab===next&&!room)void create(next,{automatic:true});});return modeTransition;}
$$('[data-tab]').forEach(b=>{b.onclick=()=>void activateTab(b.dataset.tab);b.onkeydown=e=>{const tabs=$$('[data-tab]'),i=tabs.indexOf(b);let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;else if(e.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=tabs.length-1;else return;e.preventDefault();tabs[n].focus();void activateTab(tabs[n].dataset.tab);};});
const initAuth=singleFlight(async()=>{try{const [a,b]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js')]);authApi=b;firebaseApp??=a.initializeApp(config.firebase);const auth=authInstance??=b.getAuth(firebaseApp);await auth.authStateReady();if(!auth.currentUser)await b.signInAnonymously(auth);user=auth.currentUser;if(!authObserving){b.onAuthStateChanged(auth,u=>{user=u;});authObserving=true;}status('参加できます');queueMicrotask(()=>void refreshCatalog());}catch(e){status('接続できません');const failure=connectionFailure({code:'auth_unavailable'},{stage:'auth',endpoint:'https://identitytoolkit.googleapis.com',operation:'initial_auth'});connections.add({...failure.connection,online:navigator.onLine});showConnectionError(failure);}});
void listHistory().catch(()=>{});const ready=initAuth();
let catalogFollowupScheduled=false;
const refreshCatalog=singleFlight(async()=>{if(!user)return;const started=Date.now();try{const nextCatalog=selectableCatalog(await api('/catalog')),changed=JSON.stringify(catalog)!==JSON.stringify(nextCatalog);const fetchedAt=Date.now();if(nextCatalog._catalog?.refreshing===true&&!catalogFollowupScheduled){catalogFollowupScheduled=true;setTimeout(()=>{if(!pageClosing&&document.visibilityState==='visible')void refreshCatalog();},22000);}const retainSaved=nextCatalog._catalog?.source==='bundled'&&catalog._catalog?.source==='spreadsheet';if(!retainSaved)catalog=nextCatalog;try{localStorage.setItem('tsuyaku-catalog-v1',JSON.stringify(catalog));}catch{}if(changed&&!retainSaved){fillLanguages();renderReferences();}connections.add({stage:'api',operation:'catalog',code:'ok',endpoint:config.api,clientRequestMs:fetchedAt-started,catalogApplyMs:Date.now()-fetchedAt,catalogRevision:catalog._catalog?.revision,catalogSource:catalog._catalog?.source});}catch{message('保存済みの辞書を使っています。');}});
void ready.then(()=>refreshCatalog());
async function token(){await ready;if(!user)await initAuth();if(!user)throw Error('接続を確認してください。');return user.getIdToken();}
let lastSocketReceive=0;
let serviceBlockedUntil=0;
async function api(path,data,{signal}={}){if(Date.now()<serviceBlockedUntil&&['/rooms','/lessons/join'].includes(path))throw Object.assign(Error('サーバーの本日の利用上限に達しています。日本時間の翌朝9時以降に再度お試しください。'),{resourceFailure:{reason:'quota',retryable:false}});let auth;try{auth=await token();}catch(error){const failure=connectionFailure({code:'auth_unavailable'},{stage:'auth',endpoint:'https://identitytoolkit.googleapis.com',operation:'token'});connections.add({...failure.connection,online:navigator.onLine});failure.failureRecorded=true;throw failure;}if(signal?.aborted)throw signal.reason||new DOMException('Aborted','AbortError');if(path==='/translate')recordResource('translationRequest');if(path==='/rooms')recordResource('roomCreate');if(path==='/lessons/join')recordResource('lessonJoin');const operation=connectionOperation(path);return requestJson(config.api+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+auth,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000),referrerPolicy:'no-referrer'},{operation,onFailure:record=>{if(!signal?.aborted)connections.add({...record,online:navigator.onLine});}}).then(result=>{if(path==='/translate')recordResource('translationComplete');return result;}).catch(error=>{if(error.resourceFailure?.reason==='quota')serviceBlockedUntil=Math.floor(Date.now()/86400000)*86400000+86400000;throw error;});}
function showConnectionError(error){if($('#microphone').getAttribute('aria-busy')==='true')paintButton($('#microphone'),'接続できません','microphone-slash');const preparation=$('#call-invite .invite-preparing');if(preparation)preparation.textContent=error.resourceFailure?.reason==='quota'?'本日の利用上限':'接続できませんでした';if(error.resourceFailure?.reason==='quota'){status('本日の利用上限');if(['face','interpreter'].includes(tab)){paintButton($('#microphone'),'本日の利用上限','microphone-slash');$('#microphone').disabled=true;}}message(error.resourceFailure?.reason==='quota'?'本日の利用上限に達しました。時間をおいてお試しください。':'接続できませんでした。通信環境を確認して、もう一度お試しください。');}
function pauseNoisyRecognition(){if(!mic||!room)return;mic=false;microphoneActivation++;speechInputGate?.cancel();idleWatch.stop();stopRecognition();localStream?.getAudioTracks().forEach(t=>t.enabled=false);ledger.microphone(false);ledger.event('recognition_noise_pause');recordPause('noise',undefined,{mode:room.mode,scope:'microphone'});paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');message('認識できない音が続いたため、マイクを止めました。周囲の声や雑音も拾うことがあります。マイクを口元に近づけ、話すときにONにしてください。');clearTimeout(messageTimer);}
function showSpeechConnectionFailure(){message('音声認識APIへの接続を確認できないため、マイクを止めています。学校の管理者へ接続診断の結果をお伝えください。');clearTimeout(messageTimer);const button=el('button','接続を確認');button.type='button';button.onclick=showNetworkDiagnostics;$('#message').append(button);}
function showNetworkDiagnostics(){const n=el('div',undefined,'connection-diagnostics');n.append(el('p','学校の管理者へ：このアプリの翻訳先は '+config.api+' です。HTTPSのGET・POST・OPTIONSと、Authorization・Content-Typeヘッダーを含む通信をご確認ください。画面を表示するGitHub Pagesとは別の接続先です。学校の制限が原因かどうかは、拒否ログの確認が必要です。'));n.append(el('p','QRコードが出る前の失敗は、参加の認証やルーム作成の通信が原因です。チャット・授業は音声通話を行わず、翻訳した文字を配信します。'));const rows=el('div'),report=el('textarea');report.rows=10;report.readOnly=true;report.setAttribute('aria-label','接続診断結果');const run=el('button','接続を確認'),copy=el('button','結果をコピー');n.append(run,copy,rows,report);const refresh=()=>{report.value=JSON.stringify({app:'通訳君',schema:'tsuyaku-connection-v1',exportedAt:new Date().toISOString(),pageOrigin:location.origin,online:navigator.onLine,authentication:user?'ready':'unavailable',checks:connections.list(),analysis:explainConnection(connections.list(),{authentication:user?'ready':'unavailable',online:navigator.onLine,sessions:ledger.list()}),note:'network_or_corsはブラウザーが理由を開示しない通信失敗。学校の制限・DNS・TLS・CORSのどれかは、この値だけでは断定できません。接続キー・token・発言・氏名は含みません。'},null,2);};const labels={api_simple:'字幕・翻訳サーバー',api_headers:'ルーム作成と同じ通信形式'};const results={ok:'接続できました',network_or_cors:'通信失敗（制限・CORSなど）',timeout:'時間切れ',http_error:'HTTPエラー',invalid_response:'アプリ用の応答ではありません'};run.onclick=async()=>{run.disabled=true;rows.replaceChildren(el('p','確認しています…'));try{const checks=await probeNetwork(config.api);checks.forEach(check=>connections.add({...check,online:navigator.onLine}));rows.replaceChildren(...checks.map(check=>el('p',labels[check.stage]+'：'+results[check.code]+(check.status?'（'+check.status+'）':''))));const analysis=explainConnection(connections.list(),{authentication:user?'ready':'unavailable',online:navigator.onLine,sessions:ledger.list()});rows.append(el('h3','確認できた事実'),...analysis.facts.map(text=>el('p',text)),el('h3','原因の候補'),...analysis.candidates.map(item=>el('p',item.cause+'（'+item.confidence+'）：'+item.evidence)),el('h3','次の確認'),...analysis.nextSteps.map((text,i)=>el('p',(i+1)+'. '+text)),el('p',analysis.limitations));rows.append(el('p',checks.every(check=>check.code==='ok')?'この確認ではAPIへ接続できました。認証やルーム作成そのものの成功までは保証しません。':'この端末からAPIへ正常に接続できない項目があります。結果をコピーして、このチャットへ貼り付けてください。'));refresh();}catch{rows.replaceChildren(el('p','接続確認を完了できませんでした。通信を確認して、もう一度お試しください。'));}finally{run.disabled=false;}};copy.onclick=async()=>{refresh();try{await navigator.clipboard.writeText(report.value);copy.textContent='コピーしました';}catch{report.focus();report.select();message('診断欄をコピーして、このチャットへ貼り付けてください。');}};refresh();modal('接続の確認',n);void run.onclick();}
async function exitModeFullscreen(){document.body.classList.remove("mode-active");delete document.body.dataset.activeMode;}
async function create(mode,{automatic=false}={}){const button=$('#create-'+mode);if(button.disabled)return;button.disabled=true;const creationEpoch=sessionEpoch,lessonEpoch=lessonSelectionEpoch,controller=new AbortController();roomPreparations.set(mode,controller);try{if(mode!=='face')await ready;if(tab!==mode||room||sessionEpoch!==creationEpoch||mode==='lesson'&&(lessonEpoch!==lessonSelectionEpoch||lessonRole!=='teacher')||document.visibilityState!=='visible')return;if(mode==='face')faceSide='self';const prepared=mode==='interpreter'?await takeConversation(mode):null;const r=mode==='face'?{id:crypto.randomUUID(),mode:'face',local:true,unit:'',expires:Date.now()+86400000}:prepared?.room||await api('/rooms',{mode,groupChat:mode==='interpreter',unit:'数学'},{signal:controller.signal});if(tab!==mode||room||sessionEpoch!==creationEpoch||mode==='lesson'&&(lessonEpoch!==lessonSelectionEpoch||lessonRole!=='teacher')||document.visibilityState!=='visible'){disposePreparation(prepared);return;}await enter({...r,creator:true},prepared);if(mode==='interpreter')renderCallInvite();}catch(e){if(controller.signal.aborted||creationEpoch!==sessionEpoch||mode==='lesson'&&lessonEpoch!==lessonSelectionEpoch)return;await exitModeFullscreen();showConnectionError(e);if(!e.resourceFailure&&automatic&&mode==='face'&&tab==='face'&&!room){const retry=el('button','再試行');retry.onclick=()=>void activateTab('face');$('#message').append(retry);}}finally{if(roomPreparations.get(mode)===controller)roomPreparations.delete(mode);button.disabled=false;if(automatic&&requestedMode===mode&&tab===mode&&!room&&creationEpoch!==sessionEpoch&&document.visibilityState==='visible')void activateTab(mode);}}
$('#create-face').onclick=()=>create('face');$('#create-interpreter').onclick=()=>create('interpreter');async function enter(r,prepared=null){lessonParticipantsExpanded=false;latestParticipantSummary={active:0,peak:0,languages:{}};chatWaiting=false;chatRequests=[];chatWaitNotice='';const lessonEpoch=lessonSelectionEpoch;if(room||socket)await leave(false);if(r.mode==='lesson'&&(lessonEpoch!==lessonSelectionEpoch||tab!=='lesson')){disposePreparation(prepared);return;}enableConversationControls();recordResume();callStarted=false;room=r;role=r.creator?'teacher':null;if(r.mode==='lesson')chooseLessonRole(r.creator?'teacher':'student');mountConversation(r.mode);updateLiveActions();scheduleRoomExpiry();message('');ledger.begin(r.mode,r.mode==='interpreter'?callCaptionLanguages($('#source-language').value):[r.mode==='lesson'?'ja':$('#face-self-language').value,sharedLanguage(),'en'],r.resumePaused?r.ledgerId:null);participants=[];$('#participants').replaceChildren();intentionalClose=false;if(!r.local)chatAccess(true);records.clear();elements.clear();resetConversationContents();$$('[role=tabpanel]').forEach(n=>n.hidden=true);$('#live').hidden=false;$$('[data-tab]').forEach(b=>b.disabled=false);setTab(r.mode==='lesson'&&!r.creator?'student':r.mode);document.body.classList.add('mode-active');document.body.dataset.activeMode=r.mode;history.replaceState(null,'',location.pathname+location.search);rememberCall();if(r.resumePaused&&r.mode==='interpreter'){callStarted=r.callStarted===true;backgroundCallPaused=true;intentionalClose=true;updateFace();$('#microphone').hidden=false;$('#text-form').hidden=false;updateLiveActions();renderCallInvite();paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');status('チャットを一時停止しました');message('チャット画面を復元しました。字幕の受信へ再接続します。話すときはマイクをONにしてください。');void resumeCallReception();return;}if(r.local){selfId='local';role='teacher';updateFace();$('#microphone').hidden=false;$('#text-form').hidden=false;status('話せます');return;}await connect(prepared);if(room===r&&!intentionalClose)startConnectionTimers();}
function startConnectionTimers(){if(backgroundCallPaused)return;clearInterval(refreshTimer);clearInterval(heartbeat);refreshTimer=setInterval(async()=>{const activeSocket=socket,epoch=sessionEpoch;try{if(activeSocket?.readyState===1){const refreshed=await user.getIdToken(true);if(socket===activeSocket&&epoch===sessionEpoch&&!backgroundCallPaused&&activeSocket.readyState===1)send({type:'reauth',token:refreshed});}}catch{message('ログインの更新に失敗しました。');}},45*60000);heartbeat=setInterval(()=>{if(!room||backgroundCallPaused||pageClosing)return;if(socket?.readyState===1&&lastSocketReceive&&Date.now()-lastSocketReceive>75000){ledger.event('socket_receive_timeout');status('再接続しています');socket.close(4000,'receive timeout');return;}send({type:'ping'});},25000);}
async function connect(prepared=null){const epoch=sessionEpoch;const t=await token();if(!room||epoch!==sessionEpoch||backgroundCallPaused||pageClosing)return;clearTimeout(reconnectTimer);status('接続しています');if(!prepared)recordResource('socketOpen');const r=room,ws=prepared?.ws||new WebSocket(config.api.replace(/^http/,'ws')+'/rooms/'+r.id+'/socket');socket=ws;lastSocketReceive=Date.now();const current=()=>socket===ws&&epoch===sessionEpoch&&room===r&&!backgroundCallPaused&&!pageClosing;
 ws.onopen=()=>{if(!current())return;ws.send(JSON.stringify({type:'auth',chatProtocol:1,displayName:r.displayName,token:t,key:r.key,name:(catalog.languages.find(l=>l.code===currentSource())?.labelJa||'ことば')+'の参加者',viewLanguage:r.mode==='face'?$('#face-other-language').value:r.mode==='lesson'?sharedLanguage():$('#source-language').value,language:r.mode==='face'?$('#face-self-language').value:r.mode==='lesson'?(role==='teacher'?'ja':sharedLanguage()):$('#source-language').value}));authTimer=setTimeout(()=>{if(current()&&connectedAt===null){ledger.event('auth_timeout');ws.close(4000,'authentication timeout');}},12000);};
 ws.onmessage=e=>{if(!current())return;lastSocketReceive=Date.now();try{void handle(JSON.parse(e.data)).catch(e=>message('接続を確認してください。 '+e.message));}catch{message('受信したデータを確認できませんでした。');}};
 ws.onerror=()=>{if(!current())return;ledger.event('socket_error',{online:navigator.onLine,visibility:document.visibilityState});status('再接続しています');};
 ws.onclose=e=>{if(!current()||intentionalClose)return;lessonBoard?.stop();if(recognition?.finishingCapture)stopRecognition();clearTimeout(authTimer);const now=Date.now();recoveryStartedAt??=now;lessonCaptionRecoveryAt=null;if(!navigator.onLine){connectedAt=null;stopRecognition(true);status('通信が切れました・再接続待ち');return;}reconnectAttempts++;if(!mayReconnect(e.code,reconnectAttempts,navigator.onLine)){intentionalClose=true;stopRecognition();mic=false;ledger.microphone(false);localStream?.getAudioTracks().forEach(t=>t.enabled=false);clearInterval(heartbeat);clearInterval(refreshTimer);participants=[];$('#participants').replaceChildren();paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');status(room.connectionIssue||'接続を停止しました');message(e.code===1008?(room.connectionIssue||'参加の認証を確認してください。タブを選び直すと再開できます。'):'接続できないため再試行を停止しました。回線を確認してタブを選び直してください。');return;}const retryMs=navigator.onLine?retryDelay(reconnectAttempts):15000;ledger.event('reconnect',{code:e.code,wasClean:e.wasClean,openSeconds:connectedAt===null?0:(now-connectedAt)/1000,attempt:reconnectAttempts,retryMs,online:navigator.onLine,visibility:document.visibilityState});connectedAt=null;participants=[];$('#participants').replaceChildren();status('再接続しています');stopRecognition();reconnectTimer=setTimeout(()=>void reconnectAfterInterruption(r,epoch),retryMs);};if(prepared){for(const data of prepared.messages){if(current())await handle(data);}send({type:'language',language:currentSource()});}}
let pendingReconnect=null;
function retryConnection(){
 if(!room||room.joinBlocked||!navigator.onLine||socket?.readyState===0)return;
 if(pendingReconnect?.room===room&&pendingReconnect.epoch===sessionEpoch)return;
 intentionalClose=false;reconnectAttempts=0;clearTimeout(reconnectTimer);
 if(socket?.readyState===1)socket.close(4000,'manual reconnect');
 else void reconnectAfterInterruption();
}
async function reconnectAfterInterruption(activeRoom=room,epoch=sessionEpoch){
 const current=()=>room===activeRoom&&sessionEpoch===epoch&&!intentionalClose&&!backgroundCallPaused&&!pageClosing&&!room?.joinBlocked;
 if(!current()||!activeRoom||!navigator.onLine||socket?.readyState===0||socket?.readyState===1)return;
 if(pendingReconnect?.room===activeRoom&&pendingReconnect.epoch===epoch)return;
 const attemptContext={room:activeRoom,epoch};
 pendingReconnect=attemptContext;
 try{await connect();if(current())startConnectionTimers();}
 catch(error){
  if(!current())return;
  ledger.event('reconnect_error');
  if(!navigator.onLine){status('通信が切れました・再接続待ち');return;}
  const attempt=++reconnectAttempts;
  if(!mayReconnect(1006,attempt,true)){status('再接続できませんでした');showConnectionError(error);return;}
  status('再接続しています');
  clearTimeout(reconnectTimer);
  reconnectTimer=setTimeout(()=>void reconnectAfterInterruption(activeRoom,epoch),retryDelay(attempt));
 }finally{if(pendingReconnect===attemptContext)pendingReconnect=null;}
}
window.addEventListener('online',()=>{if(!intentionalClose&&room){if(socket?.readyState===1){status('通信を確認しています');send({type:'ping'});}else if(socket?.readyState===3){clearTimeout(reconnectTimer);void reconnectAfterInterruption();}}});
window.addEventListener('online',syncSchoolUsage);
window.addEventListener('offline',()=>{if(room&&!room.local){ledger.event('network_offline');status('通信が切れました・再接続待ち');}});
navigator.mediaDevices?.addEventListener?.('devicechange',async()=>{void refreshLessonMicrophones();if(mic&&room){ledger.event('audio_device_changed');stopRecognition();await $('#microphone').onclick();localStream?.getTracks().forEach(t=>t.stop());localStream=null;message('音声機器が変わったためマイクを止めました。接続機器を確認して、マイクをONにしてください。');}});

function send(data){if(backgroundCallPaused||pageClosing||socket?.readyState!==1||data.type==='caption'&&connectedAt===null)return false;const sent=safeSocketSend(socket,data);if(sent)recordResource(data.type==='ping'?'heartbeat':'socketSend');return sent;}
function refreshDelivery(id){const record=records.get(id);if(record)renderCaption(record);}
function trackCaptionSend(cap){const ok=send(cap);if(cap.final){captionDelivery.sent(selfId+'_'+cap.id,cap.revision||0,ok);refreshDelivery(selfId+'_'+cap.id);}return ok;}
// A replay is also a fresh chance to acknowledge a lost display receipt. The server deduplicates it.
function acknowledgeCaption(record){if(!record?.final||!['ready','failed'].includes(record.status)||!record.id||record.id.startsWith(selfId+'_')||!elements.has(record.id))return;const current=records.get(record.id);if(!current||current.revision!==record.revision)return;if(send({type:'caption_received',id:record.id,revision:record.revision||0})){captionDelivery.displayed(record.id,record.revision||0);if(room?.mode==="lesson"&&role!=="teacher")ledger.lessonCaptionDisplayed(record.id);}}
function retryCaptionDelivery(){if(!room||room.local||backgroundCallPaused||pageClosing||document.visibilityState!=='visible'||socket?.readyState!==1)return;const sync=[];for(const job of captionDelivery.due()){if(!job.id.startsWith(selfId+'_'))continue;if(job.kind==='resend'){const cap=pending.get(job.id.slice(selfId.length+1));if(cap)trackCaptionSend(cap);}else sync.push(job.id);}if(sync.length)send({type:'caption_sync',ids:sync});for(const [id]of captionDelivery.rows)if(id.startsWith(selfId+'_'))refreshDelivery(id);}
setInterval(retryCaptionDelivery,3000);
function confirmLessonCaptionRecovery(data,previous){
 const language=sharedLanguage();
 if(lessonCaptionRecoveryAt===null||!data.final||data.status!=='ready'||data.id.startsWith(selfId+'_')||!data.translations?.[language]?.trim())return;
 const revision=data.revision??0;
 if(previous?.status==='ready'&&((previous.revision??0)>revision||((previous.revision??0)===revision&&previous.translations?.[language]?.trim())))return;
 const rendered=records.get(data.id);
 if(!elements.has(data.id)||rendered?.status!=='ready'||(rendered.revision??0)!==revision||rendered.translations?.[language]!==data.translations[language])return;
 ledger.event('lesson_caption_restored',{recoverySeconds:(Date.now()-lessonCaptionRecoveryAt)/1000});
 lessonCaptionRecoveryAt=null;
 status('接続中');
}
async function handle(data){
 if(room?.mode==='lesson' && data.type?.startsWith('board_')){
  const activeRoom=room;
  if(data.type==='board_state'&&data.enabled)await loadLessonBoard();
  if(room===activeRoom)lessonBoard?.receive(data);
  return;
 }
 if(data.type==='ready')ledger.catchup((data.history||[]).length,data.historyTotal??(data.history||[]).length,data.historyTruncated===true);
 if(data.type==='participants'){latestParticipantSummary=data.summary||{active:(data.participants||[]).length,peak:(data.participants||[]).length,languages:{}};ledger.roster(latestParticipantSummary);}
 if(data?.type==='translation')data=guardCaptionTranslation(data);
 if(data.type==='join_waiting'){chatWaitNotice=data.ownerPresent===false?'作成者が不在です。戻ってから参加を承認できます。 / Waiting for the host': '';clearTimeout(authTimer);chatAccess(true);status('参加承認を待っています');renderChatParticipants();return;}
 if(data.type==='chat_requests'){chatRequests=data.requests||[];if(room?.mode==='interpreter'){renderChatParticipants();refreshGroupPanel();}return;}
 if(data.type==='join_declined'){const text=data.text;if(room)room.joinBlocked=true;try{sessionStorage.removeItem('tsuyaku-call-resume');}catch{}intentionalClose=true;chatAccess(true);clearTimeout(authTimer);clearInterval(heartbeat);clearInterval(refreshTimer);socket?.close();chatWaitNotice=text;renderChatParticipants();status('参加できませんでした');message(text);return;}
 if(data.type==='pong'){if(!chatWaiting&&room&&!room.local&&!backgroundCallPaused)status(lessonCaptionRecoveryAt===null?'接続中':lessonCaptionWaiting);return;}
 if(data.type==='caption_rejected'){const previous=records.get(data.id);for(const [id,cap]of pending)if(data.id===selfId+'_'+id&&(cap.revision??0)<=(data.revision??0))pending.delete(id);if(previous&&(previous.revision??0)<=(data.revision??0)){renderCaption({...previous,status:'failed',revision:data.revision??0,error:data.error||'翻訳待ちを送信できませんでした。',translations:{[previous.source]:previous.text},updating:false});}message(data.error||'もう一度伝えてください。');ledger.event('translation_queue_drop');return;}
 if(data.type==='error'){if(data.errorCode==='duplicate_tab'&&room)room.connectionIssue=data.error;refreshGroupPanel();ledger.event('server_error');message(data.error);if(room?.mode==='lesson')renderParticipants();return;}
 if(data.type==='ready'){const activeRoom=room,epoch=sessionEpoch;clearTimeout(authTimer);connectedAt=Date.now();lessonCaptionRecoveryAt=data.mode==='lesson'&&data.role==='student'&&!data.ended?(recoveryStartedAt??lessonCaptionRecoveryAt):null;if(recoveryStartedAt!==null)ledger.event('connection_restored',{recoverySeconds:(connectedAt-recoveryStartedAt)/1000,attempt:reconnectAttempts});recoveryStartedAt=null;reconnectAttempts=0;selfId=data.id;role=data.role;room.mode=data.mode;room.groupChat=data.groupChat===true;chatAccess(false);if(room.mode==='lesson'){lessonRole=role==='teacher'?'teacher':'student';mountConversation('lesson');$('#lesson-toolbar').hidden=false;}room.code=data.code||room.code;room.expires=data.expires||room.expires;scheduleRoomExpiry();rememberCall();updateLessonCode();room.unit=data.unit;updateFace();updateLiveActions();status(lessonCaptionRecoveryAt===null?'接続中':lessonCaptionWaiting);$('#microphone').hidden=room.mode==='lesson'&&role!=='teacher';$('#text-form').hidden=false;$('#invite').hidden=true;renderCallInvite();renderParticipants();if(room.mode==='lesson'&&(data.board||role==='teacher'&&lessonBoardEnabled())){await loadLessonBoard();if(room!==activeRoom||sessionEpoch!==epoch)return;lessonBoard.ready(data.board);}else lessonBoard?.reset();for(const r of data.history||[]){renderCaption(r);acknowledgeCaption(r);}for(const p of pending.values())trackCaptionSend(p);if(room!==activeRoom||sessionEpoch!==epoch)return;if(data.ended){await handle({type:'ended',board:!!data.board});return;}if(mic)startRecognition();return;}
 if(data.type==='unit_changed'&&room?.mode==='lesson'){if(role!=='teacher')room.unit=data.unit;return;}
 if(data.type==='language_changed'&&room.mode==='lesson'){if(role!=='teacher')setSharedLanguage(data.language,false);return;}
 if(data.type==='participants'){if(room.mode==='face')return;participants=data.participants||[];if(room.mode==='interpreter'&&participants.some(p=>p.id!==selfId))callStarted=true;rememberCall();updateLiveActions();renderCallInvite();renderParticipants();refreshGroupPanel();const own=participants.find(p=>p.id===selfId);if(room.mode==='lesson'&&role!=='teacher'&&own?.viewLanguage&&own.viewLanguage!==sharedLanguage())setSharedLanguage(own.viewLanguage,false);if(room.mode==='interpreter'&&participants.some(p=>p.id!==selfId)&&$('#modal').open&&$('#modal').dataset.kind==='invite')$('#modal').close();return;}
 if(data.type==='caption_accepted'){captionDelivery.accepted(data.id,data.revision||0);refreshDelivery(data.id);return;}
 if(data.type==='caption_delivered'){captionDelivery.delivered(data.id,data.revision||0,data.count,data.total);refreshDelivery(data.id);return;}
 if(data.type==='caption_pending'){if(!data.final)return;captionDelivery.received(data.id,data.revision||0);const previous=records.get(data.id);if(previous&&(previous.revision||0)>=(data.revision||0)&&previous.status==='ready')return;renderCaption({...data,translations:{[data.source]:data.text},status:'translating'});return;}
 if(data.type==='live_caption_ready'){
  if(faceLiveAttempt?.streamId===data.streamId)faceLiveAttempt.roomReady?.();
  return;
 }
 if(data.type==='live_caption'){
  if(data.language!==sharedLanguage()&&room?.mode==='lesson')return;
  if(room?.mode==='interpreter'&&data.language!==currentSource())return;
  if(!['interpreter','lesson'].includes(room?.mode)||typeof data.sender!=='string')return;
  const captionId=typeof data.streamId==='string'?data.sender+'_'+data.streamId+'_'+data.language:null;
  if(captionId&&records.has(captionId))return;
  let caption=roomLiveCaptions.get(data.sender);
  if(!caption){
   const panel=el('section',undefined,'small');
   panel.setAttribute('aria-label','Live翻訳の途中字幕');
   $('#captions').before(panel);
   caption={panel,timer:null};
   roomLiveCaptions.set(data.sender,caption);
  }
  const length=Number.isSafeInteger(data.characters)?data.characters:null;
  if(captionId&&caption.id===captionId&&length!==null&&caption.characters!==null&&length<caption.characters)return;
  caption.id=captionId;
  caption.characters=length;
  caption.panel.textContent=data.speaker+' · Live: '+data.text;
  if(captionId&&Number.isSafeInteger(data.characters)&&data.characters>=data.text.length){
   const id=captionId;
   const previous=receivedLiveSummaryOffsets.get(id)||0;
   if(data.characters>previous&&data.characters-data.text.length<=previous){
    const added=data.text.slice(previous-(data.characters-data.text.length));
    liveSummary.add(id+':live',added,true);
    receivedLiveSummaryOffsets.set(id,data.characters);
    if(receivedLiveSummaryOffsets.size>3000)receivedLiveSummaryOffsets.delete(receivedLiveSummaryOffsets.keys().next().value);
   }
  }
  clearTimeout(caption.timer);
  caption.timer=setTimeout(()=>{
   caption.panel.remove();
   roomLiveCaptions.delete(data.sender);
  },8000);
  return;
 }
 if(data.type==='caption')return;
 if(data.type==='translation'){
  if(data.final&&data.status==='ready'&&typeof roomLiveCaptions!=='undefined'){
   for(const [sender,preview] of roomLiveCaptions){
    if(preview.id!==data.id)continue;
    clearTimeout(preview.timer);
    preview.panel.remove();
    roomLiveCaptions.delete(sender);
    break;
   }
  }
  const previousResult=lessonCaptionRecoveryAt!==null?records.get(data.id):null;if(data.id.startsWith(selfId+'_')){speechPending=false;conversationUI?.refresh();}captionDelivery.received(data.id,data.revision||0);if(data.id.startsWith(selfId+'_'))captionDelivery.result(data.id,data.revision||0,data.status);if(data.status==='ready'&&!data.quality)data.quality=inspectTranslations(data.text,data.source,Object.keys(data.translations||{}),data.translations);data.updating=false;data.memorySource=data.memorySource||null;const rawId=[...localTimings.keys()].find(key=>{const t=localTimings.get(key);return data.id===selfId+'_'+(t.id||key)&&(t.revision??0)===(data.revision??0);});if(rawId){if(data.status==='ready'){const metrics=latencyFromTiming(localTimings.get(rawId),Date.now());ledger.timing(data.id+':'+(data.revision??0),metrics);}localTimings.delete(rawId);}ledger.caption(data,{selfId});wordUsage.caption(data,room?.mode);sharedWords.caption(data,room?.mode,selfId);if(data.id.startsWith(selfId+'_')&&!data.quality?.warnings.length&&!data.quality?.unmeasuredLanguages.length&&personalPhrases.observe(data))renderReferences();if(data.status==='ready')for(const id of data.usage?.bankKeys||[])void api('/dictionary/usage',{kind:'bank',id}).catch(()=>{});if(data.status==='failed'){const previous=records.get(data.id);if(previous?.status==='ready')renderCaption({...previous,updating:false});}renderCaption(data);confirmLessonCaptionRecovery(data,previousResult);acknowledgeCaption(data);if((data.revision??0)>=(records.get(data.id)?.revision??0))records.set(data.id,data);if(data.status==='failed')showTranslationFailure(data);for(const [id,p] of pending){if(data.id.endsWith('_'+id)&&(data.revision??0)>=(p.revision??0))pending.delete(id);}return;}
 if(data.type==='notice'){message(data.text);return;}
 if(data.type==='ended'){ledger.event('lesson_ended');
  if(data.board&&room?.mode==='lesson'&&lessonBoard?.active()){
    room.boardReview=true;
    lessonBoard.ended();
    ++microphoneActivation;
    stopRecognition();
    localStream?.getTracks().forEach(track=>track.stop());
    localStream=null;
    mic=false;
    idleWatch.stop();
    ledger.microphone(false);
    ledger.end();
    void syncSchoolUsage();
    updateLiveActions();
    message('授業が終了しました。発言から黒板と区間要約を確認できます。');
    return;
  }
  await leave(true);message('授業が終了しました。');return;}
}
async function ensureMicrophone(fresh=false){const epoch=sessionEpoch,activation=microphoneActivation;const lessonTeacher=room?.mode==='lesson'&&role==='teacher';const deviceId=lessonTeacher?$('#lesson-microphone-device').value:'';const voiceIsolation=lessonTeacher&&$('#lesson-voice-isolation').checked&&navigator.mediaDevices?.getSupportedConstraints?.().voiceIsolation===true;if(localStream&&(fresh||deviceId&&localStream.getAudioTracks()[0]?.getSettings?.().deviceId!==deviceId||microphoneUnavailable(localStream)||localStream.getAudioTracks().some(t=>t.muted))){const previous=localStream;localStream=null;previous.getTracks().forEach(t=>t.stop());}if(!localStream)localStream=await acquireMicrophone(()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,...(voiceIsolation?{voiceIsolation:{ideal:true}}:{}),...(deviceId?{deviceId:{exact:deviceId}}:{})},video:false}),()=>!!room&&epoch===sessionEpoch&&activation===microphoneActivation&&document.visibilityState==='visible');const stream=localStream;if(voiceIsolation&&stream.getAudioTracks()[0]?.getSettings?.().voiceIsolation!==true)message('このマイクでは端末の音声分離を確認できませんでした。');if(room?.mode==='lesson'&&role==='teacher')void refreshLessonMicrophones();for(const track of stream.getAudioTracks())track.onended=()=>{if(localStream!==stream||!mic)return;mic=false;ledger.microphone(false);ledger.event('microphone_device_ended');idleWatch.stop();stopRecognition();paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');message('マイクとの接続が切れました。イヤホンなどを確認し、マイクをONにし直してください。');};return localStream;}
let speechInputGate;let microphoneStarting=false,microphoneActivation=0,backgroundCallPaused=false;
document.addEventListener('pointerdown',event=>{
 if(!liveBadgePopup.hidden&&!liveBadge.parentElement.contains(event.target))setLiveBadgePopup(false);
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!liveBadgePopup.hidden){
  setLiveBadgePopup(false);
  liveBadge.focus();
 }
});
const liveBadge=$('#header-live-badge'),liveBadgePopup=$('#live-badge-popup');
liveBadge.onclick=()=>setLiveBadgePopup(liveBadgePopup.hidden);
$('#end-live-translation').onclick=async()=>{
 setLiveBadgePopup(false);
 disableLiveTranslation();
 hideLiveBadge();
 if(!mic)return;
 await $('#microphone').onclick();
 $('#microphone').focus();
};
$('#microphone').onclick=async event=>{if(!room||chatWaiting||microphoneStarting)return;if(!mic&&room.mode==='lesson'&&!$('#lesson-review-form').hidden){message('直前の字幕を送るか、取り消してください。');return;}if(!mic&&room.mode==='lesson'&&role==='teacher'&&$('#lesson-microphone-device').dataset.unavailable==='true'){message('選んだマイクが外れました。入力マイクを確認してください。');return;}if(!mic&&room.mode==='lesson'&&recognition?.finishingCapture){message('直前の発話を字幕にしています。少し待ってください。');return;}if(!mic&&typeof navigator!=='undefined'&&navigator.onLine===false){message('オフラインです。接続後にマイクをONにしてください。');return;}if(!mic&&!isRecognitionLanguage(currentSource())){setTextComposer(true);message('この言語は文字入力で利用できます。音声入力はまだ対応していません。');return;}const epoch=sessionEpoch,activation=++microphoneActivation,button=$('#microphone');microphoneStarting=true;button.disabled=true;try{if(!mic){speechPlayer.stop();if(room.mode==='face'&&faceLiveAttempt?.finishing){paintButton(button,'最後の字幕を受信しています','spinner');await faceLiveAttempt.finishing;if(!room||sessionEpoch!==epoch||activation!==microphoneActivation||document.visibilityState!=='visible')return;}paintButton(button,'マイクを準備しています','microphone');if(typeof speechConnectionNeedsCheck==='function'&&speechConnectionNeedsCheck(connections.list(),config.api)){paintButton(button,'接続を確認しています','microphone');const checks=await probeNetwork(config.api);if(!room||sessionEpoch!==epoch||activation!==microphoneActivation||document.visibilityState!=='visible')return;checks.forEach(check=>connections.add({...check,online:navigator.onLine}));if(!checks.every(check=>check.code==='ok')){paintButton(button,'マイクをONにする','microphone');showSpeechConnectionFailure();return;}}if(backgroundCallPaused){backgroundCallPaused=false;intentionalClose=false;await connect();if(sessionEpoch!==epoch||activation!==microphoneActivation)return;startConnectionTimers();}await ensureMicrophone(room.mode!=='lesson'||heldMicrophone===null);if(!room||sessionEpoch!==epoch||activation!==microphoneActivation||(document.visibilityState!=='visible'))return;mic=true;recordResume();if(speechPlayer.key&&!speechPlayer.paused){speechInputGate.begin();return;}void idleWatch.start(localStream);localStream.getAudioTracks().forEach(t=>t.enabled=true);startRecognition(false,{immediate:true});}else{mic=false;recordPause('manual',undefined,{mode:room.mode,scope:'microphone'});idleWatch.stop();if(!finishLiveCapture()&&(room.mode!=='lesson'||role!=='teacher'||!recognition?.finishCapture?.()))stopRecognition(true);localStream?.getAudioTracks().forEach(t=>t.enabled=false);}ledger.microphone(mic);ledger.event(mic?'mic_on':'mic_off');const stopLabel=room.mode==='lesson'&&role==='teacher'&&$('#lesson-single-speech').checked?'ここまでを字幕にする':'マイクをとめる';const finishing=!mic&&room.mode==='lesson'&&recognition?.finishingCapture;paintButton(button,finishing?'字幕を作成中':mic&&stopLabel==='ここまでを字幕にする'?'マイクを準備しています':mic?stopLabel:'マイクをONにする',finishing?'spinner':mic?'microphone':'microphone-slash');button.setAttribute('aria-pressed',mic);}catch(e){if(sessionEpoch!==epoch||activation!==microphoneActivation)return;mic=false;idleWatch.stop();stopRecognition();localStream?.getAudioTracks().forEach(t=>t.enabled=false);button.setAttribute('aria-pressed','false');paintButton(button,'マイクをONにする','microphone');ledger.microphone(false);ledger.event('microphone_error');message(microphoneHelp(e));}finally{microphoneStarting=false;button.disabled=false;if(room?.mode==='lesson')updateLiveActions();}};
let recognitionStartTimer,speechPending=false,speechPhase='waiting',recognitionRequestAt=null,recognitionRecovering=false;
let faceLiveAttempt,liveAttemptNumber=0;
function setLiveBadgePopup(open){
 liveBadgePopup.hidden=!open;
 liveBadge.setAttribute('aria-expanded',String(open));
}
function hideLiveBadge(){
 setLiveBadgePopup(false);
 liveBadge.hidden=true;
}

function stopFaceLiveTranslation(){
 const previous=faceLiveAttempt;
 faceLiveAttempt=null;
 hideLiveBadge();
 previous?.controller.abort();
 if(!previous?.paused)previous?.preview.remove();
}
function liveCaptureEnded(attempt,complete){
 if(liveTranslationEnabled())liveBadge.hidden=false;
 else hideLiveBadge();
 attempt.record(complete?'finished':'incomplete');
 attempt.preview.querySelector('[role=status]')?.remove();
}
function finishLiveCapture(){
 const attempt=faceLiveAttempt;
 if(!attempt?.finish)return false;
 if(attempt.finishing)return true;
 attempt.paused=room?.mode==='face'&&liveTranslationEnabled();
 if(attempt.paused)attempt.record('mic_paused');
 attempt.record('finish_requested');
 attempt.preview.querySelector('[role=status]')?.remove();
 attempt.flush?.();
 if(faceLiveAttempt!==attempt)return true;
 attempt.finishing=attempt.finish().then(complete=>{
  if(faceLiveAttempt!==attempt)return;
  attempt.finish=null;
  attempt.save?.(complete);
  liveCaptureEnded(attempt,complete);
 }).catch(()=>{
  if(faceLiveAttempt===attempt){attempt.finish=null;attempt.controller.abort();liveCaptureEnded(attempt,false);}
 });
 return true;
}
function pauseLiveTranslation(explanation){
 stopMicrophoneForConnection();
 liveBadge.hidden=false;
 message(explanation+' Liveモードで再試行するには、マイクをONにしてください。');
}
function beginLiveTranslation(retrying=false){
 if(!localStream||!liveTranslationEnabled())return false;
 const face=room.mode==='face';
 if(!face&&(!connectedAt||room.mode==='lesson'&&(role!=='teacher'||$('#lesson-single-speech').checked)))return false;
 const source=currentSource();
 const languages=face
  ? ['#face-other-language','#face-self-language'].map(id=>spokenLanguage($(id).value))
  : [...new Set(participants.filter(peer=>peer.id!==selfId).map(peer=>peer.viewLanguage||peer.language))].filter(language=>language!==source);
 if(!languages.length||languages.some(language=>!['ja','en','es'].includes(language))||face&&(new Set(languages).size!==2||!languages.includes('ja')))return false;
 const controller=new AbortController(),preview=el('section',undefined,'live-caption-preview');
 preview.setAttribute('aria-label','Live翻訳の試験字幕');
 const startedAt=performance.now(),liveStatus=el('p','Live翻訳に接続しています。');
 liveStatus.setAttribute('role','status');
 preview.append(liveStatus);
 let firstSubtitle=false;
 const captions=createLiveCaptionBuffer(languages);
 const captionGrid=el('div',undefined,face?'live-caption-grid live-caption-grid-face':'live-caption-grid');
 const liveBubbles=new Map(languages.map(language=>[language,{sourceDraft:"",bubble:null,timer:null,rows:[],pending:[],start:null,translationGroup:null,sequence:0}]));
 const outputs=new Map((face?[]:languages).map((language,index)=>{
  const card=el('div',undefined,'live-caption-card');
  if(face)card.dataset.faceSide=index===0?'other':'self';
  const label=catalog.languages.find(item=>item.code===language)?.labelJa||language;
  const heading=el('h3',face?(index===0?'相手':'自分')+' · '+label:label);
  const text=el('p');
  text.lang=language;
  card.append(heading,text);
  captionGrid.append(card);
  return [language,text];
 }));
 preview.append(captionGrid);
 const captionList=$('#captions');
 if(face)captionList.append(preview);
 else captionList.before(preview);
 const attempt=faceLiveAttempt={controller,preview};
 liveBadge.hidden=false;
 const elapsed=()=>Math.round(performance.now()-startedAt);
 const session=ledger.current,liveAttempt=++liveAttemptNumber;
 attempt.record=(stage,details={})=>{
  if(ledger.current===session)ledger.event('live_translation_'+stage,{liveAttempt,elapsedMs:elapsed(),...details});
 };
 attempt.record('start');
 const subtitleUpdates=new Map(),lastSubtitleAt=new Map();
 const fallback=error=>{
  if(faceLiveAttempt!==attempt||controller.signal.aborted)return;
  const reason=typeof error==='string'?error:error?.message;
  attempt.record('fallback',{liveReason:reason});
  const explanation={
   'live busy':'同時利用の上限に達しました。',
   'live budget':'Live翻訳に使えるアプリ予算が足りません。',
   'live key missing':'Live翻訳のAPIキーが設定されていません。',
   'live upstream 401':'OpenAIがAPIキーを認証できませんでした。',
   'live upstream 403':'OpenAIがLive翻訳へのアクセスを許可しませんでした。',
   'live upstream 404':'OpenAIのLive翻訳モデルに接続できませんでした。',
   'live upstream 429':'OpenAIの利用上限に達しました。',
   'capture timeout':'マイクから音声データを受け取れませんでした。',
   'subtitle timeout':'Live字幕の応答が時間内に届きませんでした。',
  }[reason]||'Live翻訳の接続を維持できませんでした。';
  if(face&&mic&&!retrying&&['connection failed','connection closed','audio unavailable','connection overloaded'].includes(reason)){
   attempt.paused=true;
   controller.abort();
   liveStatus.remove();
   if(beginLiveTranslation(true))return;
  }
  pauseLiveTranslation(explanation);

 };
 const lastSent=new Map(),pendingSnapshots=new Map(),translationLengths=new Map(),streamId=crypto.randomUUID();
 let revision=0;
 controller.signal.addEventListener('abort',()=>{
  for(const timer of pendingSnapshots.values())clearTimeout(timer);
  pendingSnapshots.clear();
 },{once:true});
 function publishSnapshot(language,output){
  if(face||!ownerToken||controller.signal.aborted)return;
  if(pendingSnapshots.has(language)){if(mic)return;clearTimeout(pendingSnapshots.get(language));}
  const publish=()=>{
   pendingSnapshots.delete(language);
   if(faceLiveAttempt!==attempt||controller.signal.aborted)return;
   if(!send({type:'live_caption',streamId,revision:++revision,language,text:output.textContent,characters:translationLengths.get(language),token:ownerToken})){
    fallback();
    return;
   }
   lastSent.set(language,performance.now());
  };
  const delay=mic?350-(performance.now()-(lastSent.get(language)??-Infinity)):0;
  if(delay<=0)publish();
  else pendingSnapshots.set(language,setTimeout(publish,delay));
 }
 let ownerToken;
 let roomOriginal='';
 attempt.flush=()=>{
  for(const language of [...pendingSnapshots.keys()])publishSnapshot(language,outputs.get(language));
 };
 attempt.save=complete=>{
  if(face||!ownerToken||(!complete&&!roomOriginal.trim()))return;
  for(const [language,output] of outputs){
   const text=captions.complete(language);
   if(!text&&output.textContent.trim())message('Live字幕が履歴の文字数上限を超えました。');
   if(text&&!send({type:'live_caption',streamId,revision:++revision,language,text,source,original:roomOriginal.trim(),token:ownerToken,final:true})){
    message('Live字幕を履歴に保存できませんでした。');
    return;
   }
  }
 };
 let tokenPromise;
 attempt.streamId=streamId;
 const getToken=()=>tokenPromise??=token().then(async token=>{
  ownerToken=token;
  controller.signal.throwIfAborted();
  if(!face)await new Promise((resolve,reject)=>{
   function finish(error){
    clearTimeout(timer);
    controller.signal.removeEventListener('abort',abort);
    attempt.roomReady=null;
    if(error)reject(error);else resolve();
   }
   const abort=()=>finish(controller.signal.reason);
   const timer=setTimeout(()=>finish(new Error('Room did not accept Live captions')),2500);
   attempt.roomReady=()=>finish();
   controller.signal.addEventListener('abort',abort,{once:true});
   if(!send({type:'live_caption',streamId,revision:++revision,language:languages[0],text:'',token})){
    finish(new Error('Room connection unavailable'));
   }
  });
  return token;
 });
 const sourceUpdates=new Map(), sourceDisplays=new Map();
 function shortLiveReply(text,source){
  const key=text.trim().toLowerCase().replace(/[\s\p{P}]/gu,'');
  if(languages.includes('es')){
   if(source==='ja'){
    if(key==='こんにちは')return 'Hola.';
    if(key==='おはよう'||key==='おはようございます')return 'Buenos días.';
   }
   if(source==='es'){
    if(key==='hola')return 'こんにちは。';
    if(key==='buenosdías'||key==='buenosdias')return 'おはようございます。';
   }
   return;
  }
  if(source==='ja')return key==='はい'?'Yes.':key==='いいえ'?'No.':undefined;
  return key==='yes'?'はい。':key==='no'?'いいえ。':undefined;
 }
 function paintLiveTranslation(state,group){
  if(group.row){
   const line=group.row.translation;
   const reply=shortLiveReply(group.row.source.textContent,group.row.source.lang);
   if(reply){
    if(!line.textContent.trim())state.paired=(state.paired||0)+1;
    line.textContent=reply;
    state.firstTranslationMs??=elapsed();
    delete line.dataset.pending;
    return;
   }
   if(!group.row.fragments.size&&!line.textContent.trim()&&group.text.trim())state.paired=(state.paired||0)+1;
   group.row.fragments.set(group.sequence,group.text);
   line.textContent=[...group.row.fragments].sort(([a],[b])=>a-b).map(([,value])=>value).join('').slice(-1000);
   delete line.dataset.pending;
  }else return;
  if(group.text.trim())state.firstTranslationMs??=elapsed();
 }
 function liveSourceMatches(rows,times){
  return rows.filter(row=>Number.isFinite(row.start)&&times.some(time=>time>=row.start-200&&time<=row.end+400));
 }
 function alignLiveTranslation(state){
  state.pending=state.pending.filter(group=>{
   const candidates=liveSourceMatches(state.rows,group.times);
   if(candidates.length!==1)return true;
   group.row=candidates[0];
   paintLiveTranslation(state,group);
   return false;
  });
 }
 function receiveLiveTranslation(state,event){
  const now=performance.now();
  let group=state.translationGroup;
  const gap=Number.isFinite(event.elapsedMs)&&Number.isFinite(group?.lastAudioMs)?event.elapsedMs-group.lastAudioMs:now-(group?.updatedAt??now);
  if(!group||gap>1800||/[。！？.!?]$/u.test(group.text.trim())){
   if(!event.delta.trim()||/^[。！？.!?]+$/u.test(event.delta.trim()))return;
   group={sequence:++state.sequence,text:'',times:[],updatedAt:now};
   state.translationGroup=group;
   state.pending.push(group);
   if(state.pending.length>40)state.pending.shift();

  }
  group.updatedAt=now;
  group.lastAudioMs=event.elapsedMs;
  group.text=(group.text+event.delta).slice(-1000);
  if(!group.row&&Number.isFinite(event.elapsedMs)){
   group.times.push(event.elapsedMs);
   if(group.times.length>120)group.times.shift();
  }
  if(!group.row)alignLiveTranslation(state);
  paintLiveTranslation(state,group);
 }
 function recoverMissingLiveTranslation(bubble,language,source){
  if(!bubble||bubble.recoveryScheduled)return;
  bubble.recoveryScheduled=true;
  const reply=shortLiveReply(bubble.source.textContent,source);
  if(reply){
   const state=liveBubbles.get(language);
   if(!bubble.translation.textContent.trim())state.paired=(state.paired||0)+1;
   bubble.translation.textContent=reply;
   delete bubble.translation.dataset.pending;
   state.firstTranslationMs??=elapsed();
   return;
  }
  setTimeout(async()=>{
   const {translation}=bubble;
   if(!translation.isConnected||translation.textContent.trim())return;
   try{
    const result=await api('/translate',{
     text:bubble.source.textContent,source,targets:[language],translationMode:'economy'
    },{signal:AbortSignal.timeout(6000)});
    if(!translation.isConnected||translation.textContent.trim())return;
    const fallback=result.translations?.[language]?.trim();
    if(fallback){
     translation.textContent=fallback;
     delete translation.dataset.pending;
     const state=liveBubbles.get(language);
     state.firstTranslationMs??=elapsed();
     state.paired=(state.paired||0)+1;
     attempt.record('missing_translation_recovered',{liveLanguage:language});
    }
   }catch{
    attempt.record('missing_translation_recovery_failed',{liveLanguage:language});
   }
  },1400);
 }
 function renderLiveBubble(language,event){
  const follow=captionList.scrollHeight-captionList.scrollTop-captionList.clientHeight<48;
  const state=liveBubbles.get(language),source=languages.find(code=>code!==language);
  if(event.field==='translation'){
   receiveLiveTranslation(state,event);
   if(follow)captionList.scrollTop=captionList.scrollHeight;
   return;
  }
  if(event.delta.trim())sourceUpdates.set(language,(sourceUpdates.get(language)||0)+1);
  for(const part of event.delta.match(/[^。！？.!?\n]+|[。！？.!?\n]/gu)||[]){
   if(Number.isFinite(event.elapsedMs)&&Number.isFinite(state.lastSourceAudioMs)&&event.elapsedMs-state.lastSourceAudioMs>1200){
    if(state.bubble)liveSummary.add(state.bubble,state.bubble.source.textContent);
    recoverMissingLiveTranslation(state.bubble,language,source);
    state.sourceDraft='';
    state.bubble=null;
    state.start=null;
   }
   if(Number.isFinite(event.elapsedMs))state.lastSourceAudioMs=event.elapsedMs;
   if(!state.sourceDraft.trim()&&part.trim())state.start=event.elapsedMs;
   state.sourceDraft=(state.sourceDraft+part).slice(-1000);
   const originalText=state.sourceDraft.trim();
   const boundary=/^[。！？.!?\n]$/u.test(part);
   const japanese=/[ぁ-ゖァ-ヺ一-龯]/u.test(originalText);
   const latin=/\p{Script=Latin}/u.test(originalText);
   if(source==='ja'?japanese:!japanese&&latin){
    if(!state.bubble){
     const card=el('article',undefined,'caption live-caption-card');
     const original=el('p'),translation=el('p');
     original.lang=source;
     translation.lang=language;
     translation.dataset.pending='翻訳待ち';
     const meta=el('div',undefined,'caption-meta');
     const sourceRow=el('div',undefined,'caption-line caption-line-source');
     const translationRow=el('div',undefined,'caption-line caption-line-primary');
     sourceRow.append(original);
     translationRow.append(translation);
     card.append(meta,sourceRow,translationRow);
     compactFaceCaption(card,{speaker:language===languages[0]?'自分':'相手'},{el,icon,modal});
     card.append(translationRow,sourceRow);
     state.bubble={card,source:original,translation,fragments:new Map(),start:state.start,end:event.elapsedMs};
     setTimeout(()=>{
      if(!translation.textContent)translation.dataset.pending='訳文なし';
     },6000);
     state.rows.push(state.bubble);
     if(state.rows.length>80)state.rows.shift();
     sourceDisplays.set(language,(sourceDisplays.get(language)||0)+1);
     captionList.querySelector('#empty-caption')?.remove();
     captionGrid.append(card);
     if(captionGrid.childElementCount>80)captionGrid.firstElementChild.remove();
    }
    state.bubble.source.textContent=originalText;
    state.firstSourceMs??=elapsed();
    if(Number.isFinite(event.elapsedMs))state.bubble.end=event.elapsedMs;
    alignLiveTranslation(state);
   }
   clearTimeout(state.timer);
   const finish=()=>{
    if(state.bubble)liveSummary.add(state.bubble,state.bubble.source.textContent);
    recoverMissingLiveTranslation(state.bubble,language,source);
    state.bubble=null;
    state.sourceDraft='';
    state.start=null;
   };
   if(boundary)finish();
   else state.timer=setTimeout(finish,1800);
  }
  if(follow)captionList.scrollTop=captionList.scrollHeight;
 }
 void startLiveTranslation({
  apiOrigin:config.api,languages,stream:localStream,getToken,signal:controller.signal,
  onTranscript:(language,event)=>{
   if(!face&&language===languages[0]&&event.field==='source'){
    roomOriginal=(roomOriginal+event.delta).slice(0,6000);
    liveSummary.add(streamId+':source:live',event.delta,true);
   }
   const caption=captions.append(language,event);
   if(caption===null){if(face&&event.field==='source')renderLiveBubble(language,event);return;}
   if(event.field==='translation'&&event.delta.trim()){
    const updates=(subtitleUpdates.get(language)||0)+1;
    subtitleUpdates.set(language,updates);
    lastSubtitleAt.set(language,elapsed());
    if(updates===1)attempt.record('language_first_subtitle',{liveLanguage:language});
   }
   if(!firstSubtitle&&event.field==='translation'&&event.delta.trim()){
    firstSubtitle=true;
    attempt.record('first_subtitle');
    liveStatus.remove();
   }
   if(face){renderLiveBubble(language,event);return;}
   const output=outputs.get(language);
   translationLengths.set(language,(translationLengths.get(language)||0)+event.delta.length);
   output.textContent=caption;
   publishSnapshot(language,output);
  },
  onFinalAudio:face?async(chunks,voiceEndMs)=>{
   if([...liveBubbles.values()].some(state=>state.rows.some(row=>Number.isFinite(row.end)&&Math.abs(row.end-voiceEndMs)<=750)))return;
   try{
    const pcm=new Int16Array(chunks.reduce((size,chunk)=>size+chunk.length,0));
    let offset=0;
    for(const chunk of chunks){pcm.set(chunk,offset);offset+=chunk.length;}
    const samples=Int16Array.from({length:Math.floor(pcm.length*2/3)},(_,i)=>pcm[Math.floor(i*1.5)]);
    const auth=await getToken();
    const query=new URLSearchParams({language:'auto',languages:languages.join(','),context:'live-tail'});
    const response=await fetch(config.api+'/transcribe?'+query,{
     method:'POST',headers:{Authorization:'Bearer '+auth,'Content-Type':'audio/wav'},body:encodeWav(samples,16000),signal:AbortSignal.timeout(6000)
    });
    if(!response.ok||controller.signal.aborted)return;
    const result=await response.json();
    const detected=result.language;
    const target=languages.find(language=>language!==detected);
    if(!languages.includes(detected)||!target||!result.text?.trim()||controller.signal.aborted)return;
    const state=liveBubbles.get(target);
    const normalized=text=>text.trim().toLowerCase().replace(/[\s\p{P}]/gu,'');
    if(state.rows.some(row=>normalized(row.source.textContent)===normalized(result.text)&&(!Number.isFinite(row.end)||Math.abs(row.end-voiceEndMs)<=2200)))return;
    renderLiveBubble(target,{field:'source',delta:result.text.trim()+'\n',elapsedMs:voiceEndMs});
   }catch{}
  }:undefined,
  onSubtitleDelay:()=>{attempt.record('subtitle_delayed',{liveReason:'subtitle timeout'});message('Live字幕を待っています。');},
  onFirstAudio:()=>attempt.record('first_audio'),
  onLanguageState:(language,stage,bytes)=>attempt.record('language_'+stage,{
   liveLanguage:language,
   ...(['closed','finishing'].includes(stage)?{liveAudioBytes:bytes,livePairedCaptions:face?(liveBubbles.get(language).paired||0):undefined,liveFirstSourceDisplayMs:liveBubbles.get(language).firstSourceMs,liveFirstTranslationDisplayMs:liveBubbles.get(language).firstTranslationMs,liveSubtitleUpdates:subtitleUpdates.get(language)||0,liveSourceUpdates:sourceUpdates.get(language)||0,liveSourceDisplays:sourceDisplays.get(language)||0,liveLastSubtitleMs:lastSubtitleAt.get(language)}:{}),
  }),
  onFallback:fallback,
 }).then(session=>{
  if(faceLiveAttempt===attempt){attempt.finish=session.finish;$('#header-live-badge').hidden=false;attempt.record('ready');}
  if(faceLiveAttempt===attempt)liveStatus.remove();
 }).catch(fallback);
 return true;
}
function stopRecognition(finish=false){stopFaceLiveTranslation();speechPending=false;speechPhase='waiting';recognitionRequestAt=null;clearTimeout(recognitionStartTimer);clearTimeout(recognitionRetryTimer);restarting=false;const previous=recognition;if(finish)previous?.finishFragment?.();recognition=null;recognitionKind=null;conversationUI?.refresh();previous?.abort();}
function startRecognition(fallback=false,{immediate=false}={}){stopRecognition(true);if(immediate){if(!pageClosing&&!backgroundCallPaused)startRecognitionNow(fallback);return;}const activeRoom=room,epoch=sessionEpoch,activation=microphoneActivation;recognitionStartTimer=setTimeout(()=>{if(room===activeRoom&&epoch===sessionEpoch&&activation===microphoneActivation&&!pageClosing&&!backgroundCallPaused)startRecognitionNow(fallback);},200);}
function startRecognitionNow(fallback=false){stopRecognition();const activeRoom=room,epoch=sessionEpoch;if(!fallback)recognitionRetries=0;if(!mic||!room||speechInputGate?.waiting||(document.visibilityState!=='visible'))return;if(liveTranslationEnabled()){if(beginLiveTranslation())return;if(room.mode!=='face')message('現在の言語または接続状態ではLive翻訳を開始できないため、通常の字幕で開始します。');else message('Liveは日本語と英語、または日本語とスペイン語の組み合わせに対応しています。通常翻訳で開始します。');}const lang=spokenLanguage(currentSource());if(!isRecognitionLanguage(lang)){mic=false;ledger.microphone(false);localStream?.getAudioTracks().forEach(t=>t.enabled=false);paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');setTextComposer(true);message('この言語は文字入力で利用できます。音声入力はまだ対応していません。');return;}const side=faceSide,automatic=room.mode==='face'&&faceAutomatic()&&[$('#face-self-language').value,$('#face-other-language').value].every(isRecognitionLanguage),pair=automatic?[$('#face-self-language').value,$('#face-other-language').value]:[];const noiseGuard=new RecognitionNoiseGuard();const observeRecognition=result=>{if(room===activeRoom&&epoch===sessionEpoch){ledger.recognitionObservation(automatic?pair:[lang],result);if(result.code==='filtered')ledger.recognitionFiltered(result.filterReason,result.languageDecision);if(result.code==='filtered'&&noiseGuard.observe(result.filterReason))pauseNoisyRecognition();}};const oneUtterance=room.mode==='lesson'&&role==='teacher'&&$('#lesson-single-speech').checked;let captureEndedWithoutSpeech=false;const manualRelease=oneUtterance&&heldMicrophone!==null;const heldCaptions=[];const reviewSpeech=oneUtterance&&$('#lesson-review-before-send').checked,reviewParts=new Map();const browserFactory=!oneUtterance&&!automatic&&!fallback&&!browserSpeechUnavailable.has(lang)?createBrowserRecognition({language:lang,Native:window.SpeechRecognition||window.webkitSpeechRecognition,onDiagnostic:result=>{observeRecognition(result);connections.add({stage:'browser_speech',operation:'transcribe',...result,online:navigator.onLine});}}):null;const realtimeFactory=automatic&&!fallback&&!realtimeUnavailable&&preferRealtime()?createRealtimeRecognition({recoverAudio:createRealtimeRecovery({endpoint:config.api+'/transcribe',getToken:token,acquireSlot:signal=>faceAiGate.acquire(signal),onUsage:seconds=>{observeRecognition({code:'sent'});recordResource('recognitionRequest');ledger.audio(seconds,'whisper');},onDiagnostic:result=>{observeRecognition(result);if(result.code==='ok')recordResource('recognitionComplete');if(result.code==='recognition_repair'&&room===activeRoom&&epoch===sessionEpoch)ledger.event('recognition_tail_join');connections.add({stage:'api',operation:'transcribe',endpoint:config.api,...result,online:navigator.onLine});},onUnmeasured:()=>{if(room===activeRoom&&epoch===sessionEpoch)ledger.unmeasuredRecognition();}}),endpoint:config.api.replace(/^http/,'ws')+'/transcribe-stream?languages='+encodeURIComponent([...new Set(pair)].join(',')),candidates:pair,getStream:()=>localStream,getToken:token,acquireSlot:signal=>faceAiGate.acquire(signal),onUsage:seconds=>ledger.audio(seconds,'stream'),onUnmeasured:()=>{if(room===activeRoom&&epoch===sessionEpoch)ledger.unmeasuredRecognition();},onDiagnostic:result=>{observeRecognition(result);if(result.code==='realtime_ready')recordResource('recognitionStreamOpen');if(result.code==='realtime_result')recordResource('recognitionStreamResult');if(result.code==='recognition_repair'&&room===activeRoom&&epoch===sessionEpoch)ledger.event('recognition_tail_join');connections.add({stage:'api',operation:'transcribe',endpoint:config.api,...result,online:navigator.onLine});}}):null;const usingRealtime=!!realtimeFactory,usingBrowser=!!browserFactory,fastServer=automatic&&preferRealtime()&&!usingRealtime;recognitionKind=usingRealtime?'realtime':usingBrowser?'browser':'server';ledger.recognitionMethod(recognitionKind);conversationUI?.refresh();const factory=realtimeFactory||browserFactory||createServerRecognition({endpoint:config.api+'/transcribe?language='+(automatic?'auto&languages='+encodeURIComponent([...new Set(pair)].join(',')):encodeURIComponent(lang))+(fastServer?'&profile=beam1':'')+'&context=school',captureProfile:oneUtterance?'baseline':fastServer?'fast':'responsive',oneUtterance,manualRelease,getStream:()=>localStream,getToken:token,acquireSlot:signal=>faceAiGate.acquire(signal),onUsage:seconds=>{observeRecognition({code:'sent'});recordResource('recognitionRequest');ledger.audio(seconds,'whisper');},onDiagnostic:result=>{observeRecognition(result);if(result.code==='ok')recordResource('recognitionComplete');if(result.code==='recognition_repair'&&room===activeRoom&&epoch===sessionEpoch)ledger.event('recognition_tail_join');connections.add({stage:'api',operation:'transcribe',endpoint:config.api,...result,online:navigator.onLine});}});recognition=new factory();const activeRecognition=recognition;recognition.onstart=()=>{if(oneUtterance&&mic&&recognition===activeRecognition&&room===activeRoom&&epoch===sessionEpoch)paintButton($('#microphone'),heldMicrophone===null?'ここまでを字幕にする':'離すと字幕にする','microphone');if(recognition===activeRecognition&&recognitionRecovering){recognitionRecovering=false;message('');}};recognition.onprogress=e=>{if(recognition!==activeRecognition)return;if(e.phase==='capturing'&&speechPhase!=='capturing')speechPending=true;if(['waiting','recovering'].includes(e.phase))speechPending=false;speechPhase=e.phase;recognitionRequestAt=e.requestStartedAt??null;conversationUI?.refresh();};recognition.setHints?.(()=>[...(automatic?pair.flatMap(code=>recognitionHints(catalog,code,room?.unit||'').slice(0,12)):recognitionHints(catalog,lang,room?.unit||'')),...translationMemory.hints(room?.unit||'')]);const prefix=crypto.randomUUID().slice(0,8);recognition.onresult=e=>{if(recognition!==activeRecognition||room!==activeRoom||sessionEpoch!==epoch)return;recognitionRetries=0;speechPending=false;conversationUI?.refresh();const r=e.results[e.resultIndex];if(!r?.[0]?.transcript?.trim())return;const detectedSide=automatic?speechSide(e.language,pair[0],pair[1],faceSide):side;if(automatic&&!detectedSide)return;if(!e.metadataOnly)noiseGuard.observe('accepted');if(automatic&&!e.metadataOnly&&faceSide!==detectedSide){faceDrafts.set(faceSide,$('#text-input').value);faceSide=detectedSide;$('#text-input').value=faceDrafts.get(faceSide)||'';updateFace();ledger.event('speaker_detected');}if(reviewSpeech){if(r.isFinal&&!e.metadataOnly)reviewParts.set(e.resultIndex,r[0].transcript.trim());return;}if(r.isFinal&&!e.metadataOnly){if(idleWatch.warned)message('');idleWatch.speech();}const cap={type:'caption',id:prefix+'_'+e.resultIndex,text:r[0].transcript,final:r.isFinal,revision:e.revision??0,continuing:e.continuing===true,metadataOnly:e.metadataOnly===true,...(room?.mode==='face'?speakerCaption(detectedSide,$('#face-self-language').value,$('#face-other-language').value):{})};const deliver=()=>{if(r.isFinal){const now=Date.now();if(!e.metadataOnly)localTimings.set(cap.id+':'+cap.revision,{id:cap.id,revision:cap.revision,kind:'speech',speechStartedAt:e.speechStartedAt,speechEndedAt:e.speechEndedAt,recognitionReadyAt:e.recognitionReadyAt??now,recognitionRun:e.recognitionRun,segmentSequence:e.segmentSequence,sentAt:now});pending.set(cap.id,cap);}submitCaption(cap,true);};if(manualRelease){if(r.isFinal)heldCaptions.push(deliver);}else deliver();};recognition.onerror=e=>{if(recognition!==activeRecognition)return;if(usingRealtime&&['network','timeout','service','model','billing','overloaded','interrupted'].includes(e?.error)&&mic&&room){realtimeUnavailable=true;ledger.event('realtime_fallback');message('リアルタイム認識を利用できないため、短区間の高速認識に切り替えました。次の発話から認識します。');startRecognition(true);return;}if(usingBrowser&&!['auth','not-allowed','service-not-allowed'].includes(e?.error)&&mic&&room){ledger.event('recognition_error',{recognitionCode:e?.error||'service'});browserSpeechUnavailable.add(lang);ledger.event('asr_fallback',{recognitionCode:e?.error||'service'});startRecognition(true);return;}ledger.event('recognition_error',{recognitionCode:['network','auth','quota','billing','input','model','service','timeout','overloaded','interrupted','audio-capture'].includes(e?.error)?e.error:'unknown'});if(e?.connectionIssue!==true&&['network','service','timeout','overloaded','interrupted'].includes(e?.error)&&mic&&room&&recognitionRetries<3){const attempt=++recognitionRetries,activeRoom=room;stopRecognition();ledger.event('asr_restart',{attempt});recognitionRecovering=true;message('音声認識をつなぎ直しています。');recognitionRetryTimer=setTimeout(()=>{if(mic&&room===activeRoom)startRecognition(true);},Math.min(4000,1000*attempt));return;}{ledger.event('asr_error');ledger.microphone(false);message(e.error==='auth'?'認証を更新できませんでした。通信を確認してから、マイクをONにしてください。':['not-allowed','service-not-allowed'].includes(e.error)?microphoneHelp({name:'NotAllowedError'}):e.message||'字幕の接続が途切れました。マイクを押し直すか文字で伝えてください。');mic=false;idleWatch.stop();stopRecognition();localStream?.getAudioTracks().forEach(t=>t.enabled=false);paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');if(e?.connectionIssue===true)showSpeechConnectionFailure();}};recognition.onlanguageuncertain=e=>{if(recognition!==activeRecognition)return;if(e?.reason==='outside_pair'&&Array.isArray(e.candidates)){const codes=e.candidates.filter(code=>catalog.languages.some(l=>l.code===code)).slice(0,3);if(codes.length){message('選択していない言語の可能性があります。');clearTimeout(messageTimer);const button=el('button','言語の候補を選ぶ');button.type='button';button.onclick=()=>{if(room!==activeRoom||epoch!==sessionEpoch||recognition!==activeRecognition){message('古い言語候補です。もう一度話すか、右上から言語を選んでください。');return;}message('');showLanguageOptions(codes,()=>room===activeRoom&&epoch===sessionEpoch&&recognition===activeRecognition);};$('#message').append(button);ledger.event('language_uncertain');return;}}message(e?.reason==='low_confidence'?'聞き取りが不確かなため、この区間は訳していません。もう一度話すか、文字で伝えてください。':e?.reason==='stock_outro'?'聞き取りに不確かな文章が含まれたため、訳を表示していません。もう一度話すか文字で伝えてください。':e?.reason==='fragment'?'文の続きだけを聞き取りました。文全体でもう一度話してください。':e?.reason==='outside_pair'?'選んだ2言語以外の可能性があります。右上から言語を選んでください。':'言語を確かめられませんでした。右上の言語を確認し、もう一度、短い文で話してください。');if(!['fragment','stock_outro','low_confidence'].includes(e?.reason))ledger.event('language_uncertain');};recognition.onrecovering=e=>{if(recognition!==activeRecognition)return;if(!['queue_overflow','stale_audio','stale_result'].includes(e?.reason))observeRecognition({code:'retry'});ledger.event(e?.reason==='queue_overflow'?'asr_queue_drop':'asr_retry',{recognitionCode:e?.reason});message(e?.reason==='stale_result'?'認識結果が遅れたため、この区間は表示していません。もう一度話してください。':e?.reason==='stale_audio'?'待機時間が長くなった音声は送信していません。もう一度話してください。':e?.reason==='queue_overflow'?'認識待ちが増えました。マイクは継続しています。短く区切ってもう一度話してください。':'音声認識の応答を確認できませんでした。マイクは継続中です。もう一度話してください。');};recognition.onCaptureFinished=reason=>{
 captureEndedWithoutSpeech=reason==='no_speech';
 if(!oneUtterance||recognition!==activeRecognition||room!==activeRoom||epoch!==sessionEpoch||!mic)return;
 mic=false;
 idleWatch.stop();
 localStream?.getAudioTracks().forEach(track=>track.enabled=false);
 ledger.microphone(false);
 ledger.event(reason==='no_speech'?'mic_no_speech_timeout':'mic_off');
 if(reason==='no_speech')message('発話を検出できなかったためマイクを止めました。話す直前にもう一度ONにしてください。');
 recordPause('idle',undefined,{mode:'lesson',scope:'microphone'});
 paintButton($('#microphone'),reason==='no_speech'?'マイクをONにする':'字幕を作成中',reason==='no_speech'?'microphone-slash':'spinner');
 $('#microphone').setAttribute('aria-pressed','false');
};recognition.onend=()=>{if(recognition!==activeRecognition)return;if(!mic){if(manualRelease&&room===activeRoom&&epoch===sessionEpoch)for(const deliver of heldCaptions)deliver();if(reviewSpeech&&room===activeRoom&&epoch===sessionEpoch&&reviewParts.size){$('#lesson-review-text').value=[...reviewParts.values()].join(' ');$('#lesson-review-form').hidden=false;$('#lesson-review-text').focus({preventScroll:true});}else if(reviewSpeech&&room===activeRoom&&epoch===sessionEpoch&&!captureEndedWithoutSpeech&&!$('#message').textContent.trim()){message('字幕にできませんでした。マイクに向かってもう一度話してください。');}stopRecognition();if(oneUtterance&&room===activeRoom&&epoch===sessionEpoch)paintButton($('#microphone'),'マイクをONにする','microphone-slash');return;}if(room&&!restarting){ledger.event('asr_restart');restarting=true;const activeRoom=room,epoch=sessionEpoch;recognitionRetryTimer=setTimeout(()=>{if(mic&&room===activeRoom&&epoch===sessionEpoch&&recognition===activeRecognition)startRecognition(fallback);},1000);}};recognition.start();}


let cloudSpeechEnabled=false;
const loadCloudSpeech=createSpeechCache((text,language,{signal}={})=>api('/speech/synthesize',{text,language},{signal}));
void ready.then(async()=>{if(!user)return;try{cloudSpeechEnabled=!!(await api('/speech/status')).enabled;}catch{}});
const speechPlayer=new CloudSpeechPlayer({cloud:{enabled:()=>cloudSpeechEnabled,load:loadCloudSpeech,Audio:window.Audio},engine:window.speechSynthesis,Utterance:window.SpeechSynthesisUtterance,onStartMetric:result=>ledger.playbackStarted(result),onChange:()=>{speechInputGate?.sync(!!speechPlayer.key&&!speechPlayer.paused);updateSpeechControls();},onError:error=>message(error==='unsupported'?'この端末では読み上げを使えません。':error==='speech-tap'?'音声の準備ができました。再生ボタンをもう一度押してください。':error==='speech-quota'?'今月のクラウド読み上げ上限です。管理画面で利用状況を確認できます。':error==='cloud-speech'?'音声を準備できませんでした。通信状態と管理画面の読み上げ残量を確認してください。':error==='filipino-voice-unavailable'?'フィリピノ語の専用音声が端末にありません。端末の読み上げ設定でフィリピノ語（Filipino／Tagalog）の音声を追加してください。':['language-unavailable','voice-unavailable'].includes(error)?'この言語の音声が使えません。端末の読み上げ設定で、この言語の音声を追加してください。':error==='not-allowed'?'音声の再生が端末に制限されています。もう一度再生ボタンを押してください。':'音声を開始できませんでした。もう一度再生するか、端末の読み上げ音声・音量・通信状態を確認してください。')});
$('#modal').addEventListener('close',()=>speechPlayer.stop());
speechInputGate=createSpeechInputGate({capture:()=>mic&&room&&localStream?{room,epoch:sessionEpoch,activation:microphoneActivation,stream:localStream}:null,valid:token=>mic&&room===token.room&&sessionEpoch===token.epoch&&microphoneActivation===token.activation&&localStream===token.stream&&!microphoneUnavailable(token.stream)&&document.visibilityState==='visible'&&!pageClosing&&!backgroundCallPaused&&!chatWaiting,suspend:()=>{idleWatch.stop();stopRecognition(true);localStream?.getAudioTracks().forEach(t=>t.enabled=false);ledger.microphone(false);ledger.event('speech_input_wait');},resume:()=>{void resumeMicrophoneAfterSpeech();},onWaiting:waiting=>{const button=$('#microphone');button.dataset.speechWaiting=String(waiting);paintButton(button,waiting?'読み上げ中・マイク待機':mic?'マイクをとめる':'マイクをONにする',waiting?'pause':mic?'microphone':'microphone-slash');button.setAttribute('aria-pressed',String(mic));button.title=waiting?'読み上げ後に再開します。押すとマイクを停止します。':'';}});
async function resumeMicrophoneAfterSpeech(){
 const activeRoom=room,epoch=sessionEpoch,activation=microphoneActivation;
 const current=()=>mic&&room===activeRoom&&sessionEpoch===epoch&&microphoneActivation===activation&&document.visibilityState==='visible'&&!pageClosing&&!backgroundCallPaused;
 try{
  if(!current())return;
  if(needsMicrophoneRefresh(localStream,navigator)){stopRecognition();ledger.event('microphone_reacquire');message('読み上げ後のマイク入力を再接続しています…');await ensureMicrophone(true);if(!current())return;}
  if(speechPlayer.key&&!speechPlayer.paused){speechInputGate.begin();speechInputGate.sync(true);return;}
  if(!current()||speechInputGate.waiting)return;
  localStream.getAudioTracks().forEach(t=>t.enabled=true);ledger.microphone(true);void idleWatch.start(localStream);startRecognition();ledger.event('speech_input_resume');message('');
 }catch(error){if(!current())return;mic=false;idleWatch.stop();stopRecognition();localStream?.getAudioTracks().forEach(t=>t.enabled=false);ledger.microphone(false);ledger.event('microphone_resume_failed');paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');message('読み上げ後のマイク入力を再開できませんでした。マイクをONにし直してください。'+microphoneHelp(error));}
}
function stopModalSpeech(){if(speechPlayer.key&&$$('#modal [data-speech-key]').some(n=>n.dataset.speechKey===speechPlayer.key))speechPlayer.stop();}
$('#modal').addEventListener('close',()=>{if(!$('#modal').open)stopModalSpeech();});
function updateSpeechControls(){for(const group of $$('[data-speech-key]')){const active=group.dataset.speechKey===speechPlayer.key,play=group.querySelector('[data-play]'),stop=group.querySelector('[data-stop]');const waiting=active&&speechPlayer.loading;const action=waiting?'準備中':active?(speechPlayer.paused?'再開':'一時停止'):'再生';play.setAttribute('aria-busy',String(waiting));group.dataset.speechState=waiting?'loading':active?(speechPlayer.paused?'paused':'playing'):'idle';const reference=group.closest('.reference-language');if(reference){reference.dataset.speechState=group.dataset.speechState;const paragraph=reference.querySelector('.reference-language-text');if(paragraph){const text=paragraph.dataset.speechText??paragraph.textContent;paragraph.dataset.speechText=text;const range=active?speechPlayer.range:null;const stamp=range?range.start+':'+range.end:'idle';if(paragraph.dataset.highlightRange!==stamp){paragraph.dataset.highlightRange=stamp;paragraph.replaceChildren();if(range){const word=el('span',text.slice(range.start,range.end),'speech-word-active');const spoken=el('span',text.slice(0,range.start),'speech-words-spoken');paragraph.append(spoken,word,document.createTextNode(text.slice(range.end)));}else paragraph.textContent=text;}}}play.replaceChildren(icon(waiting?'spinner':active&&!speechPlayer.paused?'pause':'play'));if(group.dataset.visibleSpeechLabel)play.append(el('span',group.dataset.visibleSpeechLabel+'を'+action));play.setAttribute('aria-label',group.dataset.speechLabel+(active?(speechPlayer.paused?'の読み上げを再開':'の読み上げを一時停止'):'を読み上げる'));if(waiting)play.setAttribute('aria-label',group.dataset.speechLabel+'の音声を準備中。押すと取り消し');play.title=waiting?'音声を準備しています。押すと取り消し':group.dataset.speechLabel+'を'+action;stop.hidden=!active;}}
function speechControls(text,lang,key,labeled=false){const group=el('div',undefined,'speech-controls'),play=el('button'),stop=el('button');group.dataset.speechKey=key;if(labeled){group.classList.add('speech-controls-labeled');group.dataset.visibleSpeechLabel=catalog.languages.find(l=>l.code===lang)?.labelJa||lang;stop.append(el('span','停止'));}group.setAttribute('role','group');group.dataset.speechLabel=(catalog.languages.find(l=>l.code===lang)?.labelJa||lang)+'の文';group.setAttribute('aria-label',group.dataset.speechLabel+'の読み上げ操作');play.dataset.play='';stop.dataset.stop='';play.append(icon('play'));stop.append(icon('stop'));stop.hidden=true;play.type=stop.type='button';play.setAttribute('aria-label',group.dataset.speechLabel+'を読み上げる');stop.setAttribute('aria-label',group.dataset.speechLabel+'の読み上げを停止');stop.title='停止';if(hasInternalMarker(text)||needsTranslationReview(text)){play.disabled=true;play.title='訳を確認してください';}play.onclick=()=>{if(play.disabled)return;speechInputGate.begin();speechPlayer.toggle(key,text,catalog.languages.find(l=>l.code===lang)?.speechCode||lang);};stop.onclick=()=>{speechPlayer.stop();if(play.isConnected)play.focus({preventScroll:true});};group.append(play,stop);return group;}

function renderCaption(r){if(typeof guardCaptionTranslation==='function')r=guardCaptionTranslation(r);const old=records.get(r.id)||{};if((r.revision??0)<(old.revision??0))return;const next={...old,...r};const chatChanged=!elements.has(r.id)||old.text!==next.text||old.status!==next.status||(old.revision||0)!==(next.revision||0);if(!isDisplayableCaption(next)&&!(['failed','translating'].includes(next.status)&&next.text))return;const view=sharedLanguage();const liveTarget=room?.mode==='interpreter'?$('#source-language').value:view;const codes=Array.isArray(next.liveAudience)?[...new Set([liveTarget,next.source])]:room?.mode==='interpreter'?chatCaptionLanguages(next,$('#source-language').value,selfId,chatEnglishVisible()):[...new Set(room?.mode==='face'?['ja',$('#face-self-language').value,$('#face-other-language').value,'en']:['ja',view,'en'])];if((['failed','translating'].includes(next.status)||!codes.some(code=>next.translations?.[code])||room?.mode==='interpreter'&&!next.translations?.[$('#source-language').value])&&!codes.includes(next.source))codes.unshift(next.source);const lines=codes.map(code=>({code,text:next.translations?.[code]||(code===next.source?next.text:'')})).filter(line=>line.text);if(!lines.length)return;const nearBottom=$('#captions').scrollHeight-$('#captions').scrollTop-$('#captions').clientHeight<100;let article=elements.get(r.id);if(!article){$('#captions .empty')?.remove();article=el('article',undefined,'caption');elements.set(r.id,article);$('#captions').append(article);}const faceEnglishOpen=article.querySelector('.face-caption-english')?.open===true;article.className='caption';delete article.dataset.chatSide;article.replaceChildren();const meta=el('div',undefined,'caption-meta');if(room?.mode==='interpreter'){const side=next.id.startsWith(selfId+'_')?'self':'other';article.dataset.chatSide=side;article.classList.add('caption-chat');const speaker=el('span',undefined,'chat-message-speaker'),symbol=el('span',undefined,'chat-person-icon');symbol.append(icon('user'));speaker.append(symbol,el('strong',side==='self'?'自分':room?.groupChat?participantLabel(next.speaker||'参加者',next.id.split('_')[0]):'相手'));meta.append(speaker);if(side==='other'&&$('#source-language').value!=='en'){const toggle=el('label',undefined,'chat-english-option'),check=el('input');check.type='checkbox';check.checked=chatEnglishVisible();check.setAttribute('aria-label','英語訳を表示');check.title='この端末の表示だけを切り替えます。翻訳の利用量は変わりません。';check.onchange=()=>setChatEnglish(check.checked,next.id);toggle.append(check,el('span','英語訳'));meta.append(toggle);}}else meta.append(el('span',room?.mode==='lesson'?(next.id.startsWith(selfId+'_')?'自分':next.speaker||'先生'):next.speaker||'参加者'));if(room&&!room.local&&next.id.startsWith(selfId+'_')){const delivery=captionDelivery.get(next.id);const text=deliveryLabel(delivery);if(text)meta.append(el('span',text,'caption-delivery'));if(['unsent','unconfirmed'].includes(delivery?.state)){const retry=el('button','送信を再試行','secondary');retry.type='button';retry.onclick=()=>{const cap=pending.get(next.id.slice(selfId.length+1));if(cap){captionDelivery.update(next.id,cap.revision||0,'manual-retry',{state:'sending',retries:0,syncs:0});trackCaptionSend(cap);}else{captionDelivery.update(next.id,next.revision||0,'manual-check',{state:'accepted',syncs:0,lastAttempt:Date.now()});send({type:'caption_sync',ids:[next.id]});}refreshDelivery(next.id);};meta.append(retry);}}if(next.status==='ready'&&room?.mode==='interpreter'&&!next.id.startsWith(selfId+'_')&&!next.translations?.[$('#source-language').value])meta.append(el('span','選択言語の訳がありません。原文を表示しています。','caption-progress'));if(next.status==='ready'&&room?.mode==='lesson'&&role!=='teacher'&&view!==next.source&&!next.translations?.[view])meta.append(el('span','この文には選択言語の訳がありません。新しい発言からこの言語で表示します。','caption-progress'));if(next.status==='failed'){meta.append(el('span',translationFailureSummary(next),'caption-progress'));if(!isTransportFailure(next))meta.append(el('span',next.error||'翻訳できませんでした。原文を残しています。','caption-progress'));appendTranslationRetry(meta,next);const input=el('button','文字で入力','secondary caption-action');input.type='button';input.onclick=()=>{if(!room)return;setTextComposer(true);if(!$('#text-input').value.trim())$('#text-input').value=next.text;$('#text-input').focus();};meta.append(input);}if(next.continuing)meta.append(el('span','続きのことばを待っています','caption-progress'));if(next.quality?.warnings.length){const notice=el('span','訳の確認が必要','caption-progress');notice.title='ルールによる確認の目印です。誤訳や精度を自動判定したものではありません。';meta.append(notice);}article.append(meta);for(const {code,text} of lines){const primaryCode=room?.mode==='face'?(next.speaker==='相手'?$('#face-self-language').value:$('#face-other-language').value):room?.mode==='interpreter'?(next.id.startsWith(selfId+'_')?next.source:$('#source-language').value):view;const line=el('div',undefined,'caption-line'+(code===primaryCode?' caption-line-primary':'' )+(code===next.source?' caption-line-source':' caption-line-translation'));line.dataset.language=code;const playback=speechControls(text,code,next.id+':'+code);if(next.continuing||next.updating||next.status!=='ready'){playback.querySelector('[data-play]').disabled=true;playback.querySelector('[data-play]').title='翻訳と文の確定後に再生できます';}const paragraph=el('p',text);paragraph.lang=spokenLanguage(code);paragraph.dir='auto';const languageLabel=el('small',catalog.languages.find(l=>l.code===code)?.labelJa||code,'caption-language');if(room?.mode==='interpreter')playback.append(languageLabel);else line.append(languageLabel);line.append(paragraph,playback);for(const warning of next.quality?.warnings||[])if(warning.language===code)line.append(el('small',qualityMessage(warning.code),'caption-progress'));article.append(line);}article.setAttribute('aria-busy',String(next.status==='translating'||!!next.updating));if(room?.mode==='face')compactFaceCaption(article,next,{el,icon,modal,englishOpen:faceEnglishOpen});if(next.status==='translating'||next.updating)article.append(createWaitingBubble(el));records.set(r.id,next);if(room?.mode==='lesson')lessonBoard?.caption(article,next);if(typeof liveSummary!=='undefined'&&next.final&&!next.continuing&&!next.updating&&(!old.final||old.continuing||old.updating||old.text!==next.text))liveSummary.add(r.id,(Array.isArray(next.liveAudience)?next.translations?.[liveTarget]||next.text:next.text)?.slice(typeof receivedLiveSummaryOffsets==='undefined'?0:receivedLiveSummaryOffsets.get(r.id)||0),false,Array.isArray(next.liveAudience)?6000:1200);if(room?.groupChat){const ordered=[...records.values()].sort((a,b)=>(a.sequence??Number.MAX_SAFE_INTEGER)-(b.sequence??Number.MAX_SAFE_INTEGER)||(a.at??0)-(b.at??0));for(const record of ordered){const node=elements.get(record.id);if(node)$('#captions').append(node);}}updateSpeechControls();if(room?.mode==='interpreter'){if(chatChanged)conversationUI?.followLatest();}else if(room?.mode==='lesson'&&role!=='teacher'){if(conversationUI?.shouldFollow())conversationUI.followLatest({primary:true});}else if(nearBottom)conversationUI?.followLatest();}
function setTextComposer(open){const composer=$('#text-toggle').parentElement;composer.classList.toggle('is-open',open);$('#text-toggle').setAttribute('aria-expanded',String(open));$('#text-toggle').setAttribute('aria-label',open?'文字入力を閉じる':'文字を入力する');$('#text-toggle').title=open?'文字入力を閉じる':'文字を入力する';$('#text-form').inert=!open;if(open)$('#text-input').focus();}
$('#text-toggle').onclick=()=>setTextComposer($('#text-toggle').getAttribute('aria-expanded')!=='true');
$('#text-input').addEventListener('compositionstart',()=>{$('#text-input').dataset.composing='true';});$('#text-input').addEventListener('compositionend',()=>{delete $('#text-input').dataset.composing;});$('#text-input').addEventListener('blur',()=>{delete $('#text-input').dataset.composing;});
$('#text-form').addEventListener('keydown',e=>{if(e.isComposing||$('#text-input').dataset.composing==='true'||e.keyCode===229)return;if(e.key==='Escape'){e.preventDefault();setTextComposer(false);$('#text-toggle').focus();}});
function clearLessonSpeechReview(){
 $('#lesson-review-form').hidden=true;
 $('#lesson-review-text').value='';
}
$('#lesson-single-speech').onchange=updateLiveActions;
const holdSpeechOption=$('#lesson-hold');
const holdSpeechPreference='tsuyaku-lesson-hold-v1';
try{holdSpeechOption.checked=localStorage.getItem(holdSpeechPreference)==='on';}catch{}
holdSpeechOption.onchange=()=>{
 try{localStorage.setItem(holdSpeechPreference,holdSpeechOption.checked?'on':'off');}catch{}
};
$('#lesson-voice-isolation').onchange=()=>{
 if(mic||microphoneStarting)return;
 localStream?.getTracks().forEach(track=>track.stop());
 localStream=null;
};
$('#lesson-microphone-device').onchange=()=>{
 $('#lesson-microphone-device').dataset.unavailable='false';
 if(mic||microphoneStarting)return;
 localStream?.getTracks().forEach(track=>track.stop());
 localStream=null;
};
const microphoneButton=$('#microphone');
let heldMicrophone=null;
function finishHeldMicrophone(event,cancelled=false){
 if(event.pointerId!==heldMicrophone)return;
 heldMicrophone=null;
 if(microphoneStarting){++microphoneActivation;paintButton(microphoneButton,'マイクをONにする','microphone');return;}
 if(!mic)return;
 if(cancelled){
  mic=false;idleWatch.stop();stopRecognition();
  localStream?.getAudioTracks().forEach(track=>track.enabled=false);
  ledger.microphone(false);
  paintButton(microphoneButton,'マイクをONにする','microphone');
  microphoneButton.setAttribute('aria-pressed','false');
  return;
 }
 void microphoneButton.onclick();
}
microphoneButton.addEventListener('pointerdown',event=>{
 if(event.button!==0||!event.isPrimary||!room||room.mode!=='lesson'||role!=='teacher'||mic||
  !$('#lesson-single-speech').checked||!holdSpeechOption.checked||microphoneButton.disabled)return;
 event.preventDefault();
 heldMicrophone=event.pointerId;
 microphoneButton.setPointerCapture(event.pointerId);
 void microphoneButton.onclick();
});
microphoneButton.addEventListener('keydown',event=>{
 if(!['Space','Enter'].includes(event.code)||room?.mode!=='lesson'||role!=='teacher'||
  !$('#lesson-single-speech').checked||!holdSpeechOption.checked)return;
 event.preventDefault();
 if(event.repeat||mic||heldMicrophone!==null||microphoneButton.disabled)return;
 heldMicrophone=event.code;
 void microphoneButton.onclick();
});
window.addEventListener('keyup',event=>{
 if(event.code!==heldMicrophone)return;
 event.preventDefault();
 finishHeldMicrophone({pointerId:event.code});
},true);
window.addEventListener('pointerup',event=>finishHeldMicrophone(event),true);
window.addEventListener('pointercancel',event=>finishHeldMicrophone(event,true),true);
window.addEventListener('blur',()=>{if(heldMicrophone!==null)finishHeldMicrophone({pointerId:heldMicrophone},true);});
microphoneButton.addEventListener('click',event=>{
 if(event.detail>0&&room?.mode==='lesson'&&role==='teacher'&&$('#lesson-single-speech').checked&&holdSpeechOption.checked)
  event.stopImmediatePropagation();
},true);
$('#lesson-review-discard').onclick=()=>{clearLessonSpeechReview();$('#microphone').focus();};
$('#lesson-review-form').onsubmit=event=>{
 event.preventDefault();
 if(room?.mode!=='lesson'||role!=='teacher'||$('#lesson-review-form').hidden)return;
 const text=$('#lesson-review-text').value.trim();
 if(!text||text.length>1000){message('字幕は1〜1000文字で入力してください。');return;}
 if(!navigator.onLine){message('接続が戻ってから字幕を送ってください。');return;}
 const cap={type:'caption',kind:'text',id:crypto.randomUUID(),text,final:true};
 pending.set(cap.id,cap);
 const sent=submitCaption(cap,false);
 clearLessonSpeechReview();
 $('#microphone').focus();
 if(!sent)message('再接続後に字幕を送ります。');
};
$('#text-form').onsubmit=e=>{e.preventDefault();if($('#text-input').dataset?.composing==='true')return;const text=$('#text-input').value.trim();if(!text||!room||chatWaiting)return;const cap={...(room.mode==='face'?speakerCaption(faceSide,$('#face-self-language').value,$('#face-other-language').value):{}),type:'caption',kind:'text',id:crypto.randomUUID(),text,final:true};const offline=typeof navigator!=='undefined'&&navigator.onLine===false;localTimings.set(cap.id,{kind:'text',sentAt:Date.now()});if(!offline)pending.set(cap.id,cap);const sent=submitCaption(cap,false,{offlineOnly:offline});if(offline&&!sent){localTimings.delete(cap.id);message('オフラインです。入力した文章は残しています。接続後に送信してください。');return;}if(sent||pending.has(cap.id))$('#text-input').value='';if(!sent)message('再接続後に送信します。');};
function inviteLink(){const url=new URL(location.href);url.hash=new URLSearchParams({room:room.id,key:room.key,mode:room.mode}).toString();return url.href;}
function renderCallInvite(){const n=$('#call-invite');if(tab!=='interpreter'||!room||room.mode!=='interpreter'||!room.creator){n.hidden=true;n.replaceChildren();return;}n.hidden=backgroundCallPaused||callStarted;if(n.dataset.room===room.id)return;n.dataset.room=room.id;n.replaceChildren();const inviteRoom=room;const input=el('input');input.readOnly=true;input.value=inviteLink();input.setAttribute('aria-label','相手に送るリンク');const preflight=el('button','マイクの確認','secondary invite-check');preflight.type='button';preflight.onclick=()=>deviceCheckPanel({el,modal,participants:()=>participants,isRecording:()=>mic});n.append(preflight);const canvas=el('canvas');canvas.className='qr';canvas.setAttribute('aria-label','チャットに参加するQRコード');const qrOpen=el('button',undefined,'invite-qr-open');qrOpen.type='button';qrOpen.setAttribute('aria-label','QRコードを大きく表示');qrOpen.append(canvas,el('small','タップで拡大'));qrOpen.onclick=()=>{if(room!==inviteRoom)return;const content=el('div',undefined,'chat-qr-dialog'),large=el('canvas');large.className='chat-qr-large';content.append(large,el('p','相手の端末で読み取ってください。','small'));if(room.groupChat)content.prepend(groupRequestList());modal('参加用QRコード',content);if(room.groupChat)$('#modal').dataset.kind='chat-group-invite';void qrModule.then(m=>m?.drawQr(large,input.value)).catch(()=>{});};n.append(qrOpen);void qrModule.then(m=>m?.drawQr(canvas,input.value)).catch(()=>{});const linkArea=el('div',undefined,'invite-link-area');const linkLabel=el('label','相手に送るリンク');input.id='call-invite-link';linkLabel.htmlFor=input.id;const row=el('div',undefined,'invite-link-row');const copy=el('button',undefined,'invite-copy');copy.type='button';copy.setAttribute('aria-label','リンクをコピー');copy.title='リンクをコピー';copy.append(icon('copy'));copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);if(room!==inviteRoom)return;copy.replaceChildren(icon('check'));copy.setAttribute('aria-label','コピーしました');copy.title='コピーしました';setTimeout(()=>{copy.replaceChildren(icon('copy'));copy.setAttribute('aria-label','リンクをコピー');copy.title='リンクをコピー';},2000);}catch{if(room!==inviteRoom)return;input.focus({preventScroll:true});input.select();message('招待リンクをコピーしてください。');}};row.append(input,copy);linkArea.append(linkLabel,row);n.append(linkArea);}
function download(name,text,type='text/csv;charset=utf-8'){const a=el('a'),content=type.startsWith('text/csv')&&!text.startsWith('\uFEFF')?'\uFEFF'+text:text,url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.hidden=true;document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}}
function appendTranslationRetry(meta,data){
 if(!data.id.startsWith(selfId+'_')||['quota','billing','auth','input','model'].includes(data.aiFailure?.reason)||(data.revision??0)>=100)return;
 const activeRoom=room,epoch=sessionEpoch,rawId=data.id.slice(selfId.length+1),button=el('button',isTransportFailure(data)?'接続を確認して再試行':'この文を再試行','secondary caption-action');button.type='button';button.title='この文をもう一度翻訳します。';
 button.onclick=async()=>{
  if(button.disabled)return;let latest=records.get(data.id);if(room!==activeRoom||sessionEpoch!==epoch||document.visibilityState!=='visible'||backgroundCallPaused||!latest||latest.status!=='failed'||(latest.revision??0)!==(data.revision??0)||pending.has(rawId))return;
  if(room.mode!=='face'&&currentSource()!==data.source){message('話すことばが変わっています。原文を文字入力から送ってください。');return;}
  button.disabled=true;if(isTransportFailure(data)){try{const checks=await probeNetwork(config.api);for(const check of checks)connections.add({...check,online:navigator.onLine});if(!checks.every(check=>check.code==='ok')){message('まだ接続を確認できません。学校のネットワーク管理者に、管理画面の接続確認結果を伝えてください。');return;}if(room!==activeRoom||sessionEpoch!==epoch||!button.isConnected||document.visibilityState!=='visible'||backgroundCallPaused)return;latest=records.get(data.id);if(!latest||latest.status!=='failed'||(latest.revision??0)!==(data.revision??0))return;}catch{message('接続を確認できませんでした。原文は残しています。');return;}finally{button.disabled=false;}}button.disabled=true;message('');const revision=(latest.revision??0)+1;localTimings.set(rawId+':'+revision,{id:rawId,revision,kind:'text',sentAt:Date.now()});ledger.event('translation_retry');submitCaption({type:'caption',kind:'text',id:rawId,text:data.text,source:data.source,final:true,revision,...(room.mode==='face'?{speakerSide:data.speaker==='相手'?'other':'self',speaker:data.speaker}:{})});
 };
 meta.append(button);
}
function showTranslationFailure(data){if(!data.failureRecorded)connections.add(data.connectionFailure?{...data.connectionFailure,online:navigator.onLine}:{stage:'api',operation:'translation',code:Number.isInteger(data.httpStatus)||data.aiFailure?'http_error':'invalid_response',endpoint:config.api,...(Number.isInteger(data.httpStatus)?{status:data.httpStatus}:{}),aiReason:data.aiFailure?.reason,aiCode:data.aiFailure?.code,aiEvidence:data.aiFailure?.evidence,aiModel:data.aiFailure?.model,online:navigator.onLine});message(isTransportFailure(data)?'通信を確認できないため翻訳できませんでした。原文は残しています。「接続を確認して再試行」を押してください。':data.error||'翻訳できませんでした。字幕の原文から、この文だけ再試行できます。');}
function stopMicrophoneForConnection(){if(!mic)return;++microphoneActivation;mic=false;idleWatch.stop();stopRecognition();localStream?.getAudioTracks().forEach(t=>t.enabled=false);ledger.microphone(false);ledger.event('translation_connection_pause');paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');}



async function leave(show=true,preserveLedger=false){lessonBoard?.reset();clearLessonSpeechReview();chatWaiting=false;chatRequests=[];if(['chat-group','chat-group-invite'].includes($('#modal').dataset.kind))$('#modal').close();if(!pageClosing)try{sessionStorage.removeItem('tsuyaku-call-resume');}catch{}idleWatch.stop();backgroundCallPaused=false;cancelLocalTranslations();const previousMode=room?.mode;intentionalClose=true;sessionEpoch++;captionDelivery.clear();if(socket?.readyState===1)send({type:'leave'});stopRecognition();localStream?.getAudioTracks().forEach(t=>t.enabled=false);speechPlayer.stop();ledger.save();if(!preserveLedger){ledger.end();void syncSchoolUsage();}clearTimeout(roomExpiryTimer);intentionalClose=true;clearTimeout(reconnectTimer);clearTimeout(authTimer);reconnectAttempts=0;recoveryStartedAt=null;lessonCaptionRecoveryAt=null;connectedAt=null;localTimings.clear();clearInterval(refreshTimer);clearInterval(heartbeat);stopRecognition();mic=false;socket?.close();socket=null;localStream?.getTracks().forEach(t=>t.stop());localStream=null;pending.clear();participants=[];$('#participants').replaceChildren();if($('#modal').dataset.kind==='invite')$('#modal').close();room=null;$('#panel-lesson').prepend($('#lesson-toolbar'));callStarted=false;$('#leave').hidden=true;resetConversationContents();records.clear();elements.clear();$('#call-invite').hidden=true;$('#call-invite').replaceChildren();delete $('#call-invite').dataset.room;$('#panel-interpreter>.entry-card').hidden=false;$('#panel-face').append($('#live'));updateFace();updateLessonCode();paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');$('#microphone').disabled=false;if(show){enableConversationControls();if(tab==='lesson')chooseLessonRole(null);await exitModeFullscreen();lastJoinCode='';$('#live').hidden=true;$$('[data-tab]').forEach(b=>b.disabled=false);setTab(tab);history.replaceState(null,'',location.pathname);status('退室しました');if(['face','interpreter'].includes(tab))void activateTab(tab);}}
function requestLeave(){if(role==='teacher'&&room?.mode==='lesson'&&!room.boardReview){const n=el('div');n.append(el('p','授業をおわると、生徒にことばが届かなくなります。'));const end=el('button','授業をおわる');end.onclick=()=>{send({type:'end'});$('#modal').close();if(!lessonBoard?.active())setTimeout(()=>void leave(),200);};const exit=el('button','じぶんだけホームにもどる');exit.onclick=()=>{$('#modal').close();void leave();};n.append(end,exit);modal('授業をおわりますか？',n);}else void leave();}
$('#leave').onclick=requestLeave;
window.addEventListener('pagehide',event=>{pageClosing=true;lessonBoard?.stop();if(event.persisted){suspendBackgroundInterpretation();if(room?.mode==='lesson'){++microphoneActivation;mic=false;idleWatch.stop();stopRecognition();localStream?.getTracks().forEach(t=>t.stop());localStream=null;ledger.microphone(false);paintButton($('#microphone'),'マイクをONにする','microphone');$('#microphone').setAttribute('aria-pressed','false');}return;}for(const entry of preparedConversations.values()){entry.controller?.abort();disposePreparation(entry.prepared); }preparedConversations.clear();rememberCall();ledger.end();void leave(false,true);});
const referenceTranslations=new Map();
function showReference(row,type){
 wordUsage.click(row,type);try{sharedWords.click(row,type);}catch{}
 if(!String(row.id||'').startsWith('personal-'))void api('/dictionary/usage',{kind:type==='phrase'?'phrase':'term',id:row.id}).catch(()=>{});
 const lang=sharedLanguage(),n=el('div',undefined,'reference-detail'),ja=type==='phrase'?row.jaText:row.descriptionJa||row.ja||row.title,en=type==='phrase'?row.enText:row.enText||row.en,translated=translationOf(row,lang);
 const addLanguage=(code,text)=>{const section=el('section',undefined,'reference-language'),heading=el('div',undefined,'reference-language-heading'),name=catalog.languages.find(l=>l.code===code)?.labelJa||code;const title=el('h3',name);title.id='reference-language-'+code;section.setAttribute('aria-labelledby',title.id);heading.append(title);if(text)heading.append(speechControls(text,code,'reference:'+type+':'+(row.id||row.ja||row.title)+':'+code));const paragraph=el('p',text||'この言語の訳はスプレッドシートにまだ登録されていません。',text?'reference-language-text':'reference-missing');paragraph.lang=text?spokenLanguage(code):'ja';section.append(heading,paragraph);n.append(section);};
 if(ja)addLanguage('ja',ja);if(lang!=='ja')addLanguage(lang,translated);if(en&&lang!=='en')addLanguage('en',en);modal(row.title||row.ja||row.jaText,n);if(type==='term'&&row.reading){const reading=el('span',row.reading,'modal-reading');reading.id='modal-reading';$('#modal-title').after(reading);}updateSpeechControls();
}
const sharedTerminal=localStorage.getItem('tsuyaku-device-mode')!=='personal',privateRows=new Map(),privateStorage={getItem:key=>privateRows.get(key)||null,setItem:(key,value)=>privateRows.set(key,value)};const translationMemory=new TranslationMemory(sharedTerminal?privateStorage:localStorage,sharedTerminal?new ReviewedStore(null):undefined);
const personalPhrases=new PersonalPhrases(sharedTerminal?privateStorage:localStorage);
const frequentSources=new FrequentSources(localStorage,{personal:!sharedTerminal});
const frequentButton=el('button','この端末の頻出候補','secondary');frequentButton.type='button';frequentButton.onclick=()=>{const content=el('div');content.append(el('p',sharedTerminal?'共有端末では同梱の定型文だけ記録します。会話原文は保存しません。':'原文の候補をこの端末に24時間・最大200件保存します。翻訳待ちやアプリ終了前でも保存します。'));content.append(el('p','2回以上の表現を自動で並べています。誤認識も含み得ます。確認済み訳ではなく、自動共有・AI送信・自動再利用はしません。'));const rows=frequentSources.list();if(!rows.length)content.append(el('p','繰り返し使った表現はまだありません。'));for(const row of rows)content.append(el('p',row.source+' · '+row.count+'回 · '+row.text));const clear=el('button','頻出候補を消す','secondary');clear.type='button';clear.onclick=()=>{frequentSources.clear();$('#modal').close();};content.append(clear);modal('この端末の頻出候補',content);};
const referenceCategory={phrase:'すべて',term:'すべて'};
function referenceCategoryName(row){
 const c=String(row.category||row.subject||'その他').trim();
 if(c==='あなたのよく使う文')return c;
 const groups={
 '授業・勉強':['授業・勉強','授業一般','数学','学習','成績','進路','体育','図工','水泳','句読点'],
 '持ち物・提出':['持ち物・提出','持ち物','提出物','服装'],
 '学校生活・行事':['学校生活・行事','学校生活','行事・部活動','行事','部活動','給食','生活','校内','学校','登下校','交通','友達'],
 '健康・安全':['健康・安全','休み・健康・安全','欠席・遅刻','安全','体調','健康'],
 '連絡・相談':['連絡・相談','会話・連絡','家族・相談','基本','面談','家庭','連絡','相談','その他','カテゴリー','追加されたことば'],
 'お金・手続き':['お金・手続き','手続き','お金','支払い','集金']};
 return Object.keys(groups).find(k=>groups[k].includes(c))||'連絡・相談';
}
const referenceVisibleLimits=new Map();let referenceRenderEpoch=0;
function referenceReturnFocus(previous){if(previous?.isConnected)return previous;const key=previous?.dataset?.referenceKey;return key?$$('[data-reference-key]').find(n=>n.dataset.referenceKey===key&&n.getClientRects().length):null;}
function renderReferences({preserveFilterScroll=true}={}){const focused=document.activeElement;const renderEpoch=++referenceRenderEpoch;for(const [type,list,q,rawRows]of[['phrase',$('#phrase-list'),$('#phrase-search').value,[...personalPhrases.list(),...schoolPhraseList().map(r=>({...r,...Object.fromEntries(Object.entries(r).filter(([code])=>translationField(code)).map(([code,text])=>[translationField(code),text])),jaText:r.ja,enText:r.en,title:r.ja,category:'学校の定型文'})),...catalog.phrases]],['term',$('#term-list'),$('#term-search').value,[...personalPhrases.list('term'),...catalog.glossary,...catalog.terms]]]){
 const rows=[...new Map(rawRows.map(r=>[r.jaText||r.ja||r.title,r])).values()];const categories=[...new Set(rows.map(referenceCategoryName))].sort((a,b)=>a==='あなたのよく使う文'?-1:b==='あなたのよく使う文'?1:a.localeCompare(b,'ja'));
 if(!categories.includes(referenceCategory[type]))referenceCategory[type]='すべて';
 const filters=$('#'+type+'-categories'),filterLeft=filters.scrollLeft;filters.replaceChildren(...['すべて',...categories].map(name=>{const button=el('button',name,'category-filter');button.type='button';button.dataset.referenceKey=JSON.stringify(['filter',type,name]);button.setAttribute('aria-pressed',String(referenceCategory[type]===name));button.onclick=()=>{const oldLeft=filters.scrollLeft;referenceCategory[type]=name;renderReferences({preserveFilterScroll:false});filters.scrollLeft=oldLeft;const selected=[...filters.children].find(b=>b.textContent===name);if(selected){selected.focus({preventScroll:true});requestAnimationFrame(()=>{if(renderEpoch+1!==referenceRenderEpoch)return;const target=selected.offsetLeft-filters.offsetLeft+selected.offsetWidth/2-filters.clientWidth/2;filters.scrollTo({left:Math.max(0,Math.min(target,filters.scrollWidth-filters.clientWidth)),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});});}};return button;}));filters.scrollLeft=filterLeft;if(preserveFilterScroll)requestAnimationFrame(()=>{if(renderEpoch===referenceRenderEpoch)filters.scrollLeft=filterLeft;});
 const query=q.normalize('NFKC').trim().toLowerCase();const found=rows.filter(r=>JSON.stringify(r).normalize('NFKC').toLowerCase().includes(query)&&(referenceCategory[type]==='すべて'||referenceCategoryName(r)===referenceCategory[type]));
 list.replaceChildren();for(const category of categories){const groupRows=found.filter(r=>referenceCategoryName(r)===category).sort((a,b)=>(Number(b.useCount)||Number(b.viewCount)||0)-(Number(a.useCount)||Number(a.viewCount)||0));if(!groupRows.length)continue;
 const section=el('section',undefined,'reference-group'),heading=el('h3',category,'reference-group-title');heading.append(el('span',String(groupRows.length),'reference-group-count'));const cards=el('div',undefined,'reference-group-cards');
 section.dataset.category=category;const limitKey=JSON.stringify([type,referenceCategory[type],query,category]);const pageSize=referenceCategory[type]==='すべて'&&!query?3:12;const visibleLimit=referenceVisibleLimits.get(limitKey)||pageSize;
 for(const row of groupRows.slice(0,visibleLimit)){const card=el('button',undefined,'reference-card');card.type='button';card.dataset.referenceKey=JSON.stringify(['card',type,row.id??row.jaText??row.ja??row.title]);const left=el('span',undefined,'reference-copy');left.append(el('span',row.title||row.ja||row.jaText,'reference-title'));if(type==='term'&&row.reading)left.append(el('span',row.reading,'reference-reading'));const badge=el('span',category,'reference-category');const arrow=el('i',undefined,'fa-solid fa-chevron-right');arrow.setAttribute('aria-hidden','true');card.append(left,badge,arrow);card.onclick=()=>showReference(row,type);cards.append(card);}section.append(heading,cards);if(groupRows.length>visibleLimit){const more=el('button',`あと${groupRows.length-visibleLimit}件 · 続きを見る`,'reference-more');more.type='button';more.dataset.referenceKey=JSON.stringify(['more',type,category]);more.setAttribute('aria-label',category+'の続きを見る');more.onclick=()=>{referenceVisibleLimits.set(limitKey,visibleLimit+pageSize);renderReferences();const group=[...list.querySelectorAll('.reference-group')].find(n=>n.dataset.category===category),target=group?.querySelectorAll('.reference-card')[visibleLimit];target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'});};section.append(more);}if(visibleLimit>pageSize){const less=el('button','少なく表示','reference-less');less.type='button';less.dataset.referenceKey=JSON.stringify(['less',type,category]);less.setAttribute('aria-label',category+'を少なく表示');less.onclick=()=>{referenceVisibleLimits.delete(limitKey);renderReferences();const group=[...list.querySelectorAll('.reference-group')].find(n=>n.dataset.category===category);group?.querySelector('.reference-more')?.focus({preventScroll:true});group?.scrollIntoView({block:'nearest'});};section.append(less);}list.append(section);
 }if(!found.length){const notice=el('p','見つかりませんでした。短いことばで検索するか、「すべて」を選んでください。');notice.setAttribute('role','status');list.append(notice);}
}if(focused?.dataset?.referenceKey&&!focused.isConnected)referenceReturnFocus(focused)?.focus({preventScroll:true});}
for(const type of ['phrase','term']){const categoryStrip=$('#'+type+'-categories');categoryStrip.addEventListener('wheel',event=>{if(event.ctrlKey||categoryStrip.scrollWidth<=categoryStrip.clientWidth)return;const delta=Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY;const unit=event.deltaMode===1?16:event.deltaMode===2?categoryStrip.clientWidth:1;const next=Math.max(0,Math.min(categoryStrip.scrollWidth-categoryStrip.clientWidth,categoryStrip.scrollLeft+delta*unit));if(next!==categoryStrip.scrollLeft){event.preventDefault();categoryStrip.scrollLeft=next;}},{passive:false});const input=$('#'+type+'-search'),clear=$('#clear-'+type);input.oninput=e=>{if(clear)clear.disabled=!input.value;if(!e.isComposing)renderReferences();};input.addEventListener('compositionend',()=>{if(clear)clear.disabled=!input.value;renderReferences();});input.enterKeyHint='search';input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();input.blur();}});if(clear)clear.onclick=()=>{input.value='';clear.disabled=true;renderReferences();input.focus();};}renderReferences();
function candidateForm(word='',language=sharedLanguage(),value=''){const n=el('form',undefined,'candidate-form'),term=el('input'),tr=el('textarea'),lang=el('select');term.maxLength=80;tr.maxLength=500;term.value=word.slice(0,80);tr.value=value;options(lang,language);n.append(label('ことば',term),label('訳',tr),label('言語',lang),el('p','内容を確認して送ってください。個人情報は入れないでください。確認後に共有辞書へ反映します。','reference-category'));const b=el('button','候補として送る'),notice=el('p',undefined,'form-feedback');b.type='submit';n.append(b,notice);const run=installFormTask({root:n,fields:[term,tr,lang],button:b,notice,validate:()=>!term.value.trim()?{field:term,message:'ことばを入力してください。'}:!tr.value.trim()?{field:tr,message:'訳を入力してください。'}:!catalog.languages.some(l=>l.code===lang.value)?{field:lang,message:'言語を選んでください。'}:null,request:()=>api('/dictionary/candidate',{term:term.value.trim(),translation:tr.value.trim(),language:lang.value}),onSuccess:()=>{message('スプレッドシートに候補を追加しました。');$('#modal').close();}});n.onsubmit=e=>{e.preventDefault();void run();};modal('ことば・訳の候補',n);}

function submitCaption(cap,speech=false,{offlineOnly=false}={}){if(!room||chatWaiting)return false;if(room.mode==='face'&&!cap.speaker)cap={...cap,speaker:cap.speakerSide==='other'?'相手':'自分'};const source=cap.source||currentSource(),unit=room?.unit||'';if(cap.final&&!cap.continuing)frequentSources.observe({id:selfId+'_'+cap.id,source,text:cap.text,revision:cap.revision||0});if(speech&&source==='ja')cap.text=translationMemory.corrected(cap.text,unit);const previous=records.get(selfId+'_'+cap.id);if(room?.mode==='face'&&cap.final){const targets=faceTranslationTargets(source,$('#face-self-language').value,$('#face-other-language').value,{economy:!preferRealtime()||![$('#face-self-language').value,$('#face-other-language').value].every(isRecognitionLanguage)});const cached=translationMemory.lookup(source,cap.text,targets,unit,catalog);if(cached){const same=cap.metadataOnly&&previous?.memorySource&&previous.text===cap.text;void handle({type:'translation',id:selfId+'_'+cap.id,source,text:cap.text,speaker:cap.speaker||(cap.speakerSide==='other'?'相手':previous?.speaker||'自分'),translations:cached.translations,status:'ready',final:true,revision:cap.revision??0,continuing:cap.continuing===true,at:Date.now(),latencyMs:0,memorySource:cached.source,usageId:same?previous.usageId:'local-'+cap.id+'-'+(cap.revision??0),usage:{inputTokens:0,outputTokens:0,cacheHit:true}});return true;}}if(offlineOnly)return false;if(cap.final){pending.set(cap.id,cap);if(!cap.metadataOnly)renderCaption({id:selfId+'_'+cap.id,text:cap.text,source,speaker:cap.speaker||(cap.speakerSide==='other'?'相手':previous?.speaker||'自分'),translations:{[source]:cap.text},final:true,revision:cap.revision??0,status:'translating',continuing:!!cap.continuing,updating:false,quality:undefined,memorySource:null});}if(room?.local){void translateLocally(cap,source);return true;}return trackCaptionSend(cap);}


const localJobs=new Map(),localRevisions=new Map(),localCompletions=new Map(),sessionTranslations=new Map();const faceAiGate=createAiGate(2),localActive=new Map();let localRequest,aiBlockedUntil=0,azureBlockedUntil=0;
const localJobAvailable=(key,job)=>!localActive.has(key)&&![...localActive.values()].some(controller=>controller.source===job.source&&controller.text===job.cap.text);
function cancelLocalTranslations(preserveCache=false){localJobs.clear();localRevisions.clear();localCompletions.clear();if(!preserveCache)sessionTranslations.clear();for(const controller of localActive.values())controller.abort();localActive.clear();localRequest=null;}
async function translateLocally(cap,source){
 const activeRoom=room;if(!activeRoom?.local)return;
 const revision=cap.revision??0,id=selfId+'_'+cap.id,previous=records.get(id);
 if(cap.metadataOnly){if(previous?.status==='ready'&&previous.text===cap.text)await handle({...previous,type:'translation',revision,continuing:false,usage:undefined});else localCompletions.set(cap.id,{text:cap.text,revision});return;}
 localRevisions.set(cap.id,revision);
 if(localJobs.size>=4&&!localJobs.has(cap.id)){message('認識待ちが増えています。文字でも伝えられます。');ledger.event('translation_queue_drop');pending.delete(cap.id);renderCaption({id,source,text:cap.text,final:true,revision,speaker:cap.speaker||'自分',status:'failed',translations:{[source]:cap.text},error:'翻訳待ちが増えたため、この文を送信していません。'});return;}
 localJobs.set(cap.id,{cap:{...cap},source,activeRoom,epoch:sessionEpoch,queuedAt:Date.now()});
 if(localActive.size>=2)return;
 try{while(localJobs.size&&localActive.size<2){
  const next=[...localJobs.entries()].find(([key,job])=>localJobAvailable(key,job));if(!next)return;const [key,job]=next;localJobs.delete(key);const controller=new AbortController();controller.source=job.source;controller.text=job.cap.text;localActive.set(key,controller);localRequest=controller;
  try{if(room!==job.activeRoom||sessionEpoch!==job.epoch)continue;
  const {cap,source}=job,revision=cap.revision??0,id=selfId+'_'+cap.id;
  const targets=faceTranslationTargets(source,$('#face-self-language').value,$('#face-other-language').value,{economy:!preferRealtime()||![$('#face-self-language').value,$('#face-other-language').value].every(isRecognitionLanguage)});
  const contextIndependent=source==='ja'&&/^(こんにちは|おはようございます|こんばんは)[。？?！!]?$/u.test(cap.text.trim());
  const preceding=[];for(const r of records.values()){if(r.id===id)break;if(r.text)preceding.push(r.text);}const context=contextIndependent?[]:preceding.slice(-3).map(text=>text.slice(0,480));
  const jobCatalog=catalog,clientCatalogRevision=jobCatalog._catalog?.revision;const queueMs=Math.max(0,Date.now()-job.queuedAt),lookupStarted=Date.now();const known=translationMemory.lookupAsync?await translationMemory.lookupAsync(source,cap.text,targets,job.activeRoom.unit,jobCatalog,true):translationMemory.lookup(source,cap.text,targets,job.activeRoom.unit,jobCatalog,true);if(room!==job.activeRoom||sessionEpoch!==job.epoch||controller.signal.aborted||localRevisions.get(cap.id)!==revision)continue;const clientLookupMs=Date.now()-lookupStarted;ledger.reuseLookup(known.diagnostic);const missing=known.missing;const cacheKey=JSON.stringify([source,cap.text,missing,room.unit,context,clientCatalogRevision]);
  const base={type:'translation',id,source,text:cap.text,speaker:cap.speaker||'自分',final:true,revision,continuing:!!cap.continuing,at:Date.now(),usageId:'local-'+cap.id+'-'+revision};
  let clientRequestMs=null,clientSlotWaitMs=null;const stampTiming=result=>({...result,usage:{...result.usage,translationTiming:{...result.usage?.translationTiming,clientQueueMs:queueMs,clientLookupMs,clientRequestMs,clientSlotWaitMs}}});const valid=()=>room===job.activeRoom&&sessionEpoch===job.epoch&&localRevisions.get(cap.id)===revision&&!controller.signal.aborted;
  try{
   let result=missing.length?sessionTranslations.get(cacheKey):{translations:known.translations,usage:{inputTokens:0,outputTokens:0,cacheHit:true},latencyMs:0,memorySource:known.source};
   if(result)result={...result,usage:{inputTokens:0,outputTokens:0,cacheHit:true},latencyMs:0};
   else{const economy=!preferRealtime()||![source,...missing].every(isRecognitionLanguage);if(economy&&Date.now()<azureBlockedUntil)throw Object.assign(Error('Azure無料翻訳の上限です。有料翻訳へは切り替えません。'),{aiFailure:{reason:'quota',scope:'azure'}});if(Date.now()<aiBlockedUntil){const free=economy&&!missing.includes('ja-easy')?await api('/translation/free-status'):null;if(!free?.enabled)throw Object.assign(Error('本日のAI利用上限です。じしょに登録された訳を使えます。'),{aiFailure:{reason:'quota'}});}
    const waitStarted=Date.now();const release=await faceAiGate.acquire(controller.signal);clientSlotWaitMs=Date.now()-waitStarted;try{if(!valid()||controller.signal.aborted)continue;const requestStarted=Date.now();try{result=await api('/translate',{text:cap.text,source,targets:missing,translationMode:economy?'economy':'fast',unit:job.activeRoom.unit,context,catalogRevision:clientCatalogRevision},{signal:controller.signal});}finally{clientRequestMs=Date.now()-requestStarted;}}finally{release();}
    if(valid()&&guardCaptionTranslation({source,text:cap.text,status:'ready',translations:result.translations}).status==='ready')sessionTranslations.set(cacheKey,result);if(sessionTranslations.size>100)sessionTranslations.delete(sessionTranslations.keys().next().value);
   }
   result=stampTiming(result);if(room===job.activeRoom&&sessionEpoch===job.epoch&&!valid())ledger.caption({...base,...result,status:'ready'},{selfId});if(valid()){const completion=localCompletions.get(cap.id);await handle({...base,...result,translations:{...result.translations,...known.translations},status:'ready',...(completion?.text===cap.text?{revision:completion.revision,continuing:false}:{})});}
  }catch(error){if(error.aiFailure?.reason==='quota'){const until=Math.floor(Date.now()/86400000)*86400000+86400000;if(error.aiFailure.scope==='azure')azureBlockedUntil=until;else aiBlockedUntil=until;}
   if(valid()){if(error.connectionIssue)stopMicrophoneForConnection();await handle({...base,translations:known.translations,status:'failed',connectionFailure:error.connection,failureRecorded:error.failureRecorded===true,error:error.message,aiFailure:error.aiFailure,httpStatus:error.httpStatus,usage:{...stampTiming({usage:error.usage}).usage,...(!error.usage?{unknown:true}:{})}});}
  }
  }finally{if(localActive.get(key)===controller)localActive.delete(key);localRequest=[...localActive.values()][0];}
 }}finally{if(localJobs.size&&localActive.size<2){const next=[...localJobs.values()].find(j=>localJobAvailable(j.cap.id,j));if(next)void translateLocally(next.cap,next.source);}}
}

const invite=new URLSearchParams(location.hash.slice(1));if(/^[a-f0-9]{32}$/.test(invite.get('room')||'')&&/^[a-f0-9]{32}$/.test(invite.get('key')||'')){const n=el('div'),lang=el('select'),displayName=el('input');displayName.maxLength=20;displayName.placeholder='例：Alex（本名でなくても大丈夫です）';const lessonInvite=invite.get('mode')==='lesson';nativeLanguageOptions(lang,lessonInvite?sharedLanguage():speakingLanguage());n.append(label('じぶんのことば / Your language',lang),el('p',lessonInvite?'先生のことばを読む・文字で返事をする言語を選びます。':'相手の言語ではなく、あなたが話す言語を選んでください。','small'));if(!lessonInvite)n.append(label('表示名（任意） / Name',displayName),el('p','新しい端末やサイトデータを消した端末では、作成者の承認が必要です。承認前の会話は表示されません。','small'));const b=el('button','この言語で参加 / Join');if(!lessonInvite){n.className='chat-join-panel';b.className='chat-join-button';b.prepend(icon('right-to-bracket'));}let joiningInvite=false,inviteCancelled=false,guestFeedback=null,paintGuestJoin=()=>{};b.type='button';const joinInvite=async()=>{if(joiningInvite)return;if(navigator.onLine===false){if(guestFeedback){guestFeedback.hidden=false;guestFeedback.replaceChildren(guestCopy('You are offline. Connect to the internet and try again.','オフラインです。接続してからもう一度お試しください。'));}else message('インターネット接続を確認してください。');return;}joiningInvite=true;inviteCancelled=false;b.disabled=true;lang.disabled=true;displayName.disabled=true;n.setAttribute('aria-busy','true');paintGuestJoin(true);if(guestFeedback)guestFeedback.hidden=true;try{await ready;if(inviteCancelled||!n.isConnected||!$('#modal').open)return;if(lessonInvite){await activateTab('lesson');chooseLessonRole('student');setSharedLanguage(lang.value);}else setSpeakingLanguage(lang.value);await enter({id:invite.get('room'),key:invite.get('key'),displayName:displayName.value.trim(),mode:lessonInvite?'lesson':'interpreter'});if(!inviteCancelled&&n.isConnected){joiningInvite=false;$('#modal').close();}}catch(e){if(!inviteCancelled&&n.isConnected&&guestFeedback){guestFeedback.hidden=false;guestFeedback.replaceChildren(guestCopy('Unable to join. Check the invitation and connection, then try again.','参加できませんでした。招待と接続を確認して、もう一度お試しください。'));}else if(!inviteCancelled&&n.isConnected)message(e.message);}finally{joiningInvite=false;b.disabled=false;lang.disabled=false;displayName.disabled=false;n.removeAttribute('aria-busy');paintGuestJoin(false);}};b.onclick=()=>void joinInvite();let guestCopy=()=>{};n.append(b);if(lessonInvite)modal('招待が届いています',n);else{
 n.setAttribute('data-ui-ignore','');n.lang='en';n.replaceChildren();
 let japaneseVisible=false;const bilingual=guestCopy=(en,ja)=>{const copy=el('span',undefined,'guest-copy'),english=el('span',en),japanese=el('span',ja,'guest-japanese');english.lang='en';japanese.lang='ja';japanese.hidden=!japaneseVisible;copy.append(english,japanese);return copy;};
 const languageLabel=el('label');languageLabel.append(bilingual('Your language','話す言語'),lang);lang.setAttribute('aria-label','Your language');
 const nameLabel=el('label');nameLabel.append(bilingual('Name (optional)','表示名（任意）'),displayName);displayName.placeholder='e.g. Alex';displayName.autocomplete='nickname';displayName.autocapitalize='words';displayName.spellcheck=false;displayName.setAttribute('aria-label','Name (optional)');
 const hint=el('p',undefined,'small guest-hint');hint.append(bilingual('Choose the language you speak.','あなたが話す言語を選んでください。'));
 guestFeedback=el('p',undefined,'guest-feedback');guestFeedback.setAttribute('role','status');guestFeedback.hidden=true;paintGuestJoin=busy=>{b.setAttribute('aria-busy',String(busy));b.replaceChildren(icon(busy?'spinner':'right-to-bracket'),bilingual(busy?'Joining…':'Join chat',busy?'参加しています…':'チャットに参加'));};paintGuestJoin(false);const form=el('form',undefined,'guest-join-form');b.type='submit';b.onclick=null;form.onsubmit=e=>{e.preventDefault();void joinInvite();};form.append(languageLabel,hint,nameLabel,guestFeedback,b);n.append(form);
 modal('You are invited',n);const dialog=$('#modal'),title=$('#modal-title'),close=$('#modal-close'),toggle=el('button','日本語','guest-japanese-toggle');dialog.classList.add('guest-invitation');dialog.addEventListener('close',()=>{if(joiningInvite){inviteCancelled=true;if(room?.id===invite.get('room'))void leave();}},{once:true});title.setAttribute('data-ui-ignore','');title.replaceChildren(bilingual('You are invited','招待が届いています'));close.setAttribute('aria-label','Close');toggle.id='guest-japanese-toggle';toggle.type='button';toggle.lang='ja';toggle.setAttribute('data-ui-ignore','');toggle.setAttribute('aria-label','Show Japanese / 日本語を表示');toggle.setAttribute('aria-pressed','false');n.id='guest-invitation-content';toggle.setAttribute('aria-controls',n.id);const announcement=el('span',undefined,'guest-display-announcement');announcement.setAttribute('role','status');announcement.setAttribute('aria-live','polite');n.append(announcement);close.before(toggle);
 toggle.onclick=()=>{const show=toggle.getAttribute('aria-pressed')!=='true';japaneseVisible=show;announcement.textContent=show?'Japanese shown / 日本語を表示しました':'Japanese hidden';toggle.setAttribute('aria-pressed',String(show));toggle.setAttribute('aria-label',show?'Hide Japanese / 日本語を非表示':'Show Japanese / 日本語を表示');for(const text of dialog.querySelectorAll('.guest-japanese'))text.hidden=!show;displayName.placeholder=show?'例：Alex':'e.g. Alex';lang.setAttribute('aria-label',show?'Your language / 話す言語':'Your language');displayName.setAttribute('aria-label',show?'Name (optional) / 表示名（任意）':'Name (optional)');};
}}


function currentSource(){return room?.mode==='lesson'?(role==='teacher'?'ja':sharedLanguage()):room?.mode==='face'?speakerInfo(faceSide,$('#face-self-language').value,$('#face-other-language').value).language:$('#source-language').value;}
function setFaceSpeaker(text){const automatic=faceAutomatic(),own=faceSide==='self';$('#face-speaker').textContent=automatic?(own?'自分':'相手'):'話す';$('#face-listener').textContent=automatic?(own?'相手':'自分'):'聞く';$('#face-language').setAttribute('aria-label',$('#face-speaker').textContent+'の言語');$('#face-listening-language').setAttribute('aria-label',$('#face-listener').textContent+'の言語');$('#face-speaker').title=faceAutomatic()?'選んだ2言語を自動判定':'交代ボタンで話す側を選択';$('#header-face-speaker').textContent=text;}
function renderFaceLanguages(){const own=faceSide==='self';setFaceSpeaker((own?'自分':'相手')+'が話す');options($('#face-language'),$(own?'#face-self-language':'#face-other-language').value);options($('#face-listening-language'),$(own?'#face-other-language':'#face-self-language').value);const button=$('#switch-speaker');button.hidden=faceAutomatic();$('#face-controls').dataset.automatic=String(faceAutomatic());button.replaceChildren(icon('arrow-right-arrow-left'),el('span','交代'));button.setAttribute('aria-label',(own?'相手':'自分')+'が話す番に交代する');button.title=button.getAttribute('aria-label');$('#face-controls').dataset.speaker=faceSide;if(typeof refreshEnglishGuides==='function')refreshEnglishGuides($('#face-controls'));}
function updateFace(){const face=room?.mode==='face';$('#face-controls').hidden=!face;$('#participants').hidden=face||room?.mode==='lesson'&&role!=='teacher'&&participants.some(p=>p.role==='teacher');if(!face){$('#text-input').placeholder='ことばを入力して送る';return;}renderFaceLanguages();$('#text-input').placeholder=(faceSide==='self'?'自分':'相手')+'のことばを入力';}

$('#face-language').onchange=()=>{if(room?.mode!=='face')return;const value=$('#face-language').value;speechPlayer.stop();stopRecognition(true);if(faceSide==='self')setSpeakingLanguage(value);else setSharedLanguage(value);updateFace();for(const record of [...records.values()])renderCaption(record);if(mic)startRecognition();};
$('#face-listening-language').onchange=()=>{if(room?.mode!=='face')return;const value=$('#face-listening-language').value;speechPlayer.stop();stopRecognition(true);if(faceSide==='self')setSharedLanguage(value);else setSpeakingLanguage(value);updateFace();for(const record of [...records.values()])renderCaption(record);if(mic)startRecognition();};
$('#switch-speaker').onclick=()=>{if(room?.mode!=='face')return;speechPlayer.stop();stopRecognition(true);faceDrafts.set(faceSide,$('#text-input').value);faceSide=faceSide==='self'?'other':'self';$('#text-input').value=faceDrafts.get(faceSide)||'';updateFace();if(mic)startRecognition();ledger.event('speaker_switch');};

function icon(name){return localIcon(name);}
function paintButton(button,text,name){const loading=button.id==='microphone'&&(text.includes('準備')||name==='spinner');button.replaceChildren(icon(loading?'spinner':name),el('span',loading&&text!=='字幕を作成中'?'準備中':text));if(button.id==='microphone'){button.setAttribute('aria-busy',String(loading));queueMicrotask(updateLiveActions);}if(typeof refreshEnglishGuides==='function')refreshEnglishGuides(button);}
function updateLessonCode(){const visible=room?.mode==='lesson'&&!!room.code;$('#lesson-code-card').hidden=!visible;$('#lesson-room-code').textContent=visible?room.code:'';}
$('#copy-lesson-code').onclick=async()=>{const activeRoom=room,code=activeRoom?.code;if(!code)return;try{await navigator.clipboard.writeText(code);if(room===activeRoom)message('ルームIDをコピーしました。');}catch{if(room===activeRoom)message('ルームID：'+code);}};
let joiningLesson=false,lastJoinCode='';async function joinLesson(){const input=$('#lesson-code-input'),checked=lessonCode(input.value),code=checked.value;input.value=code;if(joiningLesson)return;if(!checked.valid){input.setAttribute('aria-invalid','true');$('#join-status').textContent=checked.message;input.focus();return;}input.removeAttribute('aria-invalid');joiningLesson=true;lastJoinCode=code;$('#join-lesson').disabled=true;input.disabled=true;$('#join-status').textContent='授業に入っています…';const joinEpoch=sessionEpoch,lessonEpoch=lessonSelectionEpoch;try{const r=await api('/lessons/join',{code});if(tab!=='lesson'||sessionEpoch!==joinEpoch||lessonEpoch!==lessonSelectionEpoch||lessonRole!=='student')return;await enter(r);$('#join-status').textContent='';}catch(e){if(sessionEpoch!==joinEpoch||lessonEpoch!==lessonSelectionEpoch)return;await exitModeFullscreen();lastJoinCode='';$('#join-status').textContent=e.message;if(e.connectionIssue)showConnectionError(e);}finally{joiningLesson=false;input.disabled=false;$('#join-lesson').disabled=false;}}
$('#lesson-code-input').removeAttribute('pattern');
$('#join-lesson-form').onsubmit=e=>{e.preventDefault();void joinLesson();};$('#lesson-code-input').oninput=e=>{if(e.isComposing)return;const checked=lessonCode(e.target.value),code=checked.value;e.target.value=code;e.target.removeAttribute('aria-invalid');lastJoinCode='';$('#join-status').textContent=/^\d{4}$/.test(code)?'言語を確認して「授業に入る」を押してください。':'';};
$('#lesson-code-input').addEventListener('compositionend',e=>$('#lesson-code-input').oninput(e));
for(const [id,name]of [['microphone','microphone'],['leave','door-open'],['invite','user-plus']]){const b=$('#'+id);paintButton(b,b.textContent,name);}

function scheduleRoomExpiry(){clearTimeout(roomExpiryTimer);if(!room?.expires)return;const activeRoom=room;roomExpiryTimer=setTimeout(async()=>{if(room!==activeRoom)return;await leave(false);records.clear();elements.clear();$('#captions').replaceChildren();void listHistory().catch(()=>{});message('ルームの有効期限が切れました。タブを選び直して開始してください。');},Math.max(0,room.expires-Date.now()));}

// Open the default conversation once; invitation links keep their join dialog.
if(!(/^[a-f0-9]{32}$/.test(invite.get('room')||'')&&/^[a-f0-9]{32}$/.test(invite.get('key')||''))){
 const restoredMode=updateMode(sessionStorage);const resume=readCallResume();if(resume)void (resume.local?enter(resume):ready.then(()=>enter(resume))).catch(e=>showConnectionError(e));else if(restoredMode==='face')void create('face',{automatic:true});else void activateTab(restoredMode);
} resetConversationContents();



// Refresh only an idle screen; never interrupt speech, drafts or captions.
let checkingRelease=false;
function freshAppUrl(){
 const url=new URL('index.html',location.href);
 url.search=location.search;
 url.searchParams.set('release-check',String(Date.now()));
 return url;
}
function canAutoRefresh(){
 return document.visibilityState==='visible' && !document.querySelector('dialog[open]') &&
   !mic && !$('#text-input').value.trim() && !records.size &&
   !participants.some(p=>p.id!==selfId) && (!room || room.local) && !location.hash;
}
async function checkForAppUpdate(){
 if(checkingRelease || !canAutoRefresh())return;
 checkingRelease=true;
 try{
  const url=freshAppUrl();
  const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)return;
  const incomingDocument=new DOMParser().parseFromString(await response.text(),'text/html');
  const appScript=d=>d.querySelector('script[type="module"][src*="app.js"]')?.getAttribute('src');
  const styleRelease=d=>Array.from(d.querySelectorAll('link[rel="stylesheet"][href^="web/"]')).map(e=>e.getAttribute('href')).join('|');
  const incoming=appScript(incomingDocument);
  if(!incoming || (incoming===appScript(document) && styleRelease(incomingDocument)===styleRelease(document)))return;
  if(canAutoRefresh())location.replace(url);
 }catch{}finally{checkingRelease=false;}
}
setInterval(()=>void checkForAppUpdate(),60000);
window.addEventListener('focus',()=>void checkForAppUpdate());
window.addEventListener('pageshow',event=>{pageClosing=false;void resumeCallReception();if(event.persisted&&room?.mode==='lesson'&&socket?.readyState!==1&&!intentionalClose)void connect().then(()=>startConnectionTimers()).catch(e=>showConnectionError(e));void checkForAppUpdate();});
function suspendBackgroundInterpretation(){for(const controller of roomPreparations.values())controller.abort();roomPreparations.clear();for(const entry of preparedConversations.values())disposePreparation(entry.prepared);preparedConversations.clear();if(!room)++sessionEpoch;pauseConversation('background');}
function pauseConversation(reason='background'){
 if(reason==='background'&&!['face','interpreter','lesson'].includes(room?.mode))return;if(!room||room.joinBlocked)return;
 const wasActive=mic||microphoneStarting||localJobs.size>0||!!localRequest||room.mode==='interpreter'&&!backgroundCallPaused;
 ++microphoneActivation;mic=false;idleWatch.stop();stopRecognition();
 localStream?.getTracks().forEach(track=>track.stop());localStream=null;
 cancelLocalTranslations(true);if(room.local||room.mode==='face')pending.clear();localTimings.clear();
 ledger.microphone(false);
 if(room.mode==='interpreter'){
  backgroundCallPaused=true;intentionalClose=true;++sessionEpoch;
  clearTimeout(reconnectTimer);clearTimeout(authTimer);clearInterval(heartbeat);clearInterval(refreshTimer);
  socket?.close();socket=null;connectedAt=null;recoveryStartedAt=null;lessonCaptionRecoveryAt=null;reconnectAttempts=0;
  participants=[];$('#participants').replaceChildren();updateLiveActions();renderCallInvite();status('チャットを一時停止しました');
 }
 const button=$('#microphone');paintButton(button,'マイクをONにする','microphone');button.setAttribute('aria-pressed','false');
 if(wasActive){ledger.event(reason==='idle'?'idle_pause':'background_pause');recordPause(reason,undefined,{mode:room.mode,scope:room.mode==='interpreter'?'conversation':'microphone'});message(reason==='idle'?'発話がないためマイクを停止しました。再開するときはマイクをONにしてください。':room.mode==='interpreter'?'画面を離れたためチャットを一時停止しました。マイクをONにすると同じルームへ再接続します。':'画面を離れたためマイクを停止しました。再開するときはマイクをONにしてください。');}
}
let receptionResuming=false;
async function resumeCallReception(){
 if(receptionResuming||!room||room.joinBlocked||room.mode!=='interpreter'||!backgroundCallPaused||pageClosing||document.visibilityState!=='visible')return;
 receptionResuming=true;const activeRoom=room,epoch=sessionEpoch;backgroundCallPaused=false;intentionalClose=false;
 try{await connect();if(room!==activeRoom||epoch!==sessionEpoch||backgroundCallPaused||pageClosing)return;startConnectionTimers();ledger.event('caption_reception_resumed');message('字幕の受信へ再接続しています。話すときはマイクをONにしてください。');}
 catch(e){if(room===activeRoom&&epoch===sessionEpoch){backgroundCallPaused=true;intentionalClose=true;showConnectionError(e);}}
 finally{receptionResuming=false;}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void checkForAppUpdate();void resumeCallReception();if(!room&&['face','interpreter'].includes(tab))void activateTab(tab);}else suspendBackgroundInterpretation();});
window.addEventListener('pagehide',suspendBackgroundInterpretation);

// Presentation observes state changes without polling or starting network work.
function currentBudgetScenario(){if(!room)return null;const source=currentSource();let targets;if(room.mode==='interpreter'){const langs=participants.map(p=>p.language);targets=[...langs,...(langs.some(c=>c!=='en')?['en']:[])];}else if(room.mode==='lesson')targets=[...(role==='teacher'?[]:['ja']),...participants.filter(p=>p.role!=='teacher').map(p=>p.viewLanguage==='ja-easy'?'ja':p.viewLanguage||p.language).filter(Boolean)];else targets=faceTranslationTargets(source,$('#face-self-language').value,$('#face-other-language').value,{economy:!preferRealtime()||![$('#face-self-language').value,$('#face-other-language').value].every(isRecognitionLanguage)});return {mode:room.mode,source,targets};}
function conversationState(){return {mode:room?.mode,online:navigator.onLine,inputWaiting:$('#microphone').dataset.speechWaiting==='true',role:tab==='words'?null:room?.mode==='lesson'?(role||lessonRole):(tab==='lesson'?lessonRole:null),mic,preparing:$('#microphone').getAttribute('aria-busy')==='true',recognitionKind,speechPhase,speechPending,recognitionRequestAt,paused:backgroundCallPaused,connection:$('#connection').textContent,local:room?.local===true,translating:[...records.values()].some(r=>r.status==='translating'||r.updating)};}
conversationUI=installConversationUI({getState:conversationState});

// Flush bounded batches only while visible. Failures stay queued for a later foreground run.
setInterval(()=>{if(document.visibilityState==='visible'&&user)void sharedWords.flush().catch(()=>{});},60000);

// Daily observations are separate from the five-minute current connection diagnosis.
function explainConnection(checks,options={}){const result=explainRecentConnection(checks,options),now=options.now??Date.now(),day=new Date(now).toISOString().slice(0,10),today=(options.sessions||[]).filter(s=>new Date(s.startedAt).toISOString().slice(0,10)===day),errors=today.flatMap(s=>(s.events||[]).filter(e=>e.type==='recognition_error'));result.dailyObservations={utcDay:day,recognitionErrors:errors.length,recognitionCodes:[...new Set(errors.map(e=>e.recognitionCode||'unknown'))],speechTimingSamples:today.reduce((n,s)=>n+(s.speechLatencies||[]).length,0)};if(errors.length)result.facts.push('当日UTCの利用履歴：音声認識エラー '+errors.length+'回（'+result.dailyObservations.recognitionCodes.join(', ')+'）。現在の障害とは別の記録です。');if(today.length&&!result.dailyObservations.speechTimingSamples)result.facts.push('当日の発話から表示までの時間は未計測です。ブラウザー認識には発話時刻がないため、翻訳時間を体感待ち時間として扱いません。');return result;}

// UI copy refreshes independently of rooms, microphones and AI budgets.
let uiLabelsPending=false,uiLabelsLast=0;
try{applyEnglishLabels(JSON.parse(localStorage.getItem('tsuyaku-ui-labels-v1')));}catch{}
async function syncUiLabels(){if(document.hidden||uiLabelsPending||Date.now()-uiLabelsLast<45000)return;uiLabelsPending=true;uiLabelsLast=Date.now();try{await ready;if(!user)return;const result=await api('/ui-labels');if(applyEnglishLabels(result.labels))try{localStorage.setItem('tsuyaku-ui-labels-v1',JSON.stringify(result.labels));}catch{}}catch{}finally{uiLabelsPending=false;}}
void syncUiLabels();setInterval(syncUiLabels,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void syncUiLabels();});

function fitVisibleViewport(){const root=document.documentElement,v=window.visualViewport;const editable=document.activeElement?.matches('input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]');const height=v?Math.round(Math.min(innerHeight,v.height+(v.offsetTop||0))):innerHeight,inset=Math.max(0,Math.round(innerHeight-height));const keyboard=!!(v&&Math.abs(v.scale-1)<.01&&editable&&inset>100);for(const [name,value]of [['--visible-app-height',keyboard?height+'px':''],['--keyboard-inset',keyboard?inset+'px':'']]){if(value){if(root.style.getPropertyValue(name)!==value)root.style.setProperty(name,value);}else if(root.style.getPropertyValue(name))root.style.removeProperty(name);}if(root.dataset.keyboardOpen!==String(keyboard))root.dataset.keyboardOpen=String(keyboard);}
window.visualViewport?.addEventListener('resize',fitVisibleViewport);window.visualViewport?.addEventListener('scroll',fitVisibleViewport);window.addEventListener('resize',fitVisibleViewport);fitVisibleViewport();
