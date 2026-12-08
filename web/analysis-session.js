export const ANALYSIS_REVISION='20261208-session-consistency-1';
const nonnegative=v=>Number.isFinite(v)&&v>=0?v:0;
export function hasAnalysisActivity(row){return ['captionCount','attemptCount','micSeconds','streamSeconds','whisperSeconds','lessonDisplayedCaptions','unmeasuredCalls','estimatedTokenCalls'].some(key=>nonnegative(row[key])>0)||row.microphoneActive===true||(row.events||[]).some(e=>['mic_on','recognition_error','asr_error','live_translation_start','live_translation_first_subtitle'].includes(e.type));}
export function selectAnalysisSessions(rows,{sessionId=null,selection='latest_activity',fullHistory=false}={}){
 const seen=new Set(),ordered=rows.filter(row=>row&&typeof row.id==='string'&&Number.isFinite(row.startedAt)&&Number.isFinite(row.updatedAt)&&row.updatedAt>=row.startedAt).sort((a,b)=>b.startedAt-a.startedAt).filter(row=>{if(seen.has(row.id))return false;seen.add(row.id);return true;});
 const active=ordered.filter(hasAnalysisActivity);let selected,reason;
 if(fullHistory){selected=ordered;reason='all_saved_sessions';}
 else if(sessionId){selected=ordered.filter(row=>row.id===sessionId);reason=selected.length?'explicit_session':'requested_session_not_found';}
 else if(selection==='latest_opened'){selected=ordered.slice(0,1);reason='latest_opened_session';}
 else{selected=(active.length?active:ordered).slice(0,1);reason=active.length?'latest_activity_session':'preparation_only';}
 return {ordered,selected,latest:selected[0],reason,skippedPreparation:ordered.filter(row=>!hasAnalysisActivity(row)&&!selected.includes(row)).length,invalidRecords:rows.length-ordered.length};
}
export function safeAnalysisRuntime(value={}){return {mode:['face','interpreter','lesson'].includes(value.mode)?value.mode:null,microphoneOn:typeof value.mic==='boolean'?value.mic:null,paused:typeof value.paused==='boolean'?value.paused:null,inputWaiting:typeof value.inputWaiting==='boolean'?value.inputWaiting:null,recognitionKind:['browser','server','realtime'].includes(value.recognitionKind)?value.recognitionKind:null,online:typeof value.online==='boolean'?value.online:null};}
export function decorateSessionReport(report,{selection,runtime={},microphoneMeasured=false}){
 const latest=selection.latest,observed=safeAnalysisRuntime(runtime),problems=[];const metrics=latest||{};
 const success=Math.max(0,nonnegative(metrics.captionCount)-nonnegative(metrics.failedCaptions));
 if(latest&&observed.mode&&observed.mode!==latest.mode)problems.push('selected_session_differs_from_current_mode');
 if(latest&&!latest.ended&&observed.mode===latest.mode&&observed.microphoneOn===true&&!observed.paused&&!observed.inputWaiting&&metrics.microphoneActive===false)problems.push('microphone_state_mismatch');
 if(nonnegative(metrics.failedCaptions)>nonnegative(metrics.captionCount))problems.push('failed_caption_count_exceeds_total');
 report.analysisRevision=ANALYSIS_REVISION;
 if(latest&&!hasAnalysisActivity(latest)&&!report.recognitionDiagnostics.requestFailures)report.sessionOutcome.status='preparation_only';
 if(report.reuse)report.reuse.classificationNote='旧互換のai分類にはAzureなどの外部翻訳も含みます。生成AIとAzureの内訳はtranslationProvidersを参照してください。';
 report.sessionSelection={reason:selection.reason,selectedSessionId:latest?.id??null,selectedMode:latest?.mode??null,startedAt:latest?.startedAt??null,updatedAt:latest?.updatedAt??null,ended:latest?.ended??null,skippedPreparationSessions:selection.skippedPreparation,invalidOrDuplicateRecords:selection.invalidRecords};
 report.currentRuntime=observed;
 report.measurementCoverage={recognition:(metrics.recognitionLatencies||[]).length,translation:(metrics.latencies||[]).length,speechEndToDisplay:(metrics.speechLatencies||[]).length,firstDisplay:(metrics.firstDisplayLatencies||[]).length,pipeline:(metrics.pipelineLatencies||[]).length,microphoneStateRecorded:microphoneMeasured,recognitionMethod:observed.mode===latest?.mode?observed.recognitionKind:null,note:'0件は計測標本なし。ブラウザー認識では発話時刻を取得できない場合があります。現在の画面状態は選択した過去の利用の状態とは別です。'};
 report.qualityCoverage={checkedAttempts:metrics.qualityChecks?.checkedAttempts??0,unavailableAttempts:metrics.qualityChecks?.unavailableAttempts??null,partiallyUnmeasuredAttempts:metrics.qualityChecks?.unmeasuredAttempts??null,note:'一部の言語が未確認の件数は確認済み件数の内数です。合算しません。警告0件は誤訳0件を意味しません。'};
 report.costCoverage={scope:latest?.mode==='face'?'device_observation':'shared_room_observation',actualBillMeasured:false,note:'0円は記録対象の推定値です。未計測分・固定費・他端末・実請求額を含みません。'};
 report.networkByOperation=Object.values((report.connectionDiagnostics||[]).reduce((by,row)=>{const entry=by[row.operation]??={operation:row.operation,count:0,timeouts:0,networkFailures:0};entry.count++;if(row.code==='timeout')entry.timeouts++;if(row.code==='network_or_cors')entry.networkFailures++;return by;},{}));
 report.reportIntegrity={selectedSuccessfulCaptions:latest?success:null,issues:problems,passed:problems.length===0,note:'対象のずれは隠さず表示し、過去のモードやマイク時間を現在の状態で書き換えません。'};
 return report;
}
