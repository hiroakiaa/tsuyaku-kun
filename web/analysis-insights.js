import {percentile} from './statistics.js';
export const INSIGHT_REVISION='20261208-diagnostics-2';
const list=v=>Array.isArray(v)?v:[],number=v=>Number.isFinite(v)&&v>=0?v:null;
export function timingDistribution(values){const rows=list(values),valid=rows.filter(v=>number(v)!==null);return {samples:valid.length,invalidSamples:rows.length-valid.length,p50Ms:percentile(valid,.5),p95Ms:percentile(valid,.95),maxMs:valid.length?valid.reduce((a,b)=>Math.max(a,b),0):null,sufficientForComparison:valid.length>=20};}
const requestCodes=new Set(['ok','http_error','timeout','network_or_cors','invalid_response','auth_unavailable']);
export function networkInsights(records){
 const requests=list(records).filter(r=>r&&requestCodes.has(r.code)),groups=new Map();
 for(const row of requests){const name=/^[a-z_]{1,40}$/.test(row.operation||'')?row.operation:'other';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(row);}
 const operations=[...groups].map(([operation,values])=>{
  const rows=[...values].sort((a,b)=>(number(a.at)??0)-(number(b.at)??0)),failures=rows.filter(r=>r.code!=='ok'),times=failures.map(r=>r.elapsedMs??r.clientRequestMs),intervals=[];for(let i=1;i<failures.length;i++){const delta=failures[i].at-failures[i-1].at;if(Number.isFinite(delta)&&delta>0)intervals.push(delta);}
  const interval=percentile(intervals,.5),regular=failures.length>=3&&intervals.length===failures.length-1&&interval>=1000&&intervals.every(ms=>Math.abs(ms-interval)<=interval*.25);
  let streak=0,maxStreak=0;for(const row of rows){streak=row.code==='ok'?0:streak+1;maxStreak=Math.max(maxStreak,streak);}
  const statuses={};for(const row of rows)if(Number.isInteger(row.status)&&row.status>=100&&row.status<=599)statuses[row.status]=(statuses[row.status]||0)+1;
  return {operation,observedRequests:rows.length,successfulRequests:rows.length-failures.length,failedRequests:failures.length,httpStatusCounts:statuses,timeouts:failures.filter(r=>r.code==='timeout').length,networkFailures:failures.filter(r=>r.code==='network_or_cors').length,slowRequests:rows.filter(r=>number(r.elapsedMs??r.clientRequestMs)>=5000).length,failureDuration:timingDistribution(times),maxConsecutiveFailures:maxStreak,lastObservedOutcome:rows.at(-1)?.code??null,observedSuccessAfterFailure:failures.length>0&&rows.at(-1)?.code==='ok',failureIntervalMs:interval,possiblyPeriodic:regular,shortFailureIntervals:intervals.filter(ms=>ms<1000).length};
 });
 return {scope:'retained_requests_in_selected_session',observedRequests:requests.length,healthRequests:requests.filter(r=>r.operation==='health').length,businessRequests:requests.filter(r=>r.operation!=='health').length,unknownOperationRequests:requests.filter(r=>!r.operation||r.operation==='other').length,operations,note:'保持された要求記録だけです。周期性は候補であり、回線・CORS・サーバーの原因を断定しません。最後の成功は同じ処理の観測結果で、全機能の復旧証明ではありません。'};
}
export function providerInsights(timings){
 const groups=new Map();for(const row of list(timings).filter(row=>row&&typeof row==='object')){const provider=['azure_f0','model','cache','unknown'].includes(row.provider)?row.provider:'unknown',scope=row.providerScope==='azure_http_headers'?'azure_http_headers':'legacy_or_other',key=provider+':'+scope;if(!groups.has(key))groups.set(key,{provider,scope,rows:[]});groups.get(key).rows.push(row);}
 return [...groups.values()].map(({provider,scope,rows})=>{const ready=rows.filter(r=>r.status==='ready'),pairs=ready.filter(r=>number(r.aiTotalMs)>0&&number(r.budgetWaitMs)!==null&&r.budgetWaitMs<=r.aiTotalMs),total=pairs.reduce((n,r)=>n+r.aiTotalMs,0),wait=pairs.reduce((n,r)=>n+r.budgetWaitMs,0),valid=ready.map(r=>r.aiTotalMs).filter(v=>number(v)!==null);return {provider,scope,recordedAttempts:rows.length,failedAttempts:rows.filter(r=>r.status==='failed').length,total:timingDistribution(ready.map(r=>r.aiTotalMs)),providerWait:timingDistribution(ready.map(r=>r.providerMs)),budgetWait:timingDistribution(ready.map(r=>r.budgetWaitMs)),pairedBudgetSamples:pairs.length,pairedBudgetShare:total?wait/total:null,firstRecordedCompletedMs:valid[0]??null,laterCompleted:timingDistribution(valid.slice(1))};});
}
const languages=s=>[...new Set(list(s.languages).filter(x=>typeof x==='string'))].sort().join('|');
const methods=s=>[...new Set(list(s.recognitionMethods).filter(x=>['browser','server','realtime'].includes(x)))].sort().join('|');
export function sessionComparison(latest,history){
 const empty=reason=>({available:false,reason,previousStartedAt:null,p50ChangePercent:null,p95ChangePercent:null});if(!latest)return empty('no_session');
 if(!latest.build||!methods(latest))return empty('method_or_build_not_recorded');if(!languages(latest))return empty('languages_not_recorded');if(!latest.clientRevision)return empty('client_revision_not_recorded');if(methods(latest).includes('|'))return empty('mixed_recognition_methods');
 const compatible=list(history).filter(s=>s&&s!==latest&&s.id!==latest.id&&s.ended===true&&Number.isFinite(s.updatedAt)&&s.updatedAt<=latest.startedAt&&Number.isFinite(s.startedAt)&&s.startedAt<latest.startedAt&&s.mode===latest.mode&&s.build===latest.build&&s.clientRevision===latest.clientRevision&&languages(s)===languages(latest)&&methods(s)===methods(latest)).sort((a,b)=>b.startedAt-a.startedAt);
 if(!compatible.length)return empty('no_compatible_previous_session');const previous=compatible[0],current=timingDistribution(latest.speechLatencies),before=timingDistribution(previous.speechLatencies);
 if(!current.sufficientForComparison||!before.sufficientForComparison)return {...empty('fewer_than_20_samples'),currentSamples:current.samples,previousSamples:before.samples};
 if(!(before.p50Ms>0&&before.p95Ms>0))return empty('zero_baseline');
 return {available:true,reason:'same_mode_languages_build_method',previousStartedAt:previous.startedAt,currentSamples:current.samples,previousSamples:before.samples,p50ChangePercent:(current.p50Ms-before.p50Ms)/before.p50Ms*100,p95ChangePercent:(current.p95Ms-before.p95Ms)/before.p95Ms*100,note:'負なら短縮。同条件の端末記録比較で、回線・発話内容の違いは制御していません。因果効果ではありません。'};
}
export function decorateAnalysisInsights(report,{latest,history=[],records=[]}){
 const row=latest||{},checked=number(row.qualityChecks?.checkedAttempts),warnings=number(row.qualityChecks?.warningAttempts),duration=number(row.durationSeconds),mic=number(row.micSeconds),captions=number(row.captionCount),now=Date.parse(report.exportedAt),updated=number(row.updatedAt);
 report.insightRevision=INSIGHT_REVISION;report.networkInsights=networkInsights(records);report.providerInsights=providerInsights(row.translationTimings);
 report.sampleReliability=Object.fromEntries(['speechLatencies','recognitionLatencies','pipelineLatencies','firstDisplayLatencies','latencies'].map(key=>[key,timingDistribution(row[key])]));
 report.retainedTimingCoverage={recorded:list(row.translationTimings).length,attempts:row.attemptCount??null,attemptsWithoutBreakdown:Number.isSafeInteger(row.attemptCount)?Math.max(0,row.attemptCount-list(row.translationTimings).length):null,note:'内訳配列は直近600件上限。内訳のない試行をAPI未計測費用と同一視しません。'};
 report.qualityRates={warningRate:checked>0&&warnings!==null&&warnings<=checked?warnings/checked:null,denominator:checked,invalidCounts:checked!==null&&warnings!==null&&warnings>checked,note:'警告率は確認済み試行が分母で、誤訳率ではありません。'};
 report.microphoneCoverage={seconds:mic,durationSeconds:duration,ratio:duration>0&&mic!==null&&mic<=duration?mic/duration:null,exceedsSessionDuration:duration!==null&&mic!==null&&mic>duration+2,activeWithoutCaptions:row.microphoneActive===true&&captions===0,retainedOnTransitions:list(row.microphoneStateChanges).filter(s=>s.on===true).length,note:'マイクONは発話の存在や認識成功を意味しません。'};
 report.observationAge={seconds:updated!==null&&Number.isFinite(now)?Math.max(0,(now-updated)/1000):null,ended:typeof row.ended==='boolean'?row.ended:null,note:'過去の記録の障害を現在の障害とは扱いません。'};
 report.sessionComparison=sessionComparison(latest,history);
 report.actionableObservations=[];
 if(report.networkInsights.unknownOperationRequests)report.actionableObservations.push({code:'unknown_operation',message:'用途不明の通信があります。処理名の計測範囲を確認してください。'});
 for(const operation of report.networkInsights.operations){if(operation.possiblyPeriodic)report.actionableObservations.push({code:'possibly_periodic_failure',operation:operation.operation,message:operation.operation+'で約'+Math.round(operation.failureIntervalMs/1000)+'秒間隔の失敗を観測。定期処理を優先して確認します。原因は未確定です。'});else if(operation.failedRequests)report.actionableObservations.push({code:'request_failure',operation:operation.operation,message:operation.operation+'で通信失敗'+operation.failedRequests+'件を観測しました。'});}
 if(report.microphoneCoverage.activeWithoutCaptions)report.actionableObservations.push({code:'microphone_active_without_captions',message:'マイクはONですが字幕はまだありません。発話があったか・認識できたかは、この記録だけでは判定できません。'});
 if(!report.sampleReliability.speechLatencies.samples)report.actionableObservations.push({code:'speech_timing_missing',message:'体感待ち時間は未計測です。翻訳処理時間で代用しません。'});
 if(report.qualityRates.invalidCounts||report.microphoneCoverage.exceedsSessionDuration)report.actionableObservations.push({code:'invalid_measurement',message:'計測値に矛盾があります。割合を性能評価に使う前に記録を確認してください。'});
 if(!latest)report.actionableObservations.push({code:'no_selected_session',message:'分析対象の利用記録がありません。'});
 report.diagnosticSummary=report.actionableObservations.map(row=>row.message).join('\n')||'この記録で追加の警告は検出されませんでした。品質や接続の完全性を保証する結果ではありません。';
 return report;
}
export function diagnosticCsvRows(report){return [['処理','観測要求','成功','失敗','タイムアウト','最長連続失敗','周期的失敗の候補'],...(report.networkInsights?.operations||[]).map(row=>[row.operation,row.observedRequests,row.successfulRequests,row.failedRequests,row.timeouts,row.maxConsecutiveFailures,row.possiblyPeriodic?'候補':'未検出'])];}

