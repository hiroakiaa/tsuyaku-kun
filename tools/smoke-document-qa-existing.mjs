import assert from 'node:assert/strict';
import {chromium} from './document-browser.mjs';

const id = process.env.DOCUMENT_QA_EXISTING_FIXTURE;
assert.match(id ?? '', /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,
  'Set DOCUMENT_QA_EXISTING_FIXTURE to the ID of the existing non-sensitive QA fixture');
const url = new URL('https://hiroakiaa.github.io/tsuyaku-kun/documents.html');
url.searchParams.set('id', id);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({locale:'ja-JP'});
  let diagramSourceText='';
  const diagramResponses=[];
  page.on('response',response=>{
    if(!/\/vision$/.test(response.url())||!response.ok())return;
    const body=response.request().postDataJSON();
    if(body.page===5&&body.kind==='ocr')diagramResponses.push(response.json().then(data=>{diagramSourceText+=(data.blocks??[]).map(block=>block.text).join('');}));
  });
  await page.goto(url.href);
  await page.locator('#question').waitFor({state:'visible'});
  const language = page.locator('select.document-language:visible');
  await language.selectOption('ja');
  await page.locator('#question').fill('ルームは何時間で失効しますか？');
  await page.locator('#ask-form button.primary').click();
  const answer = page.locator('#messages .answer-item').filter({hasText:/24\s*時間/});
  const citation = answer.getByRole('link',{name:'2ページ',exact:true});
  await citation.click({timeout:60_000});
  const picker=page.locator('#pdf-page');
  const translationReady=(number,language)=>page.waitForFunction(({number,language})=>{
    const state=JSON.parse(document.querySelector('#content').dataset.translationState||'{}');
    return state.state==='ready'&&state.page===number&&state.language===language;
  },{number,language},{timeout:65000});
  const waitForOriginalMark = () => page.waitForFunction(() =>
    [...document.querySelectorAll('[data-page="2"] .pdf-citation-visible')].some(mark => {
      const fill = getComputedStyle(mark, '::after');
      return mark.getBoundingClientRect().width > 0 && fill.backgroundColor === 'rgba(255, 220, 40, 0.28)' &&
        fill.transform === 'matrix(1, 0, 0, 1, 0, 0)';
    }), null, {timeout:15_000});
  await waitForOriginalMark();
  assert.equal(await picker.inputValue(),'2');

  await language.selectOption('en');
  const toggle=page.locator('#pdf-language-toggle');
  await toggle.locator('[data-language="en"]').click();
  const translatedMark=page.locator('.pdf-translation-layout[data-page="2"] .pdf-translated-citation:visible')
    .filter({hasText:/24\s*hours/i}).first();
  await translatedMark.waitFor({timeout:65_000});
  assert.equal(await picker.inputValue(),'2');

  await toggle.locator('[data-language=""]').click();
  await page.locator('#pdf-translation').waitFor({state:'hidden'});
  await waitForOriginalMark();
  assert.equal(await picker.inputValue(),'2');
  console.log('Existing PDF: grounded answer, English citation, and original citation restored.');

  let blockFirstPage = true;
  let blockedRequests = 0;
  let secondPageRequests = 0;

  await page.route(/\/documents\/[^/]+\/(?:translate|vision)$/u, async route => {
    const payload = route.request().postDataJSON();
    const translation={...payload,language:payload.language??payload.data?.targets?.[0]};
    if (translation.language==='es' && translation.page===2) secondPageRequests++;
    if (translation.language==='es' && translation.page===1 && blockFirstPage) {
      blockedRequests++;
      await route.abort('failed');
    } else await route.continue();
  });
  await language.selectOption('es');
  await toggle.locator('[data-language="es"]').click();
  const secondPage = page.locator('.pdf-translation-layout[data-page="2"]');
  await secondPage.waitFor({timeout:65_000});
  await translationReady(2,'es');
  const secondPageText = await secondPage.innerText();
  const savedRequestCount = secondPageRequests;
  assert.ok(savedRequestCount>0);

  await picker.selectOption('1');
  const retry = page.locator('#pdf-translation').getByRole('button',{name:'再試行',exact:true});
  await retry.waitFor({timeout:65_000});
  assert.ok(blockedRequests>0);
  assert.equal(await picker.inputValue(),'1');
  blockFirstPage = false;
  await retry.click();
  await page.locator('.pdf-translation-layout[data-page="1"] .pdf-layout-line').first().waitFor({timeout:65_000});
  assert.equal(await picker.inputValue(),'1');
  await picker.selectOption('2');
  await secondPage.waitFor({timeout:65_000});
  await translationReady(2,'es');
  assert.equal(await secondPage.innerText(),secondPageText);
  assert.equal(secondPageRequests,savedRequestCount,'Retry must not request an already translated page again');
  console.log('Existing PDF: retry recovered page 1 and preserved the cached page 2.');

  await language.selectOption('en');
  await toggle.locator('[data-language="en"]').click();
  await picker.selectOption('5');
  const translatedDiagram=page.locator('.pdf-translation-layout[data-page="5"] .pdf-layout-line');
  await translatedDiagram.first().waitFor({timeout:65_000});
  await translationReady(5,'en');
  const diagramText=await page.locator('.pdf-translation-layout[data-page="5"]').innerText();
  console.log('Diagram translation:',diagramText);
  assert.match(diagramText,/teacher|Japanese/i);
  assert.match(diagramText,/student|language/i);
  await Promise.all(diagramResponses);
  const source=diagramSourceText.normalize('NFKC').replace(/\s/gu,'');
  assert.match(source,/日本語.*文章/u,'OCR source must include speech conversion');
  assert.match(source,/生徒.*選.*訳/u,'OCR source must include student language choice');
  console.log('Existing PDF: diagram source and translated content verified.');

} finally {
  await browser.close();
}
