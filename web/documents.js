import {normalizeSchoolTerms} from './document-query-text.js';
import {DOCUMENT_FILE_BYTES,DOCUMENT_PDF_PAGES,DOCUMENT_PDF_TEXT,DOCUMENT_APPEND_LIMIT} from './document-limits.js';
import {answerCitations,citationOnPage,citationRanges} from './document-citation-state.js';
import {processDocumentFiles,processDocumentChat} from './document-file-batch.js';
import {documentFileOrder} from './document-file-order.js';
import {nextDocumentTranslation} from './document-translation-queue.js';
import {preventCompositionSubmit,documentFilename} from './document-interaction.js';
const DOCUMENT_RELEASE='325';
import {numericText} from './document-values.js?v=1';
import {unreadablePages} from './document-reading-quality.js?v=2';
import {installDocumentFirstHelp} from './document-first-help.js?v=1';
import {installDocumentReadingSettings,reducedDocumentMotion} from './document-reading-settings.js?v=1';
import {isLegacyImagePage,imageContentFrame,paintImageFrame} from './document-image-margins.js?v=1';
import {automaticDocumentTitle} from './document-title.js?v=1';
import {previewFitScale} from './preview-fit.js?v=20261119-fit-1';
import {installPreviewOnlyGestures} from './preview-only-gestures.js?v=20261119-preview-only-1';
installPreviewOnlyGestures();
import {alignPdfTranslation,pdfComparableText} from './pdf-translation-alignment.js?v=20261120-layout-3';
import {resumeTranslation,transientTranslationError,translationAccessFailure} from './translation-resume.js?v=20261119-resume-1';
import {isRuledTableQuestion,lookupRuledTableCell} from './document-ruled-table.js';
import {readPdfPageText,lookupTableCell,lookupAlignedTableCell,tableOverviewEntity} from './document-table-lookup.js?v=89';
import {recordDocumentQaMetric} from './document-qa-metrics.js?v=3';
import {layoutPdfText} from './document-table.js?v=95';
import {installLocalIcons,localIcon} from './icons.js?v=pdf-controls';
import {config} from './config.js';
import {catalog as seed} from '../server/catalog.js?v=20261020-dictionary-voice-1';
import {fillLanguageOptions} from './language-picker.js?v=20261103-analysis-stages-1';
import {selectableCatalog} from './selectable-catalog.js';
import {createDocumentUiLocale} from './document-ui-locale.js?v=10';
const $ = (selector) => document.querySelector(selector);
const content = $('#content');
let id = new URLSearchParams(location.search).get('id');
const documentLanguages=selectableCatalog(seed).languages;
const languagePreference='tsuyaku-document-language';
const defaultDocumentLanguage='ja';
let selectedLanguage=defaultDocumentLanguage;
try { selectedLanguage=localStorage.getItem(languagePreference)??defaultDocumentLanguage; } catch {}
if (!documentLanguages.some(language=>language.code===selectedLanguage)) selectedLanguage=defaultDocumentLanguage;
const setUiLanguage=createDocumentUiLocale(content,language=>request('/documents/ui-language/'+encodeURIComponent(language)));
setUiLanguage(selectedLanguage);
window.addEventListener('document-language-change',()=>setUiLanguage(selectedLanguage));
function addLanguagePicker(parent) {
  const select=document.createElement('select');
  select.className='document-language';
  select.setAttribute('aria-label','資料QAの利用言語');
  select.title='母国語を選ぶと、資料と回答をその言語で表示します';
  fillLanguageOptions(select,documentLanguages,selectedLanguage);
  select.addEventListener('change',()=>{
    selectedLanguage=select.value;
    try { localStorage.setItem(languagePreference,selectedLanguage); } catch {}
    window.dispatchEvent(new Event('document-language-change'));
  });
  window.addEventListener('storage',event=>{
    if(event.key!==languagePreference) return;
    select.value=documentLanguages.some(language=>language.code===event.newValue)?event.newValue:defaultDocumentLanguage;
    selectedLanguage=select.value;
    window.dispatchEvent(new Event('document-language-change'));
  });
  parent.prepend(select);
  if (parent.id==='pdf-language-picker') {
    const label=append(parent,'span','','pdf-language-native');
    label.setAttribute('aria-hidden','true');
    const syncLabel=()=>{
      label.textContent=documentLanguages.find(language=>language.code===select.value)?.labelNative ?? '';
    };
    select.addEventListener('change',syncLabel);
    window.addEventListener('storage',syncLabel);
    syncLabel();
  }
}
let pdfModule;
let authModule, session;
async function authHeaders(headers={}) {
  authModule ??= Promise.all([
    import('https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js'),
  ]).then(([app,api])=>({api,auth:api.getAuth(app.initializeApp(config.firebase))}));
  const {api,auth} = await authModule;
  session ??= auth.authStateReady().then(async()=>auth.currentUser || (await api.signInAnonymously(auth)).user).catch(error=>{session=undefined;throw error;});
  const user = await session;
  return {...headers,Authorization:'Bearer ' + await user.getIdToken()};
}

async function pdfLibrary() {
  if (!pdfModule) {
    pdfModule = import('./pdf.min.mjs?v=legacy-5.6.205').then(lib=>{
      lib.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs?v=legacy-5.6.205',import.meta.url).href;
      return lib;
    }).catch(error=>{pdfModule=undefined;throw error;});
  }
  return pdfModule;
}

async function openPdf(input) {
  const lib = await pdfLibrary();
  return lib.getDocument({
    ...input,isEvalSupported:false,stopAtErrors:true,
    cMapUrl:new URL('./pdf-resources/cmaps/',import.meta.url).href,cMapPacked:true,
    standardFontDataUrl:new URL('./pdf-resources/standard_fonts/',import.meta.url).href,
  }).promise;
}

async function request(url, options) {
  const res = await fetch(config.api + url, {...options, headers:await authHeaders(options?.headers)});
  const data = await res.json().catch(()=>null);
  if (!res.ok || !data) {
    throw Object.assign(new Error(data?.error || '通信できませんでした。もう一度お試しください。'), {status:res.status,resourceFailure:data?.resourceFailure,aiFailure:data?.aiFailure,appBudget:data?.appBudget===true});
  }
  return data;
}

function show(template) {
  content.replaceChildren($(template).content.cloneNode(true));
}

function append(parent, tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function pdfPageTextStatus(text,number) {
  const compact=text.normalize('NFKC').replace(/\s+/gu,'');
  const pageNumberOnly=[String(number),'ページ'+number,number+'ページ','-'+number+'-'].includes(compact);
  return {requiresOcr:!compact || pageNumberOnly,pageNumberOnly};
}
async function extract(file, status,{bindingCover=false}={}) {
  let pdf, ocr;
  try {
    pdf = await openPdf({data:new Uint8Array(await file.arrayBuffer())});
    if (pdf.numPages > DOCUMENT_PDF_PAGES) throw new Error(DOCUMENT_PDF_PAGES+'ページ以内のPDFを選んでください。');
    const pages = [];
    pages.readingQuality=[];
    if (bindingCover) {
      pages.push('');
      pages.readingQuality.push({status:'blank'});
    }
    for (let n = bindingCover ? 2 : 1; n <= pdf.numPages; n++) {
      status.textContent = 'PDFを読んでいます… ' + n + ' / ' + pdf.numPages;
      const page = await pdf.getPage(n);
      // Older Safari supports stream readers without supporting stream iteration.
      const reader = page.streamTextContent().getReader();
      const parts = [];
      try {
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          for (const item of value.items) {
            parts.push(item);
          }
        }
      } finally {
        reader.releaseLock();
      }
      let text = layoutPdfText(parts);
      const {requiresOcr,pageNumberOnly}=pdfPageTextStatus(text,n);
      if (requiresOcr) {
        status.textContent = 'スキャンページを端末で読んでいます… ' + n + ' / ' + pdf.numPages;
        const {createPdfOcr} = await import('./document-ocr.js?v=120');
        ocr ??= await createPdfOcr((await pdfLibrary()).OPS);
        if (page.rotate) {
          const runs=await ocr.readLayout(page,pageNumberOnly ? parts : []).catch(()=>[]);
          text=runs.map(run=>run.str).join('\n');
        } else text='';
        if (text.replace(/\s/gu,'').length<8) text=await ocr.read(page,{pageNumberOnly});
      }
      pages.readingQuality.push(requiresOcr ? ocr?.lastQuality ?? null : {status:"readable"});
      pages.push(text);
    }
    if (!pages.some(page=>page.length >= 8)) throw new Error('PDFから検索できる文字を読み取れませんでした。文字が鮮明なPDFをお試しください。');
    if (pages.join('').length > DOCUMENT_PDF_TEXT) throw new Error('PDFの本文は'+DOCUMENT_PDF_TEXT.toLocaleString('ja-JP')+'文字までです。資料を分けてください。');
    return pages;
  } catch (error) {
    if (error.name === 'PasswordException') throw new Error('パスワードのないPDFを使ってください。');
    if (error.name === 'InvalidPDFException') throw new Error('PDFを開けませんでした。ファイルを確認してください。');
    throw error;
  } finally {
    try { await ocr?.close(); } finally { await pdf?.destroy(); }
  }
}

function readingPosition(id, update) {
  const key = 'tsuyaku-reading:'+id;
  try {
    const previous = JSON.parse(localStorage.getItem(key) || '{}');
    if (update) localStorage.setItem(key,JSON.stringify({...previous,...update}));
    return previous;
  } catch { return {}; }
}

function filterLibrary(entries) {
  const normalize = value => normalizeSchoolTerms(value.normalize('NFKC').toLowerCase());
  const term = normalize($('#library-search').value.trim());
  const createdAt = entry => entry.createdAt ?? (entry.expires ? entry.expires-30*86400000 : 0);
  const viewedOnly=$('#library-viewed').getAttribute('aria-pressed')==='true';
  return entries.filter(entry=>normalize(entry.title).includes(term))
    .map(entry=>({entry,opened:readingPosition(entry.id).opened ?? 0}))
    .filter(({opened})=>!viewedOnly || opened>0)
    .sort((a,b)=>(viewedOnly ? b.opened-a.opened : 0) || createdAt(b.entry)-createdAt(a.entry))
    .map(({entry})=>entry);
}

function emptyLibraryMessage() {
  return $('#library-search').value.trim() ? '一致する資料がありません。' : '閲覧履歴はまだありません。';
}

function documentLibrary(addActions) {
  const key = 'tsuyaku-document-library';
  const list = $('#library-list');
  const status = $('#library-status');
  let entries = [];
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(stored)) entries = stored.filter(entry=>typeof entry?.title==='string' && /^[a-f0-9-]{36}$/.test(entry.id));
  } catch { if (status) status.textContent = '保存済みの資料を読み込めませんでした。'; }
  function save(next) {
    try { localStorage.setItem(key,JSON.stringify(next)); }
    catch { if (status) status.textContent = 'ブラウザーに保存できませんでした。'; return false; }
    entries = next;
    if (list) render();
    return true;
  }
  function render() {
    list.replaceChildren();
    const matches = filterLibrary(entries);
    if (!matches.length) append(list,'li',entries.length ? emptyLibraryMessage() : '保管した資料はまだありません。','fine');
    for (const entry of matches) {
      const card = append(list,'li','','library-card');
      const icon = append(card,'span','','library-icon');
      icon.append(localIcon('book-open'));
      icon.setAttribute('aria-hidden','true');
      const body = append(card,'div','','library-card-body');
      const link = append(body,'a',entry.title);
      const guide = new URL('documents.html', location.href);
      guide.searchParams.set('id', entry.id);
      if (window.parent !== window) guide.searchParams.set('embedded', '1');
      guide.searchParams.set('v', DOCUMENT_RELEASE);
      link.href = guide.href;
      if (typeof entry.shared==='boolean') append(body,'small',entry.shared?'共通保管庫に公開':'作成したブラウザーで閲覧');
      addActions?.(card,entry,'device');
    }
  }
  function add(entry) {
    const previous = entries.find(item=>item.id===entry.id);
    return save([{...previous,...entry},...entries.filter(item=>item.id!==entry.id)]);
  }
  if (list) {
    $('#library-search').addEventListener('input',render);
    $('#library-all').addEventListener('click',render);
    $('#library-viewed').addEventListener('click',render);
    render();
  }
  return {add,forget:id=>save(entries.filter(entry=>entry.id!==id))};
}

function editDocumentTitle(doc,onSaved) {
  const editor=append(content,'dialog','','panel');
  editor.id='document-title-editor';
  editor.setAttribute('aria-label','資料名を変更');
  const heading=append(editor,'h2','資料名を変更');
  heading.tabIndex=-1;
  heading.autofocus=true;
  const form=append(editor,'form');
  const label=append(form,'label','資料名');
  const input=append(label,'input');
  input.maxLength=100;
  input.required=true;
  input.value=doc.title;
  const actions=append(form,'div','','title-edit-actions');
  const cancel=append(actions,'button','キャンセル');
  const save=append(actions,'button','保存');
  const status=append(form,'p','','fine');
  status.setAttribute('role','status');
  cancel.type='button';
  cancel.onclick=()=>editor.close();
  save.type='submit';
  editor.onclose=()=>editor.remove();
  editor.oncancel=event=>{if (save.disabled) event.preventDefault();};
  preventCompositionSubmit(form,input);
  form.onsubmit=async event=>{
    event.preventDefault();
    if (save.disabled) return;
    save.disabled=cancel.disabled=true;
    status.textContent='';
    try {
      const result=await request('/documents/'+doc.id+'/title',{method:'POST',body:JSON.stringify({title:input.value.trim()})});
      editor.close();
      onSaved(result);
    } catch(error) { status.textContent=error.message; }
    finally { save.disabled=cancel.disabled=false; }
  };
  editor.showModal();
}

let documentDeleteSession;
function confirmDocumentRemoval(doc,onRemoved) {
  const dialog=$('#remove-document-dialog');
  const form=dialog.querySelector('form');
  const password=form.elements.password;
  const cancel=form.querySelector('[type="button"]');
  const submit=form.querySelector('[type="submit"]');
  const status=form.querySelector('[role="status"]');
  const storageKey='tsuyaku-document-delete-session';
  try { documentDeleteSession ??= sessionStorage.getItem(storageKey); } catch {}
  let requiresPassword=!doc.canRemove && !documentDeleteSession;
  function showPassword(visible) {
    password.disabled=!visible;
    password.closest('label').hidden=!visible;
  }
  form.reset();
  showPassword(requiresPassword);
  dialog.querySelector('.remove-document-note').textContent=doc.shared
    ? '「'+doc.title+'」を削除すると、すべての端末で閲覧できなくなります。'
    : '「'+doc.title+'」を削除します。';
  status.textContent='';
  cancel.onclick=()=>dialog.close();
  dialog.oncancel=event=>{if(submit.disabled)event.preventDefault();};
  form.onsubmit=async event=>{
    event.preventDefault();
    if (submit.disabled || event.isComposing) return;
    submit.disabled=cancel.disabled=true;
    status.textContent='';
    try {
      const action=doc.canRemove?'remove':requiresPassword?'remove-with-password':'remove-with-session';
      const result=await request('/documents/'+doc.id+'/'+action,{
        method:'POST',...(doc.canRemove ? {} : {body:requiresPassword?password.value:documentDeleteSession}),
      });
      if (result.deleteSession) {
        documentDeleteSession=result.deleteSession;
        try { sessionStorage.setItem(storageKey,documentDeleteSession); } catch {}
      }
      form.reset();
      dialog.close();
      onRemoved();
    } catch(error) {
      if (!doc.canRemove && !requiresPassword && error.status===401) {
        documentDeleteSession=null;
        try { sessionStorage.removeItem(storageKey); } catch {}
        requiresPassword=true;
        showPassword(true);
      }
      status.textContent=error.message;
      if (requiresPassword) { password.focus(); password.select(); }
    } finally {
      submit.disabled=cancel.disabled=false;
    }
  };
  dialog.onclose=()=>form.reset();
  dialog.showModal();
}

async function appendChatMaterial(chatId,file,status) {
      const form = new FormData();
      let upload = file;
      if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
        const {convertDocument} = await import('./document-convert.js?v=95');
        upload = (await convertDocument(file)).file;
      }
      form.set('file',upload);
      if (/\.pdf$/i.test(upload.name)){const pages=await extract(upload,status);form.set('pages',JSON.stringify(pages));form.set('readingQuality',JSON.stringify(pages.readingQuality??[]));}
      if (/\.(docx|xlsx)$/i.test(file.name)) {
        const {officePages} = await import('./document-office.js?v=92');
        form.set('pages',JSON.stringify(await officePages(file)));
      }
      const material = await request('/documents/'+chatId+'/material',{method:'POST',body:form});
      return material;
}

