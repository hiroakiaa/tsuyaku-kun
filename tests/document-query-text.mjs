import assert from 'node:assert/strict';import {documentSearchText,evidenceMatchText,normalizeSchoolTerms,schoolLabelsMatch,requestedDocumentPages} from '../web/document-query-text.js';
assert.equal(documentSearchText('推\u200b薦基準'),'推薦基準');assert.equal(evidenceMatchText('申\ufeff込 書'),'申込書');assert.equal(documentSearchText('recom-\nmendation'),'recommendation');assert.equal(documentSearchText('fee -20 yen'),'fee -20 yen');assert.equal(documentSearchText('Inscripción São Tomé'),'inscripcion sao tome');assert.equal(documentSearchText('がくねん'),'がくねん');assert.notEqual(evidenceMatchText('São'),evidenceMatchText('Sao'));assert.deepEqual(requestedDocumentPages('2ページの料金は？',5),{pages:[2],invalid:false});assert.deepEqual(requestedDocumentPages('２〜４ページの内容',5),{pages:[2,3,4],invalid:false});assert.deepEqual(requestedDocumentPages('on pages 2 through 4',5),{pages:[2,3,4],invalid:false});assert.deepEqual(requestedDocumentPages('page 2 and page 5',5),{pages:[2,5],invalid:false});assert.deepEqual(requestedDocumentPages('p. 3',5),{pages:[3],invalid:false});assert.equal(requestedDocumentPages('2027年度の3学年の料金',5),null);assert.equal(requestedDocumentPages('このPDFは5ページですか',5),null);assert.equal(requestedDocumentPages('どのページにありますか',5),null);for(const q of ['0ページ','6ページ','4〜2ページ','1〜9999999999999999ページ'])assert.equal(requestedDocumentPages(q,5).invalid,true);console.log('PASS invisible formatting, line hyphens, Latin accents and bounded explicit page scopes preserve literal evidence distinctions');

assert.equal(normalizeSchoolTerms('桜丘高 等\n学 校'),'桜丘高校');
assert.equal(normalizeSchoolTerms('桜丘高等専門学校'),'桜丘高専');
assert.equal(normalizeSchoolTerms('桜丘中学校'),'桜丘中学');
assert.equal(schoolLabelsMatch('桜丘高等専門学校','桜丘高専'),true);
assert.equal(schoolLabelsMatch('桜丘高等学校','桜丘高専'),false);
assert.equal(schoolLabelsMatch('桜丘高専','桜丘中学'),false);
assert.notEqual(evidenceMatchText('桜丘高等学校'),evidenceMatchText('桜丘高校'));
