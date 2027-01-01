// הצעות לתפריט מגוון: פונקציות טהורות. מקור האקראיות (rand) מועבר מבחוץ, כדי שאפשר יהיה לבדוק.
// מאכל כאן: {id, n, cat, s, st, fav, t, max}. t הן התגיות מ-staples.js.
var Suggest = (() => {
  const E = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  const TOLERANCE = .05;                    // סטייה מותרת מקלוריות הארוחה
  const FAV_WEIGHT = 4;                     // מועדף נבחר פי 4
  const LEAST = { p: 30, c: 15, f: 3 };     // מנה קטנה מזה לא הגיונית
  const TODAY = 1000, CURRENT = 500, RECENT = 100; // "כבר היה": נבחר רק אם אין ברירה

  // מאכל בלי תגיות שהשם שלו מרמז על בשר או חלב לא נכנס להצעות
  const MEAT = /עוף|הודו|בקר|כבש|עגל|טלה|חזיר|ברווז|אווז|בשר|קבב|המבורגר|נקניק|סלמי|פסטרמה|שניצל|סטייק|אנטריקוט|סינטה|פרגי|כבד|שווארמה|קציצ|נתח|צלי|בייקון|קורנביף|פסטרמי|חזה|כרעיים|ירך|שוקיים|אסאדו|גולש|חמין|צ'ולנט|סטרוגנוף|בולונז/;
  const DAIRY = /חלב(?!ון|ה)|גבינ|גבנ|יוגורט|קוטג|שמנת|חמאה|חמאת(?! ?(בוטנים|שקדים|אגוז|קשיו))|מעדן|פודינג|צפתית|בולגרית|מוצרלה|פרמזן|צ'דר|פטה|ריקוטה|מסקרפונה|קממבר|רוויון|קפיר|גלידה|מילקי|שוקו|לאטה|קפוצ|פיצה|לזניה|בשמל|אלפרדו|רביולי|טורטליני|בורקס|פשטיד|ג'חנון|עוגה|עוגת|מי גבינה|whey|(^|[ ,])(לבן|לבנה)[ ,]*\d|(^|[ ,])(עמק|ברי|אשל|גיל|קיש)([ ,]|$)/i;

  const tags = f => (f.t || '').split(' ').filter(Boolean);

  // האם המאכל מתאים לסוג הארוחה. בלי תגיות: רק לארוחה עיקרית, ורק אם השם לא בשרי ולא חלבי
  function fits(f, slot) {
    if (f.t) return tags(f).includes(slot);
    return slot === 'main' && !MEAT.test(f.n) && !DAIRY.test(f.n);
  }

  // האם המאכלים הולכים יחד באותה ארוחה
  function match(list) {
    const all = list.flatMap(tags), has = x => all.includes(x), unknown = list.filter(f => !f.t).length;
    if (has('meat') && has('dairy')) return false;
    if (has('sweet') && has('savory')) return false;
    return !unknown || unknown === 1 && !has('meat') && !has('dairy'); // מה שלא מוכר לא מעורבב עם בשרי או חלבי
  }

  // המנה הגדולה ביותר שעדיין הגיונית. בארוחה גדולה מותרת תוספת של פחמימה ושומן
  function most(f, v, t) {
    if (f.cat === 'p') return Math.min(400, f.max || 400);
    const base = f.max || (f.cat === 'f' ? Math.min(150, 3000 / v[2]) : v[0] < 200 ? 500 : 170);
    return base * Math.min(1.5, Math.max(1, t.k / 700));
  }

  // ערבוב לפי משקל: מועדפים קודם בסבירות גבוהה, ומה שכבר היה בסוף
  const shuffle = (list, used, rand, firm) => list
    .map(f => [(used[f.id] || 0) + (firm && !f.fav ? 10 : 0) - Math.log(1 - rand()) / (f.fav ? FAV_WEIGHT : 1), f])
    .sort((a, b) => a[0] - b[0]).map(x => x[1]);

  /* הצעה לארוחה אחת: מקור חלבון אחד, פחמימה אחת, שומן אחד, וירק (חוץ מארוחה קלה מתוקה).
     target: יעד הארוחה. slot: 'main' או 'light'. used: {id: קנס}. seen: צירופים שכבר הוצעו.
     firm: מועדפים תמיד לפני השאר (לתפריט הראשון).
     מחזיר {items, key} או null אם אין שום צירוף מתאים. */
  function meal({ target, slot, foods, used = {}, seen = [], rand = Math.random, firm = false }) {
    const by = id => foods.find(f => f.id === id);
    const pick = c => shuffle(foods.filter(f => f.cat === c && fits(f, slot)), used, rand, firm);
    const P = pick('p'), C = pick('c'), F = pick('f'), V = pick('v');
    for (const p of P) for (const c of C) {
      if (!match([p, c])) continue;
      for (const f of F) {
        const key = [p.id, c.id, f.id].join('+');
        if (seen.includes(key) || !match([p, c, f])) continue;
        const sweet = [p, c, f].some(x => tags(x).includes('sweet'));
        const v = sweet && slot === 'light' ? null : V.find(x => match([p, c, f, x]));
        if (!v && slot === 'main') continue;
        const items = [p, c, f].map(x => ({ id: x.id, cat: x.cat, st: x.st, g: null }));
        if (v) items.push({ id: v.id, cat: 'v', st: v.st, g: 100 });
        const r = E.solve(target, items, by);
        const ok = Math.abs(r.left) <= target.k * TOLERANCE
          && r.items.every(i => i.cat === 'v' || i.g >= LEAST[i.cat] && i.g <= most(i.food, i.v, target));
        if (ok) return { items, key };
      }
    }
    return null;
  }

  /* הצעה לכל היום. meals: [{target, slot, keep, items}]. ארוחה עם keep לא משתנה, אבל המאכלים שלה נחשבים.
     recent: מזהי המאכלים מהיומיים הקודמים. מחזיר מערך באורך meals, עם null במה שלא השתנה. */
  function day({ meals, foods, recent = [], rand = Math.random, firm = false }) {
    const used = {};
    recent.forEach(id => used[id] = RECENT);
    meals.forEach(m => m.items.forEach(i => used[i.id] = Math.max(used[i.id] || 0, m.keep ? TODAY : CURRENT)));
    return meals.map(m => {
      if (m.keep) return null;
      const r = meal({ target: m.target, slot: m.slot, foods, used, rand, firm });
      if (r) r.items.forEach(i => { used[i.id] = Math.max(used[i.id] || 0, i.cat === 'p' || i.cat === 'c' ? TODAY : 5); }); // שומן וירק יכולים לחזור, אבל עדיף שלא
      return r;
    });
  }

  return { meal, day, tags, fits, match, most, MEAT, DAIRY, LEAST, TOLERANCE, TODAY, CURRENT, RECENT };
})();
if (typeof module !== 'undefined') module.exports = Suggest;
