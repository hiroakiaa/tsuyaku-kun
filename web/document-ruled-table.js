import {readPdfPageText} from './document-table-lookup.js';

const compact = value => value.normalize('NFKC').replace(/\s/gu, '');
const pageLayouts = new WeakMap();

function runs(start, end, pixel, minimum) {
  const lines = [];
  let first = -1, last = -1;
  for (let n = start; n <= end; n++) {
    if (n < end && pixel(n)) {
      if (first < 0) first = n;
      last = n;
    } else if (first >= 0 && (n - last > 2 || n === end)) {
      if (last - first >= minimum) lines.push([first,last]);
      first = -1;
    }
  }
  return lines;
}

function addAxis(axes, coordinate) {
  if (!axes.some(axis => Math.abs(axis-coordinate) <= 2)) axes.push(coordinate);
}

export function readRuledGrids(width, height, dark) {
  const horizontal = [];
  for (let y = 0; y < height; y++) {
    for (const [left,right] of runs(0,width,x=>dark(x,y),width*.48)) {
      if (!horizontal.some(rule => y-rule.y<=2 && Math.abs(rule.left-left)<=3 && Math.abs(rule.right-right)<=3)) {
        horizontal.push({left,right,y});
      }
    }
  }
  const covers = (axis, from, to, ink) => {
    // Adjacent pixels account for antialiasing without bridging missing dividers.
    for (let offset = -1; offset <= 1; offset++) {
      let hits = 0;
      for (let n = from+1; n < to; n++) if (ink(axis+offset,n)) hits++;
      if (hits >= (to-from-1)*.88) return true;
    }
    return false;
  };
  const vertical = (x,y) => dark(x,y);
  const across = (y,x) => dark(x,y);
  const groups = [];
  for (const rule of horizontal) {
    const group = groups.findLast(rules => {
      const last = rules.at(-1);
      return rule.y-last.y>6 && Math.abs(rule.left-last.left)<=3 && Math.abs(rule.right-last.right)<=3 &&
        covers(last.left,last.y,rule.y,vertical) && covers(last.right,last.y,rule.y,vertical);
    });
    if (group) group.push(rule);
    else groups.push([rule]);
  }
  return groups.filter(group=>group.length>=3).flatMap(group=>{
    const {left,right,y:top} = group[0];
    const bottom = group.at(-1).y;
    const ys = group.map(rule=>rule.y), dividers=[];
    const joinsRule = (x,y) => {
      if (ys.some(rule=>Math.abs(rule-y)<=2)) return true;
      const reach=Math.round(width*.06);
      return covers(y,x-reach,x,across)||covers(y,x,x+reach,across);
    };
    // A divider can begin or end at a partial rule inside a vertically merged row.
    for (let x = left+6; x < right-5; x++) {
      if (ys.slice(0,-1).some((y,i)=>covers(x,y,ys[i+1],vertical)) ||
        runs(top,bottom+1,y=>dark(x,y),Math.max(15,width*.018)).some(([a,b])=>
          (ys.some(y=>Math.abs(y-a)<=2||Math.abs(y-b)<=2))&&joinsRule(x,a)&&joinsRule(x,b))) {
        if (dividers.length && x-dividers.at(-1).at(-1)<=2) dividers.at(-1).push(x);
        else dividers.push([x]);
      }
    }
    const xs=[left,...dividers.map(segment=>segment[Math.floor(segment.length/2)]),right];
    if (xs.length<3 || xs.length>30) return [];
    for (let y=top+6;y<bottom-5;y++) {
      if (xs.slice(0,-1).some((x,i)=>xs[i+1]-x>=15 && covers(y,x,xs[i+1],across))) addAxis(ys,y);
    }
    ys.sort((a,b)=>a-b);
    if (ys.length>100) return [];
    const columns=xs.length-1;
    const parents=Array.from({length:columns*(ys.length-1)},(_,index)=>index);
    function root(index) {
      while (parents[index]!==index) index=parents[index];
      return index;
    }
    for (let row=0;row<ys.length-1;row++) {
      for (let col=0;col<columns;col++) {
        const index=row*columns+col;
        if (col && !covers(xs[col],ys[row],ys[row+1],vertical)) parents[root(index)]=root(index-1);
        if (row && !covers(ys[row],xs[col],xs[col+1],across)) parents[root(index)]=root(index-columns);
      }
    }
    const components=new Map();
    parents.forEach((_,index)=>{
      const key=root(index);
      if (!components.has(key)) components.set(key,[]);
      components.get(key).push([Math.floor(index/columns),index%columns]);
    });
    const cells=[];
    for (const component of components.values()) {
      const rows=component.map(([row])=>row), cols=component.map(([,col])=>col);
      const row=Math.min(...rows), col=Math.min(...cols);
      const rowEnd=Math.max(...rows)+1, colEnd=Math.max(...cols)+1;
      if (component.length !== (rowEnd-row)*(colEnd-col)) return [];
      cells.push({row,col,rowEnd,colEnd});
    }
    const used=xs.map((x,i)=>cells.some(cell=>cell.col===i||cell.colEnd===i)?x:null).filter(x=>x!=null);
    return [{xs:used,ys,cells:cells.map(cell=>({...cell,col:used.indexOf(xs[cell.col]),colEnd:used.indexOf(xs[cell.colEnd])}))}];
  });
}

