import {DOCUMENT_FILE_LIMIT} from './document-limits.js';
export function documentFileOrder(input, list, status, {limit=DOCUMENT_FILE_LIMIT,onChange=()=>{}}={}) {
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const animations=new WeakMap();
  const dialog=list.closest('dialog');
  let rows=[],drag,frame,disabled=false;

  function numberRows() {
    rows.forEach((row,index)=>{
      row.element.firstChild.textContent=String(index+1);
      row.handle.setAttribute('aria-label',row.file.name+'の順番を変更（'+(index+1)+'番目）');
      row.handle.disabled=disabled;
      row.up.disabled=disabled || index===0;
      row.down.disabled=disabled || index===rows.length-1;
      row.remove.disabled=disabled;
      row.sort.hidden=rows.length<2;
    });
  }

  function move(row,index) {
    const from=rows.indexOf(row);
    if (from===index) return false;
    const others=rows.filter(other=>other!==row);
    const before=new Map(others.map(({element})=>[element,element.getBoundingClientRect().top]));
    const focused=document.activeElement===row.handle;
    list.insertBefore(row.element,others[index]?.element??null);
    rows.splice(from,1);
    rows.splice(index,0,row);
    if (focused && document.activeElement!==row.handle) row.handle.focus({preventScroll:true});
    numberRows();
    for (const {element} of others) {
      animations.get(element)?.cancel();
      const delta=before.get(element)-element.getBoundingClientRect().top;
      if (delta && !reducedMotion.matches) {
        animations.set(element,element.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],
          {duration:170,easing:'cubic-bezier(.2,.75,.25,1)'}));
      }
    }
    return true;
  }

  function announce(row) {
    delete status.dataset.error;
    status.textContent=row.file.name+'を'+(rows.indexOf(row)+1)+'番目に移動しました。';
    onChange(files());
  }

  function scrollNearEdge(y) {
    const bounds=dialog?.getBoundingClientRect()??{top:0,bottom:window.innerHeight};
    const top=Math.max(0,bounds.top),bottom=Math.min(window.innerHeight,bounds.bottom);
    const edge=Math.min(52,(bottom-top)/4);
    const speed=y<top+edge ? -Math.min(16,(top+edge-y)/3) : y>bottom-edge ? Math.min(16,(y-bottom+edge)/3) : 0;
    if (speed) (dialog??window).scrollBy(0,speed);
  }

  function updateDrag() {
    if (!drag?.active) return;
    const {row,grab,y}=drag;
    scrollNearEdge(y);
    const listTop=list.getBoundingClientRect().top;
    const top=y-grab-listTop;
    const center=top+row.element.offsetHeight/2;
    const index=rows.filter(other=>other!==row&&center>other.element.offsetTop+other.element.offsetHeight/2).length;
    move(row,index);
    row.element.style.setProperty('--file-drag-y',(top-row.element.offsetTop)+'px');
    frame=requestAnimationFrame(updateDrag);
  }

  function endDrag(cancel=false) {
    if (!drag) return;
    const {row,index,pointer,active}=drag;
    drag=null;
    cancelAnimationFrame(frame);
    if (list.hasPointerCapture(pointer)) list.releasePointerCapture(pointer);
    if (!active) return;
    const before=row.element.getBoundingClientRect().top;
    if (cancel) move(row,index);
    delete row.element.dataset.dragging;
    row.element.style.removeProperty('--file-drag-y');
    const delta=before-row.element.getBoundingClientRect().top;
    if (delta && !reducedMotion.matches) {
      animations.set(row.element,row.element.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],
        {duration:180,easing:'ease-out'}));
    }
    if (!cancel && index!==rows.indexOf(row)) announce(row);
  }

  list.addEventListener('pointerdown',event=>{
    if (disabled || drag || !event.isPrimary || event.button!==0) return;
    const row=rows.find(item=>item.handle.contains(event.target));
    if (!row) return;
    animations.get(row.element)?.cancel();
    drag={row,index:rows.indexOf(row),pointer:event.pointerId,start:event.clientY,y:event.clientY,
      grab:event.clientY-row.element.getBoundingClientRect().top,active:false};
    try { list.setPointerCapture(event.pointerId); } catch {}
  });
  list.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.pointer) return;
    drag.y=event.clientY;
    if (drag.active || Math.abs(drag.start-drag.y)<5) return;
    drag.active=true;
    drag.row.element.dataset.dragging='';
    updateDrag();
  });
  list.addEventListener('pointerup',event=>{
    if (event.pointerId!==drag?.pointer) return;
    if (drag.active) {
      cancelAnimationFrame(frame);
      drag.y=event.clientY;
      updateDrag();
    }
    endDrag();
  });
  for (const name of ['pointercancel','lostpointercapture']) {
    list.addEventListener(name,event=>{if (event.pointerId===drag?.pointer) endDrag(true);});
  }
  list.addEventListener('keydown',event=>{
    if (event.key==='Escape' && drag) {
      event.preventDefault();
      event.stopPropagation();
      endDrag(true);
      return;
    }
    if (disabled || drag || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    const row=rows.find(item=>item.handle===event.target);
    if (!row) return;
    event.preventDefault();
    const index=rows.indexOf(row)+(event.key==='ArrowUp'?-1:1);
    if (index>=0 && index<rows.length && move(row,index)) announce(row);
  });

  function announceSelection(message) {
    delete status.dataset.error;
    status.textContent=message;
    numberRows();
    onChange(files());
  }

  function makeRow(file) {
    const element=document.createElement('li');
    const number=document.createElement('span');
    number.className='file-order-number';
    number.setAttribute('aria-hidden','true');
    const name=document.createElement('span');
    name.className='file-order-name';
    name.textContent=file.name;
    const controls=document.createElement('div');
    controls.className='file-order-controls';
    const sort=document.createElement('div');
    sort.className='file-order-sort';
    function button(text,label,className) {
      const control=document.createElement('button');
      control.type='button';
      control.className=className;
      control.textContent=text;
      control.setAttribute('aria-label',label);
      control.title=label;
      return control;
    }
    const handle=button('','取っ手をドラッグ、または上下矢印キーで移動','file-order-handle');
    const up=button('↑',file.name+'を上へ','file-order-step');
    const down=button('↓',file.name+'を下へ','file-order-step');
    const remove=button('×',file.name+'を選択から外す','file-order-remove');
    sort.append(handle,up,down);
    controls.append(sort,remove);
    element.append(number,name,controls);
    const row={file,element,handle,up,down,remove,sort};
    for (const [control,step] of [[up,-1],[down,1]]) {
      control.onclick=()=>{
        if (move(row,rows.indexOf(row)+step)) announce(row);
        (control.disabled ? handle : control).focus({preventScroll:true});
      };
    }
    remove.onclick=()=>{
      const index=rows.indexOf(row);
      rows.splice(index,1);
      element.remove();
      announceSelection(file.name+'を選択から外しました。'+rows.length+'件選択中。');
      (rows[Math.min(index,rows.length-1)]?.remove ?? input).focus({preventScroll:true});
    };
    return row;
  }

  const files=()=>rows.map(row=>row.file);
  input.addEventListener('change',()=>{
    const selected=Array.from(input.files);
    input.value='';
    if (!selected.length || disabled) return;
    if (rows.length+selected.length>limit) {
      status.dataset.error='true';
      status.textContent=limit ? '選べるファイルは合計'+limit+'件までです。選択済みのファイルは残しています。' : '追加資料は上限に達しています。';
      return;
    }
    endDrag(true);
    const added=selected.map(makeRow);
    rows.push(...added);
    list.append(...added.map(row=>row.element));
    announceSelection(rows.length+'件選択中。');
  });
  return {
    files,
    reset() {
      endDrag(true);
      input.value='';
      rows=[];
      list.replaceChildren();
      announceSelection('');
    },
    setDisabled(value) {
      disabled=value;
      if (disabled) endDrag(true);
      numberRows();
    },
  };
}
