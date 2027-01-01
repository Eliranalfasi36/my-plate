// המצב של המשתמש הנוכחי: רשימת המאכלים, היעדים ובניית היום. בלי HTML ובלי שמירה (ראו profiles.js).
var Store = (() => {
  const E = Engine;
  const CATS = { p: 'חלבון', c: 'פחמימה', f: 'שומן', v: 'ירקות' };
  const STATES = { r: 'נא', c: 'מבושל' };
  const NAMES = {
    3: ['ארוחת בוקר', 'ארוחת צהריים', 'ארוחת ערב'],
    4: ['ארוחת בוקר', 'ארוחת צהריים', 'ארוחת ביניים', 'ארוחת ערב'],
    5: ['ארוחת בוקר', 'ביניים בבוקר', 'ארוחת צהריים', 'ביניים אחר הצהריים', 'ארוחת ערב'],
    6: ['ארוחת בוקר', 'ביניים בבוקר', 'ארוחת צהריים', 'ביניים אחר הצהריים', 'ארוחת ערב', 'לפני השינה'],
  };
  // סוג כל ארוחה: b בוקר, n צהריים, e ערב, s ו-s2 ביניים
  const KIND = { 3: ['b', 'n', 'e'], 4: ['b', 'n', 's', 'e'], 5: ['b', 's2', 'n', 's', 'e'], 6: ['b', 's2', 'n', 's', 'e', 's2'] };
  // התפריט הראשון, לפי סוג הארוחה
  const DEFAULTS = {
    b: [['p', 494], ['c', 2062], ['f', 3223], ['v', 3793]],
    n: [['p', 8803], ['c', 2730], ['f', 4443], ['v', 3663]],
    s: [['p', 9707], ['c', 8199], ['f', 1815]],
    e: [['p', 1561], ['c', 3449], ['f', 1898], ['v', 3839]],
    s2: [['p', 532], ['c', 2566], ['f', 1858]],
  };

  /* ---------- מבנה הנתונים ---------- */

  const fresh = () => ({
    v: 1,
    name: '',                                   // שם פרטי, לא חובה
    u: { act: 1, goal: 'keep' },                // פרטי הגוף
    ov: null,                                   // יעד ידני
    n: 4, wt: null,                             // מספר ארוחות וחלוקה ביניהן
    st: { p: 'r', c: 'c' }, stBy: {},           // שקילה: ברירת מחדל ולפי מאכל
    my: STAPLES.map(f => ({ id: f.id, fav: 0 })), // המאכלים שלי
    foods: {},                                  // מאכלים שנוספו או נערכו
    avoid: '',                                  // מה לא אוכלים
    days: {},                                   // {תאריך: {meals, extra, t: יעד, w: משקלות, ts: יעד כל ארוחה}}
    dishes: [],                                 // מנות שמורות: {id, name, k, items}
    recent: [],                                 // מאכלים אחרונים
    join: 1,                                    // בהוספה: 1 לשלב עם הקיים, 0 להחליף אותו
    balance: 1,                                 // התאמת הארוחות הבאות אוטומטית
    step: 0,                                    // שלב בהגדרה הראשונה, null אחרי שהסתיימה
    tour: null,                                 // שלב בהדרכה, 'offer' להציע, null בלי
  });
  const S = fresh();
  // מצב התצוגה, לא נשמר
  const freshUi = () => ({ tab: 'day', open: -1, date: iso(new Date()), more: {}, out: {}, seen: {}, fcat: '', layers: [], lock: 0, from: null, focus: null, tourFocus: null, tourMeal: null, tourDiff: '', tourUndo: null, u: {}, ov: null, bk: '', err: '', bad: {}, name: null, nameErr: '' });
  const ui = freshUi();
  const resetUi = () => Object.assign(ui, freshUi());

  // ממזג נתונים שמורים, גם מגרסה קודמת, עם ברירות מחדל לשדות חדשים
  function load(o) {
    if (!o || !o.u || !Array.isArray(o.my)) return false;
    const next = { ...fresh(), ...o };
    if (!Array.isArray(next.dishes)) next.dishes = [];
    if (!Array.isArray(next.recent)) next.recent = [];
    if (!('step' in o)) { // נתונים מהגרסה הקודמת: לא עוברים שוב הגדרה, רק מציעים הדרכה
      const ready = !E.targets(next.u).err;
      next.step = ready ? null : 0;
      next.tour = ready ? 'offer' : null;
    }
    replace(next);
    return true;
  }
  function replace(next) {
    Object.keys(S).forEach(k => delete S[k]);
    Object.assign(S, next);
  }
  /* ---------- עזרים ---------- */

  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const toDate = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
  const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const copy = o => JSON.parse(JSON.stringify(o));
  const mealName = (i, count = S.n) => (NAMES[count] || [])[i] || 'ארוחה ' + (i + 1);

  /* ---------- מאכלים ---------- */

  const staple = id => STAPLES.find(f => f.id === id);
  const get = id => S.foods[id] || staple(id);
  const stateOf = f => { const w = S.stBy[f.id] || S.st[f.cat] || 'c'; return f.s[w] ? w : Object.keys(f.s)[0]; };
  const avoidWords = () => S.avoid.split(/[,\n]/).map(x => x.trim()).filter(x => x.length > 1);
  const banned = n => avoidWords().some(w => n.includes(w));
  const inList = id => S.my.some(r => r.id === id);
  // כל המאכלים המוכרים, פעם אחת כל אחד, בלי מה שלא אוכלים
  function known() {
    const m = new Map(STAPLES.map(f => [f.id, f]));
    Object.values(S.foods).forEach(f => m.set(f.id, f));
    return [...m.values()].filter(f => !banned(f.n));
  }
  const mine = () => S.my.map(r => ({ fav: r.fav, f: get(r.id) })).filter(r => r.f && !banned(r.f.n));
  function touch(id) { S.recent = [id, ...S.recent.filter(x => x !== id)].slice(0, 20); }
  function recentIds() { // מי שעוד לא הוסיף כלום רואה את מה שבתפריט מהימים האחרונים
    if (S.recent.length) return S.recent;
    const days = Object.keys(S.days).sort().slice(-3).reverse();
    return [...new Set(days.flatMap(k => S.days[k].meals.flatMap(m => m.items.map(i => i.id))))];
  }

  /* ---------- יעדים ---------- */

  function target() {
    const t = E.targets(S.u);
    if (t.err) return null;
    return S.ov ? { ...t, ...S.ov, c: E.carb(S.ov.k, S.ov.p, S.ov.f) } : t;
  }
  const baseWeights = n => KIND[n].map(k => k[0] === 's' ? 6 : 10);
  const weights = () => S.wt && S.wt.length === S.n ? S.wt : baseWeights(S.n);
  function weightPreset(v) { // null: ביניים קטנה מארוחה עיקרית
    const n = S.n, b = baseWeights(n);
    return !v ? null : v === 'even' ? b.map(() => 10) : b.map((x, i) => Math.round(x * (1 + .4 * (v === 'am' ? 1 : -1) * (1 - 2 * i / (n - 1)))));
  }

  /* ---------- היום ---------- */

  function defaults(i) {
    return DEFAULTS[KIND[S.n][i]].map(([cat, code]) => {
      const f = get('s' + code) || STAPLES.find(x => x.cat === cat);
      return f && !banned(f.n) ? { id: f.id, cat, st: stateOf(f), g: cat === 'v' ? 100 : null } : null;
    }).filter(Boolean);
  }

  // מחזיר את היום המוצג. יום חדש ממשיך את התפריט של היום הקודם
  function day(date = ui.date) {
    const t = target();
    let d = S.days[date];
    if (!d) {
      const prev = Object.keys(S.days).filter(k => k < date).sort().pop();
      const src = prev && S.days[prev].meals.length === S.n ? S.days[prev].meals : null;
      d = S.days[date] = { meals: Array.from({ length: S.n }, (_, i) => ({ items: src ? copy(src[i].items) : defaults(i), eaten: null })), extra: [], t: null };
    }
    if (!d.t || date >= today()) { // ימים שעברו נשארים עם היעד שהיה בהם
      d.t = { k: t.k, p: t.p, f: t.f, c: t.c };
      d.w = weights().slice();
      while (d.meals.length < S.n) d.meals.push({ items: defaults(d.meals.length), eaten: null });
      if (d.meals.length > S.n) d.meals = d.meals.filter((m, i) => i < S.n || m.eaten);
      while (d.w.length < d.meals.length) d.w.push(0);
    }
    return d;
  }
  const live = m => m.items.filter(i => { const f = get(i.id); return f && !banned(f.n); }); // מאכל שהוסתר יוצא גם מארוחות קיימות
  const dayPlan = (d, more) => Balance.plan({ target: d.t, weights: d.w, meals: d.meals.map(m => ({ items: live(m), eaten: m.eaten, adj: m.adj })), extras: d.extra.map(x => x.m), get, on: !!S.balance, ...more });
  // חישוב כל הארוחות: {goal, t, base, s, moved} כמו ב-Balance.plan, ו-m: הארוחה
  function calc(d, date = ui.date) {
    if (date < today()) { // ימים שעברו לא מחושבים מחדש: לכל ארוחה היעד שהיה לה
      const base = E.split(d.t, d.w);
      return d.meals.map((m, i) => { const t = d.ts?.[i] || base[i]; return { t, goal: t, base: t, s: E.solve(t, live(m), get), moved: false, m }; });
    }
    const L = dayPlan(d).map((x, i) => ({ ...x, m: d.meals[i] }));
    d.ts = L.map(x => x.t);
    return L;
  }
  // היעד לחישוב מאכל שמוסיפים: השומן מול היעד המורחב, השאר מול היעד של הארוחה
  const aim = (x, cat) => cat === 'f' ? x.t : x.goal;
  const mealTotal = x => x.m.eaten ? E.sum(x.m.eaten.map(i => i.m)) : x.s.total;

  /* ---------- שינויים בארוחה ---------- */

  const same = (a, b) => a.id === b.id && a.cat === b.cat;

  /* מה יקרה אם מוסיפים מאכל מתוך חלון ההוספה: {items, g, out}.
     לשלב: המאכל האוטומטי הקיים יורד לחצי (h מסמן זאת) והחדש משלים את השאר.
     להחליף, או כשאין מקום לשניהם: כמו לחיצה רגילה במנוע. out: מה יוצא מהארוחה. */
  function planAdd(t, items, food) {
    const cat = food.cat, st = stateOf(food), find = id => id === food.id ? food : get(id);
    const amount = l => E.solve(t, l, find).items.find(i => i.id === food.id && i.cat === cat).g;
    if (S.join && cat !== 'v') {
      const cur = E.solve(t, items, find).items.find(i => i.cat === cat && i.auto), least = cat === 'f' ? 1 : 5;
      if (cur && cur.g >= 2 * least) {
        const half = cat === 'f' ? Math.round(cur.g / 2) : Math.round(cur.g / 10) * 5;
        const next = [...items.map(i => same(i, cur) ? { ...i, g: half, h: 1 } : i), { id: food.id, st, cat, g: null }];
        const g = amount(next);
        if (g >= least) return { items: next, g, out: [] };
      }
    }
    const base = S.join ? items : items.filter(i => !(i.cat === cat && i.h));
    const next = E.tap(t, base, food, cat, st, find);
    return { items: next, g: amount(next), out: items.filter(i => !next.some(x => same(x, i))).map(i => i.id) };
  }

  // הסרת מאכל. אם נשאר מאכל שהוקטן לחצי בשבילו, הוא חוזר לכמות אוטומטית
  function without(items, it) {
    const left = items.filter(i => !same(i, it)).map(i => ({ ...i })), peers = left.filter(i => i.cat === it.cat);
    const half = peers.filter(i => i.h).pop();
    if (half && !peers.some(i => i.g === null)) { half.g = null; delete half.h; }
    return left;
  }

  // מתאים פריטים לקבוצה העדכנית של המאכל (אם נערכה), עם מאכל אוטומטי אחד לכל היותר בקבוצה
  function regroup(items) {
    const auto = {};
    return items.map(i => ({ ...i, cat: get(i.id)?.cat || i.cat })).map(i => i.cat === 'v' && i.g === null ? { ...i, g: 100 } : i)
      .filter(i => i.g !== null || !auto[i.cat] && (auto[i.cat] = 1));
  }

  // טעינת מנה שמורה לארוחה: כמויות שהוקטנו לחצי מותאמות ליחס בין היעדים
  const dishItems = (dish, t) => regroup(copy(dish.items))
    .map(i => i.h && dish.k ? { ...i, g: Math.max(1, Math.round(i.g * t.k / dish.k)) } : i);

  /* ---------- הצעות מגוונות ---------- */

  const slotOf = (i, count) => ['n', 'e'].includes((KIND[count] || KIND[6])[i]) ? 'main' : 'light';
  const candidates = () => mine().map(({ f, fav }) => {
    const b = staple(f.id) || {};
    return { id: f.id, n: f.n, cat: f.cat, s: f.s, st: stateOf(f), fav, t: f.cat === b.cat ? b.t : f.t, max: b.max };
  });
  const usedBefore = date => [1, 2].flatMap(n => S.days[addDays(date, -n)]?.meals || []).flatMap(m => m.items.map(i => i.id));

  // הצעה אחרת לארוחה אחת. אותו צירוף לא חוזר עד שנגמרות האפשרויות
  function suggestMeal(i, rand) {
    const d = day(), x = calc(d)[i], used = {}, key = ui.date + '/' + i;
    usedBefore(ui.date).forEach(id => used[id] = Suggest.RECENT);
    d.meals.forEach((m, j) => m.items.forEach(it => used[it.id] = Math.max(used[it.id] || 0, j === i ? Suggest.CURRENT : Suggest.TODAY)));
    const ask = seen => Suggest.meal({ target: x.goal, slot: slotOf(i, d.meals.length), foods: candidates(), used, seen, rand });
    const cur = ['p', 'c', 'f'].map(c => x.m.items.find(it => it.cat === c)?.id).join('+'), seen = [...(ui.seen[key] || []), cur];
    let r = ask(seen);
    if (!r) { ui.seen[key] = []; r = ask([cur]); } else ui.seen[key] = seen;
    return r && r.items;
  }
  // הצעה לכל הארוחות שעוד לא נאכלו. null בארוחה שלא השתנתה
  function suggestDay(firm, rand) {
    const d = day(), L = dayPlan(d, { perfect: true });
    return Suggest.day({
      meals: d.meals.map((m, i) => ({ target: L[i].goal, slot: slotOf(i, d.meals.length), keep: !!m.eaten, items: firm && !m.eaten ? [] : m.items })),
      foods: candidates(), recent: usedBefore(ui.date), rand, firm,
    }).map(r => r && r.items);
  }

  return {
    S, ui, CATS, STATES, fresh, resetUi, load, replace, iso, toDate, addDays, today, copy, mealName,
    get, staple, stateOf, avoidWords, banned, inList, known, mine, touch, recentIds, target, weights, weightPreset,
    day, live, calc, aim, mealTotal, planAdd, without, regroup, dishItems, suggestMeal, suggestDay,
  };
})();
