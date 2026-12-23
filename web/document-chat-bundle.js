import {DOCUMENT_FILE_BYTES,DOCUMENT_FILE_LIMIT,DOCUMENT_FILE_MB,DOCUMENT_BUNDLE_BYTES,DOCUMENT_BUNDLE_MB,DOCUMENT_BUNDLE_PAGES,DOCUMENT_BUNDLE_TEXT} from './document-limits.js';
import {PDFDocument} from './document-pdf-lib.mjs';
export async function combineChatFiles(files,prepare,onProgress=()=>{},displayName=file=>file.name) {
  if(!files.length || files.length>DOCUMENT_FILE_LIMIT) throw Error('資料は1〜'+DOCUMENT_FILE_LIMIT+'ファイル選択してください。');
  const pdf=await PDFDocument.create(),pages=[],quality=[],sources=[];
  for(const [index,file] of files.entries()){
    if(!file.size || file.size>DOCUMENT_FILE_BYTES)throw Error(file.name+'：1ファイル'+DOCUMENT_FILE_MB+' MB以内で選んでください。');
    onProgress(file,index);
    try {
      const prepared=await prepare(file);
      const input=await PDFDocument.load(await prepared.file.arrayBuffer());
      if(input.getPageCount()!==prepared.pages.length)throw Error('表示ページと読み取り結果が一致しません。');
      if(pages.length+prepared.pages.length>DOCUMENT_BUNDLE_PAGES)throw Error('全資料の合計は'+DOCUMENT_BUNDLE_PAGES+'ページまでです。');
      sources.push({name:displayName(file),start:pages.length+1,count:prepared.pages.length});
      for(const page of await pdf.copyPages(input,input.getPageIndices()))pdf.addPage(page);
      pages.push(...prepared.pages);
      quality.push(...prepared.pages.map((_,i)=>prepared.pages.readingQuality?.[i]??{status:'readable'}));
      if(pages.join('').length>DOCUMENT_BUNDLE_TEXT)throw Error('全資料の合計は'+DOCUMENT_BUNDLE_TEXT.toLocaleString('ja-JP')+'文字までです。');
    }catch(error){throw Error(file.name+'：'+error.message+' 全資料の登録を中止しました。');}
  }
  const bytes=await pdf.save();
  if(bytes.length>DOCUMENT_BUNDLE_BYTES)throw Error('統合後の資料は'+DOCUMENT_BUNDLE_MB+' MBまでです。全資料の登録を中止しました。');
  pages.readingQuality=quality;
  return {file:new File([bytes],'combined-documents.pdf',{type:'application/pdf'}),pages,sources};
}
