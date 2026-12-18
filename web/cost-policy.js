// Shared estimates and app safety limits. These are not provider billing balances.
// On any model, language fan-out, cache, retry, OCR or speech change, review
// docs/cost-review.md and the admin estimate tests before releasing.
export const COST_POLICY_VERSION='20261031-azure-free-1';
export const TRANSLATION_PRICE={checkedAt:'2026-10-22',model:'@cf/google/gemma-4-26b-a4b-it',inputPerMillion:.10,outputPerMillion:.30};
export const RECOGNITION_PRICE={checkedAt:'2026-10-30',whisperPerMinute:.000513,streamPerMinute:.0092,streamModel:'@cf/deepgram/nova-3'};
export const AI_LIMITS={globalUSD:.08,userUSD:.02,userCalls:1000};
export const AZURE_F0_POLICY={checkedAt:'2026-10-31',sku:'F0',requestCharacters:4800,providerMonthCharacters:2000000,characters:1900000,userCharacters:200000,rollingDays:32};
export const SPEECH_POLICY={checkedAt:'2026-10-22',monthCharacters:500000,userCharacters:50000,perMillionCharacters:4,providerFreeCharacters:4000000};
export const PHOTO_POLICY={checkedAt:'2026-10-22',monthRequests:null,userRequests:null,rollingDays:32,perThousandRequests:1.50,providerFreeRequests:1000};
export const COST_SOURCES={translation:'https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/',speech:'https://cloud.google.com/text-to-speech/pricing',photo:'https://cloud.google.com/vision/pricing'};
export function translationScenario(source,targets){const clean=c=>typeof c==='string'&&/^[a-z]{2,3}(?:-[A-Za-z]+)?$/.test(c);source=source==='ja-easy'?'ja':source;if(!clean(source)||!Array.isArray(targets))return null;return {source,targets:[...new Set(targets.filter(clean))].filter(c=>c!==source).sort()};}
export function scenarioKey(source,targets){const s=translationScenario(source,targets);return s?JSON.stringify([s.source,s.targets]):null;}

export const LIVE_TRANSLATION_USD_PER_MINUTE = 0.034;

// Existing document-QA provider is used only to recover failed photo translation.
export const PHOTO_RECOVERY_POLICY={checkedAt:'2026-11-19',model:'gpt-4.1-mini',inputPerMillion:.40,outputPerMillion:1.60,maxOutputTokens:1536,timeoutMs:12000,source:'https://developers.openai.com/api/docs/models/gpt-4.1-mini'};
export const DOCUMENT_QA_PRICE={checkedAt:'2026-11-22',model:'gpt-4.1-mini',inputPerMillion:.40,cachedPerMillion:.10,outputPerMillion:1.60,source:'https://developers.openai.com/api/docs/models/gpt-4.1-mini'};
export const DOCUMENT_ANSWER_PRICE={checkedAt:'2026-12-18',model:'gpt-6-luna',inputPerMillion:.10,cachedPerMillion:.01,cacheWritePerMillion:.125,outputPerMillion:.50,source:'https://developers.openai.com/api/docs/models/gpt-6-luna'};
export const DOCUMENT_REVIEW_PRICE={checkedAt:'2026-12-18',model:'gpt-6.1-terra',inputPerMillion:1,cachedPerMillion:.05,cacheWritePerMillion:1.25,outputPerMillion:5,source:'https://developers.openai.com/api/docs/models/gpt-6.1-terra'};
export function documentUsageEstimate(usage){
 const cacheWrite=usage?.cacheWrite??0;
 if(!usage||!['input','output','cached'].every(key=>Number.isFinite(usage[key])&&usage[key]>=0)||!Number.isFinite(cacheWrite)||cacheWrite<0||usage.cached+cacheWrite>usage.input)return null;
 const model=usage.model;
 const price=/^gpt-6\.1-terra(?:-\d{4}-\d{2}-\d{2})?$/u.test(model) ? DOCUMENT_REVIEW_PRICE
  : /^gpt-6-luna(?:-\d{4}-\d{2}-\d{2})?$/u.test(model) ? DOCUMENT_ANSWER_PRICE : model===undefined||/^gpt-4\.1-mini(?:-2025-04-14)?$/u.test(model) ? DOCUMENT_QA_PRICE : null;
 if(!price || cacheWrite && price.cacheWritePerMillion===undefined)return null;
 return ((usage.input-usage.cached-cacheWrite)*price.inputPerMillion+usage.cached*price.cachedPerMillion+cacheWrite*(price.cacheWritePerMillion??0)+usage.output*price.outputPerMillion)/1e6;
}
