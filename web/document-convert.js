import {DOCUMENT_BUNDLE_BYTES,DOCUMENT_BUNDLE_MB,DOCUMENT_BUNDLE_PAGES} from './document-limits.js';
import {PDFDocument} from './document-pdf-lib.mjs';
import {officePages} from './document-office.js?v=92';

export async function convertDocument(file){
  const pdf=await PDFDocument.create();
  const pages=[];
  const image=/\.(png|jpe?g|webp)$/i.test(file.name);
  const canvas=document.createElement('canvas');
  canvas.width=1120;
  canvas.height=1584;
  const ctx=canvas.getContext('2d');
  async function save(){
    const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.72));
    if(!jpeg)throw Error('PDFへの変換に失敗しました。');
    const picture=await pdf.embedJpg(await jpeg.arrayBuffer());
    const width=image?canvas.width/2:595,height=image?canvas.height/2:842;
    pdf.addPage([width,height]).drawImage(picture,{x:0,y:0,width,height});
  }
  function clear(){ctx.fillStyle='#fff';ctx.fillRect(0,0,1120,1584);ctx.fillStyle='#181818';}
  if(image){
    const url=URL.createObjectURL(file);
    try{
      const element=new Image();
      element.src=url;
      await element.decode();
      const scale=Math.min(1,1800/Math.max(element.naturalWidth,element.naturalHeight));
      canvas.width=Math.max(1,Math.round(element.naturalWidth*scale));canvas.height=Math.max(1,Math.round(element.naturalHeight*scale));
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(element,0,0,canvas.width,canvas.height);
      await save();
    }finally{URL.revokeObjectURL(url);}
  }else{
    const xlsx=/\.xlsx$/i.test(file.name);
    const sections=await officePages(file,{includeMerges:xlsx});
    for(const [index,section] of sections.entries()){
      const rows=(section.text ?? section).split('\n');
      const title=xlsx ? rows.shift() || 'シート '+(index+1) : file.name;
      const blocks=[[]];
      ctx.font='19px sans-serif';
      for(const row of rows){
        const wrapped=[];
        let line='';
        for(const char of row){
          if(line && ctx.measureText(line+char).width>1010){wrapped.push(line);line='';}
          line+=char;
        }
        wrapped.push(line);
        let block=blocks.at(-1);
        if (block.length && wrapped.length<=50 && block.length+wrapped.length>50) {
          blocks.push(block=[]);
        }
        for (const [lineIndex,segment] of wrapped.entries()) {
          if (block.length===50) blocks.push(block=[]);
          block.push({segment,continued:lineIndex>0 && block.length>0});
        }
      }
      for(const block of blocks){
        if(pages.length>=DOCUMENT_BUNDLE_PAGES)throw Error('変換後のPDFは'+DOCUMENT_BUNDLE_PAGES+'ページまでです。');
        clear();
        ctx.font='bold 26px sans-serif';
        ctx.fillText(title,50,65,1020);
        ctx.font='19px sans-serif';
        block.forEach(({segment},i)=>ctx.fillText(segment,50,102+i*28));
        const pageRows = [];
        for (const {segment,continued} of block) {
          if (continued) pageRows[pageRows.length-1]+=segment;
          else pageRows.push(segment);
        }
        const merges = section.merges?.filter(range=>{
          const [first,last=first]=range.split(':');
          const start=Number(first.match(/\d+$/)?.[0]);
          const end=Number(last.match(/\d+$/)?.[0]);
          return pageRows.some(line=>[...line.matchAll(/(?:^| \| )[A-Z]+(\d+) /g)].some(match=>Number(match[1])>=start && Number(match[1])<=end));
        });
        const metadata = merges?.length ? ['結合セル範囲: '+merges.join(', ')] : [];
        pages.push([title,...pageRows,...metadata].join('\n'));
        await save();
      }
    }
  }
  const result=new File([await pdf.save()],file.name.replace(/\.[^.]+$/,'.pdf'),{type:'application/pdf'});
  if(result.size>DOCUMENT_BUNDLE_BYTES)throw Error('変換後のPDFは'+DOCUMENT_BUNDLE_MB+' MBまでです。');
  return {file:result,pages,image};
}
