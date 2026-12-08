import {decorateAnalysisInsights} from './analysis-insights.js';
import {selectAnalysisSessions,decorateSessionReport} from './analysis-session.js';
import {explainConnection} from './network.js';
import {LIVE_TRANSLATION_USD_PER_MINUTE} from './cost-policy.js';
import {recognitionAnalysis} from './recognition-analysis.js?v=20261103-analysis-stages-1';
import {analysisReport,costOf,PRICES,percentile} from './usage.js?v=20261103-storage-latency-1';
import {safeConnectionRecord} from './network.js?v=20261103-request-lifecycle-1';
const count=v=>Number.isFinite(v)&&v>=0?v:0;
const summary=(rows,key)=>{const v=rows.map(r=>r[key]).filter(x=>Number.isFinite(x)&&x>=0);return {samples:v.length,p50Ms:percentile(v,.5),p95Ms:percentile(v,.95)};};
export function liveAttemptTimings(events){
 const attempts=new Map();
 for(const event of events){
  if(!Number.isSafeInteger(event.liveAttempt))continue;
  if(event.type==='live_translation_start')attempts.set(event.liveAttempt,[]);
  attempts.get(event.liveAttempt)?.push(event);
 }
 const difference=(end,start)=>Number.isFinite(end)&&Number.isFinite(start)?end-start:null;
 return [...attempts].map(([attempt,rows])=>{
  const time=(stage,language)=>rows.find(event=>event.type==='live_translation_'+stage&&(!language||event.liveLanguage===language))?.elapsedMs??null;
  const firstAudio=time('first_audio'),finish=time('finish_requested');
  const languages=[...new Set(rows.map(event=>event.liveLanguage).filter(Boolean))];
  return {
   attempt,
   readyMs:time('ready'),
   firstAudioToSubtitleMs:difference(time('first_subtitle'),firstAudio),
   finishToClosedMs:difference(time('finished')??time('incomplete'),finish),
   languages:languages.map(language=>{
    const snapshot=rows.findLast(event=>event.liveLanguage===language&&Number.isFinite(event.liveAudioBytes));
    const lastSubtitle=snapshot?.liveLastSubtitleMs;
    const confirmed=time('language_confirmed',language),unconfirmed=time('language_unconfirmed',language);
    return {
     language,
     sourceBubbles:snapshot?.liveSourceDisplays??null,
     pairedBubbles:snapshot?.livePairedCaptions??null,
     firstAudioToSourceDisplayMs:difference(snapshot?.liveFirstSourceDisplayMs??null,firstAudio),
     firstAudioToTranslationDisplayMs:difference(snapshot?.liveFirstTranslationDisplayMs??null,firstAudio),
     firstAudioToSubtitleMs:difference(time('language_first_subtitle',language),firstAudio),
     lastSubtitleRelativeToFinishMs:difference(lastSubtitle,finish),
     finishConfirmed:confirmed!==null?true:unconfirmed!==null?false:null,
     finishResponseMs:difference(confirmed,finish),
    };
   }),
  };
 });
}

