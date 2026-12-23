import {DOCUMENT_APPEND_LIMIT,DOCUMENT_BUNDLE_BYTES,DOCUMENT_BUNDLE_PAGES,DOCUMENT_BUNDLE_TEXT} from '../web/document-limits.js';
import {storedDocumentPages,writeDocumentContent} from './document-content.js';
const reply=(data,status=200)=>Response.json(data,{status});
export async function appendDocumentStorage(storage,input,pdf){
 return storage.transaction(async tx=>{
  const current=await tx.get('document');if(!current)return reply({error:'資料が見つかりません。'},404);
  if(current.owner!==input.owner)return reply({error:'作成者だけが追加できます。'},403);
  if((current.revision??0)!==input.revision)return reply({error:'別の更新がありました。資料を開き直して追加してください。'},409);
  const oldPages=await storedDocumentPages(tx,current);
  const pages=input.pages,sources=input.sources;
  if(!Array.isArray(oldPages)||(current.originalPageCount??oldPages.length)!==oldPages.length)return reply({error:'文字だけの追加資料が含まれています。元資料をすべて選び直して新規作成してください。'},409);
  if(!Array.isArray(pages)||pages.length<=oldPages.length||pages.length>DOCUMENT_BUNDLE_PAGES||pages.some(p=>typeof p!=='string')||pages.join('').length>DOCUMENT_BUNDLE_TEXT||!(pdf.size ?? pdf.length)||(pdf.size ?? pdf.length)>DOCUMENT_BUNDLE_BYTES)return reply({error:'統合資料の上限を確認してください。'},413);
  if(oldPages.some((p,i)=>pages[i]!==p))return reply({error:'元の本文と一致しません。資料を開き直してください。'},409);
  if(!Array.isArray(sources)||!sources.length||(current.materials??[]).length+sources.length>DOCUMENT_APPEND_LIMIT)return reply({error:'追加資料は合計'+DOCUMENT_APPEND_LIMIT+'件までです。'},413);
  let next=oldPages.length+1;for(const s of sources){if(typeof s.name!=='string'||!s.name.trim()||s.name.length>255||s.start!==next||!Number.isInteger(s.count)||s.count<1)return reply({error:'追加ページの対応を確認してください。'},400);next+=s.count;}if(next!==pages.length+1)return reply({error:'追加ページ数が一致しません。'},400);
  const revision=(current.revision??0)+1,record={...current,pages,readingQuality:input.readingQuality,materials:[...(current.materials??[]),...sources.map(s=>({...s,unit:'ページ'}))],sourceType:'pdf',originalPageCount:pages.length,revision,items:[],toc:[],index:undefined,summary:undefined,levelSummaries:undefined};
  await writeDocumentContent(tx,record,current,pdf);
  return reply({ok:true,start:oldPages.length+1,pageCount:pages.length,revision},201);
 });
}
