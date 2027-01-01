// מנוע החישוב: פונקציות טהורות, בלי מסך ובלי שמירה.
// ערכים תזונתיים נשמרים תמיד כ-{k: קלוריות, p: חלבון, f: שומן, c: פחמימה}.
var Engine = (() => {
  const SRC = .8; // חלק החלבון שמגיע ממקור החלבון; השאר מגיע מפחמימות וירקות
  const KEYS = ['k', 'p', 'f', 'c'];
  const ACT = [1.2, 1.375, 1.55, 1.725]; // מקדם פעילות לפי מספר אימונים
  const r5 = x => Math.max(0, Math.round(x / 5) * 5); // עיגול ל-5 גרם

  /* ---------- יעדים יומיים ---------- */

  const carb = (k, p, f) => Math.max(0, Math.round((k - 4 * p - 9 * f) / 4));

  function targets(u) {
    const w = +u.w, h = +u.h, a = +u.a, o = { notes: [] };
    if (!(w >= 30 && w <= 300 && h >= 120 && h <= 230 && a >= 10 && a <= 100 && u.sex)) return { err: 'missing' };
    if (a < 18) return { err: 'minor' };

    const bmi = w / (h / 100) ** 2;
    const bmr = 10 * w + 6.25 * h - 5 * a + (u.sex === 'm' ? 5 : -161); // מיפלין סנט ג'אור
    const tdee = bmr * ACT[u.act || 0];

    // מצב רפואי או תת משקל: לא מחשבים גירעון
    let goal = u.goal || 'keep';
    if (u.med && goal !== 'keep') { goal = 'keep'; o.notes.push('med'); }
    if (bmi < 18.5 && goal === 'lose') { goal = 'keep'; o.notes.push('under'); }

    // רצפת קלוריות
    let k = tdee * (goal === 'lose' ? .85 : goal === 'gain' ? 1.1 : 1);
    const floor = Math.max(bmr, u.sex === 'm' ? 1500 : 1200);
    if (k < floor) { k = floor; o.notes.push('floor'); }

    // במשקל גבוה החלבון מחושב לפי משקל מותאם
    const ref = 25 * (h / 100) ** 2, pw = bmi > 30 ? ref + .25 * (w - ref) : w;
    let p = pw * ({ lose: 2, keep: 1.6, gain: 1.8 }[goal]), f = k * .28 / 9;
    k = Math.round(k / 10) * 10; p = Math.round(p); f = Math.round(f);
    return Object.assign(o, { k, p, f, c: carb(k, p, f), bmr: Math.round(bmr), tdee: Math.round(tdee), min: u.sex === 'm' ? 1500 : 1200 });
  }

  // חלוקת היעד היומי בין הארוחות לפי משקלות
  function split(t, weights) {
    const s = weights.reduce((a, b) => a + b, 0) || 1;
    return weights.map(w => ({ k: t.k * w / s, p: t.p * w / s, f: t.f * w / s, c: t.c * w / s }));
  }

  /* ---------- ערכים של מאכל ---------- */

  const vals = (food, st) => food.s[st] || food.s.c || food.s.x || food.s.r; // ערכים ל-100 גרם
  const macro = (v, g) => ({ k: v[0] * g / 100, p: v[1] * g / 100, f: v[2] * g / 100, c: v[3] * g / 100 });
  const sum = l => l.reduce((a, b) => { KEYS.forEach(x => a[x] += b[x]); return a; }, { k: 0, p: 0, f: 0, c: 0 });

  /* ---------- כמויות בארוחה ---------- */

  // פריט: {id, st, cat, g}. g===null אומר "השלם אוטומטית את מה שנשאר"
  function solve(t, items, get) {
    const L = items
      .map(i => ({ ...i, food: get(i.id) }))
      .filter(i => i.food)
      .map(i => ({ ...i, v: vals(i.food, i.st), auto: i.g === null, g: i.g === null ? 0 : +i.g || 0 }));
    const tot = f => sum(L.filter(f).map(i => macro(i.v, i.g)));
    const one = c => L.find(i => i.cat === c && i.auto);
    let a;
    if (a = one('v')) a.g = 100;
    if (a = one('p')) a.g = a.v[1] > 0 ? r5((t.p * SRC - tot(i => i.cat === 'p').p) / a.v[1] * 100) : 0;
    if (a = one('f')) { // חלבון שמן מקטין קודם את תוספת השומן
      const used = tot(i => i.cat !== 'c'), byFat = t.f - used.f, byK = t.k - used.k - tot(i => i.cat === 'c').k;
      a.g = a.v[2] > 0 ? Math.max(0, Math.round(Math.min(byFat / a.v[2], byK / a.v[0]) * 100)) : 0;
    }
    if (a = one('c')) a.g = a.v[0] > 0 ? r5((t.k - tot(() => true).k) / a.v[0] * 100) : 0; // והפחמימה סוגרת את הקלוריות
    L.forEach(i => i.m = macro(i.v, i.g));
    const total = sum(L.map(i => i.m));
    return { items: L, total, left: t.k - total.k, leftP: t.p * SRC - tot(i => i.cat === 'p').p };
  }

  // לחיצה על מאכל: ממלא את מה שנשאר בקבוצה, ואם לא נשאר מקום מחליף את הקיים
  function tap(t, items, food, cat, st, get) {
    if (items.some(i => i.id === food.id && i.cat === cat)) return items.filter(i => !(i.id === food.id && i.cat === cat));
    const it = { id: food.id, st, cat, g: null };
    if (cat === 'v') return [...items, { ...it, g: 100 }];
    let rest = items.filter(i => i.cat !== cat || i.g !== null);
    const next = solve(t, [...rest, it], get), me = next.items.find(i => i.id === food.id && i.cat === cat);
    if (rest.some(i => i.cat === cat) && me.g < 5 && cat !== 'f') rest = rest.filter(i => i.cat !== cat);
    return [...rest, it];
  }

  // הכמות שתתקבל אם ילחצו על המאכל
  function preview(t, items, food, cat, st, get) {
    const on = items.some(i => i.id === food.id && i.cat === cat);
    const l = on ? items : tap(t, items, food, cat, st, get);
    return solve(t, l, get).items.find(i => i.id === food.id && i.cat === cat).g;
  }

  // ניחוש הקבוצה של מאכל לפי הערכים שלו
  function guess(v) {
    const [k, p, f, c] = v;
    if (k < 50 && p < 5 && f < 2) return 'v';
    const e = { p: p * 4 * 1.4, f: f * 9, c: c * 4 };
    return Object.keys(e).sort((a, b) => e[b] - e[a])[0];
  }

  return { targets, carb, split, solve, tap, preview, vals, macro, sum, guess, ACT };
})();
if (typeof module !== 'undefined') module.exports = Engine;