export function analysisInsightLines(report){
 const ms=value=>Number.isFinite(value)?Math.round(value)+'ms':'未計測',lines=[];
 for(const row of report.networkInsights.operations)lines.push(row.operation+'：観測'+row.observedRequests+'件／失敗'+row.failedRequests+'件／最大連続失敗'+row.maxConsecutiveFailures+'件'+(row.possiblyPeriodic?'／周期的失敗の候補':''));
 for(const row of report.providerInsights)lines.push(row.provider+'（'+row.scope+'）：成功処理の中央値'+ms(row.total.p50Ms)+'／p95 '+ms(row.total.p95Ms)+'／標本'+row.total.samples+'件');
 const speech=report.sampleReliability.speechLatencies;lines.push('発話末尾→表示の標本'+speech.samples+'件'+(speech.sufficientForComparison?'（比較条件の標本数を満たす）':'（20件未満。安定した比較には不足）'));
 if(report.qualityRates.warningRate!==null)lines.push('確認済み試行の警告率 '+(report.qualityRates.warningRate*100).toFixed(1)+'%（誤訳率ではありません）');
 if(report.microphoneCoverage.ratio!==null)lines.push('記録した利用時間に占めるマイクON '+(report.microphoneCoverage.ratio*100).toFixed(1)+'%（発話時間ではありません）');
 const comparison=report.sessionComparison;lines.push(comparison.available?'同条件の前回比：中央値 '+comparison.p50ChangePercent.toFixed(1)+'%／p95 '+comparison.p95ChangePercent.toFixed(1)+'%（負なら短縮・因果効果ではありません）':'前回との速度比較は行いません。認識方式・モード・言語・版・標本数の条件が揃う必要があります。');
 lines.push('保持記録だけの集計です。記録がないことは障害がないことを意味しません。');return lines;
}