function teacher() {
  show('#teacher');
  installLocalIcons($('#content'));
  const {add:saveGuide} = documentLibrary();
  const status = $('#upload-status');
  const estimate=$('#create-estimate');
  const fileInput = $('#upload [name="pdf"]');
  const createButton=$('#upload .create-guide');
  const titleField=$('#create-title-field');
  const titleInput=titleField.querySelector('input');
  const defaultTitle=files=>automaticDocumentTitle(fileOrder.nameFor(files[0]),new Date(),files.length>1?' ほか'+(files.length-1)+'資料':'',false);
  let titleEdited=false,preflight;
  const fileOrder=documentFileOrder(fileInput,$('#upload-file-order'),$('#upload-file-order-status'),{onChange:updateSelection});
  titleInput.addEventListener('input',()=>{titleEdited=Boolean(titleInput.value.trim());});
  function preparePdf(file) {
    return extract(file,document.createElement('span')).then(pages=>({pages}),error=>({error}));
  }
  async function updateSelection(files) {
    const [file]=files;
    if (!file) titleEdited=false;
    titleField.hidden=!file;
    if (!titleEdited) titleInput.value=file ? defaultTitle(files) : '';
    createButton.disabled=!file || fileInput.disabled;
    if (preflight && !files.includes(preflight.file)) preflight=undefined;
    status.textContent = '';
    if (files.length!==1 || !file || !/\.pdf$/i.test(file.name) || file.size>DOCUMENT_FILE_BYTES) return;
    const pending = preflight?.pending ?? preparePdf(file);
    preflight = {file,pending};
    status.textContent = 'PDFの文字を確認しています…';
    const {error} = await pending;
    if (preflight?.pending!==pending) return;
    if (error) preflight = undefined;
    if (!createButton.disabled) {
      status.textContent = error?.message || 'PDFの文字を確認しました。';
    }
  }
  createButton.disabled=true;
  $('#upload').addEventListener('submit',async event=>{
    event.preventDefault();
    const button = event.submitter;
    if (createButton.disabled) return;
    fileOrder.commitName();
    const baseData = new FormData(event.currentTarget);
    const files = fileOrder.files();
    if (!files.length) return;
    if (baseData.get('visibility')==='shared' && !window.confirm('共通保管庫では誰でも閲覧できます。\n公開するファイル：\n'+files.map(file=>file.name).join('\n')+'\nこれらの資料を公開しますか？')) return;
    fileInput.disabled = titleInput.disabled = true;
    button.disabled = true;
    fileOrder.setDisabled(true);
    $('#result').hidden = true;
    button.setAttribute('aria-busy','true');
    button.querySelector('span').textContent = '作成中…';
    status.textContent = '';
    estimate.hidden = false;
    try {
      let bundle;
      if(files.length>1){
        const {combineChatFiles}=await import('./document-chat-bundle.js');
        bundle=await combineChatFiles(files,async file=>{
          if(/\.pdf$/i.test(file.name)){const {pages,error}=await (preflight?.file===file ? preflight.pending : preparePdf(file));if(error)throw error;return {file,pages};}
          const {convertDocument}=await import('./document-convert.js?v=95');
          const converted=await convertDocument(file);
          return {file:converted.file,pages:converted.image?await extract(converted.file,document.createElement('span')):converted.pages};
        },(file,index)=>{status.textContent=(index+1)+' / '+files.length+' 件目を読み込んでいます：'+fileOrder.nameFor(file);},fileOrder.nameFor);
        status.textContent='目次を作成しています…';
        const {addBindingCover}=await import('./document-binding-cover.js');
        bundle=await addBindingCover(bundle);
      }
      const registerDocument = async (file,index) => {
      status.textContent = (index+1)+' / '+files.length+' 件目を登録しています：'+file.name;
      const data = new FormData();
      for (const [key,value] of baseData) if (key!=='pdf') data.append(key,value);
      data.set('pdf',bundle?.file??file);
      data.set('title',titleInput.value.trim() || defaultTitle(files));
      data.set('sourceName',fileOrder.nameFor(files[0]));
      if (bundle) {
        data.set('boundFiles',JSON.stringify(bundle.sources));
        data.set('bindingCover','1');
      }
      if(bundle){data.set('converted','1');data.set('pages',JSON.stringify(bundle.pages));data.set('readingQuality',JSON.stringify(bundle.pages.readingQuality));}
      if (!bundle && /\.pdf$/i.test(file.name)) {
        const {pages,error} = await (preflight?.file===file ? preflight.pending : preparePdf(file));
        if (error) throw error;
        data.set('pages',JSON.stringify(pages));
        data.set('readingQuality',JSON.stringify(pages.readingQuality??[]));
      }
      if (!bundle && !/\.pdf$/i.test(file.name)) {
        const {convertDocument}=await import('./document-convert.js?v=95');
        const converted=await convertDocument(file);
        data.set('pdf',converted.file);
        data.set('converted','1');
        if (/\.xlsx$/i.test(file.name)) data.set('convertedWorksheet','1');
        const pages = converted.image ? await extract(converted.file,document.createElement('span')) : converted.pages;
        data.set('pages',JSON.stringify(pages));
        data.set('readingQuality',JSON.stringify(pages.readingQuality??[]));
      }
      const controller=new AbortController();
      const uploadTime=data.get('pdf').size>20_000_000 ? 120_000 : 60_000;
      const deadline=setTimeout(()=>controller.abort(),uploadTime);
      const {id:createdId,createdAt} = await request('/documents',{method:'POST',body:data,signal:controller.signal}).catch(error=>{
        if (controller.signal.aborted) throw new Error('資料の作成結果を確認できませんでした。時間をおいて、保管庫を確認してください。');
        throw error;
      }).finally(()=>clearTimeout(deadline));
      const shared = data.get('visibility')==='shared';
      saveGuide({id:createdId,title:String(data.get('title')).trim(),createdAt,shared});
      try { sessionStorage.setItem('tsuyaku-library-view',JSON.stringify({shared})); } catch {}
      return createdId;
      };
      let outcome;
      if(bundle){const chatId=await registerDocument(bundle.file,0);outcome={chatId,successes:[{file:bundle.file,value:chatId}],errors:[]};}
      else outcome=await processDocumentChat(files,registerDocument,(chatId,file)=>appendChatMaterial(chatId,file,status));
      fileOrder.reset();
      status.textContent = outcome.successes.length+'件を登録しました。'+(outcome.errors.length ? ' 登録できなかった資料：'+outcome.errors.map(item=>item.file.name+'（'+item.error.message+'）').join('、')+'。再度選択してお試しください。' : ' 1つのチャットで質問できます。');
      if(!outcome.chatId) return;
      const createdId = outcome.chatId;
      status.textContent='資料を開いています…';estimate.hidden=true;
      if(!reducedDocumentMotion())await content.animate([{opacity:1},{opacity:0}],{duration:150,easing:'ease-out'}).finished;
      id=createdId;const next=new URL(location.href);next.searchParams.delete('create');next.searchParams.delete('library');next.searchParams.set('id',id);history.replaceState(null,'',next);
      await reader();
      const batchNotice=append($('#content'),'p',(bundle?files.length:outcome.successes.length)+'件の資料を1つのチャットに登録しました。'+(outcome.errors.length?' 登録できなかった資料：'+outcome.errors.map(item=>item.file.name+'（'+item.error.message+'）').join('、')+'。資料追加から再度選択してください。':''),'fine');
      batchNotice.setAttribute('role','status');
    } catch (error) {
      status.textContent = error.message;
    } finally {
      estimate.hidden = true;
      button.removeAttribute('aria-busy');
      fileInput.disabled = titleInput.disabled = false;
      fileOrder.setDisabled(false);
      button.querySelector('span').textContent = '作成する';
      button.disabled = !fileOrder.files().length;
    }
  });
  $('#copy').addEventListener('click',async ()=>{
    try { await navigator.clipboard.writeText($('#guide-url').value); status.textContent = 'URLをコピーしました。'; }
    catch { $('#guide-url').select(); status.textContent = '選択したURLをコピーしてください。'; }
  });
}

