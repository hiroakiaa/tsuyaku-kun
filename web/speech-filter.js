// Ignore standalone Japanese vocal reactions; keep meaningful replies and complete sentences.
export function nonSpeechReason(result,language){
 if(['low_confidence','invalid_result','too_long','control_text'].includes(result?.recognitionRejected))return 'low_confidence';
 if(result?.recognitionRejected==='model_no_speech')return 'model_no_speech';
 const text=String(result?.text||'').normalize('NFKC').trim();
 if(!text)return 'empty';
 const segments=result?.segments||result?.transcription_info?.segments;
 if(Array.isArray(segments)&&segments.length&&segments.every(s=>Number.isFinite(s?.no_speech_prob)&&s.no_speech_prob>=.6))return 'model_no_speech';
 if(!['ja','ja-easy'].includes(language))return null;
 const reaction=text.replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-0x60)).replace(/[～〜~]/gu,'ー').replace(/[\s、。,.!！?？…「」『』]/gu,'');
 // Whole utterances only: do not strip a reaction from the start of a sentence.
 if(/^(?:あ[あぁーっ]*|お[おぉーっ]+|ほ[うぅぉー]+|へ[えぇー]+)$/u.test(reaction))return 'nonverbal';
 const compact=text.replace(/[\s、。,.!！…]/g,'');
 if(/^(?:はっくしょん|ハックション|ハクション|くしゅん|クシュン)+$/.test(compact))return 'nonverbal';
 return null;
}
