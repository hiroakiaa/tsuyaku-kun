import {DOCUMENT_BUNDLE_BYTES,DOCUMENT_BUNDLE_MB,DOCUMENT_BUNDLE_PAGES} from './document-limits.js';
import {degrees,drawImage,PDFDict,PDFDocument,PDFName,PDFRef} from './document-pdf-lib.mjs';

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

// Keep the stamp in a named resource so an append can update the total in place.
const stampKey=PDFName.of('TsuyakuKunPageStamp');
const stampWidth=68,stampHeight=22,margin=24;
export async function numberBoundPages(pdf,previousPageCount=1) {
  const total=pdf.getPageCount();
  for (const [index,page] of pdf.getPages().entries()) {
    if (index===0) continue;
    const picture=await paint(pdf,stampWidth,stampHeight,context=>{
      context.fillStyle='#fff';
      context.fillRect(0,0,stampWidth,stampHeight);
      context.textAlign='right';
      context.fillStyle='#333';
      context.font='bold 11px sans-serif';
      context.fillText((index+1)+' / '+total,stampWidth-1,15);
    });
    const existing=index<previousPageCount ? page.node.get(stampKey) : undefined;
    if (existing instanceof PDFName) {
      const prior=page.node.Resources()?.lookupMaybe(PDFName.of('XObject'),PDFDict)?.get(existing);
      if (prior instanceof PDFRef) {
        page.node.setXObject(existing,picture.ref);
        pdf.context.delete(prior);
        continue;
      }
    }
    let {x,y,width:w,height:h}=page.getCropBox();
    const rotation=(page.getRotation().angle%360+360)%360;
    // Earlier bundles already have a blank margin for the old, single number.
    if (index<previousPageCount) {
      if (rotation===90) { x+=margin; w-=margin; }
      else if (rotation===180) { y+=margin; h-=margin; }
      else if (rotation===270) { w-=margin; }
      else { h-=margin; }
    } else {
      const bounds=rotation===90 ? [x-margin,y,w+margin,h] : rotation===180 ? [x,y-margin,w,h+margin] : rotation===270 ? [x,y,w+margin,h] : [x,y,w,h+margin];
      page.setMediaBox(...bounds);
      page.setCropBox(...bounds);
    }
    const inset=stampWidth+10;
    const position=rotation===90 ? {x:x-1,y:y+h-inset} : rotation===180 ? {x:x+inset,y:y-1} : rotation===270 ? {x:x+w+1,y:y+inset} : {x:x+w-inset,y:y+h+1};
    const resource=page.node.newXObject('TsuyakuKunPageStamp',picture.ref);
    page.node.set(stampKey,resource);
    page.pushOperators(...drawImage(resource,{...position,width:stampWidth,height:stampHeight,rotate:degrees(rotation),xSkew:degrees(0),ySkew:degrees(0)}));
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