async function reader() {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('資料のURLを確認してください。');
  const api = '/documents/' + id;
  let doc;
  try {
    doc = await request(api);
  } catch (error) {
    if (!(error instanceof TypeError) && error.status !== 429 && !(error.status >= 500)) throw error;
    content.replaceChildren();
    const panel = append(content,'section','','panel');
    const message = append(panel,'p','資料を読み込めませんでした。時間をおいて再試行してください。');
    message.setAttribute('role','alert');
    const retry = append(panel,'button','再読み込み');
    retry.type = 'button';
    retry.onclick = () => location.reload();
    return;
  }
  show('#reader');
  installDocumentReadingSettings(content);
  addLanguagePicker($('#pdf-language-picker'));
  document.title = doc.title + '｜資料QA君';
  $('#doc-title').textContent = doc.title;
  if (doc.canRemove) {
    const open=()=>editDocumentTitle({...doc,id},result=>{
      doc.title=result.title;
      for (const selector of ['#doc-title','#pdf-heading','#ask-heading']) $(selector).textContent=doc.title;
      document.title=doc.title+'｜資料QA君';
      documentLibrary().add({id,title:doc.title});
    });
    for (const title of [$('#pdf-heading'),$('#doc-title')]) {
      title.classList.add('document-title-editable');
      title.setAttribute('role','button');
      title.tabIndex=0;
      title.title='資料名を変更';
      title.setAttribute('aria-label','資料名を変更');
      title.onclick=open;
      title.onkeydown=event=>{
        if (['Enter',' '].includes(event.key)) { event.preventDefault(); open(); }
      };
    }
  }
  $('#ask-heading').textContent = doc.title;
  const dialog = $('#pdf-dialog');
  const askDialog=$('#ask-dialog');
  if(window.parent!==window){
    const syncFullscreen=()=>{
      const open=dialog.open||askDialog.open;
      const host=window.frameElement?.closest('dialog.documents-dialog');
      if (host && host.id!=='documents-dialog') host.classList.toggle('document-fullscreen',open);
      else window.parent.postMessage({type:'document-fullscreen',open},location.origin);
    };
    const observer=new MutationObserver(syncFullscreen);
    for(const panel of [dialog,askDialog])observer.observe(panel,{attributes:true,attributeFilter:['open']});
    syncFullscreen();
    window.addEventListener('pagehide',()=>window.parent.postMessage({type:'document-fullscreen',open:false},location.origin));
  }
  const points=$('#points');
  const summaryStatus=$('#summary-status');
  const summaryTranslationStatus=$('#summary-translation-status');
  let summaryReady=doc.summaryReady;
  let summaryCheck;
  let summaryItems=doc.items;
  const sectionTranslations=new Map();
  function translatedSection(section,language) {
    const key=[section,language].join(':');
    if (!sectionTranslations.has(key)) {
      const result=request(api+'/translate',{method:'POST',body:JSON.stringify({section,language})})
        .catch(()=>{sectionTranslations.delete(key);return null;});
      sectionTranslations.set(key,result);
    }
    return sectionTranslations.get(key);
  }
  async function translateSectionLabels(section,labels) {
    const language=selectedLanguage;
    if (!language || language==='ja' || !labels.length) return;
    const translation=await translatedSection(section,language);
    if (language!==selectedLanguage || !translation?.lines || !translation.source) return;
    const bySource=new Map(translation.source.map((value,i)=>[value,translation.lines[i]]));
    let applied=0;
    for (const element of labels) {
      const translated=bySource.get(element.textContent.replace(/\s+/gu,' ').trim());
      if (element.isConnected && translated) {
        element.textContent=translated;
        applied++;
        if (element.classList.contains('pdf-toc-title')) element.parentElement.title=translated;
      }
    }
    return applied===labels.length;
  }
  function prepareSummaryTranslation() {
    if (selectedLanguage && selectedLanguage!=='ja' && summaryItems?.length) {
      void translatedSection('summary',selectedLanguage);
    }
  }
  window.addEventListener('document-language-change',()=>{
    prepareSummaryTranslation();
    renderSummary(summaryItems);
  });
  prepareSummaryTranslation();
  $('#pdf-summary').onclick=()=>{
    points.showModal();
    renderSummary(summaryItems);
    if (summaryReady!==false || summaryCheck) return;
    summaryStatus.hidden=false;
    summaryStatus.textContent='詳しい要約を準備しています…';
    summaryCheck=(async()=>{
      for (let attempt=0;attempt<7 && points.open;attempt++) {
        const latest=await request(api);
        if (latest.summaryReady) {
          summaryItems=latest.items;
          for (const key of sectionTranslations.keys()) if (key.startsWith('summary:')) sectionTranslations.delete(key);
          prepareSummaryTranslation();
          renderSummary(summaryItems);
          summaryReady=true;
          summaryStatus.hidden=true;
          return;
        }
        await new Promise(resolve=>setTimeout(resolve,4000));
      }
      summaryStatus.textContent='準備ができると、次に開いたときに表示されます。';
    })().catch(()=>{
      summaryStatus.textContent='詳しい要約の準備状況を確認できませんでした。';
    }).finally(()=>{summaryCheck=undefined;});
  };
  askDialog.addEventListener('close',()=>{
    if (dialog.open) dialog.close();
    location.replace('?v='+DOCUMENT_RELEASE);
  });
  const sourceType = doc.sourceType ?? 'pdf';
  let opened,originalUrl,officeText,officeRender = 0;
  function getOriginalPdf() {
    return opened ??= (async()=>{
      const blob = await fetch(config.api + api + '/pdf',{headers:await authHeaders()}).then(response=>{
        if (!response.ok) throw Error();
        return response.blob();
      }).catch(()=>{throw Error('PDF取得に失敗しました。');});
      const pdf = await openPdf({data:new Uint8Array(await blob.arrayBuffer())})
        .catch(()=>{throw Error('PDFの解析に失敗しました。');});
      originalUrl = URL.createObjectURL(blob);
      return pdf;
    })().catch(error=>{opened=undefined;throw error;});
  }
  const officeType = ['xlsx','docx'].includes(sourceType);
  const savedReading = readingPosition(id,{opened:Date.now()});
  const previousPage = savedReading.page;
  let selectedPage = Number.isInteger(previousPage) && previousPage>=1 && previousPage<=doc.pageCount ? previousPage : 0;
  const tocButton = $('#pdf-toc-toggle');
  const toc = $('#pdf-toc');
  const tocStage=toc.parentElement;
  const tocWorkspace=askDialog.querySelector('.qa-workspace');
  const stackedToc=matchMedia('(max-width:799px)');
  const placeToc=()=> (stackedToc.matches ? tocWorkspace : tocStage).append(toc);
  placeToc();
  stackedToc.addEventListener('change',placeToc);
  function syncContentsPage() {
    const rows = [...toc.querySelectorAll('.pdf-toc-entry')];
    const start = Math.max(0,...rows.map(row=>Number(row.dataset.page)).filter(page=>page<=selectedPage));
    for (const row of rows) {
      if (Number(row.dataset.page)===start) row.setAttribute('aria-current','page');
      else row.removeAttribute('aria-current');
    }
  }
  function showContents(open) {
    toc.inert = !open;
    toc.setAttribute('aria-hidden',String(!open));
    toc.hidden = false;
    tocButton.setAttribute('aria-expanded',String(open));
  }
  if (sourceType==='pdf') {
    const findToggle = $('#pdf-find-toggle');
    const findPanel = $('#pdf-find');
    const queryInput = $('#pdf-find-query');
    const results = findPanel.querySelector('ul');
    const status = findPanel.querySelector('[role="status"]');
    const matchNavigation=findPanel.querySelector('.pdf-find-navigation');
    const [previousMatch,nextMatch]=matchNavigation.querySelectorAll('button');
    const matchPosition=matchNavigation.querySelector('output');
    let pageText, matchPages=[], matchIndex=-1;
    function goToMatch(index) {
      if (!matchPages.length) return;
      matchIndex=(index+matchPages.length)%matchPages.length;
      matchPosition.textContent=(matchIndex+1)+' / '+matchPages.length;
      void showPdf(matchPages[matchIndex]);
    }
    previousMatch.onclick=()=>goToMatch(matchIndex-1);
    nextMatch.onclick=()=>goToMatch(matchIndex+1);
    function setFindOpen(open) {
      findPanel.hidden=false;
      findPanel.inert=!open;
      findPanel.classList.toggle('is-open',open);
      findToggle.setAttribute('aria-expanded',String(open));
    }
    findToggle.replaceChildren(localIcon('magnifying-glass'));
    findToggle.hidden = false;
    findToggle.onclick = () => {
      const open = findToggle.getAttribute('aria-expanded')!=='true';
      setFindOpen(open);
      if (open) {
        showContents(false);
        queryInput.focus();
      }
    };
    askDialog.addEventListener('click',event=>{
      if (findToggle.getAttribute('aria-expanded')==='true' &&
          !findPanel.contains(event.target) && !findToggle.contains(event.target)) setFindOpen(false);
    });
    dialog.addEventListener('close',()=>setFindOpen(false));
    findPanel.querySelector('form').onsubmit = async event => {
      event.preventDefault();
      const normalize = text=>normalizeSchoolTerms(text.normalize('NFKC').toLowerCase().replace(/\s+/gu,''));
      const query = normalize(queryInput.value);
      if (!query) return;
      const submit = event.submitter;
      submit.disabled = true;
      results.replaceChildren();
      matchPages=[];
      matchIndex=-1;
      matchNavigation.hidden=true;
      status.textContent = '検索しています…';
      try {
        pageText ??= await request(api+'/text');
        for (const [index,text] of pageText.entries()) {
          if (!normalize(text).includes(query)) continue;
          const indexInResults=matchPages.push(index+1)-1;
          const item = append(results,'li','');
          const button = append(item,'button',(index+1)+'ページ');
          button.type = 'button';
          button.onclick = () => {
            goToMatch(indexInResults);
          };
        }
        if (matchPages.length) { matchNavigation.hidden=false; goToMatch(0); }
        status.textContent = results.children.length ? results.children.length+'ページに一致' : '一致するページがありません。';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    };
    let entries = doc.toc ?? [];
    const fileToc=doc.fileToc===true;
    if (fileToc) {
      toc.classList.add('pdf-file-toc');
      toc.setAttribute('aria-label','ファイルごとの目次');
    }
    let loading = false;
    function renderContents() {
      toc.replaceChildren();
      for (const {title,page} of entries) {
        const button = append(toc,'button','','pdf-toc-entry');
        button.title = title;
        button.dataset.page = page;
        if (fileToc) append(button,'span',title,'pdf-toc-title');
        append(button,'span',fileToc?page+'ページ':String(page),'pdf-toc-page');
        if (!fileToc) append(button,'span',title,'pdf-toc-title');
        button.type = 'button';
        button.onclick = () => {
          showContents(false);
          tocButton.focus();
          void showPdf(page);
        };
      }
      syncContentsPage();
      if (!fileToc && tocButton.getAttribute('aria-expanded')==='true') void translateSectionLabels('toc',[...toc.querySelectorAll('.pdf-toc-title')]);
    }
    window.addEventListener('document-language-change',()=>{if (tocButton.getAttribute('aria-expanded')==='true' && entries.length) renderContents();});
    tocButton.replaceChildren(localIcon('list'));
    tocButton.hidden = false;
    tocButton.onclick = async () => {
      const open = tocButton.getAttribute('aria-expanded')!=='true';
      if (open) setFindOpen(false);
      showContents(open);
      if (!open || loading) return;
      if (entries.length) {
        renderContents();
        return;
      }
      loading = true;
      toc.replaceChildren();
      const status = append(toc,'p','本文から目次を作っています…');
      status.setAttribute('role','status');
      try {
        entries = await request(api+'/toc',{method:'POST'});
        renderContents();
      } catch {
        status.textContent = '目次生成に失敗しました。「目次」を開き直して再試行できます。';
      } finally {
        loading = false;
      }
    };
    document.addEventListener('pointerdown',event=>{
      if (tocButton.getAttribute('aria-expanded')==='true' &&
          !toc.contains(event.target) && !tocButton.contains(event.target) && !event.target.closest('.pdf-navigation')) showContents(false);
    });
    dialog.addEventListener('close',()=>showContents(false));
  }
  let pageViews;
  const pageList = $('#pdf-pages');
  const visiblePages = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      visiblePages.unobserve(entry.target);
      void renderPage(entry.target);
    }
  }, {root:$('#pdf-scroll'),rootMargin:'500px 0px'});
  const visibleCitationMarks = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('pdf-citation-visible');
      visibleCitationMarks.unobserve(entry.target);
    }
  }, {root:$('#pdf-scroll')});
  function removeCitationMarks(container) {
    for (const mark of container.querySelectorAll('.pdf-citation-mark')) {
      visibleCitationMarks.unobserve(mark);
      mark.remove();
    }
  }
  let citation;
  const scanLayouts=new Map(),canonicalLayouts=new Map();
  async function canonicalCitationRuns(page,items=[]){
    const number=page.pageNumber;
    if(!canonicalLayouts.has(number))canonicalLayouts.set(number,(async()=>{
      const {createPdfOcr}=await import('./document-ocr.js?v=120');
      const reader=await createPdfOcr((await pdfLibrary()).OPS);
      try{return await (reader.readCanonicalLayout?.(page,items)??reader.readLayout(page,items));}
      finally{await reader.close();}
    })().catch(error=>{canonicalLayouts.delete(number);throw error;}));
    const runs=await canonicalLayouts.get(number);if(!runs.length)canonicalLayouts.delete(number);return runs;
  }
  async function pageTextRuns(page) {
    const {items}=await readPdfPageText(page);
    content.dataset.pdfTextTimings=JSON.stringify(Object.fromEntries(['extraction','reuse'].map(stage=>[
      stage,performance.getEntriesByName('document-qa:pdf-text-'+stage).map(entry=>Math.round(entry.duration*100)/100),
    ])));
    const number=page.pageNumber;
    const {requiresOcr,pageNumberOnly}=pdfPageTextStatus(layoutPdfText(items),number);
    if (!requiresOcr) return items;
    if (!scanLayouts.has(number)) {
      scanLayouts.set(number,(async()=>{
        try{const loader=await getVisionTranslation();const recognized=await loader.recognize(number);const {visionCitationRuns}=await import('./document-citation-layout.js');const shared=visionCitationRuns(recognized,page.getViewport({scale:1}));if(shared?.length){content.dataset.citationLayoutSource='shared-vision';return shared;}}catch{}
        content.dataset.citationLayoutSource='canonical-fallback';
        return canonicalCitationRuns(page,pageNumberOnly ? items : []);
      })().catch(()=>{scanLayouts.delete(number);return [];}));
    }
    const runs=await scanLayouts.get(number);
    return runs.length ? runs : items;
  }
  async function highlightCitation(slot,page,viewport,{scroll=true,defer=false}={}) {
    const selected = citation;
    if (!selected || selected.page!==Number(slot.dataset.page)) return;
    const citationKey=JSON.stringify([selected.page,selected.quotes??selected.quote]);if(slot.dataset.citationKey===citationKey&&slot.querySelector('.pdf-citation-mark'))return;
    let items = await pageTextRuns(page);
    const scan = items.some(item=>item.ocr);
    const normalize = text=>text.normalize('NFKC').replace(scan ? /[\s、。]+/gu : /\s+/gu,'');
    if (citation!==selected) return;
    let runs = items.filter(item=>item.str).map(item=>({item,text:normalize(item.str)}));
    let text = runs.map(run=>run.text).join('');
    let ranges=citationRanges(text,selected.quotes??selected.quote,normalize);
    if(scan&&!ranges.length){
      try{const recovered=await canonicalCitationRuns(page);const candidate=recovered.filter(item=>item.str).map(item=>({item,text:normalize(item.str)})),matched=citationRanges(candidate.map(run=>run.text).join(''),selected.quotes??selected.quote,normalize);if(matched.length){runs=candidate;ranges=matched;content.dataset.citationLayoutSource='canonical-fallback';}}catch{}
      if(citation!==selected)return;
    }
    if (scan && !ranges.length) console.warn('Document QA: citation did not match OCR lines for page',selected.page);
    removeCitationMarks(slot);
    slot.classList.toggle('pdf-citation-page',ranges.length===0);
    if (!ranges.length) return;
    slot.dataset.citationKey=citationKey;
    let offset = 0;
    let firstMark;
    for (const run of runs) {
      const end = offset+run.text.length;
      if (ranges.some(range=>end>range.start && offset<range.end)) {
        const {item} = run;
        const [x,y] = viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
        const mark = append(slot,'span','','pdf-citation-mark pdf-citation-visible'+(defer?' pdf-citation-pending':''));
        mark.setAttribute('role','mark');
        mark.setAttribute('aria-label','参照箇所：'+item.str);
        firstMark ??= mark;
        const [left,top,width,height]=item.ocrBox ?? [x/viewport.width,
          (y-item.height*viewport.scale)/viewport.height,item.width*viewport.scale/viewport.width,
          item.height*viewport.scale/viewport.height];
        mark.style.left=left*100+'%';
        mark.style.top=top*100+'%';
        mark.style.width=width*100+'%';
        mark.style.height=height*100+'%';
        visibleCitationMarks.observe(mark);
      }
      offset = end;
    }
    if (scroll && firstMark && dialog.open && selectedPage===selected.page) {
      preview.scrollTo({top:preview.scrollTop + firstMark.getBoundingClientRect().top - preview.getBoundingClientRect().top - preview.clientHeight*.25,behavior:scrollBehavior()});
    }
  }
  const imageFrames=new WeakMap();
  async function themeLegacyImageMargins(page,canvas){
    if(doc.convertedWorksheet)return;
    if(!imageFrames.has(page))imageFrames.set(page,(async()=>{
      if(!await isLegacyImagePage(page,(await pdfLibrary()).OPS))return null;
      const sample=document.createElement('canvas'),scale=Math.min(1,560/Math.max(canvas.width,canvas.height));sample.width=Math.max(1,Math.round(canvas.width*scale));sample.height=Math.max(1,Math.round(canvas.height*scale));const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,sample.width,sample.height);return imageContentFrame(ctx.getImageData(0,0,sample.width,sample.height));
    })().catch(()=>null));
    paintImageFrame(canvas,await imageFrames.get(page),getComputedStyle(document.body).backgroundColor);
  }
  let pendingCitationPage=0,pageNavigation=0;
  const pageRenderTasks=new WeakMap();
  function renderPage(slot){
    if(slot.querySelector('.pdf-original-canvas'))return Promise.resolve();
    if(!pageRenderTasks.has(slot))pageRenderTasks.set(slot,renderPageOnce(slot).finally(()=>pageRenderTasks.delete(slot)));
    return pageRenderTasks.get(slot);
  }
  async function renderPageOnce(slot) {
    try {
      const page = await (await opened).getPage(Number(slot.dataset.page));
      const scale = Math.min(3, Math.max(1, preview.clientWidth * devicePixelRatio / page.getViewport({scale:1}).width));
      const viewport = page.getViewport({scale});
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({canvas,viewport}).promise;
      await themeLegacyImageMargins(page,canvas);
      canvas.className='pdf-original-canvas';
      slot.prepend(canvas);
      if (doc.bindingCover && Number(slot.dataset.page)===1) {
        const annotations=await page.getAnnotations();
        for (const [index,entry] of (doc.toc??[]).entries()) {
          if (!annotations[index]?.rect) continue;
          const [x1,y1,x2,y2]=viewport.convertToViewportRectangle(annotations[index].rect);
          const link=append(slot,'button','','pdf-bound-cover-link');
          link.type='button';
          link.setAttribute('aria-label',entry.title+'、'+entry.page+'ページへ');
          link.style.left=Math.min(x1,x2)/viewport.width*100+'%';
          link.style.top=Math.min(y1,y2)/viewport.height*100+'%';
          link.style.width=Math.abs(x2-x1)/viewport.width*100+'%';
          link.style.height=Math.abs(y2-y1)/viewport.height*100+'%';
          link.onclick=()=>void showPdf(entry.page);
        }
      }
      if(pendingCitationPage!==Number(slot.dataset.page))void highlightCitation(slot,page,viewport).catch(()=>{});
    } catch {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'PDF描画に失敗しました。このページを再読み込み';
      retry.onclick = () => {
        retry.remove();
        void renderPage(slot);
      };
      slot.prepend(retry);
    }
  }
  const pagePicker = $('#pdf-page');
  for (let page=1;page<=doc.pageCount;page++) pagePicker.add(new Option(page+' / '+doc.pageCount,page));
  pagePicker.onchange = ()=>void showPdf(Number(pagePicker.value));
  $('#pdf-prev').onclick = ()=>void showPdf(selectedPage-1);
  $('#pdf-next').onclick = ()=>void showPdf(selectedPage+1);
  const preview = $('#pdf-scroll');
  const translationMode=$('#pdf-language');
  const translationToggle=document.getElementById("pdf-language-toggle");
  const translatedPage=$('#pdf-translation');
  const pageTranslations=new Map();
  const readyEnglishPages=new Set();
  const englishProgress=$('#pdf-english-progress');
  let translationRevision=0;
  let prefetching=false;
  let foregroundTranslation=0;
  const englishFailures=new Map();
  const prefetchFailures=new Map();
  let translationAccessError;
  function renderEnglishProgress() {
    const state=JSON.parse(content.dataset.translationState||'{}');
    englishProgress.hidden=translationMode.value!=='en'||(state.state==='failed'&&state.language==='en');
    if (englishProgress.hidden) return;
    englishProgress.replaceChildren();
    const ready=readyEnglishPages.size;
    englishProgress.append('English · '+ready+' / '+(doc.pageCount-Number(doc.bindingCover===true)));
    if (translationAccessError || [...englishFailures].some(([page,count])=>count>=2 && !readyEnglishPages.has(page))) {
      const retry=append(englishProgress,'button','Retry incomplete pages');
      retry.onclick=()=>{
        translationAccessError=undefined;
        for(const key of pageTranslations.keys())if(key.endsWith(':en')&&englishFailures.has(Number(key.split(':')[0])))pageTranslations.delete(key);
        englishFailures.clear();
        renderEnglishProgress();
        void prefetchTranslations();
      };
    }
  }
  const diagramTextLayers=new WeakMap();
  async function diagramTextRuns(page,items) {
    if (!items.some(item=>item.str?.trim()) || items.some(item=>item.ocr)) return [];
    if (!diagramTextLayers.has(page)) diagramTextLayers.set(page,(async()=>{
      const {OPS}=await pdfLibrary();
      const {fnArray,argsArray}=await page.getOperatorList();
      if (!fnArray.some((op,index)=>op===OPS.paintImageXObject &&
          argsArray[index]?.[1]>=300 && argsArray[index]?.[2]>=150)) return [];
      const {createPdfOcr}=await import('./document-ocr.js?v=120');
      const reader=await createPdfOcr(OPS);
      try {
        const runs=await reader.readLayout(page,items,{diagram:true});
        return runs.filter(run=>/[\p{L}\p{N}]{2}/u.test(run.str.replace(/\s/gu,''))).slice(0,80);
      } finally { await reader.close(); }
    })().catch(()=>[]));
    return diagramTextLayers.get(page);
  }
  const pdfTranslationSources=new Map();
  function pdfTranslationSource(number,compact=false) {
    const key=number+":"+compact;
    if (!pdfTranslationSources.has(key)) {
      pdfTranslationSources.set(key,(async()=>{
        const page=await (await getOriginalPdf()).getPage(number);
        const items=await pageTextRuns(page);
        const lines=[];
        let last;
        for (const item of items) {
          if (!item.str?.trim()) continue;
          const [, , , ,x,y]=item.transform;
          const gap=last ? x-last.transform[4]-last.width : 0;
          if (item.ocr || !last || Math.abs(y-last.transform[5])>Math.max(1,item.height*.2) ||
              gap>item.height*(compact ? .4 : 1) || x<last.transform[4]) lines.push(item.str);
          else lines[lines.length-1]+=(gap>item.height*.22?' ':'')+item.str;
          last=item;
        }
        if(!lines.length){pdfTranslationSources.delete(key);return undefined;}
        return {layout:lines.join('\n'),diagram:(await diagramTextRuns(page,items)).map(item=>item.str).join('\n')};
      })().catch(()=>{pdfTranslationSources.delete(key);return undefined;}));
    }
    return pdfTranslationSources.get(key);
  }
  function setTranslationState(state,page,language){
    content.dataset.translationState=JSON.stringify({state,page,language});
    renderEnglishProgress();
    if(['ready','original','unchanged'].includes(state)){
      visibleTranslationFailed=false;
      delete content.dataset.translationPlacement;
      const status=$('#pdf-status');
      if(status.dataset.translationError){status.replaceChildren();delete status.dataset.translationError;}
    }
  }
  const translationTrace=[];
  function recordTranslationTrace(page,language,priority,event) {
    translationTrace.push({page,language,priority,event});
    if (translationTrace.length>64) translationTrace.shift();
    content.dataset.translationTrace=JSON.stringify(translationTrace);
  }
  let visionTranslation;
  const translationPartials=new Map(),translationObservers=new Map(),visionSourceCanvases=new Map();
  async function getVisionTranslation(){
    if(!visionTranslation){const {createDocumentVisionTranslation}=await import('./document-vision-translation.js');visionTranslation=createDocumentVisionTranslation({request,documentPath:api,getPdf:getOriginalPdf,requiresOcr:(items,number)=>pdfPageTextStatus(layoutPdfText(items),number).requiresOcr,valid:()=>askDialog.open||dialog.open,onProgress:(number,language,result)=>{const key=number+':'+language;translationPartials.set(key,result);translationObservers.get(key)?.(result);}});}
    return visionTranslation;
  }
  async function loadVisionTranslation(page,language,force=false){
    return (await getVisionTranslation())(page,language,force);
  }
  function loadPageTranslation(page,language,retry=false,priority='visible') {
    const key=page+':'+language;
    if (retry) {pageTranslations.delete(key);translationAccessError=undefined;}
    if(!pageTranslations.has(key)&&translationAccessError)return Promise.reject(translationAccessError);
    if (!pageTranslations.has(key)) {
      recordTranslationTrace(page,language,priority,'start');
      let nativeTranslation=false;
      pageTranslations.set(key,(async()=>{
        if(sourceType==='pdf'){const vision=await loadVisionTranslation(page,language);if(vision)return vision;}
        nativeTranslation=sourceType==='pdf';
        const layoutText=sourceType==='pdf' ? await pdfTranslationSource(page,retry) : undefined;
        const translate=(layout,diagramText)=>resumeTranslation(()=>request(api+'/translate',{
          method:'POST',
          signal:AbortSignal.timeout(60_000),
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({page,language,layoutText:layout,diagramText}),
        }),{valid:()=>askDialog.open||dialog.open,onResume:()=>{
          recordTranslationTrace(page,language,priority,'resume');
          if(language===translationMode.value && page===Number(pagePicker.value)) $('#pdf-translation-progress').textContent='未完了の部分から翻訳を続けています…';
        }});
        if (layoutText) {
          try { return await translate(layoutText.layout,layoutText.diagram); }
          catch(error) { if(transientTranslationError(error)||translationAccessFailure(error))throw error;return translate(); }
        }
        return translate();
      })()
        .catch(async error=>{if(nativeTranslation&&error.name!=='AbortError'&&!translationAccessFailure(error)&&(askDialog.open||dialog.open)){const recovered=await loadVisionTranslation(page,language,true);if(recovered)return recovered;}throw error;})
        .then(async result=>{
          if(nativeTranslation&&!result.visionLayout){const {unchangedTranslationNeedsVision,incompleteNativeTranslation}=await import('./document-vision-translation.js');const nativeItems=(await readPdfPageText(await(await getOriginalPdf()).getPage(page))).items;if(unchangedTranslationNeedsVision(result,language)||incompleteNativeTranslation(result,nativeItems)){const recovered=await loadVisionTranslation(page,language,true);if(recovered)result=recovered;}}
          if (language==='en') {
            readyEnglishPages.add(page);
            englishFailures.delete(page);
            renderEnglishProgress();
          }
          return result;
        })
        .catch(error=>{if(translationAccessFailure(error))translationAccessError=error;else pageTranslations.delete(key);throw error;})
        .finally(()=>recordTranslationTrace(page,language,priority,'finish')));
    }
    return pageTranslations.get(key);
  }
  async function prefetchTranslations() {
    if (translationAccessError || prefetching || foregroundTranslation || document.hidden || navigator.onLine===false) return;
    if(!askDialog.open&&!dialog.open)return;
    const next=nextDocumentTranslation({count:doc.pageCount,current:Number(pagePicker.value)||1,first:doc.bindingCover?2:1,language:selectedLanguage,pending:pageTranslations,failures:prefetchFailures,englishFailures});
    if (!next) return;
    prefetching=true;
    let delay=400;
    try { await loadPageTranslation(next.page,next.language,false,'prefetch'); }
    catch {
      if (next.language==='en') englishFailures.set(next.page,(englishFailures.get(next.page)??0)+1);
      else prefetchFailures.set(next.page+':'+next.language,(prefetchFailures.get(next.page+':'+next.language)??0)+1);
      renderEnglishProgress();
      delay=1500;
    }
    finally { prefetching=false; }
    setTimeout(prefetchTranslations,delay);
  }
  function syncTranslationOptions() {
    const language=documentLanguages.find(option=>option.code===selectedLanguage);
    translationMode.replaceChildren(new Option('原文',''));
    if(language && language.code!=='ja') translationMode.add(new Option(language.labelNative,language.code));
    if(language && !['ja','ja-easy','en'].includes(language.code)) translationMode.add(new Option('English','en'));
    translationToggle.hidden=!language || language.code==='ja';
    translationToggle.replaceChildren();
    for (const option of translationMode.options) {
      const button=append(translationToggle,'button',option.textContent);
      button.type='button';
      button.dataset.language=option.value;
      button.onclick=()=>{
        translationMode.value=option.value;
        readingPosition(id,{translationMode:option.value});
        void updatePageTranslation();
      };
    }
    const preferredMode=language && language.code!=='ja' ? language.code : '';
    // The selected reading language controls reopening; a stale original-mode choice must not override it.
    translationMode.value=preferredMode;
    readingPosition(id,{translationMode:preferredMode,language:selectedLanguage});
    for (const button of translationToggle.children) button.setAttribute("aria-pressed", String(button.dataset.language===translationMode.value));
    renderEnglishProgress();
    if (dialog.open) void updatePageTranslation();
  }
  function pageViewportPosition(scroller, surface) {
    if (!surface?.clientHeight || !surface.clientWidth) return null;
    const page=surface.getBoundingClientRect();
    const view=scroller.getBoundingClientRect();
    return {x:(view.left-page.left)/page.width,y:(view.top-page.top)/page.height};
  }
  function restorePageViewport(scroller,surface,position) {
    if (!surface || !position) return;
    const page=surface.getBoundingClientRect();
    const view=scroller.getBoundingClientRect();
    scroller.scrollLeft+=page.left-view.left+page.width*position.x;
    scroller.scrollTop+=page.top-view.top+page.height*position.y;
  }
  let visibleTranslationFailed=false;
  async function updatePageTranslation(retry=false,realigned=false) {
    visibleTranslationFailed=false;
    const revision=++translationRevision;
    const language=translationMode.value;
    for (const button of translationToggle.children) button.setAttribute("aria-pressed",String(button.dataset.language===language));
    renderEnglishProgress();
    const page=Number(pagePicker.value)||1;
    const pageSelector='[data-page="'+page+'"]';
    const original=pageList.querySelector(pageSelector);
    const inline=sourceType==='pdf';
    for (const frame of pageList.querySelectorAll('.pdf-inline-translation')) {
      frame.hidden=frame.dataset.language!==language;

    }
    if (inline && !retry && citation?.page!==page &&
        original?.querySelector('.pdf-inline-translation:not([hidden]):not([data-partial="true"])')) {
      translatedPage.hidden=true;
      translatedPage.dataset.translationReuse='cache';
      setTranslationState('ready',page,language);
      $('#pdf-translation-progress').hidden=true;
      return;
    }
    const previous=translatedPage.querySelector('.pdf-translation-layout'+pageSelector);
    const position=pageViewportPosition(translatedPage,previous);
    translatedPage.hidden=true;
    delete translatedPage.dataset.translationReuse;
    translatedPage.lang=language==='ja-easy'?'ja':language;
    if (!language || (doc.bindingCover && page===1)) {
      setTranslationState('original',page,language);
      $('#pdf-translation-progress').hidden=true;
      restorePageViewport(preview,original,position);
      return;
    }
    const viewportPosition=position ?? pageViewportPosition(preview,original);
    const pending=$('#pdf-translation-progress');
    setTranslationState('preparing',page,language);
    pending.textContent='翻訳しています…';
    pending.hidden=false;
    foregroundTranslation++;
    const progressKey=page+':'+language;let progressPaint=Promise.resolve(),latestPartial,paintPending=false;
    const progressObserver=result=>{
      latestPartial=result;if(paintPending)return;paintPending=true;
      progressPaint=progressPaint.then(async()=>{while(latestPartial&&revision===translationRevision){const next=latestPartial;latestPartial=null;await renderTranslationOnPdf(next,page,revision,language);if(revision===translationRevision){pending.textContent='翻訳しています… '+next.completed+' / '+next.total;recordTranslationTrace(page,language,'visible','partial');}}}).catch(()=>{}).finally(()=>{paintPending=false;});
    };
    translationObservers.set(progressKey,progressObserver);
    if(translationPartials.has(progressKey))progressObserver(translationPartials.get(progressKey));
    try {
      const priority=citation?.page===page ? 'citation' : 'visible';
      const load=()=>loadPageTranslation(page,language,retry,priority);
      const result=await load();
      await progressPaint;
      if(revision===translationRevision) {
        if (result.reuse) translatedPage.dataset.translationReuse=result.reuse;
        if (['cache','in-flight','generated'].includes(result.reuse)) recordDocumentQaMetric(id,doc.title,{translation:result.reuse});
        if (sourceType==='pdf') {
          const sameText=text=>text.normalize('NFC').replace(/\s+/gu,' ').trim();
          if (Array.isArray(result.source) && result.source.length && result.source.length===result.lines?.length
              && result.source.every((line,index)=>sameText(line)===sameText(result.lines[index]))) {
            translatedPage.hidden=true;
            setTranslationState('unchanged',page,language);
            restorePageViewport(preview,original,viewportPosition);
            return;
          }
          if (!await renderTranslationOnPdf(result,page,revision,language) && revision===translationRevision) {
            if(!result.visionLayout){try{const recovered=await loadVisionTranslation(page,language,true);if(recovered&&revision===translationRevision&&await renderTranslationOnPdf(recovered,page,revision,language)){pageTranslations.set(page+':'+language,Promise.resolve(recovered));setTranslationState('ready',page,language);return;}}catch(error){recordTranslationTrace(page,language,priority,'vision-recovery-failed');}}
            if(!realigned){pdfTranslationSources.delete(page+':false');pdfTranslationSources.delete(page+':true');scanLayouts.delete(page);recordTranslationTrace(page,language,priority,'realign');await updatePageTranslation(true,true);return;}
            setTranslationState('failed',page,language);
            const status=$('#pdf-status');
            status.dataset.translationError='placement';
            status.replaceChildren(document.createTextNode('訳文を資料上に配置できませんでした。'));
            const retryButton=append(status,'button','配置を再確認');
            retryButton.onclick=()=>{status.replaceChildren();void updatePageTranslation(true);};
            translatedPage.hidden=true;
          }else if(revision===translationRevision)setTranslationState('ready',page,language);
        } else {
          setTranslationState('ready',page,language);
          translatedPage.hidden=false;
          renderTranslatedPage(result,page);
        }

      }
    } catch(error) {
      if(revision!==translationRevision) return;
      translatedPage.hidden=false;
      visibleTranslationFailed=true;
      setTranslationState('failed',page,language);
      translatedPage.textContent=error.message+' ';
      append(translatedPage,'button','再試行').onclick=()=>void updatePageTranslation(true);
      append(translatedPage,'button','原文').onclick=()=>{
        translationMode.value='';
        void updatePageTranslation();
      };
    } finally {
      if(translationObservers.get(progressKey)===progressObserver)translationObservers.delete(progressKey);
      if(revision===translationRevision) pending.hidden=true;
      foregroundTranslation--;
      void prefetchTranslations();
    }
  }
  function installInlineTranslation(slot,frame,language) {
    const previous=slot.querySelector('.pdf-inline-translation');
    if(previous){slot.readingLayoutObserver?.unobserve(previous);previous.remove();}
    frame.dataset.language=language;
    slot.append(frame);
    const cached=[...pageList.querySelectorAll('.pdf-inline-translation')];
    if (cached.length>8) {
      const farthest=cached.filter(item=>item!==frame).sort((a,b)=>
        Math.abs(Number(b.parentElement.dataset.page)-selectedPage)-
        Math.abs(Number(a.parentElement.dataset.page)-selectedPage))[0];
      if(farthest){farthest.parentElement?.readingLayoutObserver?.unobserve(farthest);farthest.remove();}
    }
  }
  async function renderTranslationOnPdf(result,number,revision,language) {
    const fail=stage=>{content.dataset.translationPlacement=JSON.stringify({page:number,language,stage,sourceLines:result.source?.length??0});return false;};
    try {
      const pdf=await getOriginalPdf();
      const page=await pdf.getPage(number);
      const viewport=page.getViewport({scale:1});
      if(result.visionLayout){
        const frame=document.createElement('div');frame.className='pdf-page-view pdf-translation-layout pdf-inline-translation';frame.lang=language;frame.dataset.page=number;
        const canvas=append(frame,'canvas','');if(!visionSourceCanvases.has(number)){visionSourceCanvases.set(number,(async()=>{const base=document.createElement('canvas'),renderViewport=page.getViewport({scale:Math.min(3,1800/Math.max(viewport.width,viewport.height))});base.width=Math.ceil(renderViewport.width);base.height=Math.ceil(renderViewport.height);await page.render({canvas:base,viewport:renderViewport}).promise;await themeLegacyImageMargins(page,base);return base;})().catch(error=>{visionSourceCanvases.delete(number);throw error;}));while(visionSourceCanvases.size>3)visionSourceCanvases.delete(visionSourceCanvases.keys().next().value);}const base=await visionSourceCanvases.get(number);canvas.width=base.width;canvas.height=base.height;canvas.getContext('2d').drawImage(base,0,0);
        const quote=citation?.page===number?pdfComparableText(citation.quote):'',text=result.source.map(pdfComparableText).join(''),ranges=quote?citationRanges(text,citation.quotes??citation.quote,pdfComparableText):[];let offset=0;
        const {separateVisionParagraphs,expandVisionTableCells}=await import('./document-vision-translation.js');
        const blocks=separateVisionParagraphs(expandVisionTableCells(result.visionLayout,canvas)).map((block,index)=>{const start=offset;offset+=pdfComparableText(block.text).length;return {x:block.box.x*viewport.width,top:block.box.y*viewport.height,width:block.box.width*viewport.width,sourceWidth:block.box.width*viewport.width,sourceHeight:block.box.height*viewport.height,boxHeight:block.box.height*viewport.height,maskBox:block.originalBox,maximumFont:block.maximumFont,size:16,line:result.lines[index],marked:ranges.some(r=>offset>r.start&&start<r.end)};});
        const {installScanReadingLayout}=await import('./document-scan-reading-layout.js');await installScanReadingLayout(frame,blocks,canvas,viewport.width,{group:false});
        if(revision!==translationRevision||language!==translationMode.value)return false;const slot=pageList.querySelector('[data-page="'+number+'"]');if(!slot)return false;frame.dataset.recognition='google-cloud-vision';frame.dataset.partial=String(Boolean(result.partial));installInlineTranslation(slot,frame,language);return true;
      }
      const nativeItems=await pageTextRuns(page);
      let items=result.includesDiagram ? [...nativeItems,...await diagramTextRuns(page,nativeItems)] : nativeItems;
      const aligned=alignPdfTranslation(result,items,{quote:citation?.page===number?citation.quote:undefined});
      if(aligned?.untranslatedIndices?.some(index=>/[\p{L}\p{N}]/u.test(aligned.source[index]??'')))return fail('untranslated-source');
      if(aligned){result=aligned;items=aligned.items??items;}
      if (revision!==translationRevision) return;
      const normalize=pdfComparableText;
      let offset=0;
      const runs=items.filter(item=>item.str?.trim()).map(item=>{
        const start=offset;
        offset+=normalize(item.str).length;
        return {item,start,end:offset};
      });
      const pageText=runs.map(({item})=>normalize(item.str)).join('');
      const point=item=>{
        if (!item.ocrBox) return viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
        const [left,top,,height]=item.ocrBox;
        return [left*viewport.width,(top+height)*viewport.height];
      };
      const blocks=[];
      let unsupportedGeometry=false;
      const measuringCanvas=document.createElement('canvas');
      const context=measuringCanvas.getContext('2d');
      const unit=viewport.width/100;
      const ranges=citation?.page===number ? result.scanAlignment?.citationRanges??citationRanges(pageText,citation.quotes??citation.quote,normalize) : [];
      let from=0;
      for (const [index,original] of result.source.entries()) {
        const needle=normalize(original);
        if (!needle) continue;
        const start=pageText.indexOf(needle,from);
        if (start!==from) return fail('source-order');
        from=start+needle.length;
        const matched=runs.filter(run=>run.end>start && run.start<from);
        if (matched[0]?.start!==start || matched.at(-1)?.end!==from) return fail('source-boundary');
        if(result.untranslatedIndices?.includes(index))continue;
        const first=matched[0].item;
        if (first.verticalLayout && matched.length===1) {
          const [left,top,width,height]=first.ocrBox;
          const boxWidth=width*viewport.width,boxHeight=height*viewport.height;
          const line=result.lines[index].trim();
          context.font=boxWidth+'px sans-serif';
          const measured=Math.max(1,context.measureText(line).width);
          const size=Math.min(boxWidth*.85,boxHeight/measured*boxWidth*.95);
          blocks.push({x:left*viewport.width,top:top*viewport.height,boxHeight,width:boxWidth,size,line,
            vertical:true,marked:ranges.some(range=>from>range.start && start<range.end)});
          continue;
        }
        if (result.includesDiagram && first.ocrBox && matched.length===1) {
          const [left,top,width,height]=first.ocrBox;
          const boxWidth=width*viewport.width;
          const boxHeight=height*viewport.height;
          const line=result.lines[index].trim().replace(/\s+/gu,' ');
          context.font=boxHeight+'px sans-serif';
          const measured=Math.max(1,context.measureText(line).width);
          const size=Math.min(boxHeight*.73,boxWidth/measured*boxHeight*.96);
          blocks.push({x:left*viewport.width,top:top*viewport.height,boxHeight,width:boxWidth,size,line,
            diagramText:true,
            marked:ranges.some(range=>from>range.start && start<range.end)});
          continue;
        }
        const [x,y]=point(first);
        const height=Math.max(...matched.map(({item})=>item.height||Math.hypot(item.transform[2],item.transform[3])));
        if (!height || matched.some(({item})=>Math.abs(point(item)[1]-y)>height*.25 || Math.abs(item.transform[1])>1e-3 || Math.abs(item.transform[2])>1e-3)){unsupportedGeometry=true;continue;}
        const width=Math.max(...matched.map(({item})=>point(item)[0]+item.width))-x;
        if (!(width>0)){unsupportedGeometry=true;continue;}
        const nextX=runs.filter(({item})=>Math.abs(point(item)[1]-y)<height*.5)
          .map(({item})=>point(item)[0])
          .filter(value=>value>=x+width-.1);
        const available=Math.max(width,Math.min(viewport.width-8,...nextX)-x-2);
        context.font=height+'px sans-serif';
        let line=result.lines[index].trim();
        let measured=Math.max(1,context.measureText(line).width);
        const top=y-height*1.08;
        const nextTop=Math.min(viewport.height,...runs.flatMap(({item})=>{
          const [nextLeft,nextBaseline]=point(item);
          const nextLineTop=nextBaseline-item.height*1.08;
          if (nextBaseline<=y+height*.5 || nextLineTop<=top || nextLeft>=x+available || nextLeft+item.width<=x) return [];
          return [nextLineTop];
        }));
        const availableHeight=nextTop-top;
        let boxHeight=Math.min(height*1.35,availableHeight);
        if (measured>available && availableHeight>=height*1.75) {
          let bestWrap;
          for (const match of line.matchAll(/\s+/gu)) {
            const parts=[line.slice(0,match.index),line.slice(match.index+match[0].length)];
            if (!parts.every(Boolean)) continue;
            const width=Math.max(...parts.map(part=>context.measureText(part).width));
            if (!bestWrap || width<bestWrap.width) bestWrap={parts,width};
          }
          if (bestWrap) {
            const {parts,width:wrappedWidth}=bestWrap;
            const wrappedSize=Math.min(height,available/wrappedWidth*height,availableHeight/2.2);
            if (wrappedSize>available/measured*height*1.15) {
              line=parts.join('\n');
              measured=wrappedWidth;
              boxHeight=Math.max(boxHeight,wrappedSize*2.2);
            }
          }
        }
        const size=Math.min(height,available/measured*height,line.includes('\n') ? boxHeight/2.2 : boxHeight);
        if (!(size>0)){unsupportedGeometry=true;continue;}
        blocks.push({x,top,boxHeight,width:Math.max(width,measured*size/height),size,line,
          sourceWidth:width,sourceHeight:height*1.26,
          marked:ranges.some(range=>from>range.start && start<range.end)});
      }
      if (!blocks.length || unsupportedGeometry || from!==pageText.length) return fail(!blocks.length||unsupportedGeometry?'unsupported-geometry':'source-coverage');
      const frame=document.createElement('div');
      frame.className='pdf-page-view pdf-translation-layout pdf-inline-translation';
      frame.lang=translatedPage.lang;
      frame.dataset.page=number;

      if (citation?.page===number && !ranges.length) frame.classList.add('pdf-citation-page');
      const canvas=append(frame,'canvas','');
      const renderViewport=page.getViewport({scale:Math.min(3,devicePixelRatio||1)});
      canvas.width=Math.ceil(renderViewport.width);
      canvas.height=Math.ceil(renderViewport.height);
      await page.render({canvas,viewport:renderViewport}).promise;
      await themeLegacyImageMargins(page,canvas);
      if (revision!==translationRevision) return;
      if(items.length&&items.every(item=>item.ocr)){
        const {installScanReadingLayout}=await import('./document-scan-reading-layout.js');
        await installScanReadingLayout(frame,blocks,canvas,viewport.width);
        if(revision!==translationRevision || language!==translationMode.value)return false;
        const slot=pageList.querySelector('[data-page="'+number+'"]');if(!slot)return false;
        installInlineTranslation(slot,frame,language);
        content.dataset.translationPlacement=JSON.stringify({page:number,language,stage:'ready',renderer:'photo-overlay',blocks:blocks.length});return true;
      }
      const rendered=canvas.getContext('2d');
      const scale=renderViewport.scale;
      for (const {x,top,boxHeight,width,size,line,marked,vertical,diagramText,sourceWidth,sourceHeight} of blocks) {
        let displayWidth=width;
        if (rendered && sourceWidth && width>sourceWidth+2) {
          const left=Math.max(0,Math.ceil((x+sourceWidth+1)*scale));
          const right=Math.min(canvas.width,Math.floor((x+width)*scale));
          const upper=Math.max(0,Math.floor(top*scale));
          const lower=Math.min(canvas.height,Math.ceil((top+boxHeight)*scale));
          const rows=lower-upper;
          if (right>left && rows>=4) {
            const columns=right-left;
            const pixels=rendered.getImageData(left,upper,columns,rows).data;
            for (let column=0;column<columns;column++) {
              let dark=0;
              for (let row=0;row<rows;row++) {
                const offset=(row*columns+column)*4;
                if (pixels[offset]+pixels[offset+1]+pixels[offset+2]<420) dark++;
              }
              if (dark>=rows*.85) {
                displayWidth=Math.max(sourceWidth,(left+column-1)/scale-x);
                break;
              }
            }
          }
        }
        const block=append(frame,'span',line,'pdf-layout-line'+(marked?' pdf-translated-citation':''));
        if (size/viewport.width*(fitWidth || preview.clientWidth)*zoom<12) {
          block.classList.add('pdf-readable-line');
          block.setAttribute('role','button');
          block.setAttribute('aria-label',line);
          block.dataset.fullTranslation=line;
          block.tabIndex=0;
          const read=()=>{
            $('#read-translation-text').textContent=line;
            $('#read-translation-text').lang=translatedPage.lang;
            $('#read-translation').showModal();
          };
          block.onclick=read;
          block.onkeydown=event=>{
            if (!['Enter',' '].includes(event.key)) return;
            event.preventDefault();
            read();
          };
        }
        if (vertical) block.style.writingMode='vertical-rl';
        block.style.left=x/unit+'%';
        block.style.top=top/viewport.height*100+'%';
        block.style.width=displayWidth/unit+'%';
        block.style.height=boxHeight/viewport.height*100+'%';
        block.style.fontSize='max(12px, '+size*(displayWidth/width)/unit+'cqw)';
        if (!marked && rendered) {
          const sampleX=Math.min(canvas.width-1,Math.max(0,Math.floor((x-.5)*scale)));
          const sampleY=Math.min(canvas.height-1,Math.max(0,Math.floor((top+boxHeight/2)*scale)));
          const [red,green,blue,alpha]=rendered.getImageData(sampleX,sampleY,1,1).data;
          if (alpha===255 && Math.min(red,green,blue)>=180) {
            const background='rgb('+red+' '+green+' '+blue+')';
            block.style.backgroundColor=background;
            if (sourceHeight>boxHeight) {
              // Hide the descenders of the original glyphs without enlarging the translation box.
              const start=Math.floor((top+boxHeight)*scale);
              rendered.fillStyle=background;
              rendered.fillRect(x*scale,start,sourceWidth*scale,Math.ceil((top+sourceHeight)*scale)-start);
            }
            if (diagramText) {
              const right=x+width;
              const neighbor=Math.min(viewport.width,...blocks
                .filter(other=>other.x>=right && other.top<top+boxHeight && other.top+other.boxHeight>top)
                .map(other=>other.x));
              const start=Math.ceil(right*scale);
              const end=Math.floor(Math.min(neighbor-1,right+boxHeight*2)*scale);
              const upper=Math.max(0,Math.floor(top*scale));
              const lower=Math.min(canvas.height,Math.ceil((top+boxHeight*1.15)*scale));
              let extension=0;
              if (end>start && lower>upper) {
                const pixels=rendered.getImageData(start,upper,end-start,lower-upper).data;
                for (let offset=0;offset<pixels.length;offset+=4) {
                  if (pixels[offset]+pixels[offset+1]+pixels[offset+2]<red+green+blue-45)
                    extension=Math.max(extension,(offset/4)%(end-start)+1);
                }
              }
              if (extension) {
                rendered.fillStyle=background;
                rendered.fillRect(start,upper,Math.min(end-start,extension+1),lower-upper);
              }
              block.style.outline=Math.min(boxHeight*.12,1.4)/unit+'cqw solid '+background;
            }
          }
        }
        if (line.includes('\n')) { block.style.whiteSpace='pre'; block.style.lineHeight='1.1'; }
      }
      const slot=pageList.querySelector('[data-page="'+number+'"]');
      if (!slot) return false;
      if(revision!==translationRevision || language!==translationMode.value)return false;
      content.dataset.scanReadingMetrics=JSON.stringify({items:items.length,ocr:items.filter(item=>item.ocr).length,blocks:blocks.length,wide:blocks.filter(b=>(b.sourceWidth||b.width)>viewport.width*.45).length});
      installInlineTranslation(slot,frame,language);
      content.dataset.translationPlacement=JSON.stringify({page:number,language,stage:'ready',blocks:blocks.length,scanScore:result.scanAlignment?.score});
      return true;
    } catch(error) {return fail('render-'+(error.name||'Error'));}
  }
  function renderTranslatedPage(result,page,target=translatedPage) {
    const normalize=text=>text.normalize('NFKC').replace(/[\s|]/gu,'');
    const source=result.source?.map(normalize)??[];
    const ranges=citation?.page===page ? citationRanges(source.join(''),citation.quotes??citation.quote,normalize) : [];
    if (!ranges.length || !Array.isArray(result.lines) || result.lines.length!==source.length) {
      target.textContent=result.text || result.lines?.join('\n') || 'このページに翻訳できる文字はありません。';
      return;
    }
    target.replaceChildren();
    let offset=0, firstMark;
    result.lines.forEach((line,index)=>{
      const end=offset+source[index].length;
      if (ranges.some(range=>end>range.start && offset<range.end)) {
        const mark=append(target,'mark',line,'pdf-translated-citation');
        firstMark??=mark;
      } else target.append(line);
      if(index<result.lines.length-1) target.append('\n');
      offset=end;
    });
    if (target===translatedPage) firstMark?.scrollIntoView({block:'center',behavior:scrollBehavior()});
  }
  translationMode.onchange=()=>void updatePageTranslation();
  document.addEventListener('visibilitychange',()=>void prefetchTranslations());
  window.addEventListener('online',()=>{
    englishFailures.clear();
    prefetchFailures.clear();
    if (visibleTranslationFailed && dialog.open && translationMode.value) void updatePageTranslation(true);
    else void prefetchTranslations();
  });
  window.addEventListener('document-language-change',()=>syncTranslationOptions());
  syncTranslationOptions();
  preview.tabIndex=0;
  preview.addEventListener('keydown',event=>{if(event.target!==preview||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;const delta={PageDown:1,PageUp:-1,ArrowRight:1,ArrowLeft:-1}[event.key];if(delta){event.preventDefault();void showPdf(Math.max(1,Math.min(doc.pageCount,Number(pagePicker.value)+delta)));}});
  const previewImage = $('#source-image');
  const imageType = /^(png|jpe?g|webp)$/.test(sourceType);
  const zoomable = sourceType==='pdf' || imageType;
  preview.classList.toggle('is-zoomable', zoomable);
  let zoom=Number.isFinite(savedReading.zoom)&&savedReading.zoom>=.05&&savedReading.zoom<=4?savedReading.zoom:1, fitWidth=0;
  let viewSaveTimer;
  const saveView=()=>{clearTimeout(viewSaveTimer);readingPosition(id,{zoom,split});};
  const scheduleViewSave=()=>{clearTimeout(viewSaveTimer);viewSaveTimer=setTimeout(saveView,150);};
  window.addEventListener('pagehide',saveView);
  let pinch, drag, coastFrame;
  let velocityX = 0, velocityY = 0, lastMove = 0;
  function coast(time) {
    const elapsed = Math.min(32,time-lastMove);
    lastMove = time;
    const left = preview.scrollLeft;
    const top = preview.scrollTop;
    preview.scrollLeft += velocityX*elapsed;
    preview.scrollTop += velocityY*elapsed;
    const decay = Math.exp(-elapsed/140);
    velocityX = preview.scrollLeft===left ? 0 : velocityX*decay;
    velocityY = preview.scrollTop===top ? 0 : velocityY*decay;
    if (Math.hypot(velocityX,velocityY)>.03) coastFrame=requestAnimationFrame(coast);
  }
  const workspace = $('.qa-workspace');
  const divider = $('#qa-divider');
  const wide = matchMedia('(min-width: 800px)');
  const expand = $('#qa-expand');
  const setFullscreenControl = full => {
    const label=full ? '上下表示に戻る' : 'PDF全画面';
    expand.setAttribute('aria-label',label);
    expand.title=label;
    expand.replaceChildren(localIcon(full ? 'compress' : 'expand'));
  };
  const updateMobileControls = () => {
    expand.hidden = wide.matches || !dialog.open;
    setFullscreenControl(workspace.classList.contains('pdf-full'));
  };
  expand.onclick = () => {
    setFullscreenControl(workspace.classList.toggle('pdf-full'));
  };
  dialog.querySelector('.pdf-bar form').addEventListener('submit',event=>{
    event.preventDefault();
    askDialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    workspace.classList.remove('pdf-full');
    updateMobileControls();
  });
  const frame = window.frameElement;
  const viewport = (frame ? window.parent : window).visualViewport;
  const questionInput = $('#question');
  window.addEventListener('resize',()=>requestAnimationFrame(syncKeyboard));
  window.addEventListener('orientationchange',()=>requestAnimationFrame(syncKeyboard));
  let keyboardLayoutHeight=window.innerHeight,keyboardWasOpen=false,hostManaged=false;
  window.addEventListener('message',event=>{if(frame&&event.origin===location.origin&&event.source===window.parent&&event.data?.type==='document-viewport-managed'){hostManaged=event.data.active===true;requestAnimationFrame(syncKeyboard);}});
  function syncKeyboard() {
    const frameBounds = frame?.getBoundingClientRect();
    const layoutHeight = frameBounds?.height ?? window.innerHeight;
    const focused=document.activeElement===questionInput;
    if(!focused&&!keyboardWasOpen)keyboardLayoutHeight=Math.max(layoutHeight,viewport?.height??0);
    const keyboard = (focused||keyboardWasOpen) && !wide.matches &&
      viewport && Math.max(layoutHeight,keyboardLayoutHeight) - viewport.height > 90;
    if(frame&&Boolean(keyboard)!==keyboardWasOpen)window.parent.postMessage({type:'document-keyboard',open:Boolean(keyboard)},location.origin);
    keyboardWasOpen=Boolean(keyboard);
    document.documentElement.classList.toggle('document-keyboard-open',keyboardWasOpen);
    workspace.classList.toggle('qa-keyboard', keyboardWasOpen);
    if (!keyboard) {
      askDialog.style.removeProperty('--qa-visible-top');
      askDialog.style.removeProperty('--qa-visible-height');
      return;
    }
    // Safari can pan the visual viewport when the keyboard focuses an input.
    const frameTop = frameBounds?.top ?? 0;
    const top = hostManaged?0:Math.max(0, viewport.offsetTop - frameTop);
    const bottom = hostManaged?Math.min(layoutHeight,viewport.height):Math.min(frame?layoutHeight:Math.max(layoutHeight,keyboardLayoutHeight), viewport.offsetTop + viewport.height - frameTop);
    askDialog.style.setProperty('--qa-visible-top',top+'px');
    askDialog.style.setProperty('--qa-visible-height',Math.max(0,bottom-top)+'px');
  }
  viewport?.addEventListener('resize',syncKeyboard);
  viewport?.addEventListener('scroll',syncKeyboard);
  window.addEventListener('pagehide',()=>{
    viewport?.removeEventListener('resize',syncKeyboard);
    viewport?.removeEventListener('scroll',syncKeyboard);
  });
  questionInput.addEventListener('focus',()=>{syncKeyboard();if(sourceType==='pdf')void getOriginalPdf().then(pdf=>pdf.getPage(selectedPage||1)).then(page=>readPdfPageText(page)).catch(()=>{});});
  questionInput.addEventListener('blur',syncKeyboard);
  let split = Number.isFinite(savedReading.split)?Math.max(25,Math.min(75,savedReading.split)):50;
  function setSplit(value) {
    split = Math.max(25, Math.min(75, value));
    workspace.style.setProperty('--pdf-share', split + '%');
    divider.setAttribute('aria-valuenow', String(Math.round(split)));
    scheduleViewSave();
  }
  divider.onpointerdown = event => divider.setPointerCapture(event.pointerId);
  divider.onpointermove = event => {
    if (!divider.hasPointerCapture(event.pointerId)) return;
    const {left,width,top,height} = workspace.getBoundingClientRect();
    if (!wide.matches) { setSplit((event.clientY-top)/height*100); return; }
    const percent = (event.clientX-left)/width*100;
    setSplit(percent);
  };
  divider.onkeydown = event => {
    if (!wide.matches && ['ArrowUp','ArrowDown'].includes(event.key)) {
      event.preventDefault();
      setSplit(split + (event.key==='ArrowDown' ? 2 : -2));
      return;
    }
    if (!wide.matches || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    setSplit(split + (event.key==='ArrowRight' ? 2 : -2));
  };
  function syncWorkspace() {
    divider.setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal');
    divider.setAttribute('aria-label', wide.matches ? '列幅' : 'PDFの高さ');
    workspace.classList.remove('pdf-full');
    updateMobileControls();
    if (!askDialog.open) return;
    if (!dialog.open) void showPdf(selectedPage || 1);
  }
  wide.addEventListener('change',syncWorkspace);
  function minimumZoom(){
    if(!fitWidth||!preview.clientHeight)return 1;
    const slot=pageViews[selectedPage-1];
    const aspect=slot?.style.aspectRatio.split('/').map(Number);
    const width=imageType?previewImage.naturalWidth:aspect?.[0],height=imageType?previewImage.naturalHeight:aspect?.[1];
    if(!width||!height)return 1;
    return Math.min(1,previewFitScale(fitWidth,fitWidth*height/width,preview.clientWidth,preview.clientHeight));
  }
  new ResizeObserver(() => {
    if(!fitWidth||!preview.clientWidth)return;
    const widthChanged=fitWidth!==preview.clientWidth;
    fitWidth=preview.clientWidth;
    if(widthChanged||zoom<minimumZoom())setZoom(zoom);
  }).observe(preview);
  function setZoom(value, from, to=from) {
    const bounds=preview.getBoundingClientRect();
    from ??= {x:bounds.width/2,y:bounds.height/2};
    to ??= from;
    const surface=imageType ? previewImage : pageList;
    const before=surface.getBoundingClientRect();
    const previous=zoom;
    zoom=Math.min(4,Math.max(minimumZoom(),Number(value)||1));
    $('#zoom-fit').hidden=zoom===1;
    scheduleViewSave();
    if (!fitWidth) return;
    surface.style.width=fitWidth*zoom+'px';

    const translated=translatedPage.querySelector('.pdf-translation-layout');
    if (translated && !translatedPage.hidden) {
      const position=pageViewportPosition(translatedPage,translated);
      translated.style.width=fitWidth*zoom+'px';
      restorePageViewport(translatedPage,translated,position);
    }
    const after=surface.getBoundingClientRect();
    const deltaX=after.left-bounds.left+(bounds.left+from.x-before.left)*zoom/previous-to.x;
    const deltaY=after.top-bounds.top+(bounds.top+from.y-before.top)*zoom/previous-to.y;
    if(Math.abs(deltaX)>.5)preview.scrollLeft+=deltaX;
    if(Math.abs(deltaY)>.5)preview.scrollTop+=deltaY;
  }
  $('.pdf-zoom').hidden=!zoomable;
  for (const control of [$('#pdf-prev'),$('#pdf-next'),pagePicker]) control.hidden=sourceType!=='pdf';
  $('#zoom-in').onclick=()=>setZoom(zoom*1.25);
  $('#zoom-out').onclick=()=>setZoom(zoom/1.25);
  $('#zoom-fit').onclick=()=>setZoom(1);
  function measurePinch(event){
    const [a,b]=event.touches;
    const bounds=preview.getBoundingClientRect();
    return {x:(a.clientX+b.clientX)/2-bounds.left,y:(a.clientY+b.clientY)/2-bounds.top,
      distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  preview.addEventListener('wheel',event=>{
    if(!event.ctrlKey||!zoomable)return;
    event.preventDefault();const bounds=preview.getBoundingClientRect();
    setZoom(zoom*Math.exp(-event.deltaY*.01),{x:event.clientX-bounds.left,y:event.clientY-bounds.top});
  },{passive:false});
  preview.addEventListener('touchstart',event=>{
    if (!zoomable) return;
    cancelAnimationFrame(coastFrame);
    velocityX = velocityY = 0;
    lastMove = performance.now();
    if (event.touches.length===1) drag=event.touches[0];
    if (event.touches.length!==2) return;
    drag=undefined;
    event.preventDefault();
    pinch=measurePinch(event);
  },{passive:false});
  preview.addEventListener('touchmove',event=>{
    if (drag && event.touches.length===1) {
      const next=event.touches[0];
      const now = performance.now();
      const elapsed = Math.max(8,now-lastMove);
      const dx = drag.clientX-next.clientX;
      const dy = drag.clientY-next.clientY;
      velocityX = velocityX*.35 + dx/elapsed*.65;
      velocityY = velocityY*.35 + dy/elapsed*.65;
      preview.scrollLeft += dx;
      preview.scrollTop += dy;
      lastMove = now;
      drag=next;
    }
    if (!pinch || !pinch.distance || event.touches.length!==2) return;
    event.preventDefault();
    const next=measurePinch(event);
    setZoom(zoom*next.distance/pinch.distance,pinch,next);
    pinch=next;
  },{passive:false});
  for (const event of ['touchend','touchcancel']) preview.addEventListener(event,()=>{
    if (event==='touchend' && drag && performance.now()-lastMove<80) {
      lastMove=performance.now();
      coastFrame=requestAnimationFrame(coast);
    }
    pinch=undefined;
    drag=undefined;
  });
  dialog.addEventListener('close',()=>cancelAnimationFrame(coastFrame));
  let scrollFrame;
  let lastNavigation = 0,navigationScroll;
  for(const type of ['wheel','touchstart','pointerdown'])preview.addEventListener(type,()=>{navigationScroll=undefined;},{passive:true});
  preview.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if(navigationScroll&&performance.now()-navigationScroll.started<2200&&Math.abs(preview.scrollTop-Math.max(0,Math.min(navigationScroll.top,preview.scrollHeight-preview.clientHeight)))>2)return;
      navigationScroll=undefined;
      if (!pageViews || performance.now()-lastNavigation < 650) return;
      const top = preview.getBoundingClientRect().top;
      const index = pageViews.findIndex(slot => slot.getBoundingClientRect().bottom > top+preview.clientHeight*.35);
      if (index < 0 || selectedPage===index+1) return;
      selectedPage = index+1;
      if(citationSequence.length){citation=citationOnPage(citationSequence,selectedPage);const slot=pageViews[index];void getOriginalPdf().then(pdf=>pdf.getPage(selectedPage)).then(page=>highlightCitation(slot,page,page.getViewport({scale:1}))).catch(()=>{});}
      readingPosition(id,{page:selectedPage});
      syncContentsPage();
      pagePicker.value = selectedPage;
      $('#pdf-prev').disabled = selectedPage===1;
      $('#pdf-next').disabled = selectedPage===doc.pageCount;
      if (translationMode.value) void updatePageTranslation();
    });
  }, {passive:true});
  const scrollBehavior = ()=>reducedDocumentMotion() ? 'instant' : 'smooth';
  async function showPdf(n) {
    if (n<1 || n>doc.pageCount) return;
    const navigation=++pageNavigation;
    selectedPage = n;
    if(citationSequence.length)citation=citationOnPage(citationSequence,n);
    const qualityNotice=$('#pdf-reading-quality');
    const uncertain=doc.readingQuality?.find(item=>item.page===n&&(item.status==='uncertain'||item.unresolvedNumbers>0));
    qualityNotice.hidden=!uncertain;
    qualityNotice.textContent=uncertain?(uncertain.unresolvedNumbers>0?'このページには読み取りを確認できない数値があります。原文と照合してください。':'このページは文字の読み取りが不確かです。原文と照合してください。'):'';
    readingPosition(id,{page:n});
    syncContentsPage();
    pagePicker.value = n;
    if (sourceType!=='pdf' && translationMode.value) void updatePageTranslation();
    $('#pdf-prev').disabled = n===1;
    $('#pdf-next').disabled = n===doc.pageCount;
    $('#pdf-heading').textContent = doc.title;
    if (!askDialog.open) {
      askDialog.showModal();
    }
    if (!dialog.open) {
      workspace.prepend(dialog);
      dialog.show();
    }
    void prefetchTranslations();
    updateMobileControls();
    $('#pdf-file').removeAttribute('href');
    $('#pdf-status').textContent = sourceType==='pdf' ? 'PDFを表示しています…' : '資料を表示しています…';

    if (sourceType!=='pdf') {
      if (officeType) {
        const version = ++officeRender;
        try {
          officeText ??= request(api+'/text').catch(error=>{officeText=undefined;throw error;});
          const sheets = await officeText;
          if (version!==officeRender) return;
          selectedPage = Math.min(Math.max(1,n),sheets.length);
          readingPosition(id,{page:selectedPage});
          let panel = $('#office-preview');
          if (!panel) panel = append(preview,'section','','office-preview'), panel.id='office-preview';
          panel.replaceChildren();
          if (sourceType==='xlsx') {
            const picker = append(panel,'select','');
            picker.setAttribute('aria-label','表示するシート');
            sheets.forEach((sheet,i)=>{
              const name = sheet.split('\n',1)[0];
              picker.add(new Option(name || 'シート '+(i+1),String(i+1)));
            });
            picker.value=String(selectedPage);
            picker.onchange=()=>void showPdf(Number(picker.value));
          }
          const sheet = sheets[selectedPage-1] ?? '';
          append(panel,'pre',sourceType==='xlsx' ? sheet.split('\n').slice(1).join('\n') || 'このシートには表示できるセルがありません。' : sheet);
          preview.scrollTop=0;
        } catch (error) {
          if (version!==officeRender) return;
          $('#pdf-status').textContent=error.message;
          const retry=append($('#pdf-status'),'button','再読み込み');
          retry.onclick=()=>void showPdf(n);
          return;
        }
      }
      $('#pdf-file').hidden=imageType;
      $('#pdf-file').removeAttribute('href');
      for (const node of ['#pdf-prev','#pdf-next','#pdf-page','#pdf-pages']) $(node).hidden=true;
      try {
        if (officeType && originalUrl) { $('#pdf-file').href=originalUrl; $('#pdf-status').textContent=''; return; }
        const response=await fetch(config.api+api+'/pdf',{headers:await authHeaders()});
        if (!response.ok) throw Error('資料データを取得できませんでした。');
        if (originalUrl) URL.revokeObjectURL(originalUrl);
        const blob=await response.blob();
        originalUrl=URL.createObjectURL(imageType ? new Blob([blob],{type:'image/'+(sourceType==='jpg'?'jpeg':sourceType)}) : blob);
        $('#pdf-file').href=originalUrl;
        if(imageType){
          fitWidth=preview.clientWidth;
          previewImage.src=originalUrl;
          previewImage.alt=doc.title;
          previewImage.hidden=false;
          setZoom(zoom);
        }else $('#pdf-file').download=documentFilename(doc.title,sourceType);
        $('#pdf-status').textContent='';
      } catch(error) { $('#pdf-status').textContent=error.message; }
      return;
    }

    try {
      const pdf = await getOriginalPdf();
      if (selectedPage !== n || !dialog.open) return;
      if (!pageViews) {
        const sizes = await Promise.all(Array.from({length:pdf.numPages},async (_,index) => {
          const page = await pdf.getPage(index+1);
          return page.getViewport({scale:1});
        }));
        if (selectedPage !== n || !dialog.open) return;
        pageViews = sizes.map(({width,height},index) => {
          const slot = document.createElement('div');
          slot.className = 'pdf-page-view';
          slot.dataset.page = index+1;
          slot.style.aspectRatio = width+' / '+height;
          visiblePages.observe(slot);
          return slot;
        });
        pageList.replaceChildren(...pageViews);
      }
      fitWidth = preview.clientWidth;
      setZoom(zoom);
      const slot = pageViews[n-1];pendingCitationPage=n;
      try{await Promise.all([renderPage(slot),citation?.page===n?pdf.getPage(n).then(page=>highlightCitation(slot,page,page.getViewport({scale:1}),{scroll:false,defer:true})).catch(()=>{}):Promise.resolve()]);}finally{if(pendingCitationPage===n)pendingCitationPage=0;}
      if(selectedPage!==n||!dialog.open||navigation!==pageNavigation)return;
      lastNavigation = performance.now();
      const firstMark=slot.querySelector('.pdf-citation-mark');
      const pendingMarks=[...slot.querySelectorAll('.pdf-citation-pending')];if(pendingMarks.length)getComputedStyle(pendingMarks[0],'::after').transform;for(const mark of pendingMarks)mark.classList.remove('pdf-citation-pending');
      slot.dataset.citationStarted=String(performance.now());
      const slotTop=preview.scrollTop+slot.getBoundingClientRect().top-preview.getBoundingClientRect().top;const targetTop=preview.scrollTop+(firstMark??slot).getBoundingClientRect().top-preview.getBoundingClientRect().top-(firstMark?preview.clientHeight*.25:0);navigationScroll={top:Math.max(slotTop,targetTop),started:performance.now()};preview.scrollTo({top:navigationScroll.top,behavior:scrollBehavior()});
      $('#pdf-status').textContent = '';
      if (translationMode.value) void updatePageTranslation();
    } catch (error) {
      if (error.name === 'RenderingCancelledException' || selectedPage !== n) return;
      $('#pdf-status').textContent = ['PDF取得に失敗しました。','PDFの解析に失敗しました。'].includes(error.message)
        ? error.message : 'PDFのページ表示に失敗しました。';
      const retry = append($('#pdf-status'),'button','再読み込み');
      retry.type = 'button';
      retry.onclick = () => void showPdf(n);
    }
  }
  const materials = doc.materials ?? [];
  const citationNavigation=document.getElementById('pdf-citation-navigation');
  const citationPrevious=document.getElementById('pdf-citation-previous');
  const citationNext=document.getElementById('pdf-citation-next');
  const returnToAnswer=$('#pdf-answer-return');
  let answerLink;
  returnToAnswer.onclick=()=>{
    if (!answerLink?.isConnected) return;
    if (workspace.classList.contains('pdf-full')) expand.click();
    answerLink.focus({preventScroll:true});
    answerLink.scrollIntoView({block:'nearest',behavior:scrollBehavior()});
  };
  let citationSequence=[];
  let citationIndex=0;
  async function openCitation(index) {
    if (!citationSequence[index]) return;
    clearCitation(true);
    citationIndex=index;
    citation=citationOnPage(citationSequence,citationSequence[index].page);
    citationNavigation.hidden=citationSequence.length<2;
    citationPrevious.disabled=index===0;
    citationNext.disabled=index===citationSequence.length-1;
    citationNavigation.querySelector('output').textContent=(index+1)+' / '+citationSequence.length;
    await showPdf(citation.page);
  }
  citationPrevious.onclick=()=>void openCitation(citationIndex-1);
  citationNext.onclick=()=>void openCitation(citationIndex+1);
  function clearCitation(keepSequence=false) {
    if (!keepSequence) {
      answerLink=undefined;
      returnToAnswer.hidden=true;
      citationSequence=[];
      citationNavigation.hidden=true;
    }
    citation = undefined;
    removeCitationMarks(preview);
    for (const slot of document.querySelectorAll(".pdf-citation-page")) slot.classList.remove("pdf-citation-page");
    for (const mark of dialog.querySelectorAll('.pdf-translated-citation')) {
      if (mark.classList.contains('pdf-layout-line')) mark.classList.remove('pdf-translated-citation');
      else mark.replaceWith(mark.textContent);
    }
  }
  function sourceLink(parent,n,quote,getSequence) {
    const material = materials.find(item=>n>=item.start && n<item.start+item.count);
    if (material && (sourceType!=='pdf'||n>doc.pageCount)) {
      return append(parent,'p',material.name+' · '+(n-material.start+1)+' '+material.unit,'ref');
    }
    const link = append(parent,'a',sourceType==='pdf' ? '' : '資料データ'+(sourceType==='xlsx' ? ' · シート '+n : '')+' →','ref');
    if(sourceType==='pdf'){link.classList.add('pdf-source-link');link.append(localIcon('file-pdf'));if(material)append(link,'span',material.name+' · ');append(link,'span',(material?n-material.start+1:n)+'ページ').dataset.documentUi='true';}
    link.href = '#ask-dialog';
    link.addEventListener('click',async event=>{
      event.preventDefault();
      if (points.open) points.close();
      clearCitation();
      if (link.closest('.answer-item')) {
        answerLink=link;
        returnToAnswer.hidden=false;
      }
      const sequence=getSequence?.();
      if (sequence?.length && quote) {
        citationSequence=sequence;
        await openCitation(sequence.findIndex(source=>source.page===n && source.quote===quote));
        return;
      }
      citation = quote && sourceType==='pdf' ? {page:n,quote} : undefined;
      await showPdf(n);
    });
    return link;
  }
  function renderSummary(items) {
    const cards=$('#cards');
    cards.replaceChildren();
    const labels=[];
    for (const item of items ?? []) {
      const card=append(cards,'div','','card');
      labels.push(append(card,'h3',item.label),append(card,'p',item.text));
      sourceLink(card,item.source.page,item.source.quote || item.text);
      if (item.analogy) {
        const example=append(card,'div','','summary-example');
        const label=append(example,'strong','たとえ（資料外の説明）');
        label.dataset.documentUi='true';
        labels.push(append(example,'p',item.analogy));
      }
    }
    summaryTranslationStatus.hidden=true;
    if (!points.open || !selectedLanguage || selectedLanguage==='ja' || !labels.length) return;
    summaryTranslationStatus.hidden=false;
    summaryTranslationStatus.dataset.loading='true';
    summaryTranslationStatus.textContent='要約を翻訳しています…';
    void translateSectionLabels('summary',labels).then(translated=>{
      if (!labels[0].isConnected) return;
      summaryTranslationStatus.hidden=Boolean(translated);
      summaryTranslationStatus.dataset.loading='false';
      if (!translated) summaryTranslationStatus.textContent='要約を翻訳できませんでした。原文を表示しています。';
    });
  }
  renderSummary(doc.items);
  const listMaterial = material=>append($('#materials'),'li',material.name);
  materials.forEach(listMaterial);
  const addForm = $('#add-material');
  const addInput=addForm.elements.file;
  const addButton=addForm.querySelector('button[type=submit]');
  addButton.disabled=true;
  const appendOrder=documentFileOrder(addInput,$('#append-file-order'),$('#append-file-order-status'),{
    limit:Math.max(0,DOCUMENT_APPEND_LIMIT-materials.length),onChange:files=>{addButton.disabled=!files.length || addInput.disabled;},
  });
  for (const button of document.querySelectorAll('.open-material')) {
    if (button.classList.contains('pdf-add')) button.prepend(localIcon('plus'));
    button.hidden = !doc.canRemove;
    button.onclick = () => $('#material-dialog').showModal();
  }
  addForm.onsubmit = async event=>{
    event.preventDefault();
    const button = event.submitter;
    const status = $('#material-status');
    if (button.disabled) return;
    appendOrder.commitName();
    const files = appendOrder.files();
    if (!files.length) return;
    addInput.disabled = true;
    button.disabled = true;
    appendOrder.setDisabled(true);
    status.textContent = '追加資料を読み込んでいます…';
    try {
      if(materials.length+files.length>DOCUMENT_APPEND_LIMIT)throw Error('追加資料は合計'+DOCUMENT_APPEND_LIMIT+'件までです。');
      const {appendDocumentBundle}=await import('./document-append-bundle.js');
      const basePages=await request(api+'/text');basePages.readingQuality=doc.readingQuality;
      const bundle=await appendDocumentBundle(await(await getOriginalPdf()).getData(),basePages,files,async file=>{
        if(/\.pdf$/i.test(file.name))return {file,pages:await extract(file,status)};
        const {convertDocument}=await import('./document-convert.js?v=95'),converted=await convertDocument(file);return {file:converted.file,pages:converted.image?await extract(converted.file,status):converted.pages};
      },(file,index)=>{status.textContent=(index+1)+' / '+files.length+' 件目を読み込んでいます：'+appendOrder.nameFor(file);},doc.bindingCover?doc.toc.map(({title,page})=>({name:title,start:page})):undefined,appendOrder.nameFor);
      const data=new FormData();data.set('pdf',bundle.file);data.set('pages',JSON.stringify(bundle.pages));data.set('sources',JSON.stringify(bundle.sources));data.set('readingQuality',JSON.stringify(bundle.pages.readingQuality));data.set('revision',String(doc.revision??0));status.textContent='PDFと本文をまとめて保存しています…';
      const updated=await request(api+'/append',{method:'POST',body:data});try{const previous='document-qa-questions:'+id+(doc.revision?':'+doc.revision:''),next='document-qa-questions:'+id+':'+updated.revision;const saved=sessionStorage.getItem(previous);if(saved)sessionStorage.setItem(next,saved);const scroll=sessionStorage.getItem(previous+':scroll');if(scroll!==null)sessionStorage.setItem(next+':scroll',scroll);}catch{}readingPosition(id,{page:updated.start});addForm.reset();appendOrder.reset();$('#material-dialog').close();location.reload();
    } catch(error) { status.textContent = error.message; }
    finally { addInput.disabled = false; appendOrder.setDisabled(false); button.disabled = !appendOrder.files().length; }
  };
  const status = $('#answer-status');
  const remove = document.querySelector('#remove-guide');
  remove.hidden = !doc.canRemove;
  remove.onclick=()=>confirmDocumentRemoval({id,title:doc.title,shared:doc.shared,canRemove:true},()=>{
    documentLibrary().forget(id);
    const libraryUrl=new URL(location.href);
    libraryUrl.searchParams.delete('id');
    libraryUrl.searchParams.delete('library');
    libraryUrl.searchParams.set('v',DOCUMENT_RELEASE);
    if (doc.shared) {
      libraryUrl.searchParams.delete('create');
      try { sessionStorage.setItem('tsuyaku-library-view',JSON.stringify({shared:true})); } catch {}
    } else libraryUrl.searchParams.set('create','1');
    location.replace(libraryUrl);
  });
  const askForm = $('#ask-form');
  const button = askForm.querySelector('button');
  const historyKey = 'document-qa-questions:'+id+(doc.revision ? ':'+doc.revision : '');
  const replaceForm = document.getElementById('replace-pdf');
  const reanalyseButton = document.getElementById('reanalyse-pdf');
  const replaceButton = replaceForm.querySelector('[type="submit"]');
  replaceForm.hidden = !doc.canRemove || sourceType!=='pdf';
  reanalyseButton.hidden = doc.convertedWorksheet;
  async function refreshPdf(file) {
    if (replaceButton.disabled) return;
    const replacing = Boolean(file);
    replaceButton.disabled = reanalyseButton.disabled = true;
    const status = replaceForm.querySelector('[role="status"]');
    try {
      if (!file) {
        status.textContent = '登録済みのPDFを読み込んでいます…';
        const response = await fetch(config.api+api+'/pdf',{headers:await authHeaders()});
        if (!response.ok) throw Error('登録済みのPDFを取得できませんでした。');
        file = new File([await response.blob()], 'document.pdf',{type:'application/pdf'});
      }
      const form = new FormData();
      form.set('pdf',file);
      const pages=await extract(file,status,{bindingCover:!replacing && doc.bindingCover});
      form.set('pages',JSON.stringify(pages));
      form.set('readingQuality',JSON.stringify(pages.readingQuality??[]));
      status.textContent = '要点と目次を更新しています…';
      await request(api+'/replace',{method:'POST',body:form});
      try { sessionStorage.removeItem(historyKey); sessionStorage.removeItem(historyKey+':translations-v2'); } catch {}
      if (replacing) readingPosition(id,{page:null});
      location.reload();
    } catch (error) {
      status.textContent = error.message;
      replaceButton.disabled = reanalyseButton.disabled = false;
    }
  }
  replaceForm.onsubmit = event=>{
    event.preventDefault();
    const file = replaceForm.elements.pdf.files[0];
    if (file) void refreshPdf(file);
  };
  reanalyseButton.onclick = ()=>void refreshPdf();
  let history = [];
  try {
    const saved = JSON.parse(sessionStorage.getItem(historyKey) ?? '[]');
    if (Array.isArray(saved)) history = saved.filter(entry=>typeof entry?.question==='string' && Array.isArray(entry.items)).slice(-10);
  } catch {}
  let lastQuestion;
  function formatQuote(quote) {
    const lines = quote.trim().split(/\r?\n/);
    // Keep extracted table rows separate so adjacent values do not run together.
    if (lines.filter(line=>line.includes(' | ')).length>=2) return lines.map(line=>line.trim()).filter(Boolean);
    return quote.trim().split(/\n[ \t]*\n/).flatMap(paragraph=>{
      const joined = paragraph.replace(/([^\x00-\x7f])[ \t]*\n[ \t]*(?=[^\x00-\x7f])/g,'$1')
        .replace(/[ \t]*\n[ \t]*/g,' ');
      return joined.split(/(?<=。)\s*(?=・)/).filter(Boolean);
    });
  }
  let readingCheckSequence=0;
  function renderAnswerText(section,item,animate) {
    const body = append(section,'p','','answer-text');
    const uncertain=unreadablePages(doc.readingQuality);
    if(!item.answer){
      const message=append(body,'span',uncertain.length?'文字を十分に読み取れないページがあるため、根拠を確認できませんでした。原文をご確認ください。':'読み取れた資料の範囲では、この項目の根拠を確認できませんでした。');message.dataset.documentUi='true';
      if(uncertain.length){body.append(' ');const label=append(body,'span','確認するページ');label.dataset.documentUi='true';label.id='reading-check-'+ ++readingCheckSequence;body.append(': ');uncertain.forEach((page,index)=>{if(index)body.append(', ');const material=materials.find(item=>page>=item.start&&page<item.start+item.count);if(page>doc.pageCount){body.append(material?material.name+' · '+(page-material.start+1):String(page));return;}const link=append(body,'button',String(page),'reading-check-page');link.type='button';link.id=label.id+'-'+page;link.setAttribute('aria-labelledby',label.id+' '+link.id);link.onclick=()=>{clearCitation();void showPdf(page);};});}
      return;
    }
    const answer=item.answer;
    const keyFacts = /(?:[0-9０-９]+(?:[.,．][0-9０-９]+)*\s*(?:時(?:[0-9０-９]+分)?|分|円|月(?:[0-9０-９]+日)?|日|年|回|人|％|%))/gu;
    const match = item.answer && (keyFacts.exec(answer) ?? /^[^。！？\n]{1,55}(?:[。！？]|$)/u.exec(answer));
    if (!match) {
      body.textContent = answer;
      return;
    }
    body.append(answer.slice(0,match.index));
    const emphasis = append(body,'span','','answer-emphasis');
    if (animate) {
      Array.from(match[0]).forEach((character,index)=>{
        const letter = append(emphasis,'span',character);
        letter.style.animationDelay = index * 65 + 'ms';
      });
    } else emphasis.textContent = match[0];
    body.append(answer.slice(match.index + match[0].length));
  }
  const citationsBySection=new WeakMap();
  function renderAnswerItem(answer,item,animate=false) {
    const section = append(answer,'section','','answer-item');
    if (item.label) append(section,'h4',item.label).className='answer-label';
    renderAnswerText(section,item,animate);
    if (item.originalFallback) append(section,'p','翻訳を表示できなかったため、資料の原文を表示しています。','fine').dataset.documentUi='true';
    if (!item.evidence?.length) return;
    const evidence = append(section,'div','','answer-evidence');
    append(evidence,'span','該当','answer-evidence-label').dataset.documentUi='true';
    const byPage = new Map();
    for (const {page,quote,sheet,cell} of item.evidence) {
      if (!byPage.has(page)) byPage.set(page,new Map());
      byPage.get(page).set(quote,sheet && cell ? sheet+' · '+cell : null);
    }
    const sequence=sourceType==='pdf' ? Array.from(byPage,([page,quotes])=>
      page>doc.pageCount ? [] :
      [...quotes.keys()].filter(Boolean).map(quote=>({page,quote}))).flat() : [];
    citationsBySection.set(section,sequence);
    const answerCitations=()=>[...answer.children].flatMap(child=>citationsBySection.get(child) ?? []);
    for (const [page,quotes] of byPage) {
      const source = append(evidence,'div','','answer-source');
      const reference=sourceLink(source,page,quotes.keys().next().value,answerCitations);
      reference.dataset.sourceQuotes=JSON.stringify([...quotes.keys()]);
      const addresses = [...new Set([...quotes.values()].filter(Boolean))];
      if (addresses.length) append(source,'div',addresses.join('、'));

    }
  }
  const turns=new Map();
  const conversationLog=$('#messages');
  const translationKey=historyKey+':translations-v2';
  const translationCache=new Map();
  try {
    for (const [key,value] of JSON.parse(sessionStorage.getItem(translationKey) ?? '[]').slice(-240)) {
      if (typeof key==='string' && typeof value==='string') translationCache.set(key,value);
    }
  } catch {}
  const translating=new Map();
  let viewVersion=0;
  const translationStatus=document.createElement('div');
  translationStatus.className='fine';
  translationStatus.setAttribute('role','status');
  function saveHistory() {
    try { sessionStorage.setItem(historyKey,JSON.stringify(history)); } catch {}
  }
  function renderTurn(entry,turn,language,missing) {
    const translate=(text,needed)=> {
      if (!needed || !text?.trim() || text.length>8000) return text;
      const key=JSON.stringify([language,text]);
      if (translationCache.has(key)) return translationCache.get(key);
      missing.set(key,text);
      return text;
    };
    const changed=entry.language!==language;
    const question=translate(entry.question,changed || turn.translateQuestion ||
      translationCache.has(JSON.stringify([language,entry.question])));
    const items=entry.items.map(item=>{
      const needsTranslation=changed || item.originalFallback;
      const answer=translate(item.answer,needsTranslation);
      return {...item,label:translate(item.label,needsTranslation),answer,
        originalFallback:item.originalFallback && !translationCache.has(JSON.stringify([language,item.answer])),
      };
    });
    const display=JSON.stringify([language,question,items,entry.fallback,entry.interrupted]);
    if (turn.display===display) return;
    turn.display=display;
    turn.question.textContent=question;
    turn.answer.replaceChildren();
    for (const item of items) renderAnswerItem(turn.answer,item);
    if (entry.fallback) append(turn.answer,'p',entry.fallback).dataset.documentUi='true';
    if (entry.interrupted) append(turn.answer,'p','回答は途中までです。','fine').dataset.documentUi='true';
  }
  async function updateConversationLanguage() {
    const version=++viewVersion, language=selectedLanguage;
    const update=()=>{
      const missing=new Map();
      for (const [entry,turn] of turns) renderTurn(entry,turn,language,missing);
      return missing;
    };
    const missing=update();
    translationStatus.replaceChildren();
    if (!missing.size) { translationStatus.remove(); return; }
    append(translationStatus,'span','会話を翻訳しています…').dataset.documentUi='true';
    conversationLog.append(translationStatus);
    if (!translating.has(language)) {
      const pending=(async()=>{
        const rows=[...missing];
        while (rows.length) {
          let size=0;
          const group=[];
          while (rows.length && group.length<40 && size+rows[0][1].length<=8000) {
            const row=rows.shift();
            group.push(row);
            size+=row[1].length;
          }
          const {lines}=await request(api+'/translate',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({section:'conversation',language,entries:group.map(([,text])=>text)}),
          });
          if (!Array.isArray(lines) || lines.length!==group.length || lines.some(line=>typeof line!=='string' || !line.trim())) throw Error();
          group.forEach(([key],index)=>translationCache.set(key,lines[index]));
          try { sessionStorage.setItem(translationKey,JSON.stringify([...translationCache].slice(-240))); } catch {}
        }
      })().finally(()=>translating.delete(language));
      translating.set(language,pending);
    }
    try {
      await translating.get(language);
      if (version===viewVersion) {
        const remaining=update();
        if ([...remaining.keys()].some(key=>!missing.has(key))) void updateConversationLanguage();
        else translationStatus.remove();
      }
    } catch {
      if (version!==viewVersion) return;
      update();
      translationStatus.replaceChildren();
      append(translationStatus,'span','会話を翻訳できませんでした。').dataset.documentUi='true';
      const retry=append(translationStatus,'button','再試行');
      retry.type='button';
      retry.onclick=()=>void updateConversationLanguage();
    }
  }
  for (const entry of history) {
    const question=append(conversationLog,'div',entry.question,'bubble user');
    const answer=append(conversationLog,'div','','bubble');
    turns.set(entry,{question,answer});
    lastQuestion = entry.items.at(-1)?.worksheetContext ?? entry.question;
  }
  window.addEventListener('document-language-change',()=>{
    for (const turn of turns.values()) turn.translateQuestion=true;
    void updateConversationLanguage();
  });
  void updateConversationLanguage();
  citationSequence=answerCitations(history.at(-1)?.items??[],doc.pageCount);
  citation=citationOnPage(citationSequence,selectedPage);
  installDocumentFirstHelp(askForm,{hasConversation:history.length>0});
  const scrollKey=historyKey+':scroll';
  let scrollSaveTimer;
  const saveConversationScroll=()=>{clearTimeout(scrollSaveTimer);try{sessionStorage.setItem(scrollKey,String(conversationLog.scrollTop));}catch{}};
  conversationLog.addEventListener('scroll',()=>{clearTimeout(scrollSaveTimer);scrollSaveTimer=setTimeout(saveConversationScroll,150);},{passive:true});
  window.addEventListener('pagehide',saveConversationScroll);
  let taggedTables,activeQuestionController;
  window.addEventListener('pagehide',()=>activeQuestionController?.abort());
  askDialog.addEventListener('close',()=>activeQuestionController?.abort());
  async function sendQuestion(question,previousQuestion,questionBubble,resume) {
    const answerLanguage=resume?.entry.language ?? selectedLanguage;
    const log = $('#messages');
    if (button.disabled) return;
    button.disabled = true;
    const controller=new AbortController();
    activeQuestionController=controller;
    const answerDeadline=setTimeout(()=>controller.abort(new Error('回答の待ち時間が長くなっています。')),90000);
    const stop=$('#ask-stop');
    stop.hidden=false;
    stop.onclick=()=>controller.abort();
    clearCitation();
    let followedCitation = false;
    questionBubble ??= append(log,'div',question,'bubble user');
    let box=resume?.box;
    log.append(status);
    const entry = resume?.entry ?? {question,previousQuestion,language:answerLanguage,items:[]};
    const saveEntry=()=>{if(!entry.items.some(item=>item.answer&&item.evidence?.length))return;history=[...history.filter(row=>row!==entry),entry].slice(-10);saveHistory();};
    let stage = '接続';
    let httpStatus;
    status.textContent = '資料から答えを探しています…';
    const started=performance.now();
    let reviewStarted;
    const answerTimings={};
    delete log.dataset.answerTimings;
    function recordAnswerMetrics() {
      recordDocumentQaMetric(id,doc.title,{
        ms:Math.round(performance.now()-started),
        items:entry.items.length || 1,
        unsupported:entry.items.length ? entry.items.filter(item=>!item.answer).length : 1,
      });
    }
    function measureAnswer(phase,start=started) {
      const name='document-qa:'+phase;
      if (performance.getEntriesByName(name).length>=20) performance.clearMeasures(name);
      const measurement=performance.measure(name,{start,end:performance.now()});
      answerTimings[phase]=Math.round(measurement.duration);
    }
    const updateElapsed=()=>{status.dataset.elapsed=Math.floor((performance.now()-started)/1000)+'秒 作業中…';};
    updateElapsed();
    const elapsedTimer=setInterval(updateElapsed,1000);
    log.scrollTop = log.scrollHeight;
    try {
      const barePrice=/(?:^)(?:利用料金|料金)(?:はいくら(?:ですか)?|は)?[?？。]?$/u;
      const namedPrice=/^[\p{L}\p{N}]{2,24}は(?:何円|いくら)(?:ですか)?[?？。]?$/u;
      const priceQuestion=value=>barePrice.test(value?.trim()??'') || namedPrice.test(value?.trim()??'');
      const priceContext=priceQuestion(question) || priceQuestion(previousQuestion);
      const ruledQuestion=isRuledTableQuestion(question);
      if (sourceType==='pdf' && (ruledQuestion || !doc.convertedWorksheet || materials.length) && (ruledQuestion || priceContext || /の/.test(question) || tableOverviewEntity(question) || /^what is the .+ (?:for|of) /i.test(question))) {
        let item;
        try {
          const pdf=await getOriginalPdf();
          if (ruledQuestion) item=await lookupRuledTableCell(pdf,question,{
            signal:controller.signal,loadOcr:async page=>(await getVisionTranslation()).recognize(page),
          }).catch(()=>null);
          if (!item && !materials.length) {
            const {readTaggedTables,findTaggedTableCell}=await import('./document-tagged-table.js?v=2');
            taggedTables ??= readTaggedTables(pdf).catch(()=>[]);
            item=findTaggedTableCell(await taggedTables,question);
          }
          if (!item && !materials.length && (priceContext || /(?:時刻|利用料|料金|手数料|延長料)(?:はいくら(?:ですか)?|は)?[?？。]?$/.test(question))) {
            const {lookupPdfTableValue}=await import('./document-pdf-table-value.js?v=9');
            const pages=await request(api+'/text');
            item=lookupPdfTableValue(pages,question,previousQuestion);
          }
          if (!doc.convertedWorksheet || materials.length) {
            item ??= await lookupTableCell(pdf,question);
            item ??= await lookupAlignedTableCell(pdf,question);
            if(!item&&tableOverviewEntity(question))item=await lookupTableCell(pdf,question,{overview:true});
          }
        } catch {}
        const foreignCell = item?.answer && /\p{L}{2}/u.test(item.answer) &&
          !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(item.answer);
        if (item && (answerLanguage!=='ja' || foreignCell)) {
          const [source,...otherSources]=item.evidence??[];
          // Only translate a literal source cell here. Computed and composite answers use the normal pipeline.
          if (!source || otherSources.length || item.answer!==source.quote) item=null;
          else {
            const translated=await request(api+'/translate',{
              method:'POST',
              signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]),
              body:JSON.stringify({section:'answer-source',language:answerLanguage,page:source.page,quote:source.quote}),
            }).catch(()=>null);
            controller.signal.throwIfAborted();
            if (translated?.text?.trim()) item={...item,label:'',answer:translated.text,answerLanguage};
            else item={...item,originalFallback:true};
          }
        }
        if (item) {
          box ??= append(log,'div','','bubble');
          renderAnswerItem(box,item);
          entry.items.push(item);
          recordAnswerMetrics();
          lastQuestion = entry.items.at(-1)?.worksheetContext ?? question;
          history = [...history.filter(row=>row!==entry),entry].slice(-10);
          saveHistory();
          status.textContent = '';
          measureAnswer('first-grounded-answer');
          citationSequence=answerCitations(entry.items,doc.pageCount);
          citation=citationOnPage(citationSequence,citationSequence[0]?.page);
          if (wide.matches || dialog.open) void showPdf(citation.page);
          return;
        }
      }
      controller.signal.throwIfAborted();
      const response = await fetch(config.api+api+'/ask',{method:'POST',signal:controller.signal,
        headers:await authHeaders({'Content-Type':'application/json',Accept:'application/x-ndjson'}),
        body:JSON.stringify({question,previousQuestion,answerLanguage})});
      httpStatus = response.status;
      if (!response.ok) throw Error((await response.json().catch(()=>null))?.error || '回答を取得できませんでした。');
      stage = '回答受信';
      function answerBox() {
        if (!box) {
          box = append(log,'div','','bubble');
          log.append(status);
        }
        return box;
      }
      let definitionPages;
      async function includeAliasDefinition(item) {
        const alias=/^([\p{Script=Han}\p{Script=Katakana}\p{ASCII}]{2,12})の/u.exec(question.normalize('NFKC'))?.[1];
        if (!alias || !item.answer || !item.evidence?.length || sourceType!=='pdf' || materials.length) return item;
        definitionPages ??= request(api+'/text').catch(()=>[]);
        const pages=await definitionPages;
        const compactName=value=>value.normalize('NFKC').replaceAll('⺠','民').replace(/\s/gu,'');
        const definitions=pages.flatMap((text,index)=>text.split('\n').flatMap(quote=>{
          const line=compactName(quote);
          const match=/^([^()|。]{3,40})\(([^()]{2,12})\)$/u.exec(line);
          return match && match[2]===alias && match[1]!==alias && (match[1].startsWith(alias) || item.evidence.some(source=>compactName(source.quote).includes(match[1])))
            ? [{page:index+1,quote:quote.trim()}] : [];
        }));
        if (definitions.length!==1) return item;
        const definition=definitions[0];
        if (item.evidence.some(source=>source.page===definition.page && source.quote.includes(definition.quote))) return item;
        return {...item,evidence:[...item.evidence,definition]};
      }
      async function showItem(item) {
        if (answerLanguage==='ja' && /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(question)) {
          const time=/^(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*([ap])\.?m\.?$/iu.exec(item.answer?.trim() ?? '');
          if (time) {
            const [,hour,minute,period]=time;
            item={...item,answer:(period.toLowerCase()==='a'?'午前':'午後')+Number(hour)+'時'+
              (Number(minute) ? Number(minute)+'分' : '')};
          }
        }
        const currentHours=/^(?:現在|最新)の(?:受付|窓口)(?:時間|時刻)(?:は)?[?？。]?$/u;
        if (currentHours.test(question.normalize('NFKC').trim()) && item.answer) {
          const corrected=(item.evidence??[]).filter(source=>
            /^(?:訂正後|変更後)の(?:受付|窓口)(?:時間|時刻)?は(?:午前|午後)?[0-9一二三四五六七八九十]{1,3}時(?:[0-9一二三四五六七八九十]{1,3}分)?までです。?$/u.test(source.quote.normalize('NFKC').replace(/\s/gu,'')));
          if (corrected.length===1) item={...item,answer:corrected[0].quote,evidence:corrected};
        }
        const feeKeyword=/^([\p{Script=Han}\p{Script=Katakana}]{1,10})(?:料金|手数料)[?？。]?$/u.exec(question.normalize('NFKC').trim());
        if (feeKeyword && item.answer && item.evidence?.length) {
          const compact=text=>text.normalize('NFKC').replace(/\s/gu,'');
          const citations=item.evidence.map(source=>compact(source.quote));
          if (citations.every(quote=>!quote.includes(feeKeyword[1])) &&
              citations.some(quote=>/[\p{Script=Han}\p{Script=Katakana}]{2,}(?:料金|手数料)[^\n]*\d[\d,]*円/u.test(quote))) {
            item={...item,answer:null,evidence:[]};
          }
        }
        const isPriceItem=/(?:代金|費|料|値段|価格|金額|\b(?:fee|cost|price)\b)/iu.test(item.label);
        const freePrice=/無料|無償|\bfree\b|(?:^|[^\d])0\s*円/iu;
        if (isPriceItem && /(?:いくら|何円|費用|料金|手数料|教材費)/u.test(question) &&
            freePrice.test((item.answer??'').normalize('NFKC')) &&
            !item.evidence?.some(source=>freePrice.test(numericText(source.quote)))) {
          item={...item,answer:null,evidence:[]};
        }
        const priceEvidence=/無料|無償|\bfree\b|実費|要(?:問合せ|問い合わせ)|[0-9][0-9,.\s]*(?:円|USD|EUR|GBP|CHF|CNY|\$)|[¥￥£]\s*\d/iu;
        if (isPriceItem && /(?:いくら|何円)/u.test(question) &&
            item.answer && item.evidence?.length &&
            !item.evidence.some(source=>priceEvidence.test(numericText(source.quote)))) {
          item={...item,answer:null,evidence:[]};
        }
        if (item.answer && /^(?:資料(?:内)?に|本文に)[^。！？\r\n]{1,80}(?:記載されていません|記載がありません|見当たりません)。?$/u.test(item.answer.trim())) {
          item={...item,answer:null,evidence:[]};
        }
        const firstPage=item.evidence?.find(source=>Number.isInteger(source.page)&&source.page>0&&source.page<=doc.pageCount)?.page;if(sourceType==='pdf'&&firstPage)void getOriginalPdf().then(pdf=>pdf.getPage(firstPage)).then(page=>pageTextRuns(page)).catch(()=>{});
        item=await includeAliasDefinition(item);
        controller.signal.throwIfAborted();
        if(entry.items.some(previous=>JSON.stringify(previous)===JSON.stringify(item)))return;
        const first = !box;
        const answer = answerBox();
        renderAnswerItem(answer,item,true);
        if (item.answer && !entry.items.some(previous=>previous.answer)) measureAnswer('first-grounded-answer');
        entry.items.push(item);
        saveEntry();
        citationSequence=answerCitations(entry.items,doc.pageCount);
        const evidence = citationSequence[0];
        if(followedCitation && (wide.matches || dialog.open)) void showPdf(selectedPage);
        if (!followedCitation && evidence && sourceType==='pdf') {
          followedCitation = true;
          citation = citationOnPage(citationSequence,evidence.page);
          if (wide.matches || dialog.open) void showPdf(evidence.page);
        }
        if (first) answer.scrollIntoView({behavior:scrollBehavior(),block:'start'});
      }
      if (!response.headers.get('Content-Type')?.includes('application/x-ndjson')) {
        const result = await response.json();
        for (const item of result.items ?? []) {
          status.textContent = '確認できた回答を表示しています…';
          await showItem(item);
        }
        if (!entry.items.length) append(answerBox(),'p',entry.fallback=result.answer).dataset.documentUi='true';
      } else {
        if (!response.body) throw Error('回答の受信を開始できませんでした。');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let pending='', finished=false;
        try {
          for (;;) {
            const {value,done} = await reader.read();
            pending+=decoder.decode(value,{stream:!done});
            if (done && pending) pending+='\n';
            const lines=pending.split('\n');
            pending=lines.pop();
            for (const line of lines) {
              if (!line.trim()) continue;
              const event=JSON.parse(line);
              if (event.error) throw Error(event.error);
              if (event.status) {
                status.textContent=event.status;
                if (event.status==='資料を参照して回答を作成しています…') measureAnswer('retrieval');
                if (event.status==='資料全体を確認しています…') reviewStarted=performance.now();
              }
              if (event.replaceItems) {
                answerBox().replaceChildren();
                entry.items = [];
                clearCitation();
                followedCitation = false;
                for (const item of event.replaceItems) await showItem(item);
              }
              if (event.item) {
                await showItem(event.item);
                status.textContent='続きの回答を確認しています…';
              }
              if (event.done) {
                finished=true;
                if (event.answer) append(answerBox(),'p',entry.fallback=event.answer).dataset.documentUi='true';
              }
            }
            if (done) break;
          }
          if (!finished) throw Error('回答の受信が途中で止まりました。');
        } finally { await reader.cancel().catch(()=>{}); }
      }
      delete entry.interrupted;
      recordAnswerMetrics();
      lastQuestion = entry.items.at(-1)?.worksheetContext ?? question;
      history = [...history.filter(row=>row!==entry),entry].slice(-10);
      saveHistory();
      status.textContent = '';
    } catch (error) {
      entry.interrupted=true;
      if(!askDialog.open)return;
      if(!entry.items.some(item=>item.answer&&item.evidence?.length))box?.remove();
      else saveEntry();
      status.textContent = controller.signal.aborted ? '回答を停止しました。 ' : error.message+'（'+stage+(httpStatus && httpStatus!==200?' / HTTP '+httpStatus:'')+'） ';
      const retry = append(status,'button','再試行');
      retry.type = 'button';
      retry.title=question;
      retry.setAttribute('aria-label','再試行: '+question);
      retry.onclick = () => void sendQuestion(question,previousQuestion,questionBubble,entry.items.some(item=>item.answer&&item.evidence?.length)?{entry,box}:undefined);
      const edit = append(status,'button','質問を編集');
      edit.type = 'button';
      edit.onclick = () => {
        const field = $('#question');
        if (!field.value.trim()) {
          field.value = question;
          readingPosition(id,{draft:question});
          questionBubble.remove();
          status.textContent = '';
        }
        field.focus();
        field.setSelectionRange(field.value.length,field.value.length);
      };
    }
    finally {
      clearTimeout(answerDeadline);
      if(activeQuestionController===controller)activeQuestionController=undefined;
      stop.hidden=true;
      stop.onclick=null;
      clearInterval(elapsedTimer);
      if (reviewStarted!==undefined) measureAnswer('full-review',reviewStarted);
      measureAnswer('finished');
      log.dataset.answerTimings=JSON.stringify(answerTimings);
      delete status.dataset.elapsed;
      button.disabled = false;
      if (box?.isConnected && (entry.items.length || entry.fallback)) {
        turns.set(entry,{question:questionBubble,answer:box});
        if (selectedLanguage!==entry.language) void updateConversationLanguage();
      }
    }
  }
  const draftField=$('#question');
  preventCompositionSubmit(askForm,draftField);
  draftField.value=readingPosition(id).draft ?? '';
  draftField.addEventListener('input',()=>readingPosition(id,{draft:draftField.value}));
  askForm.addEventListener('submit',event=>{
    event.preventDefault();
    const field = $('#question');
    const question = field.value.trim();
    if (!question || button.disabled) return;
    field.value = '';
    readingPosition(id,{draft:''});
    if (!wide.matches) field.blur();
    const previous = history.at(-1);
    // Preserve the original context when repeating a follow-up.
    const context = previous?.question===question ? previous.previousQuestion : lastQuestion;
    void sendQuestion(question,context);
  });
  await showPdf(selectedPage || 1);
  setSplit(split);
  try{const savedScroll=Number(sessionStorage.getItem(scrollKey));if(Number.isFinite(savedScroll)&&savedScroll>=0)requestAnimationFrame(()=>{conversationLog.scrollTop=savedScroll;});}catch{}
  if(!reducedDocumentMotion())askDialog.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:200,easing:'ease-out'});
}

