import {evidenceMatchText} from '../web/document-query-text.js';

export function lookupSchoolPolicy(pages, question) {
  const query=evidenceMatchText(question);
  if (/[?。].+/u.test(query) || /それぞれ|および|あわせて|併せて/u.test(query)) return null;
  const bicycleRain=/自転車通学/u.test(query) && /雨|カッパ|かっぱ/u.test(query) &&
    /何を着|服装|雨具|カッパ|かっぱ|着用/u.test(query);
  const gymClothes=/体操服/u.test(query) && /登校/u.test(query) && /いつ|時期|期間|何月/u.test(query);
  if (!bicycleRain && !gymClothes) return null;

  const evidence=[];
  for (const [index,page] of pages.entries()) {
    const lines=page.split('\n');
    let bicycleSection=false;
    for (const [position,line] of lines.entries()) {
      const clean=evidenceMatchText(line);
      if (/^[①-⑳]|^\(\d+\)/u.test(line.trim())) bicycleSection=/自転車通学/u.test(clean);
      if (bicycleRain && /雨|カッパ|かっぱ/u.test(clean)) {
        for(const sentence of [line,lines[position+1]??''].join('\n').split(/(?<=。)/u)){
          const quote=sentence.trim(),text=evidenceMatchText(quote);
          if ((bicycleSection || /自転車通学者/u.test(text)) && /(?:雨天|雨の日|自転車通学者)/u.test(text) &&
              /(?:カッパ|かっぱ).{0,26}着用/u.test(text)) {
            if(!evidence.some(row=>row.quote===quote))evidence.push({page:index+1,quote});
          }
        }
      }
      if (gymClothes && /体操服登校.{0,12}許可/u.test(clean) && /\d{1,2}月[~〜～−―-]\d{1,2}月/u.test(clean)) {
        evidence.push({page:index+1,quote:line.trim()});
      }
    }
  }
  if (!evidence.length || evidence.length>3) return null;
  const display=quote=>quote.replace(/^\s*[・※]\s*(?:\|\s*)?/u,'').replace(/\n/g,'');
  return {
    label:bicycleRain?'自転車通学時の雨具':'体操服で登校できる時期',
    answer:evidence.map(row=>display(row.quote)).join('\n'),evidence,
  };
}
