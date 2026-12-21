(function (root) {
  function norm(s) {
    return String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  }
  function parseAmount(raw) {
    let s = raw.replace(/\s/g, '');
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/\.\d{1,2}$/.test(s)) s = s.replace(/,/g, '');
    else s = s.replace(/[.,]/g, '');
    const n = parseFloat(s); return isNaN(n) ? null : n;
  }
  function extract(text) {
    const t = norm(text), amounts = [], phones = [];
    const re1 = /(\d[\d\s.,]*\d|\d)\s*(?:MRU|UM|MRO|أوقية|اوقية|ouguiya)/gi;
    const re2 = /(?:montant|amount|المبلغ)\D{0,5}(\d[\d\s.,]*\d|\d)/gi;
    for (const re of [re1, re2]) { let m; while ((m = re.exec(t))) { const a = parseAmount(m[1]); if (a != null) amounts.push(a); } }
    let m; const rp = /(?<!\d)(?:\+?222)?(\d{8})(?!\d)/g;
    while ((m = rp.exec(t))) phones.push(m[1]);
    return { text: t, amounts, phones };
  }
  // يعيد: auto = تطابق قوي وحيد (مبلغ + مرجع/رقم مرسل) ، وإلا review = مراجعة يدوية بين المرشحين
  function classify(rc, pending) {
    const low = rc.text.toLowerCase();
    const cands = pending.filter(t => t.amount != null && rc.amounts.some(a => Math.abs(a - t.amount) < 0.005));
    const strong = cands.filter(t =>
      (t.ref && low.includes(String(t.ref).toLowerCase())) || ((t.phone||t.sender) && rc.phones.includes(t.phone||t.sender)));
    if (strong.length === 1) return { mode: 'auto', transfer: strong[0], candidates: cands };
    return { mode: 'review', transfer: null, candidates: strong.length > 1 ? strong : cands };
  }
  // فحص الإيصال مقابل كل التحويلات (المُدخلة وغير المُدخلة):
  // entered = تطابق قوي مع تحويل سبق إدخاله  |  auto = تطابق قوي وحيد غير مُدخل
  // review = مرشحون غير مؤكدين (مع تنبيه إن وُجد تحويل بنفس المبلغ سبق إدخاله)
  // maybe-entered = لا مرشح مفتوح لكن يوجد تحويل بنفس المبلغ سبق إدخاله  |  none = لا شيء
  function classifyAll(rc, all) {
    const low = rc.text.toLowerCase();
    const amt = t => t.amount != null && rc.amounts.some(a => Math.abs(a - t.amount) < 0.005);
    const strong = t => amt(t) && ((t.ref && low.includes(String(t.ref).toLowerCase())) || ((t.phone || t.sender) && rc.phones.includes(t.phone || t.sender)));
    const open = all.filter(t => t.status === 'pending' || t.status === 'review');
    const done = all.filter(t => t.status === 'entered');
    const sOpen = open.filter(strong), sDone = done.filter(strong);
    if (sDone.length && !sOpen.length) return { mode: 'entered', transfer: sDone[0], entered: sDone, candidates: [] };
    if (sOpen.length === 1 && !sDone.length) return { mode: 'auto', transfer: sOpen[0], entered: [], candidates: sOpen };
    const cands = sOpen.length ? sOpen : open.filter(amt);
    const enteredSame = sDone.length ? sDone : done.filter(amt);
    if (cands.length) return { mode: 'review', transfer: null, entered: enteredSame, candidates: cands };
    if (enteredSame.length) return { mode: 'maybe-entered', transfer: null, entered: enteredSame, candidates: [] };
    return { mode: 'none', transfer: null, entered: [], candidates: [] };
  }
  const api = { norm, parseAmount, extract, classify, classifyAll };
  if (typeof module !== 'undefined') module.exports = api; else root.Match = api;
})(typeof window !== 'undefined' ? window : globalThis);
