// המסכים הראשיים: היום, המאכלים שלי, הגדרות. כל פונקציה מחזירה HTML ולא משנה נתונים.
// כל טקסט מהמשתמש או מהמאגר עובר דרך esc.
var Screens = (() => {
  const E = Engine, { S, ui, CATS, STATES } = Store;

  /* ---------- עזרי תצוגה ---------- */

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const num = x => Math.round(x).toLocaleString('he-IL');
  const ICONS = {
    plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4 4L19 7', down: 'M6 9l6 6 6-6', search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM16 16l4 4',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', next: 'M15 6l-6 6 6 6', prev: 'M9 6l6 6-6 6',
    shuffle: 'M4 7h4l8 10h4M4 17h4l2-2.5M14 9.5L16 7h4M18 4.5L20.5 7L18 9.5M18 14.5L20.5 17L18 19.5', user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM4 21q0-7 8-7t8 7',
  };
  const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
  // בחירה אחת מתוך כמה. o: [[ערך, תווית]]
  const seg = (action, label, o, cur, data = '') => `<div class="seg" role="group" aria-label="${label}">${o.map(([v, l]) =>
    `<button data-a="${action}" ${data} data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  const header = (title, text) => `<header class="top"><div class="in"><h1>${title}</h1>${text ? `<p class="lead">${text}</p>` : ''}</div></header>`;
  const stateName = f => f.s.r || f.s.c ? STATES[Store.stateOf(f)] || '' : '';
  // "כ-2 ביצים" ליד הגרמים, במאכלים שנספרים ביחידות
  function units(f, g) {
    if (!f.u || !(g > 0)) return '';
    const q = Math.round(g / f.u * 2) / 2;
    return q > 0 ? `כ-${q} ${f.un === 'ביצה' && q !== 1 ? 'ביצים' : esc(f.un)}` : '';
  }

  // כמה יש במאכל מהרכיב העיקרי של הקבוצה שלו, לפי הכמות בפועל: "28 ג׳ חלבון"
  const MAIN = { p: 'חלבון', c: 'פחמימה', f: 'שומן' };
  const main = (cat, m) => MAIN[cat] ? `${m[cat] > 0 && m[cat] < 1 ? 'פחות מ-1' : num(m[cat])} ג׳ ${MAIN[cat]}` : `${num(m.k)} קלוריות`;

  /* ---------- היום ---------- */

  function plate(sum, t) {
    const parts = [['p', sum.p * 4], ['c', sum.c * 4], ['f', sum.f * 9]], all = parts.reduce((a, b) => a + b[1], 0) || 1;
    const fill = { p: '#c92f22', c: '#f0a63a', f: '#71831b' }, text = { p: '#fff', c: '#231815', f: '#fff' };
    const at = (r, x) => [(200 + r * Math.cos(x)).toFixed(1), (150 + r * Math.sin(x)).toFixed(1)];
    let a = -Math.PI / 2;
    const ring = parts.map(([k, v]) => {
      const s = v / all * Math.PI * 2 * .9999, b = a + s, [x, y] = at(83, a + s / 2), big = s > Math.PI ? 1 : 0;
      const path = `<path d="M${at(110, a)}A110 110 0 ${big} 1 ${at(110, b)}L${at(54, b)}A54 54 0 ${big} 0 ${at(54, a)}Z" fill="${fill[k]}" stroke="#fff" stroke-width="4"/>`;
      const label = s > .6 ? `<text x="${x}" y="${y}" fill="${text[k]}" font-weight="700" font-size="16">${CATS[k]}</text><text x="${x}" y="${+y + 18}" fill="${text[k]}" font-size="16">${num(sum[k])} ג׳</text>` : '';
      a = b;
      return path + label;
    }).join('');
    return `<svg id="plate" class="plate" viewBox="0 6 400 296" direction="rtl" text-anchor="middle" role="img" aria-label="התפריט היום: ${num(sum.k)} קלוריות מתוך ${num(t.k)}, ${num(sum.p)} גרם חלבון, ${num(sum.c)} גרם פחמימה, ${num(sum.f)} גרם שומן">
      <ellipse cx="204" cy="162" rx="141" ry="138" fill="#00000026"/><circle cx="200" cy="150" r="140" fill="#fff"/><circle cx="200" cy="150" r="118" fill="#f4eee4"/>${ring}<circle cx="200" cy="150" r="52" fill="#fff"/>
      <text x="200" y="152" font-size="28" font-weight="700" fill="#231815">${num(sum.k)}</text><text x="200" y="172" font-size="16" fill="#231815">קלוריות</text>
      <g class="cutlery"><path d="M22 62v52q0 12 9 15v108q0 9 6 9t6-9V129q9-3 9-15V62h-5v44h-5V62h-10v44h-5V62z"/><path d="M362 60q18 24 18 70l-10 8v99q0 9-6 9t-6-9V60z"/></g></svg>`;
  }

  // סיכום היום במילים ניטרליות
  const dayLine = (k, goal) => Math.abs(k - goal) <= Math.max(50, goal * .03) ? `בתפריט ${num(k)} קלוריות, היעד ${num(goal)}.` : `היום יוצא כ-${num(Math.round(Math.abs(k - goal) / 10) * 10)} קלוריות ${k > goal ? 'מעל היעד' : 'מתחת ליעד'} (${num(goal)}).`;

  const bar = (k, label, v, t) => `<div class="bar" style="--k:var(--${k})"><span>${label}</span><i><b style="width:${Math.min(100, v / t * 100 || 0)}%"></b></i><span><strong>${num(v)}</strong> מתוך ${num(t)} ג׳</span></div>`;

  function dayScreen() {
    const d = Store.day(), L = Store.calc(d), D = Store.toDate(ui.date), isToday = Store.today() === ui.date;
    const extras = d.extra.map(x => x.m);
    const plan = E.sum([...L.map(Store.mealTotal), ...extras]);
    const ate = E.sum([...L.filter(x => x.m.eaten).map(Store.mealTotal), ...extras]);
    const open = d.meals.some(m => !m.eaten);
    return `<header class="top"><div class="in">
      <button class="who" id="who" data-a="users" aria-haspopup="dialog" aria-label="${S.name ? esc(S.name) + ', ' : ''}החלפת משתמש">${icon('user')}<span>${S.name ? 'היי ' + esc(S.name) : 'משתמש'}</span>${icon('down')}</button>
      <div class="day"><button data-a="day" data-v="-1" aria-label="ליום הקודם">${icon('prev')}</button>
        <div><h1>${isToday ? 'היום' : D.toLocaleDateString('he-IL', { weekday: 'long' })}</h1><p>${D.toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })}</p></div>
        <button data-a="day" data-v="1" aria-label="ליום הבא">${icon('next')}</button></div>
      ${isToday ? '' : '<p class="center"><button class="line" data-a="today">חזרה להיום</button></p>'}
      ${plate(plan, d.t)}
      <p class="center plan">${dayLine(plan.k, d.t.k)}<br>${ate.k ? `נאכלו ${num(ate.k)}, נשארו ${num(Math.max(0, d.t.k - ate.k))}.` : 'עוד לא סומן מה נאכל.'}</p>
      <div class="bars">${bar('p', 'חלבון שנאכל', ate.p, d.t.p)}${bar('c', 'פחמימה שנאכלה', ate.c, d.t.c)}${bar('f', 'שומן שנאכל', ate.f, d.t.f)}</div></div></header>
    <div class="in">
      ${S.tour === 'offer' ? `<div class="note offer"><span>רוצים סיור קצר? הוא מראה איך מחליפים ומוסיפים מאכלים.</span><div class="row"><button class="line" data-a="tourStart">לסיור</button><button data-a="tourNo">לא תודה</button></div></div>` : ''}
      ${open ? `<div class="vary"><button class="line" id="vary" data-a="vary">${icon('shuffle')}גיוון התפריט</button><details id="how"><summary>איך התפריט נבנה?</summary><p>היעדים מחושבים מהפרטים שלך ומתחלקים בין הארוחות. האפליקציה מציעה תפריט ראשון מרשימת המאכלים, ומשם אפשר להחליף מה שרוצים: השינויים נשמרים ועוברים גם ליום הבא. "גיוון התפריט" מציע שילובים אחרים לארוחות שעוד לא נאכלו.</p></details></div>` : ''}
      ${L.map((x, i) => meal(x, i, L)).join('')}
      <section class="extra"><h2>אכלתי משהו אחר</h2><p class="mut">משהו שנאכל מחוץ לתפריט נספר ביעד היומי${S.balance ? ', והארוחות שעוד לא נאכלו מותאמות לפיו' : ''}.</p>
        ${d.extra.map((x, i) => `<div class="food"><div>${esc(x.n)}<small>${esc(x.g)} ג׳, ${num(x.m.k)} קלוריות, חלבון ${num(x.m.p)}, פחמימה ${num(x.m.c)}, שומן ${num(x.m.f)} ג׳</small></div><button class="sq" data-a="extraDel" data-v="${i}" aria-label="הסרת ${esc(x.n)}">${icon('x')}</button></div>`).join('')}
        <button class="line wide" id="openExtra" data-a="sheetExtra">${icon('plus')}הוספת משהו שאכלתי</button></section></div>`;
  }

  function meal(x, i, L) {
    const { m, s, goal: t } = x, count = L.length, editable = ui.date >= Store.today(), reached = ui.date <= Store.today(), later = S.balance && editable && L.slice(i + 1).some(y => !y.m.eaten), open = ui.open === i, tot = Store.mealTotal(x), name = Store.mealName(i, count);
    const list = m.eaten ? m.eaten : s.items.map(e => ({ n: e.food.n, g: e.g, cat: e.cat, m: e.m }));
    const order = Object.keys(CATS), short = list.filter(e => e.g > 0).sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat)).map(e => `<span class="it"${e.cat ? ` style="--k:var(--${esc(e.cat)})"` : ''}>${esc(e.n)} <b>${esc(e.g)} ג׳</b><small>${main(e.cat, e.m)}</small></span>`).join('');
    const gap = m.eaten || Math.abs(s.left) <= slack(t) ? '' : s.left > 0 ? `נשארו עוד ${num(s.left)}` : `${num(-s.left)} מעל החלק שלה`;
    return `<article class="meal ${m.eaten ? 'done' : ''} ${open ? 'open' : ''}" id="meal${i}">
      <h3 class="headwrap"><button class="head" id="mh${i}" data-a="open" data-v="${i}" aria-expanded="${open}"><span class="mname">${name}${m.eaten ? `<span class="tick">${icon('check')}נאכל</span>` : ''}</span><span class="kcal"><b>${num(tot.k)}</b> קלוריות${gap ? `<em>${gap}</em>` : ''}</span>${icon('down')}${open && !m.eaten ? '' : `<span class="sum">${short || 'עוד לא נבחרו מאכלים'}</span>`}${x.moved ? '<span class="moved">הותאמה לפי הארוחות הקודמות</span>' : ''}</button></h3>
      ${m.eaten ? `<div class="row quick"><button class="line" id="un${i}" data-a="uneat" data-v="${i}">${icon('edit')}תיקון או ביטול</button></div>`
      : !open ? `<div class="row quick">${reached ? `<button class="go" id="eat${i}" data-a="eat" data-v="${i}" aria-label="אכלתי את ${name}">${icon('check')}אכלתי</button>` : ''}<button class="line" id="ch${i}" data-a="open" data-v="${i}" aria-label="שינוי ${name}">${icon('edit')}שינוי</button></div>` : `
      <div class="row acts"><button class="line" id="add${i}" data-a="sheetMeal" data-m="${i}">${icon('plus')}הוספה לארוחה</button><button class="line" id="sug${i}" data-a="suggest" data-v="${i}">${icon('shuffle')}הצעה אחרת</button></div>
      ${Object.keys(CATS).map(c => group(x, i, c)).join('')}
      ${status(s, t, later)}
      ${editable ? size(i, m.adj || 0, later) : ''}
      ${s.items.length ? `<button class="link" id="sv${i}" data-a="dishName" data-m="${i}">שמירה כמנה, לשימוש חוזר</button>` : ''}
      <div class="mealbar"><div class="mbsum"><b>${num(tot.k)} קלוריות</b><small>חלבון ${num(tot.p)}, פחמימה ${num(tot.c)}, שומן ${num(tot.f)}</small><small>השינויים נשמרים לבד</small></div>
        <button class="line" id="cl${i}" data-a="open" data-v="${i}">${reached ? 'סגירה' : 'סיום'}</button>${reached ? `<button class="go" id="eat${i}" data-a="eat" data-v="${i}">${icon('check')}אכלתי</button>` : ''}</div>`}</article>`;
  }

  const slack = t => Math.max(15, t.k * .04);
  // משפט אחד כשהארוחה לא נסגרת על היעד
  // later: יש אחריה ארוחות שיתאימו את עצמן
  function status(s, t, later) {
    let h = '';
    if (s.left < -slack(t)) h = `הארוחה גדולה ב-${num(-s.left)} קלוריות מהחלק שלה. ${later ? 'הארוחות הבאות הותאמו.' : ''}${s.items.some(i => i.cat === 'p' && i.auto && i.v[2] > 8) ? ' מקור החלבון שומני ותפס את מקום הפחמימה. מקור רזה יותר ישאיר לה מקום.' : ''}`;
    else if (s.left > slack(t)) h = `נשארו ${num(s.left)} קלוריות. ${s.items.some(i => i.cat === 'c') ? 'אפשר להוסיף עוד פחמימה והכמות תתאים לבד.' : 'בחירת פחמימה תשלים אותן.'}${later ? ' מה שיישאר יעבור לארוחות הבאות.' : ''}`;
    if (s.leftP > 5 && s.items.some(i => i.cat === 'p')) h += ` חסרים ${num(s.leftP)} גרם חלבון. מקור נוסף ישלים אותם${later ? ', או שהם יעברו הלאה' : ''}.`;
    return h ? `<p class="note">${h}</p>` : '';
  }

  // ארוחה גדולה או קטנה יותר, בצעדים של 50 קלוריות, רק להיום
  const size = (i, adj, later) => `<div class="size"><div><b>גודל הארוחה היום</b><small>${adj ? `${num(Math.abs(adj))} קלוריות ${adj > 0 ? 'יותר' : 'פחות'} מהרגיל` : later ? 'הארוחות הבאות יתאימו את עצמן' : 'לפי החלוקה הרגילה'}</small></div>
    <button class="line sq" id="sm${i}" data-a="size" data-i="${i}" data-v="-1" aria-label="ארוחה קטנה יותר ב-50 קלוריות">−</button><button class="line sq" id="bg${i}" data-a="size" data-i="${i}" data-v="1" aria-label="ארוחה גדולה יותר ב-50 קלוריות">+</button>${adj ? `<button class="link" data-a="size" data-i="${i}" data-v="0">איפוס</button>` : ''}</div>`;

  // קבוצה בארוחה פתוחה: קודם מה שנבחר, ומתחתיו חלופות בלחיצה אחת
  const SHOWN = 4;
  function group(x, mi, c) {
    const { m, s } = x, t = Store.aim(x, c);
    const chosen = s.items.filter(i => i.cat === c), key = mi + c;
    const rest = Store.mine().filter(r => r.f.cat === c && !chosen.some(i => i.id === r.f.id))
      .sort((a, b) => (b.f.id === ui.out[key]) - (a.f.id === ui.out[key]) || b.fav - a.fav); // מה שהוחלף עכשיו ראשון, כדי לחזור אליו
    const list = ui.more[key] ? rest : rest.slice(0, SHOWN), auto = chosen.filter(i => i.auto);
    const label = c === 'v' || !chosen.length ? (chosen.length ? 'להוסיף:' : 'לבחור:') : !auto.length ? 'להשלים עם:' : chosen.length > 1 ? `להחליף את ${esc(auto[0].food.n)} ב:` : 'להחליף ב:';
    const data = f => `data-m="${mi}" data-c="${c}" data-id="${esc(f.id)}"`;

    const picked = i => {
      const f = i.food, raw = m.items.find(z => z.id === i.id && z.cat === c), both = f.s.r && f.s.c, k = `${mi}${c}${esc(f.id)}`;
      const info = [units(f, i.g), raw.h ? 'חצי מהכמות' : i.auto || c === 'v' ? '' : 'כמות קבועה', i.g > 0 ? '' : 'אין לו מקום בארוחה'].filter(Boolean).join(', ');
      return `<div class="on" id="on${k}"><div class="name">${esc(f.n)}${!both && stateName(f) ? ` <span class="mut">${stateName(f)}</span>` : ''}<small class="nut">${main(c, i.m)}${c === 'v' ? '' : `, ${num(i.m.k)} קלוריות`}</small>${info ? `<small>${info}</small>` : ''}</div>
        <label class="grams"><input id="g${k}" data-g ${data(f)} inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="4" value="${esc(raw.g ?? i.g)}" aria-label="כמות ${esc(f.n)} בגרמים"><span>ג׳</span></label>
        <button class="sq" data-a="drop" ${data(f)} aria-label="הסרת ${esc(f.n)}">${icon('x')}</button>
        ${both || raw.h || (!i.auto && c !== 'v') ? `<div class="row opts">${both ? seg('state', 'איך שוקלים', [['r', STATES.r], ['c', STATES.c]], i.st, data(f)) : ''}${!i.auto && c !== 'v' ? `<button class="link" data-a="auto" ${data(f)}>להתאים לבד</button>` : ''}</div>` : ''}</div>`;
    };
    const swap = ({ f, fav }) => {
      const st = Store.stateOf(f), g = E.preview(t, Store.live(m), f, c, st, Store.get);
      return `<button class="chip" id="pk${mi}${c}${esc(f.id)}" data-a="tap" ${data(f)}><span>${esc(f.n)}${fav ? ' <i aria-label="מועדף">★</i>' : ''}</span><b>${g > 0 ? `${g} ג׳ <small>${main(c, E.macro(E.vals(f, st), g))}</small>` : 'אין מקום'}</b></button>`;
    };
    return `<div class="grp" id="grp${key}" style="--k:var(--${c})"><div class="grphead"><h4>${CATS[c]}</h4><button class="sq" id="plus${key}" data-a="sheetMeal" data-m="${mi}" data-c="${c}" aria-label="הוספה לקבוצת ${CATS[c]}">${icon('plus')}</button></div>
      ${chosen.map(picked).join('')}
      ${rest.length ? `<p class="lbl">${label}</p><div class="chips" id="sw${key}">${list.map(swap).join('')}</div>${rest.length > SHOWN ? `<button class="link" data-a="more" data-v="${key}" aria-expanded="${!!ui.more[key]}">${ui.more[key] ? 'להציג פחות' : `עוד ${rest.length - SHOWN} אפשרויות`}</button>` : ''}` : chosen.length ? '' : '<p class="mut">אין ברשימה שלך מאכלים מהקבוצה הזו. אפשר להוסיף בכפתור הפלוס.</p>'}</div>`;
  }

  /* ---------- המאכלים שלי ---------- */

  function foodsScreen() {
    const cats = ui.fcat ? [ui.fcat] : Object.keys(CATS);
    const row = ({ id, fav }) => {
      const f = Store.get(id), v = E.vals(f, Store.stateOf(f));
      return `<div class="food" id="f${esc(id)}"><button class="star" data-a="fav" data-id="${esc(id)}" aria-pressed="${!!fav}" aria-label="מועדף: ${esc(f.n)}">${fav ? '★' : '☆'}</button>
        <div>${esc(f.n)} <span class="mut">${stateName(f)}</span>${Store.banned(f.n) ? ' <b class="sm">מוסתר, לפי מה שסומן שלא אוכלים</b>' : ''}<small>ל-100 ג׳: ${num(v[0])} קלוריות, חלבון ${esc(v[1])}, פחמימה ${esc(v[3])}, שומן ${esc(v[2])}</small></div>
        <button class="sq" id="ed${esc(id)}" data-a="foodEdit" data-id="${esc(id)}" aria-label="עריכת ${esc(f.n)}">${icon('edit')}</button><button class="sq" data-a="foodDel" data-id="${esc(id)}" aria-label="הסרת ${esc(f.n)} מהרשימה">${icon('x')}</button></div>`;
    };
    return `${header('המאכלים שלי', 'המאכלים שכאן מוצעים בארוחות. כוכב מעלה מאכל לראש הרשימה ומגדיל את הסיכוי שיופיע בהצעות.')}<div class="in">
      <button class="go wide" id="openList" data-a="sheetList">${icon('plus')}הוספת מאכל לרשימה</button>
      <div class="filter">${seg('fcat', 'סינון לפי קבוצה', [['', 'הכל'], ...Object.entries(CATS)], ui.fcat)}</div>
      ${cats.map(c => { const l = S.my.filter(r => Store.get(r.id)?.cat === c).sort((a, b) => b.fav - a.fav); return `<section><h2 style="color:var(--${c})">${CATS[c]}</h2>${l.map(row).join('') || '<p class="mut">אין כאן מאכלים עדיין.</p>'}</section>`; }).join('')}
      <section><h2>המנות שלי</h2>${S.dishes.map(dishRow).join('') || '<p class="mut">מנה היא ארוחה מוכנה שחוזרים אליה. בארוחה פתוחה לוחצים על "שמירה כמנה".</p>'}</section>
      <p class="sm mut">הערכים הם ל-100 גרם, ממאגר התזונה הלאומי של משרד הבריאות (data.gov.il). במוצר ארוז כדאי לעדכן לפי התווית. המאגר לא כולל מידע על אלרגנים.</p></div>`;
  }
  const dishText = d => d.items.map(i => Store.get(i.id)).filter(f => f && !Store.banned(f.n)).map(f => f.n).join(', ');
  const dishRow = d => `<div class="food"><div>${esc(d.name)}<small>${esc(dishText(d) || 'כל המאכלים במנה מוסתרים')}</small></div><button class="sq" data-a="dishDel" data-id="${esc(d.id)}" aria-label="מחיקת המנה ${esc(d.name)}">${icon('trash')}</button></div>`;

  /* ---------- הגדרות ---------- */

  const NOTES = {
    med: 'סימנת הריון, הנקה או מצב רפואי, לכן היעד הוא שמירה על המשקל. את היעד המדויק צריך לקבל מרופא או מדיאטנית.',
    under: 'המשקל כבר נמוך ביחס לגובה, לכן לא חושב גירעון. היעד הוא שמירה על המשקל, וכדאי להתייעץ עם רופא או דיאטנית.',
    floor: 'היעד הועלה כדי לא לרדת מתחת לצריכה הבסיסית של הגוף.',
  };
  const MINOR = 'החישוב מתאים לגיל 18 ומעלה. מתחת לגיל הזה הצרכים שונים, וכדאי לבנות תפריט עם הורה ודיאטנית.';
  const LIMITS = { a: ['גיל', 10, 100, 'גיל'], h: ['גובה בס״מ', 120, 230, 'גובה בסנטימטרים'], w: ['משקל בק״ג', 30, 300, 'משקל בקילוגרמים'] };
  const ACTIVITY = ['כמעט בלי', '1 עד 3', '3 עד 5', '6 ומעלה'];
  const GOALS = [['lose', 'ירידה'], ['keep', 'שמירה'], ['gain', 'עלייה במסה']];

  // שדה מספר של פרטי הגוף, עם הודעת שגיאה לידו
  function bodyField(k) {
    const [label, lo, hi, what] = LIMITS[k], v = ui.u[k] ?? S.u[k] ?? '', bad = ui.bad[k];
    return `<label><span>${label}</span><input id="u${k}" data-u="${k}" inputmode="decimal" enterkeyhint="next" autocomplete="off" maxlength="5" value="${esc(v)}" ${bad ? `aria-invalid="true" aria-describedby="e${k}"` : ''}>${bad ? `<em class="err" id="e${k}" role="alert">${bad === 'minor' ? MINOR : `צריך ${what} בין ${lo} ל-${hi}.`}</em>` : ''}</label>`;
  }
  const nameField = required => `<label class="w"><span>שם פרטי${required ? '' : ' (לא חובה)'}</span><input id="name" data-name value="${esc(ui.name ?? S.name)}" maxlength="30" autocomplete="off" enterkeyhint="done" ${ui.nameErr ? 'aria-invalid="true" aria-describedby="ename"' : ''}>${ui.nameErr ? `<em class="err" id="ename" role="alert">${ui.nameErr}</em>` : ''}</label>`;
  const medBox = () => `<label class="chk"><input type="checkbox" id="umed" data-u="med" ${S.u.med ? 'checked' : ''}><span>הריון, הנקה או מצב רפואי שמשפיע על התזונה</span></label>`;
  const totals = t => `<div class="tot"><div><b>${num(t.k)}</b>קלוריות</div><div><b>${num(t.p)}</b>ג׳ חלבון</div><div><b>${num(t.c)}</b>ג׳ פחמימה</div><div><b>${num(t.f)}</b>ג׳ שומן</div></div>`;
  const notes = () => (E.targets(S.u).notes || []).map(n => `<p class="note">${NOTES[n]}</p>`).join('');
  const avoidBox = () => `<label><span>מילים, מופרדות בפסיק</span><input id="avoid" data-avoid value="${esc(S.avoid)}" placeholder="למשל: בוטנים, טונה" autocomplete="off"></label><p class="note sm">מאכלים שהמילה מופיעה בשמם יוסתרו. זה סינון לפי שם בלבד: המאגר לא יודע מה מכיל כל מוצר, לכן באלרגיה חייבים לבדוק את האריזה.</p>`;
  const weigh = () => `<div class="two">${[['p', 'חלבון'], ['c', 'פחמימה']].map(([c, l]) => `<div><span class="lbl2">${l}</span>${seg('weigh', 'שקילת ' + l, [['r', STATES.r], ['c', STATES.c]], S.st[c], `data-c="${c}"`)}</div>`).join('')}</div>`;
  const restoreBox = () => `<label><span>טקסט הגיבוי</span><textarea id="bk" data-bk rows="3" dir="ltr" autocomplete="off" spellcheck="false">${esc(ui.bk)}</textarea></label>`;

  function settingsScreen() {
    const t = Store.target(), w = Store.weights(), all = w.reduce((a, b) => a + b, 0), names = w.map((_, i) => Store.mealName(i)), who = esc(S.name || 'המשתמש הנוכחי');
    return `${header('הגדרות', 'כל שינוי נשמר מיד ומעדכן את התפריט של היום והלאה.')}<div class="in">
      <section><h2>הפרטים שלי</h2><div class="two">
        ${nameField(Profiles.others().length)}
        <div class="w">${seg('sex', 'מין', [['m', 'גבר'], ['f', 'אישה']], S.u.sex)}</div>
        ${bodyField('a')}${bodyField('h')}${bodyField('w')}
        <label><span>אימונים בשבוע</span><select id="uact" data-u="act">${ACTIVITY.map((l, i) => `<option value="${i}" ${+S.u.act === i ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        ${Object.keys(ui.bad).length ? '<p class="w note">עד לתיקון, היעד מחושב לפי הערך הקודם.</p>' : ''}
        <div class="w"><span class="lbl2">המטרה</span>${seg('goal', 'המטרה', GOALS, S.u.goal)}</div><div class="w">${medBox()}</div></div></section>
      <section><h2>היעד היומי</h2>${totals(t)}${notes()}
        <details id="manual"><summary>${S.ov ? 'היעד נקבע ידנית. לשינוי' : 'שינוי ידני של היעד'}</summary><div class="three">${[['k', 'קלוריות'], ['p', 'חלבון בגרם'], ['f', 'שומן בגרם']].map(([k, l]) => `<label><span>${l}</span><input id="ov${k}" data-ov="${k}" inputmode="numeric" autocomplete="off" value="${esc(ui.ov?.[k] ?? t[k])}"></label>`).join('')}</div>
          ${ui.err ? `<p class="note bad" role="alert">${ui.err}</p>` : ''}<div class="row pad"><button class="line" data-a="targetSet">עדכון היעד</button>${S.ov ? '<button data-a="targetAuto">חזרה לחישוב האוטומטי</button>' : ''}</div></details>
        <p class="sm mut">החישוב הוא הערכה לפי נוסחת מיפלין סנט ג׳אור, ולא תחליף לייעוץ של דיאטנית. כחמישית מהחלבון מגיעה מהפחמימות ומהירקות, לכן מקור החלבון בכל ארוחה ממלא 80% מהיעד.</p></section>
      <section><h2>הארוחות</h2><span class="lbl2">כמה ארוחות ביום</span>${seg('meals', 'מספר הארוחות', [3, 4, 5, 6].map(x => [x, x]), S.n)}
        <span class="lbl2 gap">חלוקת הקלוריות</span><div class="row"><button class="line" data-a="spread" data-v="even">שווה</button><button class="line" data-a="spread" data-v="am">יותר בבוקר</button><button class="line" data-a="spread" data-v="pm">יותר בערב</button></div>
        ${w.map((x, i) => `<div class="food"><div>${names[i]}<small>${num(t.k * x / all)} קלוריות</small></div><button class="line sq" id="wm${i}" data-a="weight" data-i="${i}" data-v="-1" aria-label="פחות ל${names[i]}">−</button><b class="pct">${Math.round(x / all * 100)}%</b><button class="line sq" id="wp${i}" data-a="weight" data-i="${i}" data-v="1" aria-label="יותר ל${names[i]}">+</button></div>`).join('')}<label class="chk"><input type="checkbox" id="balance" data-balance ${S.balance ? 'checked' : ''}><span>התאמת הארוחות הבאות אוטומטית<small>כשארוחה גדלה או קטנה, הבאות אחריה משלימות את היעד היומי.</small></span></label></section>
      <section><h2>איך שוקלים</h2><p class="mut">ברירת המחדל לכל המאכלים. בתוך ארוחה אפשר להחליף לכל מאכל בנפרד.</p>${weigh()}</section>
      <section><h2>אלרגיות ומה לא אוכלים</h2>${avoidBox()}</section>
      <section><h2>גיבוי של ${who}</h2><p class="mut">הנתונים נשמרים רק במכשיר הזה. כדאי להעתיק גיבוי ולשמור אותו, למשל בהודעה לעצמך. הגיבוי והשחזור הם של ${who} בלבד.</p><div class="row pad"><button class="go" data-a="backup">העתקת גיבוי</button></div>
        <details id="restoreBox"><summary>שחזור מגיבוי</summary><p class="mut">מדביקים כאן טקסט שהועתק קודם.</p>${restoreBox()}<div class="stack"><button class="line" data-a="restore">שחזור במקום הנתונים של ${who}</button><button class="line" data-a="restoreNew">שחזור כמשתמש חדש</button></div></details></section>
      <section><h2>משתמשים במכשיר</h2><div class="stack"><button class="line" id="users2" data-a="users">החלפת משתמש או משתמש חדש</button><button class="line danger" id="delUser" data-a="userDelAsk">מחיקת ${who}</button></div></section>
      <section><h2>הדרכה</h2><button class="line" data-a="tourStart">הדרכה מחדש</button><p class="mut">סיור קצר על המסך. הנתונים לא משתנים.</p></section></div>`;
  }

  return { esc, num, icon, seg, header, units, main, stateName, dayScreen, foodsScreen, settingsScreen, dishText, bodyField, nameField, medBox, totals, notes, avoidBox, weigh, restoreBox, ACTIVITY, GOALS, LIMITS, MINOR };
})();
