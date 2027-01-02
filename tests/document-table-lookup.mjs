import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {lookupTableCell,readPdfPageText,tableOverviewEntity} from '../web/document-table-lookup.js';

const width=1200,height=400;
const pixels=new Uint8ClampedArray(width*height*4).fill(255);
function mark(x,y) { pixels.fill(0,(y*width+x)*4,(y*width+x)*4+3); }
for (const y of [20,70,150,220]) for(let x=20;x<=1100;x++) mark(x,y);
for (const x of [20,200,600,1100]) for(let y=20;y<=220;y++) mark(x,y);
const cell=(str,x,y)=>({str,height:12,transform:[1,0,0,1,x,y+3]});
const items=[
  cell('所要時間',230,10),cell('項目',40,45),cell('所要時間',230,45),cell('所要時間',270,45),cell('費用',640,45),
  cell('北',60,115),cell('館',60,125),cell('15分',230,115),cell('500円',640,115),
  cell('南館',60,180),cell('30分',230,180),cell('900円',640,180),
];
let pageReads=0;
const page={
  getViewport:()=>({width,height,scale:1,convertToViewportPoint:(x,y)=>[x,y]}),
  getTextContent:async()=>{pageReads++; return {items};},
  render:()=>({promise:Promise.resolve()}),
};
globalThis.document={createElement:()=>({getContext:()=>({getImageData:()=>({data:pixels})})})};
const pdf={numPages:1,getPage:async()=>page};
assert.deepEqual((await lookupTableCell(pdf,'北館の所要時間の基準は？')).evidence,[{page:1,quote:'15分'}]);
assert.equal((await lookupTableCell(pdf,'南館の費用はいくら？')).answer,'900円');
assert.equal(await lookupTableCell(pdf,'西館の費用は？'),null);
assert.deepEqual(await lookupTableCell(pdf,'北館と南館の費用をそれぞれ教えてください。'),{
  label:'費用',answer:'北館：500円\n南館：900円',evidence:[{page:1,quote:'500円'},{page:1,quote:'900円'}],
});
assert.equal(await lookupTableCell(pdf,'北館と西館の費用をそれぞれ教えてください。'),null);
items.push(cell('北館別棟',60,250),cell('45分',230,250));
for (const y of [290]) for(let x=20;x<=1100;x++) mark(x,y);
assert.equal((await lookupTableCell(pdf,'北館の所要時間の基準は？')).answer,'15分');
assert.equal((await lookupTableCell(pdf,'北館別の所要時間は？')).answer,'45分');
assert.equal((await readPdfPageText(page)).items,items);
assert.equal(pageReads,1);
assert.equal(performance.getEntriesByName('document-qa:pdf-text-extraction').length,1);
assert.ok(performance.getEntriesByName('document-qa:pdf-text-reuse').length>=2);
console.log('PASS vertical row labels, duplicate headings and adjacent table cells');
const overview=await lookupTableCell(pdf,'北館ってどんなところ？',{overview:true});
assert.equal(overview.answer,'所要時間：15分\n費用：500円');assert.equal(overview.evidence.length,2);
assert.equal((await lookupTableCell(pdf,'南館',{overview:true})).answer,'所要時間：30分\n費用：900円');
assert.equal(await lookupTableCell(pdf,'西館って何ができる？',{overview:true}),null);
assert.equal(tableOverviewEntity('北館って何時まで？'),null,'Specific questions cannot fall back to unrelated row descriptions');
assert.equal(tableOverviewEntity('数学って何勉強するの？'),'数学');
console.log('PASS row overview uses observed headings/row geometry for natural questions and bare keywords, excluding specific time/price questions');
// Spaced headings are stored as separate glyphs in some Japanese PDFs.
items.push(
  ...[...'重点目標'].map((str,index)=>cell(str,300+18*index,45)),
  cell('数',60,90),cell('学',60,100),
  cell('基礎的な概念を理解する。',230,92),
  cell('論理的に考える力を育てる。',230,104),
  cell('隣の欄',640,100),
);
// Keep this regression independent from the existing hall rows.
const subjectItems=items.slice(-9);
const subjectPage={...page,getTextContent:async()=>({items:subjectItems})};
const subjectPdf={numPages:1,getPage:async()=>subjectPage};
assert.deepEqual(await lookupTableCell(subjectPdf,'数学の重点目標は'),{
  label:'数学の重点目標',answer:'基礎的な概念を理解する。\n論理的に考える力を育てる。',
  evidence:[{page:1,quote:'基礎的な概念を理解する。\n論理的に考える力を育てる。'}],
});
for(const question of ['数学の重点目標として','数学の重点目標として何が挙げられていますか？','数学の重点目標は何ですか？','数学の重点目標について教えてください。']){
  assert.equal((await lookupTableCell(subjectPdf,question)).label,'数学の重点目標',question);
}
assert.equal(await lookupTableCell(subjectPdf,'数学の重点目標として適切な例を考えてください'),null);
subjectItems.push(cell('取',640,45),cell('組',660,45));
assert.equal((await lookupTableCell(subjectPdf,'数学ではどんな取り組みをしますか？')).answer,'隣の欄');
const abbreviated={...subjectPage,getTextContent:async()=>({items:subjectItems.map(item=>
  item.str==='数'?{...item,str:'技・'}:item.str==='学'?{...item,str:'家'}:item)})};
