import {DOCUMENT_REVIEW_PRICE,documentUsageEstimate} from './cost-policy.js';
import {diagnosticCsvRows,analysisInsightLines} from './analysis-insights.js';
import {selectAnalysisSessions} from './analysis-session.js';
import {installDocumentKeyboardHost} from './document-keyboard-host.js';
import {documentQualityView} from './document-quality-view.js?v=1';
import {documentQaMetrics,documentQaMetricCells} from './document-qa-metrics.js?v=3';
import {createLiveSummarySetting} from './live-summary.js?v=20261113-summary-dialog-1';
import {createLiveTranslationSetting} from './live-translation-setting.js?v=20261112-display-benchmark-1';
import {improvementReport} from './analysis-focus.js?v=20261115-qa-yen-display';
import {createRecognitionCostView} from './recognition-cost-view.js?v=20261112-display-benchmark-1';
import {guardedStorage} from './storage-access.js?v=20261024-usability20-4';
const localStorage=guardedStorage(()=>globalThis.localStorage);
import {createServiceMonthView} from './service-month-view.js?v=20261102-recognition-outcome-1';
function adminDisclosure(el,title,nodes){const d=el('details',undefined,'admin-detail');d.append(el('summary',title),...nodes.filter(Boolean));return d;}
import {englishPrompt} from './ui-english.js?v=20261029-two-language-1';
import {createBudgetView,createMonthlyBudgetView,budgetLimitNote,COST_SOURCES} from './budget-view.js?v=20261119-photo-unlimited';
import {conversationPresentation} from './conversation-ui.js?v=20261029-communication50-1';
import {BUILD_ID,PRICES,costOf,percentile,analysisReport,translationTimingSummary} from './usage.js?v=20261103-storage-latency-1';
import {listHistory as storedHistory} from './history.js?v=20261006-school-1';
import {resourceSnapshot} from './resource-usage.js?v=20261103-storage-latency-1';
const listHistory=()=>localStorage.getItem('tsuyaku-device-mode')==='personal'?storedHistory():Promise.resolve([]);
import {csv} from './core.js';
const ADMIN_CREDENTIAL_KEY='tsuyaku-admin-credential-v1';
const normalizeAdminPasscode=value=>String(value??'').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0)).trim();
const bytesToHex=bytes=>[...new Uint8Array(bytes)].map(value=>value.toString(16).padStart(2,'0')).join('');
async function hashAdminPasscode(passcode,salt){return bytesToHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+normalizeAdminPasscode(passcode))));}
function createAdminSalt(){const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);return bytesToHex(bytes);}
export function installAdmin({wordUsage,sharedWords,api,button,modal,el,ledger,download,currentRecords,connectionHistory=()=>[],deliveryDiagnostics=()=>({events:[]}),connectionAnalysis=()=>null,checkConnection,message,createRecognitionSettings,showFrequentSources,lessonBoardSetting,getConversationState=()=>({}),getBudgetScenario=()=>null}){
 if(!button)return;
 const rememberedAdminKey='tsuyaku-admin-unlocked-v1';
 let unlocked=false;
 const money=(n,fx)=>'約 '+(n*fx).toFixed(4)+'円 / $'+n.toFixed(6);
 button.onclick=()=>{if(unlocked || (localStorage.getItem(ADMIN_CREDENTIAL_KEY) && localStorage.getItem(rememberedAdminKey)==='1')){void dashboard();return;}void showAdminGate();};
 async function showAdminGate(){let credential=null;try{const parsed=JSON.parse(localStorage.getItem(ADMIN_CREDENTIAL_KEY)||'null');if(parsed&&/^[0-9a-f]{32}$/.test(parsed.salt)&&/^[0-9a-f]{64}$/.test(parsed.hash))credential=parsed;}catch{}const setup=!credential,form=el('form'),input=el('input'),confirmInput=setup?el('input'):null,error=el('p'),submit=el('button',setup?'設定して表示する':'表示する'),inputLabel=el('label',setup?'新しい管理者パスワード':'管理者パスワード');input.type='password';input.autocomplete=setup?'new-password':'current-password';input.required=true;input.minLength=4;input.maxLength=64;inputLabel.append(input);form.append(inputLabel);if(confirmInput){const confirmLabel=el('label','もう一度入力');confirmInput.type='password';confirmInput.autocomplete='new-password';confirmInput.required=true;confirmInput.minLength=4;confirmInput.maxLength=64;confirmLabel.append(confirmInput);form.append(confirmLabel,el('p','この端末だけに、復元できない形式で保存します。公開コードやサーバーには保存しません。'));}submit.type='submit';form.append(submit,error);form.onsubmit=async event=>{event.preventDefault();submit.disabled=true;error.textContent='';try{const passcode=normalizeAdminPasscode(input.value);if(passcode.length<4){error.textContent='4文字以上で設定してください。';return;}if(setup){if(passcode!==normalizeAdminPasscode(confirmInput.value)){error.textContent='2回の入力が一致しません。';return;}const salt=createAdminSalt(),hash=await hashAdminPasscode(passcode,salt);localStorage.setItem(ADMIN_CREDENTIAL_KEY,JSON.stringify({salt,hash}));}else if(await hashAdminPasscode(passcode,credential.salt)!==credential.hash){error.textContent='パスワードを確認してください。';input.value='';input.focus();return;}input.value='';if(confirmInput)confirmInput.value='';unlocked=true;try{localStorage.setItem(rememberedAdminKey,'1');}catch{}document.querySelector('#modal').close();void dashboard();}catch{error.textContent='この端末に管理者設定を保存できません。ブラウザーの保存設定を確認してください。';}finally{submit.disabled=false;}};modal(setup?'管理者パスワードを設定':'管理者',form);
 let verifyTimer;
 input.addEventListener('input',()=>{
  clearTimeout(verifyTimer);
  if(setup || submit.disabled || !input.validity.valid)return;
  const value=normalizeAdminPasscode(input.value);
  verifyTimer=setTimeout(async()=>{
   try {
    const matches=await hashAdminPasscode(value,credential.salt)===credential.hash;
    if(matches && value===normalizeAdminPasscode(input.value) && form.isConnected && !submit.disabled)form.requestSubmit();
   }catch{}
  },350);
 });
 input.focus();}
 async function dashboard(){ledger.save();const costRequests=new Map(),costApi=path=>{if(!['/speech/status','/photo/status'].includes(path))return api(path);if(costRequests.has(path))return costRequests.get(path);const task=Promise.resolve().then(()=>api(path)).finally(()=>costRequests.delete(path));costRequests.set(path,task);return task;};const n=el('div',undefined,'admin-panel');const fx=el('input');fx.type='number';fx.min='1';fx.max='1000';fx.step='.01';fx.addEventListener('blur',()=>{fx.value=String(Math.min(1000,Math.max(1,Number(fx.value)||150)));});fx.value=localStorage.getItem('tsuyaku-usd-jpy')||'150';const fxLabel=el('label','換算設定（円 / USD）');const fxSave=el('small',undefined,'admin-setting-feedback');fxSave.setAttribute('role','status');fxSave.hidden=true;fxLabel.append(fx,fxSave);
 const exchangeSource=el('small','為替を確認しています…','admin-hint');
 fxLabel.append(exchangeSource);
 let manuallyEdited=false;
 fx.addEventListener('input',()=>{manuallyEdited=true;exchangeSource.textContent='手動設定';});
 void api('/exchange-rate').then(({jpy,date})=>{
  if(manuallyEdited || !Number.isFinite(jpy))return;
  fx.value=jpy.toFixed(2);
  fx.dispatchEvent(new Event('input'));
  manuallyEdited=false;
  exchangeSource.textContent='ECB基準レート（'+date+'）';
 }).catch(()=>{if(!manuallyEdited)exchangeSource.textContent='為替取得不可。保存済みの換算値、または初期値を表示しています。';});
n.append(el('p','この端末で記録した利用履歴と、無料枠適用前の変動費の目安です。請求情報の取得には管理者本人のGoogle認証が必要です。'),fxLabel);const summary=el('div',undefined,'admin-summary'),history=el('div',undefined,'admin-history');n.append(summary,el('h3','1回ごとの利用'),history);
 const rows=ledger.list();const reuse=JSON.parse(analysisReport(rows)).reuse;n.append(el('p','AIなしで訳せた割合：'+(reuse.withoutAIRate===null?'未計測':(reuse.withoutAIRate*100).toFixed(1)+'%')+'（'+reuse.withoutAI+' / '+reuse.measuredSuccessfulCaptions+'文）。日本語を直した回数：'+reuse.recognitionCorrections+'。訳を確認した回数：'+reuse.translationReviews+'。'),el('p','修正回数は精度の判定ではありません。古い履歴と未計測は割合に含みません。'),el('p','履歴は会話開始からモード終了までの1回単位です。マイクOFFや一文ごとには分割しません。確実に0円の記録は保存せず、費用未計測の記録は残します。'));function exchange(){return Math.min(1000,Math.max(1,Number(fx.value)||150));}function render(){const rate=exchange();try{localStorage.setItem('tsuyaku-usd-jpy',String(rate));fxSave.hidden=true;}catch{fxSave.textContent='換算はこの画面に適用しましたが、端末には保存できませんでした。';fxSave.hidden=false;}const total=rows.reduce((t,s)=>t+costOf(s,s.priceSnapshot||PRICES).total,0);summary.replaceChildren(el('p','現在の処理：'+conversationPresentation(getConversationState()).cost),el('strong',rows.filter(s=>s.micSeconds>0||s.attemptCount>0||s.relayBytes>0).length+'回の利用・'+money(total,rate)),el('p','翻訳 P95：'+(percentile(rows.flatMap(s=>s.latencies),.95)===null?'未計測':(percentile(rows.flatMap(s=>s.latencies),.95)/1000).toFixed(2)+'秒')));history.replaceChildren();if(!rows.length)history.append(el('p','費用が記録された利用履歴はまだありません。確実に0円の利用は保存しません。'));for(const s of rows){const card=el('details'),title=el('summary',new Date(s.startedAt).toLocaleString('ja-JP')+'・'+(s.mode==='face'?'つうやく':s.mode==='lesson'?'授業':s.mode==='phrases'?'文例':s.mode==='terms'?'辞典':'チャット')+'・'+money(costOf(s,s.priceSnapshot||PRICES).total,rate)),c=costOf(s,s.priceSnapshot||PRICES);card.append(title,el('p','開始 '+new Date(s.startedAt).toLocaleTimeString('ja-JP')+' → '+(s.ended?new Date(s.updatedAt).toLocaleTimeString('ja-JP'):'終了未記録')),el('p',Math.round(s.durationSeconds)+'秒・'+s.captionCount+'文・未解決 '+s.failedCaptions+'文・失敗した試行 '+(s.failedAttempts||0)+'回・試行 '+s.attemptCount+'回'+(s.ended?'':'・参加中または終了記録なし')),el('p','翻訳 '+money(c.translation,rate)+' / 音声認識 '+money(c.recognition,rate)+' / 中継 '+money(c.turn,rate)),el('p','マイク '+s.micSeconds.toFixed(1)+'秒・再接続 '+(s.events||[]).filter(e=>e.type==='reconnect').length+'回・発話末尾から表示 P95 '+(percentile(s.speechLatencies||[],.95)===null?'未計測':(percentile(s.speechLatencies,.95)/1000).toFixed(2)+'秒（音量基準の推定）')),el('p','入力 '+s.inputTokens+' / 出力 '+s.outputTokens+' tokens・推定 '+s.estimatedTokenCalls+'回・未計測 '+s.unmeasuredCalls+'回'),el('p','音声認識 '+(s.streamSeconds+s.whisperSeconds).toFixed(1)+'秒・中継 '+(s.relayBytes/1e6).toFixed(3)+'MB・最大ジッター '+(Number.isFinite(s.maxJitterMs)?s.maxJitterMs.toFixed(1):'未計測')+'ms'));history.append(card);}}
 fx.onchange=render;render();n.append(el('h3','改善用の分析出力'));const include=el('input');include.type='checkbox';const includeLabel=el('label','発言・訳の例も含める（標準は現在の字幕）');includeLabel.className='admin-check';includeLabel.prepend(include);n.append(includeLabel);const fullHistory=el('input');fullHistory.type='checkbox';const detailLabel=el('label','過去の全履歴・詳細ログも含める');detailLabel.className='admin-check';detailLabel.prepend(fullHistory);const analysisTarget=el('select');analysisTarget.id='analysis-session-select';analysisTarget.setAttribute('aria-label','分析対象の利用');const option=(value,label)=>{const o=el('option',label);o.value=value;analysisTarget.append(o);};option('latest_activity','最後に実利用したセッション');option('latest_opened','最後に開いた画面（準備のみを含む）');for(const row of ledger.analysisList())option(row.id,new Date(row.startedAt).toLocaleString('ja-JP')+'・'+({face:'対面',interpreter:'チャット',lesson:'授業'}[row.mode]||'不明'));n.append(analysisTarget);const insightDetail=el('details'),insightHeading=el('summary','通信・性能の追加分析');insightDetail.append(insightHeading);const reportSummary=el('div');reportSummary.setAttribute('role','status');n.append(detailLabel,el('p','標準は最後に実利用した1回です。準備だけの画面は優先しません。対象は上で選択できます。本文は明示選択時のみ。','admin-caption'),reportSummary);const report=el('textarea');report.rows=12;report.readOnly=true;report.setAttribute('aria-label','改善用の分析結果');const diagnosticCSV=el('button','通信集計CSV');diagnosticCSV.onclick=async()=>{await output.onclick();download('通訳君_通信集計.csv',csv(diagnosticCsvRows(JSON.parse(report.value))));};const output=el('button','分析を作る'),copy=el('button','分析をコピー'),json=el('button','JSONを保存'),saveCSV=el('button','利用履歴CSV');n.append(output,copy,json,saveCSV,report);
 output.onclick=async()=>{ledger.save();const sessionRows=ledger.analysisList(),selection=analysisTarget.value==='latest_opened'?'latest_opened':'latest_activity',sessionId=['latest_activity','latest_opened'].includes(analysisTarget.value)?null:analysisTarget.value,chosen=selectAnalysisSessions(sessionRows,{selection,sessionId,fullHistory:fullHistory.checked}).latest;let transcripts=[];if(include.checked&&(fullHistory.checked||chosen?.id===ledger.current?.id)){const saved=fullHistory.checked?await listHistory():[];transcripts=[...new Map([...saved.flatMap(s=>s.records||[]),...currentRecords()].filter(r=>r.final).map(r=>[r.id,r])).values()].slice(-200).map(r=>({source:r.source,text:r.text,translations:r.translations,status:r.status,latencyMs:r.latencyMs}));}const analysis=improvementReport(sessionRows,{selection,sessionId,runtime:getConversationState(),exchange:exchange(),transcripts,diagnostics:connectionHistory(),delivery:deliveryDiagnostics(),connection:connectionAnalysis(),fullHistory:fullHistory.checked});analysis.exampleScope={included:transcripts.length,currentSessionOnly:!fullHistory.checked,omittedForDifferentSession:include.checked&&!fullHistory.checked&&chosen?.id!==ledger.current?.id};report.value=JSON.stringify(analysis,null,2);insightDetail.replaceChildren(insightHeading,...analysisInsightLines(analysis).map(line=>el('p',line)));const current=analysis.sessions[0],ms=n=>Number.isFinite(n)?(n/1000).toFixed(2)+'秒':'未計測';const live=analysis.liveTranslation;
const liveEvents=live?.events||[];
const liveLanguages=[...new Set(liveEvents.filter(event=>event.type==='live_translation_language_first_subtitle').map(event=>event.liveLanguage))];
const liveSummary=liveEvents.length?[el('p','Live字幕 '+(liveLanguages.map(language=>language==='ja'?'日本語':'英語').join('・')||'未記録')+' ／ 推定音声費用 '+(live.estimatedAudioCostUSD==null?'未計測':live.estimatedAudioCostUSD.toFixed(5)+' USD（約'+live.estimatedAudioCostJPY.toFixed(2)+'円）'))]:[];
reportSummary.replaceChildren(el('p','今回の確認ポイント'),...analysis.actionableObservations.map(item=>el('p',item.message)),el('p','分析対象：'+({face:'対面',interpreter:'チャット',lesson:'授業'}[current?.mode]||'記録なし')+' ／ マイク記録 '+(Number.isFinite(current?.micSeconds)?current.micSeconds.toFixed(1)+'秒':'未計測')+' ／ '+(analysis.sessionSelection.reason==='preparation_only'?'準備のみ':analysis.sessionSelection.reason==='requested_session_not_found'?'指定した記録が見つかりません':'選択した利用')),el('p','現在の画面：'+({face:'対面',interpreter:'チャット',lesson:'授業'}[analysis.currentRuntime.mode]||'不明')+' ／ マイク '+(analysis.currentRuntime.microphoneOn===null?'未計測':analysis.currentRuntime.microphoneOn?'ON':'OFF')),...liveSummary,el('p',current&&liveEvents.length?'通常字幕の成功 '+Math.max(0,current.captionCount-current.failedCaptions)+'文':current?'最新の利用：'+Math.max(0,current.captionCount-current.failedCaptions)+'文成功・'+current.failedCaptions+'文失敗':'利用記録はまだありません。'),el('p','発話末尾→表示 中央値 '+ms(percentile(current?.speechLatencies||[],.5))+' ／ 翻訳 中央値 '+ms(percentile(current?.latencies||[],.5))),el('p','最初の認識要求 '+ms(analysis.recognitionStartup.firstRequest?.clientRequestMs)+' ／ 2回目以降 中央値 '+ms(analysis.recognitionStartup.laterRequests.p50Ms)),el('p','認識HTTP往復 中央値 '+ms(analysis.recognitionDiagnostics.request.p50Ms)+'・5秒以上 '+analysis.recognitionDiagnostics.requestsAtLeast5Seconds+'件 ／ 要求失敗 '+analysis.recognitionDiagnostics.requestFailures+'件（HTTP '+analysis.recognitionDiagnostics.httpFailures+'・タイムアウト '+analysis.recognitionDiagnostics.timeouts+'）'),el('p','Azure F0 利用 '+(analysis.latestSessionCost.azureAttempts??'未計測')+'回 ／ マイクON10分換算 '+(Number.isFinite(analysis.latestSessionCost.extrapolated10MicMinutesJPY)?'約'+analysis.latestSessionCost.extrapolated10MicMinutesJPY.toFixed(2)+'円（参考）':analysis.latestSessionCost.extrapolationUnavailableReason==='no_successful_captions'?'算出しません（字幕成功なし）':analysis.latestSessionCost.extrapolationUnavailableReason==='recognition_request_errors'?'算出しません（認識障害あり）':analysis.latestSessionCost.extrapolationUnavailableReason==='shared_or_unknown_session_scope'?'算出しません（対面モードのみ）':'未計測')),...(analysis.playbackStart.samples?[el('p','再生操作→音声開始 中央値 '+ms(analysis.playbackStart.p50Ms))]:[]),...analysis.findings.map(f=>el('p',f.observation))); };copy.onclick=async()=>{await output.onclick();try{await navigator.clipboard.writeText(report.value);copy.textContent='コピーしました';}catch{report.closest('details').open=true;report.focus();report.select();message('分析欄を選択しました。コピーして、このチャットへ貼り付けてください。');}};json.onclick=async()=>{await output.onclick();download('通訳君_分析.json',report.value,'application/json');};analysisTarget.onchange=include.onchange=fullHistory.onchange=()=>{analysisTarget.disabled=fullHistory.checked;report.value='';reportSummary.replaceChildren();copy.textContent='分析をコピー';};saveCSV.onclick=()=>download('通訳君_利用履歴.csv',csv([['開始','モード','秒','文数','未成功','試行','翻訳P95ms','推定USD','推定円','未計測回数'],...ledger.list().map(s=>{const c=costOf(s,s.priceSnapshot||PRICES).total;return [new Date(s.startedAt).toISOString(),s.mode,s.durationSeconds,s.captionCount,s.failedCaptions,s.attemptCount,percentile(s.latencies,.95),c,c*exchange(),s.unmeasuredCalls];})]));
 const note=el('details');note.append(el('summary','料金計算と履歴の説明'),el('p','翻訳単価の確認日 '+PRICES.checkedAt+'。Gemma 入力 $'+PRICES.inputPerMillion+' / 出力 $'+PRICES.outputPerMillion+'（各100万tokens）。token数が返らない場合は文字量から推定し、残り回数の実測平均には混ぜません。失敗や再試行も記録します。写真翻訳が一時的に失敗した場合は、資料QAと同じOpenAI接続で自動復旧します。復旧分もAI予算へ計上し、保存済みの訳を再利用します。現在のチャット・授業は翻訳テキストの配信です。音声通話・TURNは使いません。旧履歴のNova-3・Whisper・TURNは各履歴の当時の単価で計算します。フィリピノ語の音声生成と写真読取は概要の月次欄で別に確認します。'),el('p','固定費、サーバー処理・共有保存、無料枠、他の端末の音声認識費用は含みません。Cloudflare全体の請求額とは異なります。履歴はこの端末に最大200回、発言本文の保存ボタンはありません。過去に保存した本文は同じ24時間の期限で削除します。発話末尾から表示までの時間は送信端末の音量からの推定です。認識・翻訳・配信を含み、翻訳だけの時間とは異なります。相手端末の発話は測定しません。切断理由の自由文や接続キーは分析へ含めません。'));for(const [name,url]of[['AI料金表',COST_SOURCES.translation],['TURN料金表','https://developers.cloudflare.com/realtime/sfu/pricing/']]){const a=el('a',name);a.href=url;a.target='_blank';a.rel='noopener';note.append(a,el('br'));}n.append(note);if(ledger.storageError)n.append(el('p','端末の保存領域に書き込めません。分析を保存してください。'));if(checkConnection){const check=el('button','接続を確認');check.onclick=checkConnection;n.append(check);}const deliverySection=el('details'),deliveryTable=el('div'),deliveryRefresh=el('button','配信記録を更新');deliverySection.append(el('summary','字幕の受付・受信・表示'),el('p','本文・氏名・ルームIDを含まない、この画面で観測した直近200件です。相手端末での表示確認は読了を意味しません。'),deliveryRefresh,deliveryTable);deliveryRefresh.onclick=()=>{const data=deliveryDiagnostics();deliveryTable.replaceChildren(...data.events.map(e=>el('p',new Date(e.at).toLocaleTimeString('ja-JP')+'・字幕 '+e.sample+'・版 '+e.revision+'・'+({sent:'送信',unsent:'未送信',accepted:'サーバー受付',received:'受信',result:'翻訳結果',displayed:'相手端末で表示','displayed-local':'この端末で表示','manual-retry':'手動再送'}[e.event]||e.event))));};deliveryRefresh.onclick();n.append(deliverySection);const logout=el('button','管理者を閉じる');logout.setAttribute('aria-label','管理者表示を閉じる');logout.onclick=()=>{document.querySelector('#modal').close();};n.append(logout);const speechView=createMonthlyBudgetView({service:'speech',el,api:costApi,exchange}),photoView=createMonthlyBudgetView({service:'photo',el,api:costApi,exchange}),speechUsage=speechView.box;n.append(speechUsage);void speechView.load();void photoView.load();fx.addEventListener('input',()=>{speechView.render();photoView.render();});const children=[...n.children],tabs=el('div',undefined,'admin-tabs'),panes=[];tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','管理項目');function pane(name,nodes){const p=el('section',undefined,'admin-tab-panel'),b=el('button',name),i=panes.length;b.type='button';b.id='admin-tab-'+i;p.id='admin-pane-'+i;b.setAttribute('role','tab');b.setAttribute('data-ui-ignore','');b.setAttribute('aria-label',name);const compactTabs={'API使用量':['API','API使用量'],'履歴':['History','履歴'],'辞書利用':['Words','辞書'],'分析':['Data','分析'],'設定・説明':['Settings','設定'],'利用実績':['Usage','実績'],'資料QA':['Document Q&A','資料QA']},tabText=compactTabs[name]||['',name],english=el('span',tabText[0],'admin-tab-en');english.lang='en';english.setAttribute('aria-hidden','true');b.replaceChildren(english,el('span',tabText[1]));b.setAttribute('aria-controls',p.id);p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby',b.id);p.append(...nodes.filter(Boolean));b.onclick=()=>panes.forEach(x=>{x.p.hidden=x.b!==b;x.b.setAttribute('aria-selected',String(x.b===b));x.b.tabIndex=x.b===b?0:-1;});b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const j=e.key==='Home'?0:e.key==='End'?panes.length-1:(i+(e.key==='ArrowRight'?1:-1)+panes.length)%panes.length;panes[j].b.click();panes[j].b.focus();};tabs.append(b);panes.push({b,p});return p;}const reuseStart=children.indexOf(history)+1,exportStart=children.indexOf(includeLabel),noteStart=children.indexOf(note);const overview=pane('API使用量',[]),exports=pane('分析',[reportSummary,insightDetail,copy,adminDisclosure(el,'出力オプション・JSON',[analysisTarget,el('p','最後の実利用・準備画面・個別の利用から分析対象を選べます。'),includeLabel,detailLabel,output,json,diagnosticCSV,report])]),sessions=adminDisclosure(el,'利用履歴',[history,saveCSV]),settings=pane('設定・説明',[adminDisclosure(el,'円換算の設定',[fxLabel]),...children.slice(noteStart).filter(x=>x!==logout&&x!==speechUsage)]);children[0].textContent='この端末で記録した利用の目安です。';const help=el('details');help.append(el('summary','使い方・最近の改善'),el('p','つうやく：同じ端末で話し手を切り替えます。画面を離れるとマイクと未送信の翻訳を停止します。戻ったらマイクをONにして再開します。'),el('p','チャット：同じ招待リンクで最大5人が参加し、作成者が承認します。同じ言語の訳はまとめます。リンクかQRコードで相手を招待します。話した内容を翻訳テキストとして送ります。元の音声は相手へ配信しません。訳文の再生ボタンで読み上げます。画面を離れるとマイクを停止し、戻ると受信へ再接続します。'),el('p','じゅぎょう：先生の発言を各参加者の設定言語で表示します。音声通話は行いません。生徒はルームIDで参加します。発話がない状態が続くと、予告後にマイクを停止します。'),el('p','じしょ：文と用語をカテゴリーや検索で探します。'),el('p','チャット・授業の同じ発話の再送は、保存済みの結果を返します。失敗した訳は再試行ボタンからやり直します。'),el('p','翻訳待ちが多い場合や期限切れの場合は、お知らせします。古い接続の処理は新しい会話へ引き継ぎません。'),el('p','辞書の訳と確認した訳を再利用します。登録した言い換えにも対応します。日付・数字・否定が違う文は区別します。'),el('p','日本語は字幕から直せます。確認した訳を覚えると、この端末の次の通訳で使います。'));help.append(el('p','大人数の授業では、参加人数と言語別人数を先に表示し、8人を超える参加者は「全員を見る」で展開できます。途中参加では直近120件の字幕だけを読み込み、長時間の授業でも参加直後に重くなりにくくしています。'));const privacy=el('details');privacy.append(el('summary','共有端末と保存'));const shared=el('input');shared.type='checkbox';shared.checked=localStorage.getItem('tsuyaku-device-mode')!=='personal';const sharedLabel=el('label','共有端末：確認した訳を次の起動へ保存しない');sharedLabel.prepend(shared);shared.onchange=()=>{try{localStorage.setItem('tsuyaku-device-mode',shared.checked?'shared':'personal');message('保存方法を変更しました。アプリを再読み込みすると適用されます。');}catch{shared.checked=!shared.checked;message('保存方法を変更できませんでした。端末の保存設定を確認してください。');}};const finish=el('button','利用を終了して画面の本文を消す');finish.onclick=()=>location.replace(location.pathname);privacy.append(sharedLabel,el('p','初期設定は共有端末です。過去の個人用保存は削除せず、共有端末では読み込みません。次の人へ渡す前に利用を終了してください。'),finish);const budgetNote=el('details');budgetNote.append(el('summary','AI利用の停止上限'),el('p',budgetLimitNote()),el('p','失敗・未計測は予約分を残します。アカウントの無料枠や請求額の保証ではありません。音声中継と他のアプリは対象外です。'));settings.prepend(...(createRecognitionSettings?[createRecognitionSettings()]:[]),help,privacy,budgetNote);
 const consumption=resourceSnapshot(),pauseInfo=el('details');pauseInfo.append(el('summary','停止後の通信'),el('p','送信回数は端末の試行記録です。完了通知は停止前の送信分も含み、請求額やAI呼出しの成功とは一致しません。'));for(const pause of consumption.pauses||[])pauseInfo.append(el('p',new Date(pause.at).toLocaleTimeString('ja-JP')+'・'+(pause.reason==='idle'?'発話なし':pause.reason==='manual'?'マイクOFF':'画面移動')+'・停止後の翻訳送信 '+(pause.after.translationRequest||0)+' / 音声認識送信 '+(pause.after.recognitionRequest||0)+' / 接続 '+(pause.after.socketOpen||0)+' / 完了通知 '+((pause.after.translationComplete||0)+(pause.after.recognitionComplete||0))));const budgetView=createBudgetView({el,api,rows:()=>{ledger.save();return ledger.list();},exchange,getScenario:getBudgetScenario});const monthView=createServiceMonthView({el,api:costApi,exchange});const openDocuments=()=>{
 let dialog=document.getElementById('documents-dialog');
 if(!dialog){
  dialog=el('dialog',undefined,'documents-dialog document-fullscreen');
  dialog.id='documents-dialog';
  dialog.setAttribute('aria-label','資料QA');
  const frame=el('iframe');
  frame.title='資料QA';
  frame.src='documents.html?embedded=1&v=325';
  window.addEventListener('message',event=>{
   if(event.origin===location.origin && event.source===frame.contentWindow &&
      event.data?.type==='document-library-close' && dialog.open) dialog.close();
  });
  installDocumentKeyboardHost(dialog,frame);
  dialog.append(frame);
  document.body.append(dialog);
 }
 dialog.showModal();
};
pane('資料QA',[]);
const documentsTab=panes.at(-1).b;
documentsTab.setAttribute('aria-haspopup','dialog');
documentsTab.onclick=openDocuments;
settings.prepend(createLiveTranslationSetting(el),createLiveSummarySetting(el),...(lessonBoardSetting?[adminDisclosure(el,'授業モード',[lessonBoardSetting(el),el('p','先生が黒板だけを撮影し、参加者へ板書と要約を配信する試作機能です。カメラは授業画面の開始ボタンで起動します。','admin-hint')])]:[]));const comparison=createRecognitionCostView({el,exchange});overview.append(budgetView.box,documentTranslationReport(el,()=>Number(fx.value)||150,fx),documentQaMetricsView(el),documentQualityView(el),comparison.box,monthView.box);fx.addEventListener('input',comparison.render);fx.addEventListener('input',()=>monthView.render());void monthView.load();fx.addEventListener('input',()=>budgetView.render());exports.append(adminDisclosure(el,'通信・配信の詳細',[pauseInfo,deliverySection]));const stageDetails=el('details');stageDetails.append(el('summary','翻訳の待ち時間の内訳'),el('p','成功・失敗を含む記録のP95です。区間は重なるため合算しません。未計測とキャッシュのAI時間は除外します。'));const timingLabels={clientQueueMs:'端末の順番待ち',clientLookupMs:'端末の訳の検索',clientRequestMs:'認証を含むHTTP往復',authMs:'サーバー認証',queueMs:'ルームの翻訳待ち',dictionaryMs:'サーバーの辞書検索',budgetWaitMs:'AI予算の確保',providerMs:'翻訳サービスの応答待ち',budgetSettleMs:'AI予算の精算',parseMs:'翻訳応答の解析'};for(const [key,value]of Object.entries(translationTimingSummary(rows)))stageDetails.append(el('p',timingLabels[key]+'：'+(value.samples?(value.p95Ms/1000).toFixed(3)+'秒（'+value.samples+'件）':'未計測')));exports.append(stageDetails);for(const paragraph of [...note.querySelectorAll('p')]){const sentences=paragraph.textContent.match(/[^。]+。?/g)||[];if(sentences.length>2)paragraph.replaceWith(...sentences.map(text=>el('p',text)));}const helpNote=el('p','発話がないと15秒の予告後に停止します。「続ける」で延長できます。辞書の更新後は古い確認済み訳を再確認してください。','admin-hint');settings.append(adminDisclosure(el,'利用上のヒント',[helpNote]));output.title='計測結果を作成します。本文はチェックした場合だけ含みます。';includeLabel.title='共有前に、氏名や連絡先が含まれていないか確認してください。';fxLabel.title='表示用の設定です。請求額や無料枠は変わりません。';const wordsPanel=el('div',undefined,'admin-word-usage');wordsPanel.append(el('p','この端末・直近90日の利用ランキングです。辞書はカードを開いた回数、会話は確定した原文1件につき同じことばを1回数えます。再送・修正は重複計上しません。'),el('p','会話のことばは自動分割した候補です。人名や個人情報、分割の誤りが含まれる場合があります。辞書への採用前に内容と訳を確認してください。全文・参加者名・ルームIDは保存せず、未登録の候補は端末内に保存します。採用候補CSVを確認して、訳を追加してから辞書に取り込んでください。除外は元に戻せます。'));
wordsPanel.replaceChildren(adminDisclosure(el,'集計の範囲・取り扱い',[...wordsPanel.children]));const showExcluded=el('input');showExcluded.type='checkbox';const excludedLabel=el('label','除外した候補も表示');excludedLabel.prepend(showExcluded);wordsPanel.append(excludedLabel);showExcluded.onchange=()=>renderWords();const rankings=el('div');function renderWords(){const expanded=new Set([...rankings.querySelectorAll('details[open]')].map(d=>d.dataset.kind)),focused=document.activeElement?.dataset.wordKey,focusedKind=document.activeElement?.closest('details')?.dataset.kind;rankings.replaceChildren();for(const [name,kinds]of [['よく使う文のクリック',['phraseClick']],['辞典のクリック',['termClick']],['通訳で使われたことば',['face']],['チャットで使われたことば',['interpreter']]]){const section=el('details',undefined,'admin-detail');section.dataset.kind=name;section.open=expanded.has(name);section.append(el('summary',name));const list=el('ol');const rows=wordUsage?.ranking(kinds,{includeExcluded:showExcluded.checked})||[];for(const r of rows){const li=el('li'),choice=el('select');choice.setAttribute('aria-label',r.word+'の採用状態');choice.dataset.wordKey=JSON.stringify([r.language,r.word]);for(const [value,label]of [['pending','未確認'],['accepted','採用候補'],['excluded','除外']]){const option=el('option',label);option.value=value;choice.append(option);}choice.value=r.status;choice.onchange=()=>{wordUsage.decide(r.word,r.language,choice.value==='pending'?null:choice.value);renderWords();};li.append(el('span',r.word+'（'+r.language+'） — '+r.count+'回 '),choice);list.append(li);}section.append(rows.length?list:el('p','まだ記録がありません。更新後の利用から集計します。'));rankings.append(section);}if(focused){const target=[...rankings.querySelectorAll('select')].find(n=>n.dataset.wordKey===focused)||[...rankings.querySelectorAll('details')].find(n=>n.dataset.kind===focusedKind)?.querySelector('summary');target?.focus({preventScroll:true});}if(wordUsage?.error)rankings.append(el('p','端末の保存領域に書き込めませんでした。'));}renderWords();const wordCSV=el('button','用語ランキングCSV'),clearWords=el('button','用語集計をリセット');wordCSV.onclick=()=>download('通訳君_用語ランキング.csv',csv([['種類','ことば','言語','利用数'],...['phraseClick','termClick','face','interpreter'].flatMap(k=>(wordUsage?.ranking([k])||[]).map(r=>[k,r.word,r.language,r.count]))]));clearWords.onclick=()=>{if(confirm(englishPrompt('この端末の用語集計を削除しますか？',document.documentElement.dataset.englishGuides!=='off'))){wordUsage.clear();renderWords();}};const acceptedCSV=el('button','採用候補CSV');acceptedCSV.onclick=()=>download('通訳君_辞書採用候補.csv',csv([['ことば','言語','利用数','確認状態'],...(wordUsage?.ranking(['phraseClick','termClick','face','interpreter'],{limit:10000})||[]).filter(r=>r.status==='accepted').map(r=>[r.word,r.language,r.count,'訳の確認待ち'])]));const globalPanel=el('details',undefined,'admin-detail'),globalButton=el('button','全端末の集計を更新'),globalRows=el('div');globalPanel.append(el('summary','全端末の標準辞書利用'),el('p','直近90日。アプリに同梱した標準辞書の項目IDと回数だけを送信します。会話は発言元の端末で数え、相手側の受信では加算しません。未登録のことば・会話本文・参加者名は送信しません。端末内ランキングとは範囲が異なります。'),globalButton,globalRows);globalButton.onclick=async()=>{globalButton.disabled=true;try{await sharedWords.flush();const result=await api('/dictionary/stats');const labels={phraseClick:'文のクリック',termClick:'辞典のクリック',face:'通訳',interpreter:'チャット'};globalRows.replaceChildren(el('p',result.scope));const list=el('ol');for(const r of result.rows||[])list.append(el('li',r.word+' — '+labels[r.kind]+' '+r.count+'回'));globalRows.append(result.rows?.length?list:el('p','まだ集計がありません。更新後の利用から数えます。'));}catch(e){globalRows.replaceChildren(el('p','全端末の集計を取得できませんでした。端末内の記録は残っています。'));}finally{globalButton.disabled=false;}};wordsPanel.append(rankings,globalPanel,adminDisclosure(el,'書き出し・リセット',[wordCSV,acceptedCSV,clearWords]));if(showFrequentSources){const frequent=el('button','この端末の頻出候補','secondary');frequent.type='button';frequent.onclick=showFrequentSources;wordsPanel.prepend(frequent);}const dictionary=adminDisclosure(el,'辞書の利用集計',[wordsPanel]);settings.append(dictionary);const monthly=el('div',undefined,'admin-monthly-grid');monthly.append(speechUsage,photoView.box);overview.append(adminDisclosure(el,'読み上げ・写真の利用枠',[monthly]));exports.append(sessions);sessions.prepend(summary,adminDisclosure(el,'記録と再利用の説明',[children[0],...children.slice(reuseStart,exportStart).filter(x=>x.tagName!=='H3')]));for(const p of [overview,sessions,dictionary,exports,settings])p.querySelectorAll('details').forEach(d=>d.classList.add('admin-detail'));pane('利用実績',[createReleaseChecks(el)]);n.replaceChildren(tabs,...panes.map(({p})=>p),logout);panes[0].b.click();modal('管理者',n);void budgetView.load();
 }
}

