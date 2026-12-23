import {evidenceMatchText,normalizeSchoolTerms} from '../web/document-query-text.js';

export const DOCUMENT_ANALYSIS_VERSION = 2;

const topicText = value => evidenceMatchText(value).toLowerCase().replace(/[?。!]+$/u,'');

export function prepareDocumentTopics(topics, pages) {
  if (!Array.isArray(topics)) return [];
  const normalizedPages = pages.map(evidenceMatchText);
  const verified = [];
  for (const entry of topics.slice(0,18)) {
    const {page,quote} = entry?.source ?? {};
    if (typeof entry?.term !== 'string' || entry.term.length>80 ||
        typeof quote !== 'string' || quote.length>220 || !Number.isInteger(page)) continue;
    const term = topicText(entry.term);
    const anchor = evidenceMatchText(quote);
    if (term.length<3 || anchor.length<5 || !normalizedPages[page-1]?.includes(anchor)) continue;
    if (!verified.some(row=>row.term===term && row.page===page && row.anchor===anchor)) {
      verified.push({term,page,anchor});
    }
  }
  return verified;
}

export function topicPassages(topics, pages, index, question) {
  if (!topics?.length) return null;
  const query = normalizeSchoolTerms(topicText(question));
  const matches = topics.filter(({term})=>{
    const label=normalizeSchoolTerms(term);
    return ['', 'は', 'とは', 'は何ですか', 'を教えてください', 'について教えてください'].some(suffix=>label+suffix===query);
  });
  if (!matches.length || matches.length>3) return null;
  const selected = new Set();
  for (const {page,anchor} of matches) {
    const pageIndex=page-1;
    const positions = index.flatMap(([number,start,end],position)=>
      number===pageIndex && evidenceMatchText(pages[number].slice(start,end)).includes(anchor) ? [position] : []);
    if (!positions.length) return null;
    for (const position of positions) {
      selected.add(position);
      for (const neighbor of [position-1,position+1]) {
        if (index[neighbor]?.[0]===pageIndex) selected.add(neighbor);
      }
    }
  }
  if (selected.size>6 || selected.size>=index.length) return null;
  return [...selected].sort((a,b)=>a-b).map(position=>{
    const [page,start,end]=index[position];
    return {page:page+1,text:pages[page].slice(start,end)};
  });
}