assert.equal((await lookupTableCell({numPages:1,getPage:async()=>abbreviated},'技術・家庭科の重点目標を教えてください')).label,'技術・家庭の重点目標');
// A heading cannot be constructed across a vertical cell border.
subjectItems[2]=cell('目',602,45);
subjectItems[3]=cell('標',620,45);
subjectItems[0]=cell('重',562,45);
subjectItems[1]=cell('点',580,45);
assert.equal(await lookupTableCell(subjectPdf,'数学の重点目標は'),null);
console.log('PASS spaced Japanese headings and vertical subject names stay within the matching table cell');

{
  const grid=(horizontal,vertical)=>{
    const data=new Uint8ClampedArray(width*height*4).fill(255);
    const ink=(x,y)=>data.fill(0,(y*width+x)*4,(y*width+x)*4+3);
    for(const y of horizontal)for(let x=vertical[0];x<=vertical.at(-1);x++)ink(x,y);
    for(const x of vertical)for(let y=horizontal[0];y<=horizontal.at(-1);y++)ink(x,y);
    return data;
  };
  const axes=[20,200,600,1100];
  const prior=grid([235,264,323,365],axes);
  let next=grid([22,72,119],axes);
  let rendered;
  document.createElement=()=>({getContext:()=>({getImageData:()=>({data:rendered})})});
  const first={...page,getTextContent:async()=>({items:[
    ...[...'重点目標'].map((str,index)=>cell(str,300+18*index,248)),
    cell('社会',55,285),cell('社会科の目標',230,287),
  ]}),render:()=>{rendered=prior;return {promise:Promise.resolve()};}};
  const second={...page,getTextContent:async()=>({items:[
    cell('数',55,40),cell('学',55,55),cell('論理的な思考を育てる。',230,42),
    cell('小テストを活用する。',630,42),cell('理科',55,88),cell('実験する。',230,88),
  ]}),render:()=>{rendered=next;return {promise:Promise.resolve()};}};
  const continued={numPages:2,getPage:async n=>[first,second][n-1]};
  assert.deepEqual((await lookupTableCell(continued,'数学の重点目標は')).evidence,
    [{page:2,quote:'論理的な思考を育てる。'}]);
  next=grid([22,72,119],[20,200,680,1100]);
  assert.equal(await lookupTableCell(continued,'数学の重点目標は'),null,'Different column rules must not inherit the previous heading');
}
console.log('PASS a matching table continuation cites its own page; a different grid stays separate');

