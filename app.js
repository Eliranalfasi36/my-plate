// הבקר: ציור המסך, פעולות, קלט, שכבות והיסטוריה.
// כל כפתור מסומן ב-data-a, והפעולה שלו נמצאת ב-ACTIONS בשם הזה.
if (typeof Guide === 'undefined') {
  // הדפדפן הגיש עמוד ישן עם קוד חדש: מרעננים פעם אחת את העמוד
  if (!sessionStorage.getItem('my-plate-fresh')) {
    sessionStorage.setItem('my-plate-fresh', '1');
    fetch(location.href, { cache: 'reload' }).then(() => location.reload());
  }
} else var App = (() => {
  const E = Engine, { S, ui } = Store, $ = id => document.getElementById(id);

  /* ---------- ציור ---------- */

  // מעדכן את הקיים במקום להחליף אותו, כדי לא לאבד מיקוד, מקלדת וגלילה
  function patch(root, html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    children(root, t.content);
  }
  function children(from, to) {
    const old = {}, wanted = new Set();
    for (const c of from.children) if (c.id) old[c.id] = c;
    for (const c of to.children) if (c.id) wanted.add(c.id);
    let cur = from.firstChild;
    for (const next of [...to.childNodes]) {
      let hit = next.id ? old[next.id] : cur && !cur.id && cur.nodeName === next.nodeName ? cur : null;
      if (hit && hit.nodeName !== next.nodeName) hit = null;
      if (!hit) { from.insertBefore(next, cur); continue; }
      while (cur && cur !== hit && !wanted.has(cur.id)) { const gone = cur; cur = cur.nextSibling; gone.remove(); }
      if (hit === cur) cur = cur.nextSibling; else from.insertBefore(hit, cur);
      if (hit.nodeType !== 1) { if (hit.data !== next.data) hit.data = next.data; continue; }
      for (const a of [...hit.attributes]) if (!next.hasAttribute(a.name) && !(a.name === 'open' && hit.nodeName === 'DETAILS')) hit.removeAttribute(a.name);
      for (const a of next.attributes) if (hit.getAttribute(a.name) !== a.value) hit.setAttribute(a.name, a.value);
      children(hit, next);
      if (hit.nodeName === 'INPUT') {
        hit.checked = next.hasAttribute('checked');
        const v = next.getAttribute('value') ?? '';
        if (hit.type !== 'checkbox' && hit.value !== v) { hit.value = v; if ('g' in hit.dataset) flash(hit); }
      } else if (hit.nodeName === 'TEXTAREA') { if (hit.value !== next.value) hit.value = next.value; }
      else if (hit.nodeName === 'SELECT') hit.value = next.value;
    }
    while (cur) { const gone = cur; cur = cur.nextSibling; gone.remove(); }
  }
  // הבהוב קצר על כמות שהשתנתה לבד
  function flash(el) {
    if (el !== document.activeElement && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate?.([{ background: 'var(--sun)' }, { background: 'var(--bg)' }], 1000);
  }

  let drawing = false;
  function draw() {
    if (S.step === null && !Store.target() && !ui.lock) ui.lock = Guide.limit();
    const setup = S.step !== null || !!ui.lock, sheets = ui.layers.length, focused = document.activeElement?.id;
    drawing = true;
    patch($('app'), setup ? Guide.setupScreen() : { day: Screens.dayScreen, foods: Screens.foodsScreen, set: Screens.settingsScreen }[ui.tab]());
    $('nav').hidden = setup;
    patch($('nav'), [['day', 'התפריט'], ['foods', 'המאכלים שלי'], ['set', 'הגדרות']].map(([k, l]) => `<button id="tab${k}" data-a="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${l}</button>`).join(''));
    patch($('layers'), ui.layers.map(Sheet.render).join(''));
    const touring = !setup && !sheets && ui.tab === 'day' && Guide.active();
    patch($('tour'), touring ? Guide.bubble() : '');
    $('app').inert = $('nav').inert = sheets > 0;
    document.documentElement.classList.toggle('locked', sheets > 0);
    document.documentElement.classList.toggle('touring', touring);
    if (touring) Guide.place();
    // מיקוד: מה שהפעולה ביקשה, אחרת נשארים היכן שהיינו
    const want = touring && ui.tourFocus ? 'tt' : ui.focus;
    if (want && $(want)) $(want).focus({ preventScroll: true });
    else if (focused && document.activeElement?.id !== focused) $(focused)?.focus({ preventScroll: true });
    ui.focus = ui.tourFocus = null;
    if (ui.layers.at(-1)?.err) $('layers').querySelector('.bad')?.scrollIntoView({ block: 'nearest' });
    drawing = false;
    Profiles.save();
    const problem = Profiles.takeProblem();
    if (problem) toast(problem, null, '', 15000);
  }

  /* ---------- הודעה עם ביטול ---------- */

  let undo = null, timer, toastText = '';
  function toast(text, back = null, label = 'ביטול', ms = back ? 8000 : 5000) {
    clearTimeout(timer);
    undo = back; toastText = text;
    $('toast').innerHTML = `<span>${Screens.esc(text)}</span>${back ? `<button data-a="undo">${label}</button>` : ''}`;
    $('toast').hidden = false;
    timer = setTimeout(hideToast, ms);
  }
  function hideToast() { clearTimeout(timer); undo = null; toastText = ''; $('toast').hidden = true; }

  /* ---------- שכבות, כפתור חזרה ---------- */

  function openLayer(L, focus) {
    L.from = document.activeElement?.id;
    ui.layers.push(L);
    ui.focus = focus || 't-' + L.type;
    try { history.pushState({ layer: ui.layers.length }, ''); } catch {}
  }
  // סגירה עוברת דרך ההיסטוריה, כדי שכפתור החזרה של הטלפון יתנהג אותו דבר
  function back() {
    if (history.state?.layer === ui.layers.length) history.back();
    else if (ui.layers.length) { closed(ui.layers.pop()); draw(); }
  }
  function closeAll() {
    const n = ui.layers.length;
    ui.layers = [];
    if (n && history.state?.layer === n) history.go(-n);
  }
  function closed(L) {
    ui.focus = $(L.from) ? L.from : ui.layers.length ? 't-' + ui.layers.at(-1).type : null;
    if (L.type === 'food' && !L.saved && JSON.stringify(L.draft) !== L.orig) toast('המאכל לא נשמר.', () => openLayer(L, 'dn'), 'חזרה לטופס');
    if (L.type === 'add') {
      if (L.to === 'meal') { const t = moves(L.shot, L.m); if (t && !L.loaded) toast(t); }
      if (Guide.active()) Guide.sheetClosed();
    }
    if (!ui.layers.length) roll();
  }
  addEventListener('popstate', ev => {
    const depth = ev.state?.layer || 0, had = ui.layers.length;
    while (ui.layers.length > depth) closed(ui.layers.pop());
    if (had !== ui.layers.length) draw();
  });

  /* ---------- מה זז בארוחות האחרות ---------- */

  const shot = () => S.step === null && Store.target() && ui.tab === 'day' ? Store.calc(Store.day()).map(x => ({ k: Store.mealTotal(x).k, p: Store.mealTotal(x).p, eaten: !!x.m.eaten })) : null;
  function moves(before, acted) {
    const after = shot();
    if (!before || !after || before.length !== after.length) return '';
    const l = after.map((a, i) => ({ i, a, b: before[i] })).filter(x => x.i !== acted && !x.a.eaten && !x.b.eaten && (Math.abs(x.a.k - x.b.k) >= 15 || Math.abs(x.a.p - x.b.p) >= 8));
    if (!l.length) return '';
    const { i, a, b } = l[0], n = Screens.num;
    const what = Math.abs(a.k - b.k) >= 15 ? `${n(b.k)} ל-${n(a.k)} קלוריות` : `${n(b.p)} ל-${n(a.p)} גרם חלבון`; // לפעמים רק החלבון זז
    return `${Store.mealName(i, after.length)} עודכנה: ${what}${l.length === 1 ? '' : l.length === 2 ? ', ועוד ארוחה אחת' : `, ועוד ${l.length - 1} ארוחות`}.`;
  }
  const MOVING = ['tap', 'drop', 'state', 'auto', 'size', 'eat', 'uneat', 'extraDel', 'suggest', 'amountSave', 'dishLoad'];

  /* ---------- עזרי פעולות ---------- */

  const mealAt = (i, date = ui.date) => S.days[date].meals[i];
  const itemAt = d => mealAt(d.m).items.find(i => i.id === d.id && i.cat === d.c);
  const top = () => ui.layers.at(-1);
  const addLayer = () => ui.layers.find(L => L.type === 'add');

  // מחליף את תוכן הארוחה ומחזיר פונקציית ביטול
  function setItems(i, items) {
    const date = ui.date, m = mealAt(i), old = m.items;
    m.items = items;
    return () => { mealAt(i, date).items = old; };
  }
  function openAdd(to, extra = {}) {
    Sheet.loadDB(() => draw());
    const favs = S.my.filter(r => r.fav).map(r => r.id);
    openLayer({ type: 'add', to, q: '', cat: '', added: [], favs, recent: Store.recentIds().slice(), mine: S.my.map(r => r.id), shot: shot(), ...extra }, 'q');
  }
  // שומר ברשימה מאכל מהמאגר
  function keep(id, L) {
    if (!Store.get(id)) { const { z, ...f } = Sheet.lookup(id); S.foods[id] = f; }
    if (!Store.inList(id)) { S.my.unshift({ id, fav: 0 }); L.added.push(id); }
  }
  function addToMeal(L, id) {
    const m = mealAt(L.m), x = Store.calc(Store.day())[L.m];
    const f = Store.get(id);
    m.items = Store.planAdd(Store.aim(x, f.cat), Store.live(m), f).items;
    Store.touch(id);
  }
  function switchTo(change) { // מעבר בין משתמשים: בלי ביטולים וחלונות של הקודם
    Profiles.save();
    hideToast(); closeAll();
    const ok = change();
    Store.resetUi();
    scrollTo(0, 0);
    return ok;
  }
  const okDay = d => Array.isArray(d?.meals) && Array.isArray(d.extra) && d.meals.every(m => Array.isArray(m?.items) && (!m.eaten || Array.isArray(m.eaten)));
  // גיבוי תקין: אפשר לטעון אותו ולצייר ממנו את כל המסכים
  function readBackup() {
    const old = Store.copy(S);
    try {
      const o = JSON.parse(ui.bk.trim());
      if (!o.u || !Array.isArray(o.my) || !o.days || typeof o.days !== 'object' || !Object.values(o.days).every(okDay) || !Store.load(o)) throw 0;
      if (S.step === null && Store.target()) { Screens.dayScreen(); Screens.foodsScreen(); Screens.settingsScreen(); } else Guide.setupScreen();
      return o;
    } catch { toast('הטקסט אינו גיבוי תקין. צריך להעתיק אותו במלואו.'); return null; }
    finally { Store.replace(old); }
  }
  const needName = next => !S.name.trim() && (openLayer({ type: 'name', name: '', next }, 'pname'), true);

  /* ---------- פעולות ---------- */
  // כל פעולה מקבלת (ערך, data של הכפתור)

  const ACTIONS = {
    // ניווט
    tab(v) { ui.tab = v; Object.assign(ui, { err: '', ov: null, u: {}, bad: {}, name: null, nameErr: '' }); scrollTo(0, 0); },
    day(v) { ui.date = Store.addDays(ui.date, +v); ui.open = -1; },
    today() { ui.date = Store.today(); ui.open = -1; ui.focus = 'who'; },
    open(v) { ui.open = ui.open === +v ? -1 : +v; },
    more(v) { ui.more[v] = !ui.more[v]; },
    back,
    undo() { const f = undo; hideToast(); f?.(); },

    // ארוחה
    tap(v, d) {
      const x = Store.calc(Store.day())[d.m], f = Store.get(d.id), out = x.m.items.find(i => i.cat === d.c && i.g === null);
      x.m.items = E.tap(Store.aim(x, d.c), Store.live(x.m), f, d.c, Store.stateOf(f), Store.get);
      ui.out[d.m + d.c] = out?.id;
      Store.touch(d.id);
    },
    drop(v, d) {
      const name = Store.get(d.id).n;
      toast(`${name} הוסר מהארוחה.`, setItems(d.m, Store.without(mealAt(d.m).items, { id: d.id, cat: d.c })));
      ui.focus = `plus${d.m}${d.c}`;
    },
    state(v, d) { itemAt(d).st = v; S.stBy[d.id] = v; },
    auto(v, d) { // מאכל אוטומטי אחר באותה קבוצה נשאר בכמות שיש לו עכשיו
      const s = Store.calc(Store.day())[d.m].s.items;
      mealAt(d.m).items.forEach(i => { if (i.cat === d.c && i.g === null) i.g = s.find(x => x.id === i.id)?.g || 0; });
      const it = itemAt(d); it.g = null; delete it.h;
    },
    size(v, d) {
      const m = mealAt(d.i), x = Store.calc(Store.day())[d.i], next = +v ? (m.adj || 0) + v * Balance.STEP : 0, free = x.goal.k - (m.adj || 0);
      if (+v && (free + next < free * .5 || free + next > free * 2)) return toast('זה הגודל הקיצוני לארוחה אחת.');
      if (next) m.adj = next; else delete m.adj;
    },
    eat(v) {
      const x = Store.calc(Store.day())[v], date = ui.date;
      x.m.eaten = x.s.items.filter(i => i.g > 0).map(i => ({ n: i.food.n, g: i.g, cat: i.cat, m: i.m }));
      ui.open = -1; ui.focus = 'mh' + v;
      toast(`${Store.mealName(+v, S.days[date].meals.length)} סומנה כנאכלה.`, () => { mealAt(v, date).eaten = null; });
    },
    uneat(v) {
      mealAt(v).eaten = null;
      ui.open = +v; ui.focus = 'mh' + v;
      toast('הסימון בוטל. אחרי התיקון לוחצים שוב על "אכלתי".');
    },
    suggest(v) {
      const items = Store.suggestMeal(+v);
      if (!items) return toast('לא נמצא צירוף מתאים ברשימה שלך. אפשר להוסיף עוד מאכלים לרשימה.');
      toast('הוחלף בהצעה אחרת.', setItems(v, items));
    },
    vary() {
      const list = Store.suggestDay(), backs = list.map((items, i) => items && setItems(i, items)).filter(Boolean), open = Store.day().meals.filter(m => !m.eaten).length;
      if (!backs.length) return toast('לא נמצאו צירופים מתאימים ברשימה שלך. אפשר להוסיף עוד מאכלים לרשימה.');
      toast(backs.length < open ? `התפריט גוון. ${open - backs.length === 1 ? 'לארוחה אחת' : `ל-${open - backs.length} ארוחות`} לא נמצאה הצעה, והיא נשארה כמו שהיא.` : 'התפריט גוון.', () => backs.forEach(f => f()));
    },

    // חלון ההוספה
    sheetMeal(v, d) { openAdd('meal', { m: +d.m, cat: d.c || '' }); },
    sheetExtra() { openAdd('extra'); },
    sheetList() { openAdd('list'); },
    filter(v) { top().cat = v; $('slist').scrollTop = 0; },
    join(v) { S.join = +v; },
    retry() { Sheet.retry(() => draw()); },
    row(v, d) {
      const L = top(), id = d.id, now = Date.now();
      if (L.last === id && now - L.at < 350) return; // לחיצה כפולה בטעות
      L.last = id; L.at = now;
      if (L.to === 'extra') return openLayer({ type: 'amount', id, g: String(Sheet.lookup(id).u || 100) }, 'amt');
      const unlist = () => { if (L.added.includes(id)) { S.my = S.my.filter(r => r.id !== id); L.added = L.added.filter(x => x !== id); } };
      if (L.to === 'list') return Store.inList(id) ? unlist() : keep(id, L);
      const it = mealAt(L.m).items.find(i => i.id === id);
      if (it) { mealAt(L.m).items = Store.without(mealAt(L.m).items, it); unlist(); return; }
      keep(id, L);
      addToMeal(L, id);
    },
    foodNew() { const L = top(), draft = Sheet.draft(L.q.trim(), L.cat in Store.CATS ? L.cat : ''); openLayer({ type: 'food', to: L.to, draft, orig: JSON.stringify(draft) }, 'dn'); },
    foodEdit(v, d) { const f = Store.copy(Store.get(d.id)); openLayer({ type: 'food', draft: f, orig: JSON.stringify(f) }); },
    dcat(v) { top().draft.cat = v; },
    foodSave() {
      const L = top(), { food, err } = Sheet.check(L.draft);
      if (err) { L.err = err; return; }
      const isNew = !food.id, moved = !isNew && Store.get(food.id).cat !== food.cat, parent = addLayer();
      if (isNew) { food.id = 'u' + Date.now(); S.my.unshift({ id: food.id, fav: 0 }); }
      S.foods[food.id] = food;
      if (moved) { // הקבוצה השתנתה: מעדכנים גם בארוחות ובמנות
        Object.values(S.days).forEach(day => day.meals.forEach(m => m.items = Store.regroup(m.items)));
        S.dishes.forEach(x => x.items = Store.regroup(x.items));
      }
      L.saved = true;
      const hidden = Store.banned(food.n);
      if (hidden) toast('המאכל נשמר, אבל הוא מוסתר כי השם שלו כולל מילה מהרשימה של מה שלא אוכלים.');
      if (isNew && parent) {
        parent.q = ''; parent.added.push(food.id);
        if (L.to === 'meal' && !hidden) addToMeal(parent, food.id);
        if (L.to === 'extra') { ui.layers.pop(); ui.layers.push({ type: 'amount', id: food.id, g: '100', from: L.from }); ui.focus = 'amt'; return; }
      } else if (!hidden) toast('נשמר.');
      back();
    },
    amountSet(v) { top().g = v; top().err = ''; },
    amountSave() {
      const L = top(), g = +L.g, f = Sheet.lookup(L.id), date = ui.date;
      if (!(g > 0 && g <= 3000)) { L.err = 'צריך כמות בגרמים, בין 1 ל-3,000.'; return; }
      const name = f.n + (Screens.stateName(f) ? ', ' + Screens.stateName(f) : ''), x = { n: name, g, m: E.macro(E.vals(f, Store.stateOf(f)), g) };
      Store.day().extra.push(x);
      toast(`${f.n} נוסף ליום.`, () => { const l = S.days[date].extra, i = l.findIndex(y => JSON.stringify(y) === JSON.stringify(x)); if (i >= 0) l.splice(i, 1); });
      back();
    },
    extraDel(v) { const date = ui.date, [x] = S.days[date].extra.splice(v, 1); ui.focus = 'openExtra'; toast(`${x.n} הוסר מהיום.`, () => S.days[date].extra.splice(v, 0, x)); },

    // מנות
    dishName(v, d) {
      const x = Store.calc(Store.day())[d.m], n = c => x.s.items.find(i => i.cat === c)?.food.n.replace(/ \(.*\)/, ''), names = [n('p'), n('c')].filter(Boolean);
      openLayer({ type: 'dish', m: +d.m, name: names.join(' עם ') || x.s.items[0].food.n, list: x.s.items.map(i => i.food.n).join(', ') }, 'dishname');
    },
    dishSave() {
      const L = top(), name = L.name.trim(), x = Store.calc(Store.day())[L.m], old = S.dishes;
      if (!name) return toast('צריך שם למנה.');
      const same = Sheet.clash(L), dish = { id: same?.id || 'm' + Date.now(), name, k: x.goal.k, items: Store.copy(Store.live(x.m)) };
      S.dishes = [dish, ...old.filter(d => d !== same)];
      toast(`"${name}" נשמרה במנות שלי.`, () => S.dishes = old);
      back();
    },
    dishLoad(v, d) {
      const L = top(), x = Store.calc(Store.day())[L.m], dish = S.dishes.find(z => z.id === d.id);
      L.loaded = true;
      toast(`"${dish.name}" נטענה לארוחה.`, setItems(L.m, Store.dishItems(dish, x.goal)));
      back();
    },
    dishDel(v, d) { const i = S.dishes.findIndex(x => x.id === d.id), [x] = S.dishes.splice(i, 1); toast(`המנה "${x.name}" נמחקה.`, () => S.dishes.splice(i, 0, x)); },

    // המאכלים שלי
    fcat(v) { ui.fcat = v; },
    fav(v, d) { const r = S.my.find(r => r.id === d.id); r.fav = r.fav ? 0 : 1; },
    foodDel(v, d) { const i = S.my.findIndex(r => r.id === d.id), [r] = S.my.splice(i, 1); toast(`${Store.get(d.id).n} הוסר מהרשימה.`, () => S.my.splice(i, 0, r)); },

    // הגדרות
    sex(v) { S.u.sex = v; delete ui.bad.sex; }, goal(v) { S.u.goal = v; }, act(v) { S.u.act = +v; },
    meals(v) {
      if (S.n === +v) return;
      const { n, wt } = S, date = Store.today(), day = S.days[date] && Store.copy(S.days[date]);
      S.n = +v; S.wt = null;
      if (day) toast(`מעכשיו ${v} ארוחות ביום.`, () => { S.n = n; S.wt = wt; S.days[date] = day; });
    },
    spread(v) { S.wt = Store.weightPreset(v); },
    weight(v, d) { const w = [...Store.weights()]; w[d.i] = Math.max(2, Math.min(30, w[d.i] + +v)); S.wt = w; },
    weigh(v, d) {
      S.st[d.c] = v;
      for (const id in S.stBy) if (Store.get(id)?.cat === d.c) delete S.stBy[id];
      S.days[Store.today()]?.meals.forEach(m => m.items.forEach(i => { const f = Store.get(i.id); if (f && i.cat === d.c && i.g === null) i.st = Store.stateOf(f); }));
    },
    targetSet() {
      const t = E.targets(S.u), c = Store.target(), o = { k: +(ui.ov?.k ?? c.k), p: +(ui.ov?.p ?? c.p), f: +(ui.ov?.f ?? c.f) };
      if (!(o.k >= t.min)) { ui.err = `אי אפשר לקבוע יעד נמוך מ-${Screens.num(t.min)} קלוריות. ליעד כזה צריך ליווי מקצועי.`; return; }
      if (!(o.k <= 7000 && o.p >= 30 && o.p <= 400 && o.f >= 20 && o.f <= 300) || 4 * o.p + 9 * o.f > o.k) { ui.err = 'המספרים לא מסתדרים יחד: החלבון והשומן צריכים להיכנס בתוך הקלוריות.'; return; }
      S.ov = o; ui.ov = null; ui.err = '';
      toast(o.k < t.bmr ? 'עודכן. היעד נמוך מהצריכה הבסיסית של הגוף, וכדאי להתייעץ עם דיאטנית.' : 'היעד עודכן.');
    },
    targetAuto() { S.ov = null; ui.ov = null; ui.err = ''; },

    // גיבוי
    backup() {
      const text = JSON.stringify(S);
      (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => toast('הגיבוי הועתק. עכשיו מדביקים ושומרים אותו, למשל בהודעה לעצמך.'))
        .catch(() => { ui.bk = text; draw(); $('restoreBox').open = true; $('bk').focus(); $('bk').select(); toast('ההעתקה האוטומטית לא עבדה. הטקסט מסומן, ואפשר להעתיק אותו.'); });
    },
    restore() {
      const o = readBackup(), old = Store.copy(S);
      if (!o) return;
      Store.load(o);
      const name = (S.name || '').trim();
      S.name = name && !Profiles.taken(name) ? name : old.name; // השם של משתמש אחר נשאר שלו
      Store.resetUi();
      scrollTo(0, 0);
      toast('הנתונים שוחזרו.', () => { Store.replace(old); Store.resetUi(); });
    },
    restoreNew() {
      const o = readBackup();
      if (!o || needName('restoreNew')) return;
      const name = Profiles.freeName(typeof o.name === 'string' && o.name ? o.name : 'משתמש משוחזר');
      if (switchTo(() => Profiles.create(JSON.stringify({ ...o, name }), name))) toast(`הגיבוי שוחזר כמשתמש חדש: ${name}. אפשר לשנות את השם בהגדרות.`);
    },

    // משתמשים
    users() { openLayer({ type: 'users' }); },
    userPick(v, d) { if (d.id === Profiles.current()) return back(); switchTo(() => Profiles.use(d.id)); ui.focus = 'who'; },
    userNew() {
      if (needName('userNew')) return;
      const from = Profiles.current();
      if (switchTo(() => Profiles.create())) { ui.from = from; ui.focus = 'stepTitle'; }
    },
    userCancel() { const from = ui.from; switchTo(() => Profiles.cancelNew(from)); },
    nameSave() {
      const L = top(), name = L.name.trim();
      if (!name || Profiles.taken(name)) { L.err = name ? Guide.TAKEN : 'צריך שם, כדי להבדיל בין המשתמשים.'; return; }
      S.name = name;
      Profiles.save();
      ACTIONS[L.next]();
    },
    userDelAsk() { openLayer({ type: 'del' }, 'keep'); },
    userDel() {
      const name = S.name || 'המשתמש';
      let put;
      switchTo(() => { put = Profiles.remove(); });
      ui.focus = S.step === null ? 'who' : 'stepTitle';
      toast(`${name} נמחק.`, () => { closeAll(); put(); Store.resetUi(); scrollTo(0, 0); }, 'ביטול', 12000);
    },

    // הגדרה ראשונה והדרכה
    stepNext() {
      const bad = Guide.invalid();
      if (bad) { ui.focus = bad; return; }
      if (S.step === null) { ui.lock = Store.target() ? 0 : Guide.limit(); return; }
      S.name = S.name.trim();
      if (Guide.step() === Guide.LAST) return finish();
      S.step = Guide.step() + 1;
      ui.focus = 'stepTitle'; scrollTo(0, 0);
    },
    stepBack() { S.step = Guide.step() - 1; ui.bad = {}; ui.focus = 'stepTitle'; scrollTo(0, 0); },
    tourStart() { Guide.start(); },
    tourNo() { S.tour = null; },
    tourNext() { Guide.go(S.tour + 1); },
    tourSkip() { S.tour = null; toast('אפשר לחזור להדרכה מההגדרות.'); },
    tourUndo() { mealAt(ui.tourMeal).items = ui.tourUndo; ui.tourUndo = null; Guide.go(S.tour); },
  };

  // סוף ההגדרה: תפריט ראשון. אם סומנו מועדפים או מה שלא אוכלים, הוא נבנה לפיהם
  function finish() {
    if (!Store.target()) return;
    S.step = null;
    ui.tab = 'day'; ui.date = Store.today();
    const d = Store.day();
    if (S.my.some(r => r.fav) || Store.avoidWords().length) Store.suggestDay(true).forEach((items, i) => { if (items) d.meals[i].items = items; });
    scrollTo(0, 0);
    Guide.start();
  }

  /* ---------- לחיצות ---------- */

  let downOn = null;
  addEventListener('pointerdown', ev => downOn = ev.target, true);
  document.addEventListener('click', ev => {
    const el = ev.target, b = el.closest('[data-a]'), veil = el.classList?.contains('veil');
    if (veil && downOn === el) return back(); // לחיצה מחוץ לחלון
    const touring = Guide.active() && $('bubble');
    if (touring && !el.closest('#bubble, #toast') && !Guide.spotted()?.contains(el)) { ev.preventDefault(); return; }
    if (!b || b.disabled) return;
    act(b.dataset.a, b);
  });
  function act(name, b) {
    const d = { ...b.dataset }, before = MOVING.includes(name) ? shot() : null, said = toastText, count = ui.layers.length;
    const amounts = Guide.active() && ui.tab === 'day' && name === 'tap' ? Store.calc(Store.day())[d.m].s.items.map(({ id, g }) => ({ id, g, saved: Store.copy(mealAt(d.m).items.find(i => i.id === id)) })) : null;
    const at = name === 'open' ? b.getBoundingClientRect().top : null;
    ACTIONS[name](d.v, d);
    if (before) {
      const acted = name === 'extraDel' || name === 'amountSave' ? -1 : name === 'dishLoad' ? ui.layers.at(-1)?.m ?? -1 : +(d.m ?? d.i ?? d.v), text = moves(before, acted);
      if (text) { const mine = toastText && toastText !== said; toast(mine ? toastText + ' ' + text : text, mine ? undo : null); }
    }
    if (Guide.active() && ui.layers.length === count && ['tap', 'open', 'eat', 'vary'].includes(name)) Guide.did(name, amounts);
    draw();
    if (Guide.active()) return;
    const head = name === 'open' || name === 'eat' || name === 'uneat' ? $('mh' + d.v) : null;
    if (head && head === b) scrollBy(0, head.getBoundingClientRect().top - at); // הכותרת שנלחצה נשארת במקום
    else if (head) { const y = head.getBoundingClientRect().top; if (ui.open === +d.v || y < 0 || y > innerHeight * .6) scrollBy(0, y - 12); } // הכפתור היה במקום אחר: הולכים לארוחה
  }

  /* ---------- הקלדה ---------- */

  const number = s => s.replace(',', '.').replace(/[^\d.]/g, ''), digits = s => s.replace(/\D/g, '');
  let typing = null; // {d, g, h, shot}: הכמות לפני עריכה ידנית

  document.addEventListener('focusin', ev => {
    const el = ev.target;
    if (drawing || !('g' in el.dataset)) return;
    const it = itemAt(el.dataset);
    typing = { d: { ...el.dataset }, g: it.g, h: it.h, shot: shot() };
    el.select();
  });
  document.addEventListener('focusout', ev => {
    if (!typing || !('g' in ev.target.dataset)) return;
    const { d, g, h, shot: before } = typing, it = S.days[ui.date]?.meals[d.m]?.items.find(i => i.id === d.id && i.cat === d.c);
    typing = null;
    if (it && it.g === '') { it.g = g; if (h) it.h = h; } // שדה שנשאר ריק חוזר למה שהיה
    const text = moves(before, +d.m);
    if (text) toast(text);
    if (!drawing) draw();
  });

  document.addEventListener('input', ev => {
    const el = ev.target, d = el.dataset, v = el.value, L = top();
    if ('g' in d) { const it = itemAt(d), x = digits(v); it.g = x === '' ? '' : Math.min(3000, +x); delete it.h; }
    else if ('q' in d) { L.q = v; $('slist').scrollTop = 0; }
    else if ('dn' in d) L.draft.n = v;
    else if ('dv' in d) L.draft.s[d.k][d.i] = v;
    else if ('amt' in d) { L.g = digits(v); L.err = ''; }
    else if (d.field) { L[d.field] = v; L.err = ''; }
    else if ('bk' in d) { ui.bk = v; return; }
    else if (d.ov) { (ui.ov = ui.ov || { ...Store.target() })[d.ov] = number(v); }
    else if ('avoid' in d) S.avoid = v;
    else if ('balance' in d) S.balance = el.checked ? 1 : 0;
    else if ('name' in d) typeName(v);
    else if (d.u) typeBody(d.u, el);
    else return;
    draw();
  });
  document.addEventListener('change', ev => {
    const d = ev.target.dataset, k = d.u;
    if ('name' in d && S.step === null && ui.name !== null) { if (!ui.nameErr && !ui.name.trim() && Profiles.others().length) ui.nameErr = 'צריך שם, כי יש במכשיר עוד משתמשים.'; draw(); }
    if (!(k in Screens.LIMITS) || !(k in ui.u)) return;
    // בהגדרות: ערך לא תקין לא נשמר, וגיל צעיר מ-18 עוצר את התפריט
    if (E.targets({ ...S.u, [k]: ui.u[k] }).err === 'minor') { S.u[k] = ui.u[k]; ui.u = {}; ui.lock = 1; ui.bad = { a: 'minor' }; scrollTo(0, 0); }
    else ui.bad[k] = 1;
    draw();
  });
  function typeBody(k, el) {
    if (k === 'med') { S.u.med = el.checked; return; }
    if (k === 'act') { S.u.act = +el.value; return; }
    const v = number(el.value);
    if (S.step !== null || ui.lock) { S.u[k] = v; delete ui.bad[k]; return; }
    if (E.targets({ ...S.u, [k]: v }).err) ui.u[k] = v;
    else { S.u[k] = v; delete ui.u[k]; delete ui.bad[k]; }
  }
  function typeName(v) {
    const name = v.trim();
    ui.name = v; ui.nameErr = '';
    if (S.step !== null) { S.name = v; return; }
    if (name && Profiles.taken(name)) ui.nameErr = Guide.TAKEN;
    else if (name || !Profiles.others().length) S.name = name;
  }

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (ui.layers.length) back();
      else if (Guide.active() && $('bubble')) { ACTIONS.tourSkip(); draw(); }
    }
    if (ev.key !== 'Enter' || ev.target.nodeName !== 'INPUT' || ev.isComposing) return;
    const save = { food: 'foodSave', dish: 'dishSave', amount: 'amountSave', name: 'nameSave' }[top()?.type];
    if (save) { ev.preventDefault(); act(save, { dataset: {} }); }
    else if (S.step !== null && !ui.layers.length) { ev.preventDefault(); act('stepNext', { dataset: {} }); }
    else ev.target.blur();
  });

  /* ---------- זמן, לשוניות, מקלדת ---------- */

  // אפליקציה שנשארה פתוחה אחרי חצות עוברת לבד ליום החדש
  let seen = Store.today();
  function roll() {
    const t = Store.today();
    if (t === seen) return false;
    if (ui.date === seen) { if (ui.layers.length) closeAll(); ui.date = t; ui.open = -1; typing = null; }
    seen = t;
    return true;
  }
  // נתונים שהשתנו בלשונית אחרת
  function refresh() {
    const change = Profiles.sync();
    if (change === 'gone') { hideToast(); closeAll(); Profiles.start(); Store.resetUi(); toast('המשתמש נמחק בלשונית אחרת.'); }
    else if (change) { hideToast(); closeAll(); typing = null; }
    if (roll() || change) draw();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  addEventListener('focus', refresh);
  addEventListener('storage', refresh);
  setInterval(refresh, 60000);

  // גובה המסך הפנוי כשהמקלדת פתוחה
  const view = self.visualViewport;
  function measure() {
    const s = document.documentElement.style, h = view ? view.height : innerHeight, t = view ? view.offsetTop : 0;
    s.setProperty('--vh', h + 'px'); s.setProperty('--vt', t + 'px'); s.setProperty('--kb', Math.max(0, innerHeight - h - t) + 'px');
  }
  view?.addEventListener('resize', measure);
  view?.addEventListener('scroll', measure);
  addEventListener('resize', () => { measure(); Guide.active() && Guide.place(); });

  /* ---------- התחלה ---------- */

  measure();
  history.scrollRestoration = 'manual';
  if (history.state?.layer) history.replaceState(null, '');
  navigator.storage?.persist?.().catch(() => {}); // בקשה מהדפדפן לא למחוק את הנתונים

  const hot = self.claude?.hot;
  hot?.snapshot?.(() => ({ S, ui }));
  function boot(saved) {
    Profiles.start();
    if (saved?.S) { Store.load(saved.S); Object.assign(ui, saved.ui, { layers: [] }); }
    if (Guide.active() && S.step === null && Store.target()) Guide.go(S.tour); // הדרכה שנקטעה ממשיכה מאותו שלב
    draw();
    document.fonts?.ready.then(() => Guide.active() && Guide.place());
  }
  hot?.ready ? hot.ready(boot) : boot(hot?.data);

  if (!self.claude && 'serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  return { draw };
})();