try {
  if (!id && !new URLSearchParams(location.search).has('create')) {
    show('#library');
    addLanguagePicker($('#library-language'));
    installLocalIcons(content);
    const search=$('#library-search'), searchToggle=$('#library-search-toggle');
    searchToggle.append(localIcon('magnifying-glass'));
    searchToggle.onclick=()=>{
      const panel=$('#library-search-panel');
      panel.hidden=!panel.hidden;
      searchToggle.setAttribute('aria-expanded',String(!panel.hidden));
      if (panel.hidden) {
        search.value='';
        search.dispatchEvent(new Event('input'));
      } else search.focus();
    };
    search.addEventListener('keydown',event=>{
      if (event.key==='Escape') { event.preventDefault(); searchToggle.click(); searchToggle.focus(); }
    });
    const close=$('#library-close');
    close.hidden=window.parent===window;
    close.onclick=()=>{
      const host=window.frameElement?.closest('dialog.documents-dialog');
      if (host?.open) host.close();
      else window.parent.postMessage({type:'document-library-close'},location.origin);
    };

    const sharedButton=$('#library-shared'), deviceButton=$('#library-device');
    const allButton=$('#library-all'), viewedButton=$('#library-viewed');
    const sharedPanel=$('#library-shared-panel'), sharedStatus=$('#shared-status');
    const sharedList=$('#shared-list');
    let sharedEntries,sharedLoading,sharedError='';
    const removedSharedEntries=new Set();
    let lastSharedRequest=0;

    function selectLibrary(shared) {
      sharedButton.setAttribute('aria-pressed',String(shared));
      deviceButton.setAttribute('aria-pressed',String(!shared));
      sharedPanel.hidden=!shared;
      $('#library-device-panel').hidden=shared;
    }

    for (const [active,inactive] of [[allButton,viewedButton],[viewedButton,allButton]]) {
      active.addEventListener('click',()=>{
        active.setAttribute('aria-pressed','true');
        inactive.setAttribute('aria-pressed','false');
      });
    }

    function renderShared() {
      if (menuTrigger && sharedList.contains(menuTrigger)) closeMenu();
      if (!sharedEntries) {
        sharedStatus.textContent=sharedError || '共通の資料を読み込んでいます…';
        return;
      }
      const matches=filterLibrary(sharedEntries);
      sharedList.replaceChildren();
      sharedStatus.textContent=sharedError || (matches.length ? '' : sharedEntries.length ? emptyLibraryMessage() : '公開されている資料はありません。');
      for (const entry of matches) {
        const card=append(sharedList,'li','','library-card');
        const icon=append(card,'span','','library-icon');
        icon.append(localIcon('book-open'));
        const body=append(card,'div','','library-card-body');
        const link=append(body,'a',entry.title);
        link.href='?id='+encodeURIComponent(entry.id)+'&v='+DOCUMENT_RELEASE;
        addCardActions(card,entry,'shared');
      }
    }

    function loadShared() {
      if (sharedLoading) return sharedLoading;
      lastSharedRequest=Date.now();
      if (!sharedEntries) sharedStatus.textContent='共通の資料を読み込んでいます…';
      sharedLoading=request('/documents/library').then(entries=>{
        sharedEntries=entries.filter(entry=>!removedSharedEntries.has(entry.id));
        sharedError='';
        renderShared();
      }).catch(error=>{
        sharedError=error.message;
        if (!sharedEntries) sharedStatus.textContent=sharedError;
        else renderShared();
      }).finally(()=>{sharedLoading=undefined;});
      return sharedLoading;
    }

    deviceButton.onclick=()=>{closeMenu();selectLibrary(false);};
    sharedButton.onclick=()=>{
      closeMenu();
      selectLibrary(true);
      // Start from the shared collection, rather than a filter from this browser's local list.
      if (!$('#library-search-panel').hidden) searchToggle.click();
      allButton.click();
      void loadShared();
    };

    let libraryView={};
    try { libraryView=JSON.parse(sessionStorage.getItem('tsuyaku-library-view') || '{}') ?? {}; } catch {}
    const showShared=libraryView.shared!==false;
    selectLibrary(showShared);
    if (!showShared) {
      if (libraryView.viewed) viewedButton.click();
      if (libraryView.search) { searchToggle.click(); search.value=libraryView.search; search.blur(); }
    }
    const menu=append(content,'div','','library-card-menu');
    menu.id='library-card-menu';
    menu.hidden=true;
    menu.setAttribute('role','group');
    menu.setAttribute('aria-label','資料の操作');
    let menuTrigger;
    function closeMenu(refocus=false) {
      menu.hidden=true;
      menuTrigger?.setAttribute('aria-expanded','false');
      if (refocus) menuTrigger?.focus({preventScroll:true});
      menuTrigger=undefined;
    }
    function positionMenu() {
      if (!menuTrigger?.isConnected) return closeMenu();
      const anchor=menuTrigger.getBoundingClientRect();
      if (anchor.bottom<=0 || anchor.top>=window.innerHeight) return closeMenu();
      const x=Math.max(8,anchor.right-menu.offsetWidth);
      const below=anchor.bottom+4;
      const y=below+menu.offsetHeight<=window.innerHeight-8 ? below : Math.max(8,anchor.top-menu.offsetHeight-4);
      menu.style.left=x+'px';
      menu.style.top=y+'px';
    }
    function menuAction(icon,label,action,danger=false) {
      const button=append(menu,'button');
      button.type='button';
      button.classList.toggle('delete-action',danger);
      button.append(localIcon(icon),document.createTextNode(label));
      button.onclick=()=>{closeMenu(true);action();};
    }
    async function reloadShared() {
      await sharedLoading;
      await loadShared();
    }
    function saveCardDetails(doc,result) {
      const details={id:doc.id,title:result.title,shared:result.shared,createdAt:result.createdAt};
      localLibrary.add(details);
      if (result.shared) removedSharedEntries.delete(doc.id);
      else removedSharedEntries.add(doc.id);
      if (sharedEntries) {
        sharedEntries=sharedEntries.filter(entry=>entry.id!==doc.id);
        if (result.shared) sharedEntries.push(details);
        renderShared();
      }
      void reloadShared();
    }
    async function changeVisibility(doc,status) {
      const toShared=!doc.shared;
      const message=toShared
        ? '「'+doc.title+'」を共通の資料に投稿しますか？\n投稿すると、ほかの端末からも誰でも閲覧できます。'
        : '「'+doc.title+'」をこの端末のみに変更しますか？\n共通保管庫から外れ、ほかの利用者は開けなくなります。';
      if (!window.confirm(message)) return;
      try {
        const result=await request('/documents/'+doc.id+'/visibility',{method:'POST',body:toShared?'shared':'device'});
        saveCardDetails(doc,result);
        status.textContent=toShared ? '共通の資料に投稿しました。' : 'この端末のみに変更しました。';
      } catch(error) { status.textContent=error.message; }
    }
    function addCardActions(card,entry,collection) {
      const trigger=append(card,'button','','library-more');
      trigger.type='button';
      trigger.title='資料の操作';
      trigger.setAttribute('aria-label',entry.title+'の操作');
      trigger.setAttribute('aria-controls',menu.id);
      trigger.setAttribute('aria-expanded','false');
      trigger.append(localIcon('ellipsis'));
      trigger.onclick=async()=>{
        if (menuTrigger===trigger) return closeMenu(true);
        closeMenu();
        menuTrigger=trigger;
        menu.replaceChildren();
        const loading=append(menu,'p','読み込み中…');
        loading.setAttribute('role','status');
        menu.hidden=false;
        trigger.setAttribute('aria-expanded','true');
        positionMenu();
        const status=collection==='shared' ? sharedStatus : $('#library-status');
        try {
          const doc={...await request('/documents/'+entry.id+'/remove'),id:entry.id};
          if (menuTrigger!==trigger || !trigger.isConnected) return;
          menu.replaceChildren();
          if (doc.canRemove) {
            menuAction('pen','タイトルを編集',()=>editDocumentTitle(doc,result=>{
              saveCardDetails(doc,result);
              status.textContent='タイトルを変更しました。';
            }));
            menuAction(doc.shared?'lock':'globe',doc.shared?'この端末のみに変更':'共通の資料に投稿',()=>void changeVisibility(doc,status));
          }
          if (doc.shared || doc.canRemove) {
            menuAction('trash','削除',()=>confirmDocumentRemoval(doc,()=>{
              removedSharedEntries.add(doc.id);
              localLibrary.forget(doc.id);
              if (sharedEntries) {
                sharedEntries=sharedEntries.filter(item=>item.id!==doc.id);
                renderShared();
              }
              status.textContent='資料を削除しました。';
            }),true);
          }
          if (!doc.canRemove && collection==='device') menuAction('xmark','一覧から外す',()=>localLibrary.forget(doc.id));
        } catch(error) {
          if (menuTrigger!==trigger || !trigger.isConnected) return;
          menu.replaceChildren();
          append(menu,'p',error.message);
          if (collection==='device') menuAction('xmark','一覧から外す',()=>localLibrary.forget(entry.id));
        }
        positionMenu();
        menu.querySelector('button')?.focus({preventScroll:true});
      };
    }
    menu.addEventListener('focusout',event=>{
      if (menuTrigger && event.relatedTarget && event.relatedTarget!==menuTrigger && !menu.contains(event.relatedTarget)) closeMenu();
    });
    document.addEventListener('pointerdown',event=>{
      if (menuTrigger && !menu.contains(event.target) && !menuTrigger.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown',event=>{
      if (menuTrigger && event.key==='Escape') { event.preventDefault(); closeMenu(true); }
    });
    window.addEventListener('resize',positionMenu);
    window.addEventListener('scroll',()=>{if (menuTrigger) positionMenu();},{passive:true});
    const localLibrary=documentLibrary(addCardActions);
    for (const element of [allButton,viewedButton]) element.addEventListener('click',renderShared);
    search.addEventListener('input',renderShared);

    const refreshVisibleLibrary=()=>{
      if (!sharedPanel.hidden && document.visibilityState==='visible' && Date.now()-lastSharedRequest>3000) void loadShared();
    };
    window.addEventListener('focus',refreshVisibleLibrary);
    document.addEventListener('visibilitychange',refreshVisibleLibrary);
    window.addEventListener('pagehide',()=>{
      try {
        sessionStorage.setItem('tsuyaku-library-view',JSON.stringify({
          shared:!sharedPanel.hidden,
          viewed:viewedButton.getAttribute('aria-pressed')==='true',
          search:search.value,
          scroll:window.scrollY,
        }));
      } catch {}
    },{once:true});
    await loadShared();
    window.scrollTo(0,libraryView.scroll || 0);
  }
  else if (!id) teacher();
  else await reader();
} catch (error) {
  content.replaceChildren();
  append(content,'p',error.message,'panel');
  const back=append(content,'a','保管庫に戻る');back.href='?v='+DOCUMENT_RELEASE;
}
