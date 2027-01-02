// החלונות שעולים מלמטה. כל חלון הוא שכבה ב-ui.layers: {type, ...}. מחזירים HTML בלבד.
var Sheet = (() => {
  const E = Engine, { S, ui, CATS } = Store, { esc, num, icon, seg, units, main, stateName } = Screens;

  /* ---------- המאגר ---------- */

  let db = null, state = ''; // state: '', loading, failed
  const clean = s => s.replace(/["'׳״,()]/g, ' ').replace(/\s+/g, ' ').trim();
  function loadDB(done) {
    if (db || state) return;
    state = 'loading';
    fetch('foods.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(rows => {
      db = new Map(rows.map(([code, n, ...v]) => {
        let cat = E.guess(v);
        if (cat === 'p' && !v[1]) cat = 'c'; // אלכוהול ודומיו: קלוריות בלי חלבון
        return ['d' + code, { id: 'd' + code, n, cat, s: { x: v }, z: clean(n) }];
      }));
      state = ''; done();
    }).catch(() => { state = 'failed'; done(); });
  }
  const retry = done => { state = ''; loadDB(done); };
  const lookup = id => Store.get(id) || db?.get(id);

  // חיפוש ברשימה שלי ובכל המאגר. mine: מה שהיה ברשימה כשהחלון נפתח, כדי שהסדר לא יקפוץ אחרי הוספה
  function search(q, mine) {
    const words = clean(q).split(' '), seen = new Set(), out = [];
    const add = (f, z) => {
      if (seen.has(f.id)) return;
      seen.add(f.id);
      if (!words.every(w => z.includes(w)) || Store.banned(f.n)) return;
      const parts = z.split(' '), starts = words.every(w => parts.some(p => p.startsWith(w)));
      out.push([z.length - (mine.includes(f.id) ? 60 : 0) - (starts ? 25 : 0) - (z.startsWith(words[0]) ? 15 : 0) - (parts.includes(words[0]) ? 10 : 0), f]);
    };
    Store.known().forEach(f => add(f, clean(f.n) + (f.s.r && f.s.c ? ' נא מבושל' : '')));
    db?.forEach(f => { if (!Store.get(f.id)) add(f, f.z); });
    return out.sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }

  /* ---------- מסגרת ---------- */

  const frame = (key, title, body, { end = '', foot = '', tall = '' } = {}) => `<div class="sheet ${tall}" role="dialog" aria-modal="true" aria-labelledby="t-${key}"><div class="shead"><h2 id="t-${key}" tabindex="-1">${title}</h2>${end || `<button class="sq" data-a="back" aria-label="סגירה">${icon('x')}</button>`}</div>${body}${foot ? `<div class="sfoot">${foot}</div>` : ''}</div>`;
  const render = (L, i) => `<div class="veil" id="veil${i}-${L.type}" ${i < ui.layers.length - 1 ? 'inert' : ''}>${{ add, food, dish, amount, users, name, del }[L.type](L)}</div>`;

  /* ---------- הוספת מאכל ---------- */
  // L.to: meal לארוחה, extra למה שנאכל מחוץ לתפריט, list לרשימת המאכלים

  function add(L) {
    const day = L.to === 'meal' && Store.day(), ctx = day ? Store.calc(day)[L.m] : null;
    const title = ctx ? 'הוספה ל' + Store.mealName(L.m, day.meals.length) : L.to === 'extra' ? 'מה נאכל?' : 'הוספה לרשימה';
    const filters = [['', 'הכל'], ...Object.entries(CATS), ...(ctx ? [['dish', 'המנות שלי']] : [])];
    return frame('add', title, `
      <div class="stools"><div class="find">${icon('search')}<input id="q" type="search" data-q value="${esc(L.q)}" placeholder="חיפוש מאכל" aria-label="חיפוש מאכל ברשימה ובמאגר" autocomplete="off" autocorrect="off" enterkeyhint="search"></div>
        <div class="strip" role="group" aria-label="סינון לפי קבוצה">${filters.map(([v, l]) => `<button class="pill" data-a="filter" data-v="${v}" aria-pressed="${L.cat === v}">${l}</button>`).join('')}</div></div>
      <div class="slist" id="slist">${ctx ? nowIn(ctx, L) : ''}${L.q.trim().length > 1 && L.cat !== 'dish' ? found(L, ctx) : browse(L, ctx)}
        ${L.cat === 'dish' ? '' : '<div class="manual"><p>המאכל לא כאן? אפשר להעתיק את הערכים מהאריזה.</p><button class="line" id="manualAdd" data-a="foodNew">הוספה לפי האריזה</button></div>'}</div>`,
      { end: '<button class="go" data-a="back" id="done">סיום</button>', tall: 'tall' });
  }

  // מה יש בארוחה כרגע, כדי לראות את הכמויות משתנות תוך כדי הוספה
  function nowIn({ s, goal: t }, L) {
    const items = s.items.map(i => `<span class="it" style="--k:var(--${i.cat})">${esc(i.food.n)} <b>${i.g} ג׳</b></span>`).join('');
    const mixable = L.cat !== 'dish' && L.cat !== 'v' && s.items.some(i => i.cat !== 'v' && (i.auto || i.h) && (!L.cat || i.cat === L.cat));
    return `<div class="now"><p><b>בארוחה עכשיו</b>, ${num(s.total.k)} מתוך ${num(t.k)} קלוריות</p><p>${items || 'עוד אין מאכלים.'}</p>
      ${mixable ? `<span class="lbl2">כשכבר יש מאכל מאותה קבוצה:</span>${seg('join', 'כשכבר יש מאכל מאותה קבוצה', [['1', 'לשלב את שניהם'], ['0', 'להחליף את הקיים']], S.join ? 1 : 0)}` : ''}</div>`;
  }

  // לפני הקלדה: מנות, מועדפים, אחרונים, ושאר הרשימה
  function browse(L, ctx) {
    if (L.cat === 'dish') return dishes(S.dishes.filter(d => !L.q.trim() || d.name.includes(L.q.trim()))) || `<p class="empty">${S.dishes.length ? 'לא נמצאה מנה מתאימה.' : 'עוד אין מנות שמורות. בארוחה פתוחה לוחצים על "שמירה כמנה", והיא תחכה כאן.'}</p>`;
    const ok = f => f && !Store.banned(f.n) && (!L.cat || f.cat === L.cat), used = new Set();
    const part = (title, ids) => {
      const l = [...new Set(ids)].filter(id => !used.has(id)).map(lookup).filter(ok);
      l.forEach(f => used.add(f.id));
      return l.length ? `<h3>${title}</h3>${l.map(f => row(f, L, ctx)).join('')}` : '';
    };
    if (L.to === 'list') {
      const gone = STAPLES.filter(f => !L.mine.includes(f.id)).map(f => f.id);
      return part('נוספו עכשיו', L.added.filter(id => !gone.includes(id))) + part('מאכלי בסיס שהוסרו מהרשימה', gone) || '<p class="empty">מקלידים שם של מאכל, ובוחרים מתוך יותר מ-4,000 מאכלים במאגר.</p>';
    }
    return (ctx && !L.cat ? dishes(S.dishes.slice(0, 3)) : '')
      + part('מועדפים', L.favs) + part('אחרונים', L.recent.slice(0, 8)) + part(L.cat ? `עוד ${CATS[L.cat]} מהרשימה` : 'שאר הרשימה שלי', [...L.added, ...L.mine]);
  }

  function found(L, ctx) {
    loadDB(() => App.draw());
    const all = search(L.q, L.mine), hit = L.cat ? all.filter(f => f.cat === L.cat) : all, other = L.cat ? all.filter(f => f.cat !== L.cat) : [];
    const named = ctx && !L.cat ? dishes(S.dishes.filter(d => d.name.includes(L.q.trim()))) : '';
    return `${state === 'loading' ? '<p class="empty" role="status">טוען את המאגר…</p>' : state === 'failed' ? '<div class="note bad" role="alert">המאגר לא נטען, לכן החיפוש הוא רק ברשימה שלך. <button class="link" data-a="retry">לנסות שוב</button></div>' : ''}
      ${named}${hit.slice(0, 40).map(f => row(f, L, ctx)).join('')}${hit.length > 40 ? '<p class="empty">יש עוד תוצאות. מילה נוספת תמקד את החיפוש.</p>' : ''}
      ${other.length ? `<h3>${hit.length ? 'בקבוצות אחרות' : `לא נמצא בקבוצת ${CATS[L.cat]}, אבל יש בקבוצות אחרות`}</h3>${other.slice(0, 10).map(f => row(f, L, ctx)).join('')}` : ''}
      ${!hit.length && !other.length && !named && state !== 'loading' ? `<p class="empty" role="status">לא נמצא "${esc(L.q.trim())}".</p>` : ''}`;
  }

  // שורת מאכל: לחיצה מוסיפה, ולחיצה נוספת מסירה
  function row(f, L, ctx) {
    const v = E.vals(f, Store.stateOf(f)), name = `${esc(f.n)}${stateName(f) ? ` <span class="mut">${stateName(f)}</span>` : ''}`;
    const line = (on, sub, amount, act) => `<button class="res ${on ? 'added' : ''}" id="r${esc(f.id)}" data-a="row" data-id="${esc(f.id)}" ${L.to === 'extra' ? '' : `aria-pressed="${on}"`} style="--k:var(--${f.cat})"><span class="rname">${name}<small>${sub}</small></span><span class="ramt">${amount}</span><span class="rbtn">${act}</span></button>`;
    const per = `<i class="dot"></i>${f.cat === 'v' ? CATS.v + ', ' : main(f.cat, E.macro(v, 100)) + ' ו-'}${num(v[0])} קלוריות ל-100 ג׳`;
    if (L.to === 'extra') return line(false, per, '', icon('plus'));
    if (L.to === 'list') return Store.inList(f.id) ? line(true, 'ברשימה שלך', '', L.added.includes(f.id) ? 'הסרה' : icon('check')) : line(false, per, '', icon('plus'));
    const inMeal = ctx.s.items.find(i => i.id === f.id);
    if (inMeal) return line(true, `נמצא בארוחה${units(f, inMeal.g) ? ', ' + units(f, inMeal.g) : ''}`, `<b>${inMeal.g} ג׳</b>${main(inMeal.cat, inMeal.m)}`, 'הסרה');
    const plan = Store.planAdd(Store.aim(ctx, f.cat), Store.live(ctx.m), f), out = plan.out.map(id => lookup(id)?.n).filter(Boolean);
    return line(false, per + (out.length ? `<span class="warn">יחליף את ${esc(out.join(', '))}</span>` : ''), plan.g > 0 ? `<b>${plan.g} ג׳</b>${main(f.cat, E.macro(v, plan.g))}` : 'אין מקום', icon('plus'));
  }

  function dishes(list) {
    const l = list.filter(d => Screens.dishText(d));
    return l.length ? `<h3>המנות שלי</h3>${l.map(d => `<div class="dish"><button class="res" id="dish${esc(d.id)}" data-a="dishLoad" data-id="${esc(d.id)}"><span class="rname">${esc(d.name)}<small>${esc(Screens.dishText(d))}</small></span><span class="rbtn">לבחירה</span></button><button class="sq" data-a="dishDel" data-id="${esc(d.id)}" aria-label="מחיקת המנה ${esc(d.name)}">${icon('trash')}</button></div>`).join('')}` : '';
  }

  /* ---------- מאכל חדש או עריכה ---------- */

  const draft = (n = '', cat = '') => ({ n, cat, s: { x: ['', '', '', ''] } });
  function food(L) {
    const d = L.draft, states = ['r', 'c', 'x'].filter(k => d.s[k]), values = ['קלוריות', 'חלבון', 'שומן', 'פחמימה'];
    return frame('food', d.id ? 'עריכת מאכל' : 'מאכל חדש מהאריזה', `<div class="sbody">
      <label><span>שם המאכל</span><input id="dn" data-dn value="${esc(d.n)}" maxlength="80" autocomplete="off" enterkeyhint="next"></label>
      ${states.map(k => `<h3>הערכים ל-100 גרם${k === 'x' ? '' : ', ' + Store.STATES[k]}</h3><div class="two">${values.map((l, i) => `<label><span>${l}${i ? ' בגרם' : ''}</span><input id="d${k}${i}" data-dv data-k="${k}" data-i="${i}" inputmode="decimal" autocomplete="off" maxlength="6" enterkeyhint="next" value="${esc(d.s[k][i])}"></label>`).join('')}</div>`).join('')}
      <div><span class="lbl2">לאיזו קבוצה הוא שייך</span>${seg('dcat', 'קבוצה', Object.entries(CATS), d.cat)}${d.cat ? '' : '<p class="sm mut">בלי בחירה, הקבוצה תיקבע לפי הערכים.</p>'}</div>
      ${L.err ? `<p class="note bad" role="alert">${L.err}</p>` : ''}</div>`,
      { foot: `<button class="go wide" data-a="foodSave">${!d.id && L.to === 'meal' ? 'שמירה והוספה לארוחה' : 'שמירה'}</button>` });
  }

  // בודק את הטופס. מחזיר {food} או {err}
  function check(d) {
    const s = {};
    if (!d.n.trim()) return { err: 'חסר שם למאכל.' };
    for (const k in d.s) {
      const x = d.s[k].map(z => z === '' ? NaN : +String(z).replace(',', '.'));
      if (x.some(z => !(z >= 0))) return { err: 'צריך למלא את כל ארבעת הערכים במספרים. אם באריזה רשום 0, כותבים 0.' };
      if (x[0] > 900 || x[1] + x[2] + x[3] > 101) return { err: 'הערכים לא אפשריים ל-100 גרם. כדאי לבדוק מול האריזה.' };
      const est = 4 * x[1] + 9 * x[2] + 4 * x[3];
      if (Math.abs(est - x[0]) > Math.max(40, x[0] * .35)) return { err: `הקלוריות לא מתאימות לרכיבים: לפי החלבון, השומן והפחמימה יוצאות בערך ${num(est)}.` };
      s[k] = x;
    }
    const all = Object.values(s), cat = d.cat || E.guess(all[0]);
    if (cat === 'p' && !all.every(x => x[1] > 0) || cat === 'f' && !all.every(x => x[2] > 0)) return { err: `כדי להיות בקבוצת ${CATS[cat]} המאכל צריך להכיל ${CATS[cat]}.` };
    return { food: { ...d, n: d.n.trim(), cat, s, own: 1 } };
  }

  /* ---------- שם למנה, כמות שנאכלה ---------- */

  const clash = L => S.dishes.find(d => d.name === L.name.trim());
  const dish = L => frame('dish', 'שמירה כמנה', `<div class="sbody"><label><span>שם המנה</span><input id="dishname" data-field="name" value="${esc(L.name)}" maxlength="40" autocomplete="off" enterkeyhint="done"></label>
    <p class="mut">${esc(L.list)}</p>${clash(L) ? '<p class="note" role="status">כבר יש מנה בשם הזה. השמירה תחליף אותה.</p>' : '<p class="sm mut">המנה תופיע בחלון ההוספה של כל ארוחה, והכמויות יתאימו לארוחה.</p>'}</div>`,
    { foot: `<button class="go wide" data-a="dishSave">${clash(L) ? 'החלפת המנה הקיימת' : 'שמירה'}</button>` });

  function amount(L) {
    const f = lookup(L.id), v = E.vals(f, Store.stateOf(f)), g = +L.g;
    const quick = f.u ? [1, 2, 3].map(q => [q * f.u, units(f, q * f.u).replace('כ-', '')]) : [50, 100, 150, 200].map(x => [x, x + ' ג׳']);
    return frame('amount', 'כמה נאכל?', `<div class="sbody"><p><b>${esc(f.n)}</b> ${stateName(f)}</p><label><span>כמות בגרמים</span><input id="amt" data-amt inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="4" value="${esc(L.g)}"></label>
      <div class="row">${quick.map(([x, l]) => `<button class="line" data-a="amountSet" data-v="${x}" aria-pressed="${g === x}">${l}</button>`).join('')}</div>
      <p role="status">${g > 0 ? `${num(v[0] * g / 100)} קלוריות, חלבון ${num(v[1] * g / 100)}, פחמימה ${num(v[3] * g / 100)}, שומן ${num(v[2] * g / 100)} גרם` : ''}</p>${L.err ? `<p class="note bad" role="alert">${L.err}</p>` : ''}</div>`,
      { foot: '<button class="go wide" data-a="amountSave">הוספה ליום</button>' });
  }

  /* ---------- משתמשים ---------- */

  const users = () => frame('users', 'מי משתמש?', `<div class="sbody"><div class="ulist">${Profiles.list().map(p => { const on = p.id === Profiles.current(); return `<button class="res ${on ? 'added' : ''}" id="user${esc(p.id)}" data-a="userPick" data-id="${esc(p.id)}" ${on ? 'aria-current="true"' : ''}>${icon('user')}<span class="rname">${esc(p.name || (p.pending ? 'הגדרה שלא הסתיימה' : 'בלי שם'))}</span><span class="rbtn">${on ? 'עכשיו' : 'מעבר'}</span></button>`; }).join('')}</div>
    <button class="go wide" id="userNew" data-a="userNew">${icon('plus')}משתמש חדש</button>
    <p class="sm mut">לכל אחד תפריט, יעדים ומאכלים משלו. המשתמשים שמורים רק במכשיר הזה ובלי סיסמה, לכן כל מי שמשתמש במכשיר יכול לפתוח אותם. במכשיר אחר אותו קישור נפתח ריק.</p></div>`);

  // שם למשתמש הקיים, לפני שמצטרף עוד אחד
  const name = L => frame('name', 'איך קוראים לך?', `<div class="sbody"><p>כדי להבדיל בין המשתמשים, צריך שם גם למשתמש שכבר קיים כאן.</p><label><span>שם המשתמש הקיים</span><input id="pname" data-field="name" value="${esc(L.name)}" maxlength="30" autocomplete="off" enterkeyhint="done"></label>${L.err ? `<p class="note bad" role="alert">${L.err}</p>` : ''}</div>`,
    { foot: '<button class="go wide" data-a="nameSave">המשך</button>' });

  const del = () => { const who = esc(S.name || 'המשתמש הנוכחי'); return frame('del', `למחוק את ${who}?`, `<div class="sbody"><p>כל הנתונים של ${who} יוסרו מהאפליקציה: הפרטים, התפריטים, המאכלים והמנות. אפשר לבטל רק בשניות שאחרי המחיקה.</p>${Profiles.others().length ? '<p>המשתמשים האחרים לא ישתנו.</p>' : '<p>זה המשתמש היחיד, לכן האפליקציה תחזור למסך הפתיחה.</p>'}</div>`,
    { foot: `<div class="stack"><button class="line danger" data-a="userDel">מחיקת ${who}</button><button class="go" id="keep" data-a="back">להשאיר</button></div>` }); };

  return { render, loadDB, retry, lookup, search, draft, check, clash };
})();
