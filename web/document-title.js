export function documentFileStem(fileName) {
 return String(fileName||'').split(/[\\/]/).pop().replace(/\.[^.]+$/u,'').replace(/[\u0000-\u001f]/g,'').trim()||'資料';
}

export function automaticDocumentTitle(fileName,now=new Date(),suffix='',hasExtension=true){
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now).replaceAll('-','');
 const stem=hasExtension ? documentFileStem(fileName) : fileName;
 return date+'_'+stem.slice(0,91-suffix.length).replace(/[\uD800-\uDBFF]$/u,'')+suffix;
}
