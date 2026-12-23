import {localIcon} from './icons.js?v=pdf-controls';
import {documentFileStem} from './document-title.js';
import {DOCUMENT_FILE_LIMIT} from './document-limits.js';
export function documentFileOrder(input, list, status, {limit=DOCUMENT_FILE_LIMIT,onChange=()=>{}}={}) {
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const animations=new WeakMap();
  const dialog=list.closest('dialog');
  let rows=[],drag,frame,disabled=false,openMenu,editing;

  function numberRows() {
    rows.forEach((row,index)=>{
      row.handle.setAttribute('aria-label',row.displayName+'の順番を変更（'+(index+1)+'番目）');
      row.handle.disabled=disabled;
      row.handle.hidden=rows.length<2;
      row.name.disabled=row.more.disabled=row.editor.disabled=disabled;
      row.name.textContent=row.displayName;
      row.name.setAttribute('aria-label',row.displayName+'の名前を編集');
      row.more.setAttribute('aria-label',row.displayName+'の操作');
    });
  }

  function closeMenu() {
    if (!openMenu) return;
    openMenu.menu.hidden=true;
    openMenu.more.setAttribute('aria-expanded','false');
    openMenu=undefined;
  }

  function finishEditing(save,focus=false) {
    if (!editing) return;
    const row=editing;
    editing=undefined;
    const name=row.editor.value.trim()||row.initialName;
    row.editor.hidden=true;
    row.name.hidden=false;
    if (save && name!==row.displayName) {
      row.displayName=name;
      numberRows();
      onChange(files());
    }
    if (focus) row.name.focus({preventScroll:true});
  }

  function editName(row) {
    closeMenu();
    finishEditing(true);
    editing=row;
    row.editor.value=row.displayName;
    row.name.hidden=true;
    row.editor.hidden=false;
    row.editor.focus({preventScroll:true});
    row.editor.select();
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
    status.textContent=row.displayName+'を'+(rows.indexOf(row)+1)+'番目に移動しました。';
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
    finishEditing(true);
    closeMenu();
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
    const displayName=documentFileStem(file.name);
    const extension=/\.([a-z0-9]{1,8})$/iu.exec(file.name)?.[1]?.toUpperCase();
    const type=document.createElement('span');
    type.className='file-order-type';
    type.textContent=extension??'FILE';
    type.setAttribute('role','img');
    type.setAttribute('aria-label',extension ? extension+'形式' : 'ファイル');
    const editor=document.createElement('input');
    editor.type='text';
    editor.maxLength=255;
    editor.className='file-order-editor';
    editor.setAttribute('aria-label','資料名');
    editor.hidden=true;
    const menu=document.createElement('div');
    menu.className='file-order-menu';
    menu.hidden=true;

    function button(text,label,className,icon) {
      const control=document.createElement('button');
      control.type='button';
      control.className=className;
      control.setAttribute('aria-label',label);
      control.title=label;
      if (icon) control.append(localIcon(icon));
      if (text) control.append(document.createTextNode(text));
      return control;
    }
    const handle=button('','ドラッグまたは上下矢印キーで順番を変更','file-order-handle','grip-vertical');
    const name=button(displayName,'資料名を編集','file-order-name');
    const more=button('','資料の操作','file-order-more','ellipsis');
    more.setAttribute('aria-expanded','false');
    const rename=button('名前を編集','名前を編集','file-order-menu-action','pen');
    const remove=button('選択から外す','選択から外す','file-order-menu-action','xmark');
    menu.append(rename,remove);
    element.append(handle,name,editor,type,more,menu);
    const row={file,element,handle,name,editor,more,menu,displayName,initialName:displayName};
    name.onclick=rename.onclick=()=>editName(row);
    more.onclick=()=>{
      if (openMenu===row) return closeMenu();
      closeMenu();
      openMenu=row;
      menu.hidden=false;
      more.setAttribute('aria-expanded','true');
      rename.focus({preventScroll:true});
    };
    let composing=false;
    editor.addEventListener('compositionstart',()=>{composing=true;});
    editor.addEventListener('compositionend',()=>{composing=false;});
    editor.addEventListener('keydown',event=>{
      if (event.key==='Enter') {
        event.preventDefault();
        if (!composing && !event.isComposing && event.keyCode!==229) finishEditing(true,true);
      } else if (event.key==='Escape' && !composing && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        finishEditing(false,true);
      }
    });
    editor.onblur=()=>{if (editing===row) finishEditing(true);};
    remove.onclick=()=>{
      const index=rows.indexOf(row);
      closeMenu();
      rows.splice(index,1);
      element.remove();
      announceSelection(row.displayName+'を選択から外しました。'+rows.length+'件選択中。');
      (rows[Math.min(index,rows.length-1)]?.more ?? input).focus({preventScroll:true});
    };
    return row;
  }

  list.addEventListener('focusout',event=>{
    if (openMenu && event.relatedTarget && !openMenu.element.contains(event.relatedTarget)) closeMenu();
  });
  document.addEventListener('pointerdown',event=>{
    if (openMenu && !openMenu.element.contains(event.target)) closeMenu();
  });
  list.addEventListener('keydown',event=>{
    if (openMenu && event.key==='Escape') {
      event.preventDefault();
      event.stopPropagation();
      const {more}=openMenu;
      closeMenu();
      more.focus({preventScroll:true});
    }
  });
  dialog?.addEventListener('close',()=>{closeMenu();finishEditing(true);});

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
    finishEditing(true);
    closeMenu();
    endDrag(true);
    const added=selected.map(makeRow);
    rows.push(...added);
    list.append(...added.map(row=>row.element));
    announceSelection(rows.length+'件選択中。');
  });
  return {
    files,
    nameFor(file) {
      const row=rows.find(item=>item.file===file);
      return row?.displayName ?? documentFileStem(file.name);
    },
    commitName:()=>finishEditing(true),
    reset() {
      closeMenu();
      finishEditing(false);
      endDrag(true);
      input.value='';
      rows=[];
      list.replaceChildren();
      announceSelection('');
    },
    setDisabled(value) {
      disabled=value;
      if (disabled) { closeMenu(); finishEditing(true); endDrag(true); }
      numberRows();
    },
  };
}