export function improvementReport(sessions,{exchange=150,transcripts=[],diagnostics=[],delivery=null,connection=null,fullHistory=false,sessionId=null,selection='latest_activity',runtime={}}={}){
 const choice=selectAnalysisSessions(sessions,{fullHistory,sessionId,selection}),{ordered,selected,latest}=choice,inWindow=r=>!!latest&&Number.isFinite(r.at)&&r.at>=latest.startedAt&&r.at<=latest.updatedAt;
 const all=diagnostics.map(safeConnectionRecord),window=all.filter(inWindow),requests=window.filter(r=>r.operation==='transcribe'&&['ok','http_error','timeout','network_or_cors','invalid_response','auth_unavailable'].includes(r.code)),measured=requests.filter(r=>Number.isFinite(r.clientRequestMs));
 const report=JSON.parse(analysisReport(selected,{exchange,transcripts}));
 const recoveryEvents=latest?.events||[];
 const liveEvents=recoveryEvents.filter(event=>event.type.startsWith('live_translation_'));
 report.billing+=' Live翻訳の音声費用は liveTranslation の試算欄を参照。';
 const liveClosed=[...new Map(liveEvents.filter(event=>Number.isFinite(event.liveAudioBytes)).map(event=>[event.liveAttempt+':'+event.liveLanguage,event])).values()];
 const liveAudioSeconds=liveClosed.length?liveClosed.reduce((total,event)=>total+count(event.liveAudioBytes),0)/48000:null;
 const liveEstimateUSD=liveAudioSeconds===null?null:liveAudioSeconds/60*LIVE_TRANSLATION_USD_PER_MINUTE;
 report.liveTranslation={
  events:liveEvents,
  attempts:liveAttemptTimings(liveEvents),
  recordedLanguageAudioSeconds:liveAudioSeconds,
  estimatedAudioCostUSD:liveEstimateUSD,
  estimatedAudioCostJPY:liveEstimateUSD===null?null:liveEstimateUSD*exchange,
  note:'最新の利用に残ったLiveのイベント。elapsedMsはLive開始処理からの経過。終了操作に対する最後の字幕時刻は負なら終了前、正なら終了後。字幕更新回数は受信した翻訳の断片数。音声バイト数は言語別の端末送信量で、音声費用はマイク停止時または接続終了時に記録した送信量とアプリ設定単価からの試算。表示時刻は画面の要素を更新した時刻。実請求額・発話時間は未計測。発言・訳文は含みません。'
 };
 const recoveryTiming=type=>summary(recoveryEvents.filter(event=>event.type===type&&Number.isFinite(event.recoverySeconds)&&event.recoverySeconds>=0).map(event=>({delayMs:event.recoverySeconds*1000})),'delayMs');
 report.connectionRecovery={
  room:recoveryTiming('connection_restored'),
  lessonStudentCaption:latest?.mode==='lesson'?recoveryTiming('lesson_caption_restored'):null,
  note:'最新の利用に残った復旧イベントを集計。起点は切断検知です。生徒側の字幕には次の発話までの待ち時間を含みます。記録がない場合は未計測で、復旧失敗件数や字幕の欠落件数は算出しません。'
 };
 const timings=latest?.translationTimings||[];
 const playback=latest?.playbackStarts||[];report.playbackStart={...summary(playback,'startDelayMs'),bySource:Object.fromEntries(['device','browser_service','browser_default','cloud'].map(source=>[source,summary(playback.filter(r=>r.source===source),'startDelayMs')])),note:'再生操作から端末の開始通知まで。実際に耳に届く時刻ではありません。開始した直近50件だけで、中止・失敗や記録のない旧履歴は対象外です。文・音声・音声名は保存しません。'};
 report.recognitionEvidence={suspectedStockOutros:requests.filter(r=>r.stockOutroRejected===true).length,schoolContextRequests:requests.filter(r=>r.schoolHintCount>0).length,contextMeasuredRequests:requests.filter(r=>Number.isInteger(r.schoolHintCount)).length,confidenceMeasuredRequests:requests.filter(r=>r.confidenceMeasuredSegments>0).length,lowConfidenceSegments:requests.some(r=>Number.isInteger(r.lowConfidenceSegments))?requests.reduce((n,r)=>n+(r.lowConfidenceSegments||0),0):null,highCompressionSegments:requests.some(r=>Number.isInteger(r.highCompressionSegments))?requests.reduce((n,r)=>n+(r.highCompressionSegments||0),0):null,note:'通信詳細に残る数値だけを集計。信頼度情報がないことを高精度と扱いません。自動言語判定への用語プロンプトは合成音声で悪化を確認したため無効です。動画の締め文句の疑いを示す件数は誤認識率ではありません。'};report.recognitionCoverage={byLanguagePair:latest?.recognitionByPair??null,scope:'この利用内で記録開始後に集計。要求数は短区間APIのみ、除外は各方式。再試行は要求数に含み、発話数や誤認識率ではありません。最大20言語ペア。旧履歴は未計測。',diagnosticRequestsRetained:requests.length,note:'通信詳細は保存上限で欠ける場合があります。言語ペア集計は通信詳細の保存上限とは別です。空の結果には無音・雑音・認識できなかった発話が混在し、原音なしには区別できません。'};
 report.catalogConsistency={samples:timings.filter(t=>typeof t.catalogMatch==='boolean').length,mismatches:timings.filter(t=>t.catalogMatch===false).length,note:'端末とサーバーの辞書識別値の不一致です。誤訳や辞書検索の失敗を直接示しません。'};
 report.translationProviders={timedAttempts:timings.length,azureF0:timings.filter(t=>t.provider==='azure_f0').length,otherOrUnmeasured:timings.filter(t=>t.provider!=='azure_f0').length,recordedAzureAttempts:latest?.azureFree?.attempts??null,azureHttpTimingSamples:timings.filter(t=>t.provider==='azure_f0'&&t.providerScope==='azure_http_headers').length,legacyAzureCombinedTimingSamples:timings.filter(t=>t.provider==='azure_f0'&&t.providerScope!=='azure_http_headers').length,note:'提供元は各要求で記録した値だけを分類します。旧履歴のAzure合計を個別の時間へ推測で割り当てません。aiTotalMsは互換用の名称で、翻訳経路全体の時間です。providerScopeがazure_http_headersのAzure要求だけ、providerMsと無料枠の予約・終了処理を分けています。旧AzureのproviderMsは予約・終了処理を含むため直接比較しません。'};
 report.latencyOverview={pipeline:summary((latest?.pipelineLatencies||[]).map(ms=>({ms})),'ms'),recognition:summary((latest?.recognitionLatencies||[]).map(ms=>({ms})),'ms'),translation:summary((latest?.latencies||[]).map(ms=>({ms})),'ms'),speechEndToDisplay:summary((latest?.speechLatencies||[]).map(ms=>({ms})),'ms'),note:'各区間の中央値は別々に集計しています。差引きや合算で未計測の待ち時間を推定しません。発話開始からの時間には話していた時間も含みます。'};
 report.reportScope={selection:fullHistory?'all_saved_sessions':choice.reason,latestSessionBuild:latest?.build??null,includedSessions:selected.length,excludedSavedSessions:ordered.length-selected.length,note:'標準は最後に実利用した1回です。準備のみの新しい画面と区別し、本文は明示選択時のみ。'};
 report.recognitionDiagnostics={scope:'最新の利用時間内に端末で残っていた通信記録。診断履歴の上限により全要求を含まない場合があります。',observedRequests:requests.length,measuredRequests:measured.length,httpFailures:requests.filter(r=>r.code!=='ok').length,requestsAtLeast5Seconds:measured.filter(r=>r.clientRequestMs>=5000).length,request:summary(requests,'clientRequestMs'),providerWait:summary(requests,'serverProviderMs'),slotWait:summary(requests,'clientSlotWaitMs'),orderWait:summary(window.filter(r=>r.code==='recognition_order'),'orderWaitMs'),captureTail:summary(requests,'captureTailMs'),profiles:Object.fromEntries(['baseline','beam1'].map(p=>[p,requests.filter(r=>r.recognitionProfile===p).length])),boundaryRepairs:latest?(latest.events||[]).filter(e=>e.type==='recognition_tail_join').length:null,boundaryEchoes:latest?.recognitionFilters?.boundary_echo??null,isolatedSpeechTails:latest?.recognitionFilters?.isolated_fragment??null,actualAudio:{streamSeconds:Number.isFinite(latest?.streamSeconds)?count(latest.streamSeconds):null,segmentSeconds:Number.isFinite(latest?.whisperSeconds)?count(latest.whisperSeconds):null,note:'実際に記録した方式。速度トグルだけでは方式を判定しません。'},slowestRequests:[...measured].sort((a,b)=>b.clientRequestMs-a.clientRequestMs).slice(0,3).map(r=>Object.fromEntries(['at','code','status','recognitionProfile','audioSeconds','segmentBoundary','clientRequestMs','serverProviderMs','captureTailMs','clientSlotWaitMs','queueMs'].filter(k=>r[k]!==undefined).map(k=>[k,r[k]]))),note:'提供元待ちは通信・待機・推論を分離できません。区間は重なるため足し算しません。記録がない値は未計測です。'};
 const detail=recognitionAnalysis(latest,requests,window),orderedRequests=detail.ordered,retainedFirst=[...requests].sort((a,b)=>a.at-b.at)[0],complete=detail.complete,firstRequest=detail.first;report.recognitionStartup={firstRequest:firstRequest?Object.fromEntries(['code','status','clientRequestMs','serverProviderMs','clientAuthMs','clientSlotWaitMs','captureTailMs','audioSeconds'].filter(k=>firstRequest[k]!==undefined).map(k=>[k,firstRequest[k]])):null,retainedFirstRequest:retainedFirst?Object.fromEntries(['code','status','recognitionRun','segmentSequence','clientRequestMs','serverProviderMs'].filter(k=>retainedFirst[k]!==undefined).map(k=>[k,retainedFirst[k]])):null,laterRequests:summary(firstRequest?orderedRequests.slice(1):[],'clientRequestMs'),coverage:complete?'all_recorded_requests':'retained_diagnostics_only',...detail.startup,note:'全要求と区間番号が揃う場合だけ送信順のfirstRequestと後続時間を表示。欠落時はnullで、応答の記録時刻が先頭の残存要求はretainedFirstRequestとして別記します。提供元待ちに通信・待機・推論を含み、モデルのコールドスタートとは断定しません。'};
 report.recognitionStages=detail.stages;report.recognitionLanguageDecisions=latest?.recognitionLanguageDecisions?Object.fromEntries(['candidate_available','outside_pair','uncertain','unclassified'].map(k=>[k,Number.isSafeInteger(latest.recognitionLanguageDecisions[k])&&latest.recognitionLanguageDecisions[k]>=0?latest.recognitionLanguageDecisions[k]:null])):null;report.buildConsistency={clientBuild:report.build,latestSessionBuild:latest?.build??null,latestSessionMatchesClient:latest?.build?latest.build===report.build:null,observedServerBuilds:[...new Set([...requests.map(r=>r.serverBuild),...timings.map(t=>t.serverBuild)].filter(v=>typeof v==='string'&&/^\d{8}-[a-z0-9-]{1,60}$/.test(v)))],note:'サーバーのビルドは最新利用の応答に記録された値だけです。現在のAPIへの新しい検査ではありません。'};
 const trace=requests.filter(r=>Number.isSafeInteger(r.recognitionRun)&&Number.isSafeInteger(r.segmentSequence)).slice(-20);report.recognitionTimeline={requests:trace.map(r=>{const matches=x=>x.recognitionRun===r.recognitionRun&&x.segmentSequence===r.segmentSequence,orders=window.filter(x=>matches(x)&&x.code==='recognition_order'&&Number.isFinite(x.orderWaitMs));return {run:r.recognitionRun,segment:r.segmentSequence,status:r.code,requestMs:r.clientRequestMs??null,providerMs:r.serverProviderMs??null,orderWaitMs:orders.length?Math.max(...orders.map(x=>x.orderWaitMs)):null,excluded:window.find(x=>matches(x)&&x.code==='filtered')?.filterReason??null,captions:(latest.recognitionSegments||[]).filter(matches).map(x=>Object.fromEntries(['pipelineMs','recognitionMs','totalMs','firstDisplayMs'].filter(k=>Number.isFinite(x[k])).map(k=>[k,x[k]])))};}),note:'保持した通信記録の直近20区間を、ページ内の認識開始番号・区間番号で対応付け。本文・字幕ID・ルームIDは含みません。補完更新は末尾区間に対応し、1区間1字幕とは限りません。旧履歴・欠落・未完了は未計測です。'};
 const pairRows=latest?.recognitionByPair,recordedErrors=Array.isArray(pairRows)?pairRows.reduce((n,r)=>n+count(r.requestErrors),0):0,requestErrors=Math.max(recordedErrors,requests.filter(r=>r.code!=='ok').length),successfulCaptions=latest?Math.max(0,count(latest.captionCount)-count(latest.failedCaptions)):null;
 report.recognitionCoverage.cancelledRequests=Array.isArray(pairRows)&&pairRows.every(r=>Number.isInteger(r.cancelled))?pairRows.reduce((n,r)=>n+count(r.cancelled),0):null;report.recognitionCoverage.retainedCancellations=window.filter(r=>r.operation==='transcribe'&&r.code==='request_cancelled').map(r=>({run:r.recognitionRun??null,segment:r.segmentSequence??null,waitedMs:r.clientRequestMs??null}));report.recognitionCoverage.cancellationNote='送信済み認識の端末側取消。提供元の実行停止や請求停止を保証しません。完了した要求の速度統計や通信失敗には混ぜません。旧履歴の取消は未計測。';
 const retainedStale=window.filter(r=>r.operation==='transcribe'&&['stale_audio','stale_result'].includes(r.code));
 report.recognitionCoverage.retainedExpiredResults={
  beforeSend:retainedStale.filter(r=>r.code==='stale_audio'&&!Number.isFinite(r.orderWaitMs)).length,
  afterResponse:retainedStale.filter(r=>r.code==='stale_result'||Number.isFinite(r.orderWaitMs)).length,
  note:'保持された通信記録の件数。応答後の破棄も認識要求として計測されます。旧記録は順番待ち時間がある場合に応答後と判定します。'
 };
 report.recognitionDiagnostics.requestFailures=requests.filter(r=>r.code!=='ok').length;
 report.recognitionDiagnostics.httpFailures=requests.filter(r=>r.code==='http_error').length;
 report.recognitionDiagnostics.timeouts=requests.filter(r=>r.code==='timeout').length;
 report.recognitionDiagnostics.networkFailures=requests.filter(r=>r.code==='network_or_cors').length;
 report.sessionOutcome={successfulCaptions,recognitionRequestErrors:requestErrors,status:!latest?'not_measured':successfulCaptions>0?(requestErrors?'partial_with_recognition_errors':'captions_produced'):requestErrors?'recognition_failed_without_captions':liveEvents.some(event=>event.type==='live_translation_first_subtitle')?'live_subtitles_observed':'no_captions',note:'字幕生成の観測結果です。発話の有無・取りこぼし率・翻訳の正確さは判定しません。要求失敗にはタイムアウト等を含みます。'};
 const cost=latest?costOf(latest,latest.priceSnapshot||PRICES):null,mic=Number.isFinite(latest?.micSeconds)?count(latest.micSeconds):null;
 const extrapolationUnavailableReason=!latest?'not_measured':successfulCaptions===0?'no_successful_captions':requestErrors?'recognition_request_errors':latest.unmeasuredCalls>0?'unmeasured_calls':latest.mode!=='face'?'shared_or_unknown_session_scope':!(mic>0)?'no_microphone_time':null;
 report.latestSessionCost={extrapolationUnavailableReason,observedJPY:cost?cost.total*exchange:null,translationJPY:cost?cost.translation*exchange:null,recognitionJPY:cost?cost.recognition*exchange:null,microphoneSeconds:latest?mic:null,azureAttempts:latest?.azureFree?.attempts??null,azureCharacters:latest?.azureFree?.characters??null,extrapolated10MicMinutesJPY:cost&&extrapolationUnavailableReason===null?cost.total*exchange*600/mic:null,note:'字幕成功がなく、認識要求失敗または費用未計測がある利用は10分換算しません。10分換算は対面モードのみ。チャット・授業の翻訳費用はルーム観測分なので、この端末のマイク時間で換算しません。対面も小標本の参考値です。無料枠前の認識試算とF0内翻訳を含む端末観測分。総額・実請求・利用可能時間ではありません。Azure記録がないことを利用0件とは断定しません。'};
 report.findings=[];if(latest?.recognitionFilters?.low_confidence)report.findings.push({code:'uncertain_recognition',observation:'信頼度不足または不整合で字幕化しなかった区間 '+latest.recognitionFilters.low_confidence+'件。無音件数や誤認識率とは区別します。もう一度話すか文字入力を利用してください。'});if(requestErrors)report.findings.push({code:successfulCaptions===0?'recognition_failed_without_captions':'recognition_request_errors',observation:'認識要求の失敗 '+requestErrors+'件・字幕成功 '+successfulCaptions+'件。翻訳失敗0件でも正常利用を意味しません。障害を含むため10分費用換算は表示しません。'});if(measured.some(r=>r.clientRequestMs>=5000&&r.serverProviderMs>=r.clientRequestMs*.8))report.findings.push({code:'slow_provider_wait',observation:'5秒以上の認識要求に、提供元待ちがHTTP往復の80%以上を占める例があります。混雑・通信・推論の内訳は未計測です。'});
 if(latest?.recognitionFilters?.boundary_echo)report.findings.push({code:'boundary_echo_removed',observation:'強制分割の直後に重なった語尾を除き、追加の翻訳を抑えました。'});
 if(latest?.recognitionFilters?.isolated_fragment)report.findings.push({code:'isolated_speech_tail',observation:'文末だけの認識結果を独立翻訳せず除外しました。誤認識率ではありません。'});
 if((latest?.speechLatencies||[]).length<20)report.findings.push({code:'small_sample',observation:'発話時間の標本が20件未満です。p95や10分換算を安定した性能・費用と扱いません。'});
 const recognitionMedian=report.latencyOverview.recognition.p50Ms,translationMedian=report.latencyOverview.translation.p50Ms;
 const filters=latest?.recognitionFilters,events=latest?.events||[];
 if(filters&&(filters.empty||filters.language_uncertain))report.findings.push({code:'recognition_exclusions',observation:'空の認識結果 '+(filters.empty||0)+'件・言語判定不確実 '+(filters.language_uncertain||0)+'件。翻訳成功の集計には含まれません。すべてが発話の取りこぼしとは限りません。'});
 const drops=pairRows?pairRows.reduce((n,r)=>n+r.queueDrops+r.staleDrops,0):events.filter(e=>e.type==='asr_queue_drop').length;
 if(drops)report.findings.push({code:'audio_discarded',observation:'待機音声の破棄 '+drops+'件が記録されています。該当部分が訳に含まれない可能性があり、もう一度話す必要があります。'});
 if(report.catalogConsistency.mismatches)report.findings.push({code:'catalog_mismatch',observation:'辞書識別値の不一致 '+report.catalogConsistency.mismatches+'件。端末とサーバーの辞書更新状態を確認します。'});
 if(recognitionMedian!==null&&translationMedian!==null&&recognitionMedian>=1000&&recognitionMedian>translationMedian*2)report.findings.push({code:'recognition_priority',observation:'今回の中央値では翻訳より音声認識の待ちが長いため、認識方式と発話区切りを優先して検証します。翻訳の品質や認識の正確さは時間から判断しません。'});
 if(!fullHistory){for(const s of report.sessions)if(s.mode==='face'&&!s.relayBytes){for(const k of ['relayBytes','packetsLost','maxJitterMs','rttMs'])delete s[k];}
 report.connectionDiagnostics=window.filter(r=>!['capture_ready','capture_active','capture_silent','ok','recognition_order','realtime_ready','realtime_result'].includes(r.code)||r.clientRequestMs>=5000);
 report.diagnosticSelection={observedInLatestSession:window.length,included:report.connectionDiagnostics.length,note:'通常の入力ハートビートや成功ログは集計へまとめ、異常・除外・補完・5秒以上の認識を残します。'};
 report.timingNote='発話末尾→表示、発話開始→初回表示はPCM音量による推定。続きの更新・文字入力・相手端末は発話時間の対象外。翻訳時間はサーバーのみ。各時間は重複し合算不可。p50は中央値、p95はnearest-rank。未計測はnull。詳細な定義・過去記録は詳細履歴を含めた出力で確認できます。';
 report.captionDelivery=delivery?{counts:Object.fromEntries(['received','result','displayed','displayed-local'].map(type=>[type,type==='displayed'&&latest?.mode==='face'?null:(delivery.events||[]).filter(e=>e.event===type&&inWindow(e)).length])),remoteDisplayStatus:latest?.mode==='face'?'not_applicable':'recorded_events_only',note:latest?.mode==='face'?'対面モードは同じ端末で使うため、相手端末の表示確認は対象外です。resultは結果の受信で、画面描画完了や読了の保証ではありません。':'最新利用時間内の端末観測。表示確認がないことだけでは配信失敗と判断できず、人が読んだことも保証しません。'}:null;
 report.connectionAnalysis=connection?{...explainConnection(window,{authentication:connection.facts?.includes('匿名認証の準備は完了しています。')?'ready':'unavailable',online:runtime.online!==false,now:latest?.updatedAt??Date.now(),sessions:latest?[latest]:[]}),scope:'selected_session',selectedSessionId:latest?.id??null}:null;
 }else{report.connectionDiagnostics=all;report.captionDelivery=delivery;report.connectionAnalysis=connection;}
 if(report.connectionAnalysis?.candidates){const seen=new Set();report.connectionAnalysis.candidates=report.connectionAnalysis.candidates.filter(c=>{const key=JSON.stringify([c.cause,c.confidence,c.evidence]);if(seen.has(key))return false;seen.add(key);return true;});}
 decorateSessionReport(report,{selection:choice,runtime,microphoneMeasured:latest?.measurementVersion>=2});
 return decorateAnalysisInsights(report,{latest,history:ordered,records:window});
}