function cellText(items) {
  const lines=[];
  for (const item of items.sort((a,b)=>a.y-b.y)) {
    const line=lines.findLast(entry=>Math.abs(entry.y-item.y)<Math.min(entry.height,item.height)*.46);
    if (line) line.items.push(item);
    else lines.push({y:item.y,height:item.height,items:[item]});
  }
  return lines.map(line=>line.items.sort((a,b)=>a.x-b.x).reduce((text,item,index,ordered)=>{
    const last=ordered[index-1];
    const gap=last ? item.x-item.width/2-last.x-last.width/2 : 0;
    const space=gap>item.height*.12 || /[a-z0-9]$/i.test(text) && /^[a-z0-9]/i.test(item.text) && item.ocr;
    return text+(space?' ':'')+item.text;
  },'').trim()).filter(Boolean).join('\n');
}

async function readGrids(page, items, loadOcr) {
  const viewport=page.getViewport({scale:1200/page.getViewport({scale:1}).width});
  const canvas=document.createElement('canvas');
  const width=canvas.width=Math.ceil(viewport.width);
  const height=canvas.height=Math.ceil(viewport.height);
  const context=canvas.getContext('2d',{willReadFrequently:true});
  await page.render({canvas,viewport}).promise;
  const pixels=context.getImageData(0,0,width,height).data;
  canvas.width=0;
  canvas.height=0;
  const grids=readRuledGrids(width,height,(x,y)=>{
    const offset=(y*width+x)*4;
    return x>=0&&x<width&&y>=0&&y<height&&pixels[offset]<205&&pixels[offset+1]<205&&pixels[offset+2]<205;
  });
  if (!grids.length) return [];
  let words=items.filter(item=>item.str?.trim()).map(item=>{
    const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
    const height=Math.abs(item.height)*viewport.scale;
    const width=Math.abs(item.width)*viewport.scale;
    return {text:item.str,x:x+width*.5,y:y-height*.36,width,height};
  });
  // A searchable heading or page number alone does not make the table searchable.
  if (!words.some(word=>grids.some(({xs,ys})=>word.x>xs[0]&&word.x<xs.at(-1)&&word.y>ys[0]&&word.y<ys.at(-1)))) {
    if (!loadOcr) return [];
    const recognized=await loadOcr();
    words=(recognized?.blocks??[]).flatMap(block=>(block.tokens??[]).flatMap(([text,x,y,w,h])=>
      typeof text==='string'&&!(h*viewport.height>w*viewport.width*2&&/^[|｜]$/u.test(text))&&[x,y,w,h].every(Number.isFinite)&&w>0&&h>0&&x>=0&&y>=0&&x+w<=1.001&&y+h<=1.001
        ? [{text,x:(x+w*.5)*viewport.width,y:(y+h*.5)*viewport.height,width:w*viewport.width,height:h*viewport.height,ocr:true}] : []));
  }
  return grids.map(({xs,ys,cells})=>({
    columns:xs, top:ys[0]/height, bottom:ys.at(-1)/height,
    cells:cells.map(cell=>({...cell,text:cellText(words.filter(word=>
      word.x>xs[cell.col]&&word.x<xs[cell.colEnd]&&word.y>ys[cell.row]&&word.y<ys[cell.rowEnd]&&
      (!word.ocr || word.x-word.width*.3>=xs[cell.col]&&word.x+word.width*.3<=xs[cell.colEnd])))}))
  }));
}

