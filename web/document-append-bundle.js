import {DOCUMENT_BUNDLE_BYTES,DOCUMENT_BUNDLE_MB,DOCUMENT_BUNDLE_PAGES,DOCUMENT_BUNDLE_TEXT} from './document-limits.js';
import {PDFDocument} from './document-pdf-lib.mjs';
import {combineChatFiles} from './document-chat-bundle.js';
export async function appendDocumentBundle(baseBytes,basePages,files,prepare,onProgress,bindingEntries,displayName){
 const base=await PDFDocument.load(baseBytes);if(base.getPageCount()!==basePages.length)throw Error('以前に文字だけ追加された資料が含まれています。元資料をすべて選び直して新規作成してください。');
 const added=await combineChatFiles(files,prepare,onProgress,displayName),incoming=await PDFDocument.load(await added.file.arrayBuffer());
 if(basePages.length+added.pages.length>DOCUMENT_BUNDLE_PAGES)throw Error('統合後は'+DOCUMENT_BUNDLE_PAGES+'ページまでです。');const pages=[...basePages,...added.pages];if(pages.join('').length>DOCUMENT_BUNDLE_TEXT)throw Error('統合後は'+DOCUMENT_BUNDLE_TEXT.toLocaleString('ja-JP')+'文字までです。');
 const sources=added.sources.map(source=>({...source,start:source.start+basePages.length}));
 for(const page of await base.copyPages(incoming,incoming.getPageIndices()))base.addPage(page);
 if (bindingEntries?.length) {
  const {writeBindingCover,numberBoundPages}=await import('./document-binding-cover.js');
  await writeBindingCover(base,[...bindingEntries,...sources]);
  await numberBoundPages(base,basePages.length);
 }
 const bytes=await base.save();if(bytes.length>DOCUMENT_BUNDLE_BYTES)throw Error('統合後は'+DOCUMENT_BUNDLE_MB+' MBまでです。');
 pages.readingQuality=[...(basePages.readingQuality??basePages.map(()=>({status:'readable'}))),...added.pages.readingQuality];return {file:new File([bytes],'appended-documents.pdf',{type:'application/pdf'}),pages,sources};
}