function documentQaMetricsView(el) {
 const details=el('details',undefined,'admin-detail');
 details.append(el('summary','資料QAの資料別集計'));
 const body=el('div');
 details.append(body);
 details.addEventListener('toggle',()=>{
  if (!details.open) return;
  const rows=documentQaMetrics();
  body.replaceChildren(el('p','このブラウザーで計測した直近100資料。待ち時間は質問送信から回答完了までの平均です。'));
  if (!rows.length) { body.append(el('p','計測結果はまだありません。')); return; }
  const table=el('table');
  const head=el('tr');
  for (const label of ['資料','平均待ち時間','翻訳再利用','根拠なし']) {
   const th=el('th',label);
   th.scope='col';
   head.append(th);
  }
  const thead=el('thead'),tbody=el('tbody');
  thead.append(head);
  for (const row of rows) {
   const tr=el('tr');
   for (const value of documentQaMetricCells(row)) tr.append(el('td',value));
   tbody.append(tr);
  }
  table.append(thead,tbody);
  body.append(table);
 });
 return details;
}

export function documentTranslationReport(el,exchange=()=>150,exchangeInput) {
 const details=el('details',undefined,'admin-detail');
 details.append(
  el('summary','資料QAの翻訳費用と再利用'),
  el('p','公開版の実測（2026年11月16日・同じ資料の1ページを5人で同時に英訳）'),
  el('p','外部翻訳APIは1回。残り4人は処理中の訳を共有しました。再度アクセスした5人は保存済みの訳を使用し、追加のAPI呼び出しは0回でした。'),
  el('p','初回5人の生成費用の目安は $0.0000536（各人が翻訳した場合の試算 $0.000268 から80％減）。入力90・出力11トークン。試験時の計算単価での概算です。'),
  el('p','英語版は資料を開くと全ページを順次準備します。ほかの言語の先読みは次の1ページまでです。'),
 );
 const estimate=el('div');
 const render=()=>{
  const rate=exchange();
  const yen=usd=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:2}).format(usd*rate)+'円';
  estimate.replaceChildren(
   el('h3','質問チャット・資料翻訳の費用目安'),
   el('p','質問チャットはGPT-6 Lunaを使用します。10ページの資料全文を渡す比較10問で、生成1問平均約 '+yen(0.00826401/10)+'、100問で約 '+yen(0.00826401*10)+'。通常は関連箇所を絞って回答するため、質問と資料により変動します。'),
   el('p','根拠が確認できない項目はGPT-6.1 Terraで1回再確認します。再確認1回あたり、入力10,000・出力200トークンの場合は約 '+yen(documentUsageEstimate({model:DOCUMENT_REVIEW_PRICE.model,input:10000,output:200,cached:0}))+'（入力キャッシュなしの例）。'),
   el('p','資料翻訳は1言語・1ページあたり入力1,000／出力1,000トークンとした場合、約 '+yen(0.002)+'。10ページで約 '+yen(0.02)+'。'),
   el('p','要約・目次の翻訳も入出力トークン数に応じて費用がかかります。保存済みの訳を再利用できた場合の追加翻訳API費用は0円です。'),
   el('p','1ドル '+rate+'円で換算。検索用の埋め込み、OCR、無料枠・クレジットは試算対象外です。'),
  );
 };
 render();
 exchangeInput?.addEventListener('input',render);
 details.insertBefore(estimate,details.children[1]);
 return details;
}

