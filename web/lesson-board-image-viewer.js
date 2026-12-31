import {installPhotoZoom} from './photo-zoom.js?v=20261119-minimum-fit';

function zoomButton(text,label,action) {
  const button=document.createElement('button');
  button.type='button';
  button.className='secondary';
  button.textContent=text;
  button.setAttribute('aria-label',label);
  button.title=label;
  button.onclick=action;
  return button;
}

export function createBoardImageViewer() {
  const element=document.createElement('figure'),viewport=document.createElement('div');
  element.className='lesson-board-image';
  element.setAttribute('data-ui-ignore','');
  viewport.className='lesson-board-image-viewport';
  viewport.tabIndex=0;
  viewport.setAttribute('role','region');
  viewport.setAttribute('aria-label','黒板画像。ピンチ操作または拡大ボタンで拡大できます');
  const image=document.createElement('img');
  image.alt='発言時点の黒板';
  image.draggable=false;
  viewport.append(image);

  const controls=document.createElement('figcaption');
  controls.className='lesson-board-image-controls';
  const level=document.createElement('output');
  level.setAttribute('aria-label','拡大率');
  const minus=zoomButton('−','黒板画像を縮小',()=>zoom.setScale(zoom.scale/1.35));
  const plus=zoomButton('＋','黒板画像を拡大',()=>zoom.setScale(zoom.scale*1.35));
  const fit=zoomButton('全体表示','黒板画像を全体表示に戻す',()=>zoom.reset());
  controls.append(minus,level,plus,fit);
  element.append(viewport,controls);

  function showLevel(scale){
    level.value=Math.round(scale*100)+'%';
    minus.disabled=scale<=1;
    plus.disabled=scale>=6;
    viewport.classList.toggle('is-enlarged',scale>1);
  }
  const zoom=installPhotoZoom(viewport,image,{fitHeight:true,fitWithinMaxHeight:true,mouseDrag:true,onChange:showLevel});
  image.onload=()=>zoom.reset();
  showLevel(1);
  let source;
  return {
    element,
    show(jpeg){
      if(jpeg===source)return;
      source=jpeg;
      image.src='data:image/jpeg;base64,'+jpeg;
    },
    destroy(){image.onload=null;zoom.destroy();},
  };
}
