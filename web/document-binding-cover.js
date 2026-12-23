import {DOCUMENT_BUNDLE_BYTES,DOCUMENT_BUNDLE_MB,DOCUMENT_BUNDLE_PAGES} from './document-limits.js';
import {degrees,PDFDocument,PDFName} from './document-pdf-lib.mjs';

const width=595,height=842;
const left=48,right=547,firstRow=140;

async function paint(pdf,w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w*2;
  canvas.height=h*2;
  const context=canvas.getContext('2d');
  context.scale(2,2);
  draw(context);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  if (!blob) throw Error('目次をPDFにできませんでした。');
  return pdf.embedPng(await blob.arrayBuffer());
}

export async function writeBindingCover(pdf,sources) {
  const cover=pdf.getPage(0);
  const rowHeight=Math.min(29,(height-firstRow-36)/sources.length);
  const baseline=Math.min(18,rowHeight-4);
  const picture=await paint(pdf,width,height,context=>{
    context.fillStyle='#fff';
    context.fillRect(0,0,width,height);
    context.fillStyle='#ebebeb';
    context.fillRect(left,62,right-left,54);
    context.fillStyle='#222';
    context.font='bold 24px sans-serif';
    context.textAlign='center';
    context.fillText('目次',width/2,90);
    context.font='10px sans-serif';
    context.fillStyle='#555';
    context.fillText('全体のページ数は右上',width/2,108);
    context.textAlign='right';
    context.font='bold 11px sans-serif';
    context.fillStyle='#333';
    context.fillText('1 / '+pdf.getPageCount(),width-11,15);
    for (const [index,file] of sources.entries()) {
      const y=firstRow+index*rowHeight;
      if (index%2===0) {
        context.fillStyle='#f1f1f1';
        context.fillRect(left,y,right-left,rowHeight-3);
      }
      context.textAlign='left';
      context.font='14px sans-serif';
      context.fillStyle='#222';
      context.fillText(file.name,left+13,y+baseline,right-left-80);
      context.textAlign='right';
      context.font='bold 14px sans-serif';
      context.fillText('p. '+file.start,right-13,y+baseline);
    }
  });
  cover.drawImage(picture,{x:0,y:0,width,height});
  const annotations=sources.map((file,index)=>{
    const y=height-firstRow-index*rowHeight;
    return pdf.context.register(pdf.context.obj({
      Type:'Annot',Subtype:'Link',Rect:[left,y-rowHeight,right,y],Border:[0,0,0],
      Dest:[pdf.getPage(file.start-1).ref,'Fit']
    }));
  });
  cover.node.set(PDFName.of('Annots'),pdf.context.obj(annotations));
}

export async function numberBoundPages(pdf,from=1) {
  for (const [index,page] of pdf.getPages().entries()) {
    if (index<from) continue;
    const picture=await paint(pdf,28,22,context=>{
      context.textAlign='right';
      context.fillStyle='#333';
      context.font='bold 11px sans-serif';
      context.fillText(String(index+1),27,15);
    });
    const {x,y,width:w,height:h}=page.getCropBox();
    const rotation=(page.getRotation().angle%360+360)%360;
    const position=rotation===90 ? {x:x-1,y:y+h-38} : rotation===180 ? {x:x+38,y:y-1} : rotation===270 ? {x:x+w+1,y:y+38} : {x:x+w-38,y:y+h+1};
    const bounds=rotation===90 ? [x-24,y,w+24,h] : rotation===180 ? [x,y-24,w,h+24] : rotation===270 ? [x,y,w+24,h] : [x,y,w,h+24];
    page.setMediaBox(...bounds);
    page.setCropBox(...bounds);
    page.drawImage(picture,{...position,width:28,height:22,rotate:degrees(rotation)});
  }
}

export async function addBindingCover(bundle) {
  if (bundle.pages.length>=DOCUMENT_BUNDLE_PAGES) throw Error('目次を含めて'+DOCUMENT_BUNDLE_PAGES+'ページまでです。');
  const pdf=await PDFDocument.load(await bundle.file.arrayBuffer());
  pdf.insertPage(0,[width,height]);
  const sources=bundle.sources.map(source=>({...source,start:source.start+1}));
  await writeBindingCover(pdf,sources);
  await numberBoundPages(pdf);
  const bytes=await pdf.save();
  if (bytes.length>DOCUMENT_BUNDLE_BYTES) throw Error('目次を含む統合資料は'+DOCUMENT_BUNDLE_MB+' MBまでです。');
  const pages=['',...bundle.pages];
  pages.readingQuality=[{status:'blank'},...bundle.pages.readingQuality];
  return {file:new File([bytes],bundle.file.name,{type:'application/pdf'}),pages,sources};
}
