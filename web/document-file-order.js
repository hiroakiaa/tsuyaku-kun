export function documentFileOrder(input, list, status, onReorder=()=>{}) {
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const animations=new WeakMap();
  const dialog=list.closest('dialog');
  let rows=[],drag,frame,disabled=false;

  function numberRows() {
    rows.forEach((row,index)=>{
      row.element.firstChild.textContent=String(index+1);
      row.handle.setAttribute('aria-label',row.file.name+'の順番を変更（'+(index+1)+'番目）');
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
    status.textContent=row.file.name+'を'+(rows.indexOf(row)+1)+'番目に移動しました。';
    onReorder();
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
    list.setPointerCapture(event.pointerId);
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

  function reset() {
    endDrag(true);
    status.textContent='';
    rows=Array.from(input.files,file=>{
      const element=document.createElement('li');
      const number=document.createElement('span');
      number.className='file-order-number';
      number.setAttribute('aria-hidden','true');
      const name=document.createElement('span');
      name.className='file-order-name';
      name.textContent=file.name;
      const handle=document.createElement('button');
      handle.type='button';
      handle.className='file-order-handle';
      handle.title='ドラッグ、または上下矢印キーで移動';
      element.append(number,name,handle);
      return {file,element,handle};
    });
    list.replaceChildren(...rows.map(row=>row.element));
    list.parentElement.hidden=rows.length<2;
    numberRows();
  }
  input.addEventListener('change',reset);
  reset();
  return {
    files:()=>rows.map(row=>row.file),
    reset,
    setDisabled(value) {
      disabled=value;
      if (disabled) endDrag();
      for (const {handle} of rows) handle.disabled=value;
    },
  };
}
