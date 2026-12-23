export function nextDocumentTranslation({count,current,first=1,language,pending,failures,englishFailures}){
 const pages=Array.from({length:count-first+1},(_,i)=>first+i);
 if (current>=first && current<=count) pages.unshift(...pages.splice(current-first,1));
 const available=(page,code)=>!pending.has(page+':'+code)&&(code==='en'?(englishFailures.get(page)??0)<2:(failures.get(page+':'+code)??0)<2);
 if(language&&language!=='ja'){const page=pages.find(page=>available(page,language));if(page)return {page,language};}
 const page=pages.find(page=>available(page,'en'));return page?{page,language:'en'}:null;
}