function createReleaseChecks(el) {
 const details=el('details',undefined,'admin-detail');
 details.append(el('summary','試験結果・公開履歴'));
 const status=el('p','公開記録を読み込んでいます…');
 details.append(status);
 for(const [label,url] of [
  ['公開履歴と各回のテストログ','https://github.com/hiroakiaa/tsuyaku-kun/actions/workflows/pages.yml'],
  ['資料QAの本番実測結果','https://github.com/hiroakiaa/tsuyaku-kun/blob/main/docs/document-qa-benchmark.md'],
  ['資料QAの公開確認結果','https://github.com/hiroakiaa/tsuyaku-kun/blob/main/docs/document-qa-verification.md'],
 ]){
  const link=el('a',label);
  link.href=url;link.target='_blank';link.rel='noopener noreferrer';
  const row=el('p');row.append(link);details.append(row);
 }
 details.addEventListener('toggle',async()=>{
  if(!details.open || status.dataset.loaded)return;
  try{
   const response=await fetch(new URL('./release-checks.json',import.meta.url),{cache:'no-store'});
   if(!response.ok)throw Error();
   const {commit,run,preparedAt,checks}=await response.json();
   const date=new Date(preparedAt);
   if(!/^[a-f0-9]{40}$/.test(commit)||!/^\d+$/.test(run)||!Number.isFinite(date.getTime())||!Array.isArray(checks))throw Error();
   status.dataset.loaded='true';
   status.textContent='公開中の画面版 '+commit.slice(0,8)+'（準備 '+date.toLocaleString('ja-JP')+'） · 公開前に通過 '+checks.join('、');
   const link=el('a','この公開の実行結果');
   link.href='https://github.com/hiroakiaa/tsuyaku-kun/actions/runs/'+run;
   link.target='_blank';link.rel='noopener noreferrer';details.insertBefore(link,status.nextSibling);
   const verification=el('p','公開後テストの結果を確認しています…');
   link.after(verification);
   try{
    const jobResponse=await fetch('https://api.github.com/repos/hiroakiaa/tsuyaku-kun/actions/runs/'+run+'/jobs',{signal:AbortSignal.timeout(5000)});
    if(!jobResponse.ok)throw Error();
    const {jobs}=await jobResponse.json();
    const step=jobs?.flatMap(job=>job.steps ?? []).find(step=>step.name==='Verify document QA in the published app');
    verification.textContent='資料QAの公開後テスト '+(step?.conclusion==='success'?'成功':step?.conclusion==='failure'?'失敗':step?.status==='in_progress'?'実行中':step?.status==='pending'?'待機中':'結果なし');
   }catch{verification.textContent='公開後テストの状態を取得できませんでした。';}
  }catch{status.textContent='公開中の版の記録を取得できませんでした。';}
 });
 return details;
}