import {layoutPdfText} from '../web/document-table.js';
const verticalGlyph = (str,x,y)=>({str,dir:'ttb',width:10,transform:[10,0,0,10,x,y]});
const verticalPage = layoutPdfText([
  verticalGlyph('館',100,160),
  verticalGlyph('午',80,180),
  verticalGlyph('開',100,180),
  verticalGlyph('前',80,160),
  verticalGlyph('時',80,120),
  verticalGlyph('八',80,140),
]);
assert.equal(verticalPage,'開館\n午前八時');
console.log('PASS PDF vertical text follows right-to-left columns and top-to-bottom glyphs');

const reader = await readFile(new URL('../web/documents.js',import.meta.url),'utf8');
const formatQuoteSource = reader.slice(reader.indexOf('  function formatQuote('),reader.indexOf('  function renderAnswerText('));
const formatQuote = runInNewContext(formatQuoteSource+'\nformatQuote');
assert.deepEqual(Array.from(formatQuote('月 | 部活終了 | 下校完了\n４ | １６：４５ | １７：００\n１１ | １６：１０ | １６：２５')),[
  '月 | 部活終了 | 下校完了','４ | １６：４５ | １７：００','１１ | １６：１０ | １６：２５',
]);
assert.deepEqual(Array.from(formatQuote('自然を観\n察します。\n\n実験を行います。')),['自然を観察します。','実験を行います。']);
console.log('PASS table quotation preserves rows and prose joins wrapped lines');

{
  const {PDFDocument,PDFName}=await import('../web/document-pdf-lib.mjs');
  const {readTaggedTables,findTaggedTableCell}=await import('../web/document-tagged-table.js');
  const pdf=await PDFDocument.create();
  const pages=[pdf.addPage(),pdf.addPage()];
  const context=pdf.context;
  const cell=(role,page,index)=>context.obj({S:role,K:[
    context.obj({S:'NonStruct',Pg:pages[page].ref,K:index}),
  ]});
  const row=(role,page)=>context.obj({S:'TR',K:[cell(role,page,0),cell(role,page,1)]});
  const table=context.obj({S:'Table',K:[row('TH',0),row('TD',1)]});
  pdf.catalog.set(PDFName.of('StructTreeRoot'),context.register(context.obj({K:[table]})));
  const begin=id=>({type:'beginMarkedContentProps',id});
  const end={type:'endMarkedContent'};
  const marks=(page,index)=>begin('p'+pages[page].ref.objectNumber+'R_mc'+index);
  const items=[
    [marks(0,0),{str:'施設'},end,marks(0,1),{str:'最終'},begin(null),{str:'⼊'},end,{str:'館時刻'},end],
    [marks(1,0),{str:'図書館'},end,marks(1,1),{str:'13:00'},end],
  ];
  assert.deepEqual(await readTaggedTables({
    getMarkInfo:async()=>null,
    getData:()=>assert.fail('An untagged PDF should not be parsed twice'),
  }),[]);
  const tables=await readTaggedTables({
    getMarkInfo:async()=>({Marked:true}),
    numPages:2,
    getData:()=>pdf.save(),
    getPage:async number=>({getTextContent:async()=>({items:items[number-1]})}),
  });
  const answer=findTaggedTableCell(tables,'図書館の最終入館時刻は？');
  assert.equal(answer?.answer,'13:00');
  assert.deepEqual(answer.evidence,[{page:2,quote:'図書館 | 13:00'},{page:1,quote:'最終⼊館時刻'}]);
  assert.equal(findTaggedTableCell([...tables,...tables],'図書館の最終入館時刻は？'),null);
  console.log('PASS tagged PDF nested text and unambiguous cross-page citations');
}