function queryFields(question) {
  const query=compact(question);
  const times=[...query.matchAll(/(?<![月a-z])(?:月[AB]|[ABC])タイム/giu)];
  const periods=[...query.matchAll(/(?<!\d)\d{1,2}時限|給食|清掃|昼放課|昼学習/giu)];
  if (times.length===1&&periods.length===1) return {kind:'time',row:periods[0][0],heading:times[0][0].toUpperCase()};
  const seasons=[...query.matchAll(/[冬夏]服/gu)];
  const styles=[...query.matchAll(/(?<!I)II?型/giu)];
  if (seasons.length===1&&styles.length===1) return {kind:'uniform',row:seasons[0][0],heading:styles[0][0].toUpperCase()};
  const subject=/^(特別の教科道徳|技術[・家庭]*(?:科)?|技[・]?家|保健体育|国語|社会|数学|理科|音楽|美術|英語|道徳)(?:の|では?|に関する)(?:どんな|どのような|具体的に)?(重点目標|取(?:り)?組み?)(?:は(?:何(?:ですか|でしょうか)?)?|を教えて(?:ください)?|について(?:教えて(?:ください)?)?|として(?:何が挙げられていますか)?|を(?:します|しています)(?:か)?)?[!?。]?$/u.exec(query);
  if (subject) return {kind:'subject',row:subject[1],heading:subject[2]==='重点目標'?subject[2]:'取組'};
  const exact=/^([^の、。!?]{1,32})の([^の、。!?]{1,32})欄(?:は|は何ですか|を教えて)?[。!?]?$/u.exec(query);
  return exact?{kind:'exact',row:exact[1],heading:exact[2]}:null;
}

export function isRuledTableQuestion(question) {
  return !!queryFields(question);
}

export async function lookupRuledTableCell(pdf, question, {loadOcr,signal}={}) {
  const fields=queryFields(question);
  if (!fields) return null;
  const {kind,row,heading}=fields;
  const matches=[];
  let continuation;
  for (let number=1;number<=pdf.numPages;number++) {
    signal?.throwIfAborted();
    const prior=continuation;
    continuation=undefined;
    const page=await pdf.getPage(number);
    const {items}=await readPdfPageText(page);
    const text=compact(items.map(item=>item.str??'').join(''));
    if (text.length>=60 && !prior && (kind==='time'&&!text.includes(heading) ||
      kind==='uniform'&&!text.includes(row) ||
      (kind==='subject'||kind==='exact')&&!text.includes(heading))) continue;
    if (!pageLayouts.has(page)) pageLayouts.set(page,readGrids(page,items,loadOcr&&(()=>loadOcr(number))).catch(error=>{
      pageLayouts.delete(page);
      throw error;
    }));
    const grids=await pageLayouts.get(page).catch(()=>[]);
    for (const grid of grids) {
      const {cells,columns}=grid;
      const header=cells.find(cell=>cell.row===0&&cell.col>0&&compact(cell.text).toUpperCase()===heading.toUpperCase());
      const follows=kind==='subject'&&prior&&grid.top<.18&&columns.length===prior.columns.length&&
        columns.every((x,i)=>Math.abs(x-prior.columns[i])<=3);
      const col=header?.col ?? (follows?prior.col:undefined);
      if (col==null) continue;
      if (kind==='subject'&&grid.bottom>.74) continuation={col,columns};
      const labels=cells.filter(cell=>{
        if(cell.col!==0||header&&cell.row===0)return false;
        const label=compact(cell.text);
        if(kind==='uniform')return label.startsWith(row);
        if (kind==='time'||kind==='exact') return label===row;
        const normalize=value=>value.replace(/^(?:特別の教科)?道徳$/u,'道徳').replace(/^技(?:術)?[・･]?家(?:庭)?(?:科)?$/u,'技術・家庭');
        const lines=cell.text.split('\n').map(compact).filter(Boolean);
        return normalize(label)===normalize(row) ||
          lines.some(line=>normalize(line)===normalize(row))&&lines.every(line=>row.includes(line));
      });
      for (const label of labels) {
        const values=cells.filter(cell=>cell.row<label.rowEnd&&cell.rowEnd>label.row&&cell.col<=col&&cell.colEnd>col&&cell.col>0);
        if (values.length!==1 || !values[0].text) continue;
        const quote=values[0].text;
        let answer=quote;
        if (kind==='time') {
          const range=/^(\d{1,2}:\d{2})(?:\s*[~〜–—−-]\s*|\s+)(\d{1,2}:\d{2})$/u.exec(quote.normalize('NFKC').trim());
          if (!range) continue;
          if (!/[~～〜–—－−-]/u.test(quote)) answer=range[1]+'～'+range[2];
        }
        matches.push({label:row+'の'+heading,answer,evidence:[{page:number,quote}]});
      }
    }
  }
  return matches.length===1?matches[0]:null;
}




