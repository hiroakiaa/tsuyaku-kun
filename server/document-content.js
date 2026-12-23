export const PDF_CHUNK=64_000;
export const INLINE_TEXT_LIMIT=22_000;

function textKeys(record) {
  return Array.from({length:record?.textParts ?? 0},(_,index)=>'document-text:'+index);
}

export async function storedDocumentPages(storage,record) {
  if (!record.textParts) return record.pages;
  const keys=textKeys(record);
  const chunks=await storage.get(keys);
  return JSON.parse(keys.map(key=>chunks.get(key)).join(''));
}

export async function writeDocumentContent(tx,record,previous,pdf) {
  const {pages,textParts,pageCount,...metadata}=record;
  const values={document:{...metadata,pages}};
  if (pages.join('').length>INLINE_TEXT_LIMIT || new TextEncoder().encode(JSON.stringify(values.document)).length>95_000) {
    const serialized=JSON.stringify(pages);
    values.document={...metadata,pageCount:pages.length,textParts:Math.ceil(serialized.length/20_000)};
    for (const [index,key] of textKeys(values.document).entries()) {
      values[key]=serialized.slice(index*20_000,(index+1)*20_000);
    }
  }
  if (pdf) {
    const byteLength=pdf.size ?? pdf.length;
    values.document.pdfByteLength=byteLength;
    const previousKeys=!previous ? [] : Number.isSafeInteger(previous.pdfByteLength)
      ? Array.from({length:Math.ceil(previous.pdfByteLength/PDF_CHUNK)},(_,index)=>'pdf:'+index*PDF_CHUNK)
      : [...(await tx.list({prefix:'pdf:'})).keys()];
    const obsolete=previousKeys.filter(key=>Number(key.slice(4))>=byteLength);
    for (let i=0;i<obsolete.length;i+=100) await tx.delete(obsolete.slice(i,i+100));
    for (let offset=0;offset<byteLength;) {
      const batch={};
      for (let count=0;count<32 && offset<byteLength;count++,offset+=PDF_CHUNK) {
        const part=pdf.slice(offset,offset+PDF_CHUNK);
        batch['pdf:'+offset]=part instanceof Uint8Array ? part : new Uint8Array(await part.arrayBuffer());
      }
      await tx.put(batch);
    }
  }
  const unusedText=textKeys(previous).filter(key=>!(key in values));
  if (unusedText.length) await tx.delete(unusedText);
  await tx.put(values);
}