{
  const part=(str,x,y,size=12,width=str.length*5)=>({str,width,transform:[size,0,0,size,x,y]});
  const rows=[
    part('Exhibition',0,100,18),part('Workshop',180,100,18),
    part('Visitor',0,80),part('Fee',75,80),part('Visitor',180,80),part('Fee',255,80),
    part('Adults',0,60),part('780 yen',75,60),part('Adults',180,60),part('1350 yen',255,60),
    part('Students',0,40),part('420 yen',75,40),part('Students',180,40),part('650 yen',255,40),
  ];
  assert.equal(layoutPdfText(rows),[
    'Exhibition','Visitor | Fee','Adults | 780 yen','Students | 420 yen',
    '','Workshop','Visitor | Fee','Adults | 1350 yen','Students | 650 yen',
  ].join('\n'));
  assert.match(layoutPdfText(rows.map(item=>({...item,transform:item.transform.map((value,i)=>i===0||i===3?12:value)}))),
    /^Exhibition \| Workshop\nVisitor \| Fee \| Visitor \| Fee/);
}

{
  const cell = (str,x,y) => ({str,width:str.length*10,transform:[10,0,0,10,x,y]});
  const items = [
    cell('区分',10,90),cell('予約',100,90),cell('料金',190,90),
    cell('個',10,75),cell('人',20,75),cell('240円',190,75),
    cell('団体',10,60),cell('要予約',100,60),cell('680円',190,60),
  ];
  assert.equal(layoutPdfText(items),'区分 | 予約 | 料金\n個人 |  | 240円\n団体 | 要予約 | 680円');
}

{
  const cell = (str,x,y) => ({str,width:str.length*10,transform:[10,0,0,10,x,y]});
  assert.match(layoutPdfText([
    cell('区分',22,90),cell('予約',113,90),cell('利',200,90),cell('用',210,90),cell('料',220,90),cell('金',230,90),
    cell('個',10,75),cell('人',20,75),cell('240円',190,75),
    cell('団体',10,60),cell('要予約',100,60),cell('680円',190,60),
  ]),/個人 \|  \| 240円/u);
}

{
  const cell=(str,x,y)=>({str,width:str.length*10,transform:[10,0,0,10,x,y]});
  const items=[
    ['施設','平日','','休日',''],
    ['施設','開始','終了','開始','終了'],
    ['受付','09:00','16:00','10:00','17:00'],
    ['研修室','08:00','15:00','09:00','16:00'],
  ].flatMap((row,index)=>row.flatMap((str,column)=>str?[cell(str,10+column*100,100-index*15)]:[]));
  assert.equal(layoutPdfText(items).split('\n')[0],'施設 | 平日 |  | 休日 | ');
}


{
  const {readRuledGrids,isRuledTableQuestion}=await import('../web/document-ruled-table.js');
  const horizontal=[[20,20,230],[50,20,230],[80,90,230],[110,20,230]];
  const vertical=[[20,20,110],[90,20,110],[150,20,80],[230,20,110]];
  const [grid]=readRuledGrids(250,130,(x,y)=>
    horizontal.some(([row,left,right])=>row===y&&left<=x&&x<=right)||
    vertical.some(([col,top,bottom])=>col===x&&top<=y&&y<=bottom));
  assert.deepEqual(grid.xs,[20,90,150,230]);
  assert.equal(grid.ys.length,4);
  assert.ok(grid.ys.every((y,index)=>Math.abs(y-[20,50,80,110][index])<=1));
  assert.ok(grid.cells.some(cell=>cell.row===1&&cell.rowEnd===3&&cell.col===0&&cell.colEnd===1));
  assert.ok(grid.cells.some(cell=>cell.row===2&&cell.rowEnd===3&&cell.col===1&&cell.colEnd===3));
  assert.ok(isRuledTableQuestion('北館の費用欄は？'));
  assert.ok(!isRuledTableQuestion('数学の重点目標として適切な例を考えてください'));
  assert.ok(!isRuledTableQuestion('AタイムとBタイムの1時限は何時ですか'));
}
console.log('PASS horizontally and vertically merged cells follow partial rules');
