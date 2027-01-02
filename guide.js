// הגדרה ראשונה (שאלה בכל מסך) והדרכה על התפריט האמיתי.
var Guide = (() => {
  const { S, ui, CATS } = Store, { esc, num } = Screens;

  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1;
  const android = () => /Android/.test(navigator.userAgent);
  const IOS = '<p><b>באייפון:</b> ב-Safari לוחצים על כפתור השיתוף, ואז "הוספה למסך הבית".</p>';
  const ANDROID = '<p><b>באנדרואיד:</b> ב-Chrome פותחים את תפריט שלוש הנקודות, ואז "הוספה למסך הבית".</p>';
  const howTo = () => ios() ? IOS : android() ? ANDROID : IOS + ANDROID;

  /* ---------- הגדרה ראשונה ---------- */

  const LAST = 9;
  // עד איזה שלב מותר להגיע עם הפרטים שיש. מתחת לגיל 18 נעצרים בשלב הגיל
  function limit() {
    const ok = k => +S.u[k] >= Screens.LIMITS[k][1] && +S.u[k] <= Screens.LIMITS[k][2];
    if (!S.u.sex || !ok('a') || +S.u.a < 18) return 1;
    return ok('h') && ok('w') ? LAST : 2;
  }
  // ui.lock: משתמש קיים שהפרטים שלו כבר לא מאפשרים תפריט, וצריך לתקן רק את השלב הזה
  const step = () => S.step === null ? ui.lock : Math.min(S.step, limit());

  // בודק את השלב לפני "הבא". מחזיר את מזהה השדה הראשון שצריך תיקון
  function invalid() {
    const n = step(), bad = {};
    ui.nameErr = '';
    if (n === 0) {
      const name = S.name.trim();
      if (Profiles.others().length && !name) ui.nameErr = 'צריך שם, כדי להבדיל בין המשתמשים במכשיר.';
      else if (name && Profiles.taken(name)) ui.nameErr = TAKEN;
      return ui.nameErr && 'name';
    }
    if (n === 1) {
      const a = +S.u.a;
      if (!S.u.sex) bad.sex = 1;
      if (!(a > 0 && a <= 100)) bad.a = 1; else if (a < 18) bad.a = 'minor';
    }
    if (n === 2) for (const k of ['h', 'w']) { const [, lo, hi] = Screens.LIMITS[k]; if (!(+S.u[k] >= lo && +S.u[k] <= hi)) bad[k] = 1; }
    ui.bad = bad;
    const first = Object.keys(bad)[0];
    return first && (first === 'sex' ? 'sexm' : 'u' + first);
  }
  const TAKEN = 'השם הזה כבר קיים במכשיר. צריך שם אחר, למשל עם האות הראשונה של שם המשפחה.';

  const big = (action, label, o, cur) => `<div class="big" role="group" aria-label="${label}">${o.map(([v, l]) => `<button id="${action}${v}" data-a="${action}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const spread = () => !S.wt ? '' : ['am', 'pm', 'even'].find(v => same(S.wt, Store.weightPreset(v))) ?? 'other';
  const installFirst = () => standalone() ? '' : `<div class="note"><p><b>לפני שמתחילים:</b> ${ios() ? 'כדאי להוסיף את האפליקציה למסך הבית ולהמשיך מהסמל שלה. באייפון היא שומרת את הנתונים בנפרד מ-Safari, ומה שממלאים כאן לא יעבור אליה.' : 'אפשר להוסיף את האפליקציה למסך הבית, ולפתוח אותה משם כמו כל אפליקציה.'}</p>${howTo()}<p>זו לא חובה, אפשר גם להמשיך כאן.</p></div>`;

  // כל שלב מחזיר [כותרת, למה שואלים, תוכן]
  const STEPS = [
    () => ['היי! בוא נגדיר את זה ביחד', 'זה לוקח כמה דקות. בסוף יהיה תפריט יומי בגרמים, וכל החלפה של מאכל תעדכן לבד את שאר הכמויות.',
      `${installFirst()}${Screens.nameField(Profiles.others().length)}<p class="sm mut">הנתונים נשמרים במכשיר הזה בלבד. מי שנכנס לקישור ממכשיר אחר מתחיל אצלו מחדש.</p>
      <details id="restoreBox"><summary>כבר יש לי גיבוי</summary><p class="mut">מדביקים כאן את הטקסט שהועתק מההגדרות.</p>${Screens.restoreBox()}<div class="row pad"><button class="line" data-a="restore">שחזור והמשך</button></div></details>`],
    () => ['מין וגיל', 'הגוף צורך כמות אחרת של אנרגיה לפי מין וגיל.', `${big('sex', 'מין', [['m', 'גבר'], ['f', 'אישה']], S.u.sex)}${ui.bad.sex ? '<em class="err" role="alert">צריך לבחור, כי נוסחת החישוב שונה.</em>' : ''}${Screens.bodyField('a')}`],
    () => ['גובה ומשקל', 'מהם מחושבות הקלוריות שהגוף צריך ביום.', `<div class="two">${Screens.bodyField('h')}${Screens.bodyField('w')}</div>`],
    () => ['כמה אימונים בשבוע?', 'ככל שמתאמנים יותר, צריך לאכול יותר.', big('act', 'אימונים בשבוע', Screens.ACTIVITY.map((l, i) => [i, l]), +S.u.act)],
    () => ['מה המטרה?', 'היא קובעת אם לאכול קצת פחות, אותו דבר או קצת יותר.', `${big('goal', 'המטרה', [['lose', 'ירידה במשקל'], ['keep', 'שמירה על המשקל'], ['gain', 'עלייה במסה']], S.u.goal)}${Screens.medBox()}<p class="sm mut">במצבים האלה לא מחשבים ירידה או עלייה, רק שמירה.</p>`],
    () => ['כמה ארוחות ביום?', 'היעד היומי מתחלק ביניהן.', `${big('meals', 'מספר הארוחות', [3, 4, 5, 6].map(x => [x, x]), S.n)}<h3>איפה לשים יותר קלוריות?</h3>${big('spread', 'חלוקת הקלוריות', [['', 'מאוזן'], ['am', 'יותר בבוקר'], ['pm', 'יותר בערב']], spread())}`],
    () => ['איך נוח לשקול?', 'המשקל משתנה בבישול, לכן צריך לדעת אם הגרמים הם לפני או אחרי.', Screens.weigh() + '<p class="sm mut">אפשר לשנות לכל מאכל בנפרד.</p>'],
    () => ['אלרגיות ומה לא אוכלים', 'מה שיירשם כאן לא יופיע בתפריט. אפשר להשאיר ריק.', Screens.avoidBox()],
    () => ['מה נאכל אצלך בדרך כלל?', 'מה שיסומן יופיע ראשון, והתפריט הראשון ייבנה ממנו ככל האפשר. אפשר לדלג.',
      Object.keys(CATS).map(c => `<h3 style="color:var(--${c})">${CATS[c]}</h3><div class="marks">${Store.mine().filter(r => r.f.cat === c).map(r => `<button class="pill" id="like${esc(r.f.id)}" data-a="fav" data-id="${esc(r.f.id)}" aria-pressed="${!!r.fav}">${esc(r.f.n)}</button>`).join('')}</div>`).join('')],
    () => {
      const t = Store.target();
      return [S.name ? `${esc(S.name)}, זה היעד היומי שלך` : 'זה היעד היומי שלך', `כדאי להגיע לכ-${num(t.k)} קלוריות ביום, עם ${num(t.p)} גרם חלבון.`,
        `${Screens.totals(t)}${Screens.notes()}<p>היעד חושב בנוסחה מקובלת (מיפלין סנט ג׳אור) לפי הגיל, המין, הגובה, המשקל, האימונים והמטרה. עכשיו הוא יתחלק בין הארוחות, ויוצע תפריט ראשון מרשימת המאכלים, שאפשר להחליף בו הכל.</p><p class="sm mut">זו הערכה, ולא תחליף לייעוץ של דיאטנית.</p>`];
    },
  ];

  function setupScreen() {
    const n = step(), [title, why, body] = STEPS[n](), lock = S.step === null, others = Profiles.others(), back = others.find(p => p.id === ui.from) || others.find(p => !p.pending) || others[0];
    return `<div class="setup"><header class="top"><div class="in">${back ? `<button class="link out" data-a="${lock ? 'users' : 'userCancel'}">${lock ? 'החלפת משתמש' : `ביטול וחזרה ל${esc(back.name || 'משתמש הקודם')}`}</button>` : ''}
      ${lock || !n ? '' : `<div class="prog" role="progressbar" aria-label="התקדמות בהגדרה" aria-valuemin="0" aria-valuemax="${LAST}" aria-valuenow="${n}"><i style="width:${n / LAST * 100}%"></i></div><p class="sm">שלב ${n} מתוך ${LAST}</p>`}
      <h1 id="stepTitle" tabindex="-1">${title}</h1><p class="lead">${why}</p></div></header>
      <div class="in sbody" id="step${n}">${body}</div>
      <div class="bottom"><div class="in row">${n && !lock ? '<button class="line" id="stepBack" data-a="stepBack">חזרה</button>' : ''}<button class="go" id="next" data-a="stepNext">${lock ? 'המשך' : n === LAST ? 'בניית התפריט שלי' : n ? 'הבא' : 'מתחילים'}</button>${n === 8 && !S.my.some(r => r.fav) ? '<button id="skipFav" data-a="stepNext">דילוג</button>' : ''}</div></div></div>`;
  }

  /* ---------- הדרכה ---------- */
  // at: הרכיב המודגש. do: הפעולה שמקדמת את השלב. enter: הכנה לפני השלב. text: [כותרת, הסבר]

  const openMeal = () => ui.open = ui.tourMeal;
  const carbId = () => Store.calc(Store.day())[ui.tourMeal]?.s.items.find(i => i.cat === 'c')?.id || '';
  const SWAP = 2, ADD = 3;
  const TOUR = [
    { at: () => '#plate', text: () => ['זו הצלחת של היום', 'באמצע סך הקלוריות בתפריט, וסביבו החלק של חלבון, פחמימה ושומן. הפסים מתחת מתמלאים כשמסמנים מה נאכל.'] },
    { at: () => '#mh' + ui.tourMeal, do: 'open', enter: () => ui.open = -1, text: () => ['פותחים ארוחה', `לוחצים על ${Store.mealName(ui.tourMeal, Store.day().meals.length)}, ורואים מה יש בה וכמה לאכול מכל דבר.`] },
    { at: () => ui.tourDiff ? `#on${ui.tourMeal}c${CSS.escape(carbId())}` : `#sw${ui.tourMeal}p`, enter: () => { openMeal(); ui.tourDiff = ''; },
      text: () => ui.tourDiff ? ['הכמויות התעדכנו לבד', ui.tourDiff + ' וכשארוחה גדלה או קטנה, גם הארוחות הבאות מתאימות את עצמן, כדי שהיום ייסגר על היעד.'] : ['מחליפים את החלבון', 'לוחצים על אחד מהמאכלים האלה. הוא ייכנס במקום הקיים, והשומן והפחמימה יתאימו את עצמם.'] },
    { at: () => '#add' + ui.tourMeal, do: 'sheetMeal', enter: openMeal, text: () => ['מוסיפים מה שרוצים', 'כאן מחפשים כל מאכל, ורואים מראש כמה גרם ייכנסו לארוחה. אפשר לפתוח, להציץ ולחזור ב"סיום".'] },
    { at: () => '#eat' + ui.tourMeal, do: 'eat', enter: () => ui.open = -1, text: () => ['מסמנים מה נאכל', 'כל שינוי בארוחה נשמר לבד, והיא מוצגת כאן עם הכמויות החדשות. אחרי שאוכלים לוחצים "אכלתי". אם זה עוד לא נאכל, ממשיכים ב"הבא".'] },
    { at: () => '#vary', do: 'vary', text: () => ['רוצים לגוון?', '"גיוון התפריט" מציע שילובים אחרים לכל הארוחות שעוד לא נאכלו. בתוך ארוחה, "הצעה אחרת" עושה את זה רק לה. אפשר לבטל.'] },
    { at: () => null, text: () => ['זהו, אפשר להתחיל'], body: () => `${standalone() ? '' : `<p>כדי לפתוח בלחיצה, מוסיפים למסך הבית:</p>${howTo()}${ios() ? '<p>באייפון האפליקציה במסך הבית שומרת נתונים בנפרד: מעתיקים גיבוי מההגדרות, ומשחזרים אותו שם.</p>' : ''}`}<p>הנתונים נמצאים רק במכשיר הזה. כדאי להעתיק גיבוי מההגדרות מדי פעם.</p>` },
  ];
  const active = () => typeof S.tour === 'number' && S.tour < TOUR.length;

  // הארוחה להדרכה: הצהריים אם עוד לא נאכלו, אחרת הראשונה שלא נאכלה
  function chooseMeal() {
    const meals = Store.day().meals, lunch = meals.length > 4 ? 2 : 1;
    ui.tourMeal = meals[lunch] && !meals[lunch].eaten ? lunch : Math.max(0, meals.findIndex(m => !m.eaten));
  }
  function go(n) {
    if (n >= TOUR.length) { S.tour = null; ui.open = -1; return; }
    S.tour = n; ui.tourFocus = true;
    if (ui.tourMeal == null) chooseMeal();
    TOUR[n].enter?.();
  }
  function start() { ui.tab = 'day'; ui.date = Store.today(); ui.tourMeal = null; go(0); }

  // אחרי פעולה של המשתמש: האם השלב הושלם. before: הכמויות בארוחה לפני הפעולה
  function did(action, before) {
    if (S.tour === SWAP && action === 'tap') {
      const now = Store.calc(Store.day())[ui.tourMeal].s.items;
      const list = now.filter(i => i.cat === 'c' || i.cat === 'f').map(i => { const was = before.find(b => b.id === i.id); return was && was.g !== i.g ? `${i.food.n}: במקום ${was.g} ג׳ עכשיו ${i.g} ג׳.` : ''; }).filter(Boolean);
      ui.tourDiff = list.join(' ') || 'הפעם הכמויות האחרות לא השתנו, כי שני המאכלים דומים.';
      ui.tourUndo = ui.tourUndo || before.map(i => i.saved);
      ui.tourFocus = true;
    } else if (TOUR[S.tour].do === action && action !== 'sheetMeal') go(S.tour + 1);
  }
  const sheetClosed = () => { if (S.tour === ADD) go(ADD + 1); };

  function bubble() {
    const t = TOUR[S.tour], [title, text] = t.text(), last = S.tour === TOUR.length - 1;
    return `<div class="spot" id="spot"></div><div class="bubble" id="bubble" role="dialog" aria-labelledby="tt" aria-describedby="td"><div class="bhead"><h2 id="tt" tabindex="-1">${esc(title)}</h2><span class="sm">${S.tour + 1} מתוך ${TOUR.length}</span></div><div id="td">${t.body ? t.body() : `<p>${esc(text)}</p>`}</div>
      <div class="row"><button class="go" id="tourNext" data-a="tourNext">${last ? 'סיום' : 'הבא'}</button>${S.tour === SWAP && ui.tourDiff ? '<button class="line" id="tourUndo" data-a="tourUndo">להחזיר את הקודם</button>' : ''}${last ? '' : '<button id="tourSkip" data-a="tourSkip">דילוג</button>'}</div></div>`;
  }
  const spotted = () => { const sel = TOUR[S.tour].at(); return sel && document.querySelector(sel); };

  // ממקם את הבועה מתחת לרכיב (או מעליו), וגולל כך ששניהם על המסך
  function place() {
    const box = document.getElementById('bubble'), spot = document.getElementById('spot');
    if (!box) return;
    const el = spotted(), H = innerHeight - document.getElementById('nav').offsetHeight;
    box.classList.toggle('mid', !el);
    spot.hidden = !el;
    if (!el) { box.style.top = ''; return; }
    const r = el.getBoundingClientRect(), top = r.top + scrollY, h = r.height, b = box.offsetHeight, y = top + h + 16;
    Object.assign(spot.style, { top: top - 5 + 'px', left: r.left - 5 + 'px', width: r.width + 10 + 'px', height: h + 10 + 'px' });
    box.style.top = y + 'px';
    const from = top - 12, to = y + b + 10;
    if (from < scrollY || to > scrollY + H) scrollTo(0, Math.max(0, to - from > H ? to - H : from - (H - (to - from)) / 2));
  }

  return { LAST, TAKEN, step, limit, invalid, setupScreen, active, go, start, did, sheetClosed, bubble, spotted, place };
})();
