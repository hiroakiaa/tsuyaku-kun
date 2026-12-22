// Match established ways of asking for the same field. Keep the entire subject,
// including dates, conditions, restrictions, and requested scope.
const fieldQuestions={
  場所:['どこ'],行き先:['どこ'],指定金融機関:['どこ'],
  時刻:['何時','いつ'],時間:['何時','いつ'],時期:['いつ'],期限:['いつ'],締切:['いつ'],
  費:['いくら','何円'],料:['いくら','何円'],料金:['いくら','何円'],金額:['いくら','何円'],色:['何色'],
};

export function answerQuestionVariants(question) {
  const text=question.normalize('NFC').replace(/[０-９]/gu,digit=>String(digit.codePointAt(0)-0xff10)).trim();
  if (text.length>180 || /[\r\n]/u.test(text)) return [];
  const plain=text.replace(/[?？。.!！]+$/u,'');
  if (!plain || /[?？。.!！;；：:「」『』]/u.test(plain) ||
      /今年|来年|昨年|今月|来月|先月|今週|来週|先週|今日|明日|昨日|現在|先ほど|さっき|その場合|それについて/u.test(plain)) return [];

  const request=/^(.+?)(?:について|を)(?:教えて(?:ください|もらえますか)?|知りたい(?:です)?)$/u.exec(plain);
  const generic=/^(.+?)は(?:何(?:ですか|でしょうか)?)?$/u.exec(plain);
  const specific=/^(.+?)は(どこ|いつ|何時|いくら|何円|何色)(?:ですか|でしょうか)?$/u.exec(plain);
  const subject=(request?.[1]??generic?.[1]??specific?.[1])?.trim();
  if (!subject || subject.length<3 ||
      /何|どこ|どれ|どちら|どう|なぜ|いつ|いくら|でしょう/u.test(subject)) return [];
  const field=Object.keys(fieldQuestions).find(name=>subject.endsWith(name));
  if (specific && !fieldQuestions[field]?.includes(specific[2])) return [];

  const aliases=[
    subject+'を教えてください。',
    subject+'を教えてください',
    subject+'について教えてください。',
    subject+'は何ですか？',
    subject+'は何ですか。',
    subject+'は？',
  ];
  for (const form of fieldQuestions[field]??[]) aliases.push(subject+'は'+form+'ですか？');
  return aliases;
}
