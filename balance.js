// איזון היום: קובע יעד לכל ארוחה, כך שהיום כולו ייסגר על היעד. פונקציה טהורה.
// מה שנאכל ומה שנבחר קודם נקבע, והארוחות הבאות מתאימות את עצמן. הכמויות עצמן מחושבות ב-Engine.solve.
var Balance = (() => {
  const E = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  const NUTRIENTS = ['k', 'p', 'f'];
  const LOW = .6, HIGH = 1.4;             // קלוריות של ארוחה שהותאמה, ביחס לחלק הרגיל שלה
  const LOW_PF = .4, HIGH_PF = 1.6;       // אותו דבר לחלבון ולשומן
  const QUIET = { k: 30, p: 12, f: 8 };    // סטייה מצטברת קטנה מזה לא מזיזה ארוחות, כדי שלא ירצדו
  const SEEN = { k: 15, p: 15, f: 15 };    // שינוי קטן מזה לא מסומן על הארוחה
  const STEP = 50;                        // גודל צעד ב"ארוחה גדולה יותר"
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  /* target: יעד יומי. weights: משקל כל ארוחה. extras: מה שנאכל מחוץ לתפריט, [{k,p,f,c}].
     meals: [{items, eaten, adj}]. eaten: המאכלים שנאכלו, [{m}], או null. adj: קלוריות שהתבקשו יותר או פחות.
     on=false: חלקים קבועים. perfect=true: מניח שכל ארוחה תיסגר על היעד שלה (לפני שמציעים תפריט חדש).
     מחזיר לכל ארוחה {goal, t, base, s, moved, limited}:
     base החלק הרגיל, goal היעד אחרי האיזון, t היעד שנמסר ל-solve, s הכמויות.
     t גדול מ-goal רק כשהפחמימה נקבעה ידנית: הארוחה גדלה, השומן לא נמחק, והארוחות הבאות משלימות. */
  function plan({ target, weights, meals, extras = [], get, on = true, perfect = false }) {
    const base = E.split(target, weights);
    const left = {}, ideal = {}; // מה נשאר ליום, ומה היה אמור להישאר
    let weight = 0;
    for (const n of NUTRIENTS) {
      const eaten = meals.reduce((a, m) => a + (m.eaten ? E.sum(m.eaten.map(i => i.m))[n] : 0), 0) + extras.reduce((a, x) => a + x[n], 0);
      left[n] = target[n] - eaten;
      ideal[n] = base.reduce((a, b, i) => a + (meals[i].eaten ? 0 : b[n]), 0);
    }
    meals.forEach((m, i) => { if (!m.eaten) weight += weights[i]; });

    return meals.map((m, i) => {
      const b = base[i];
      if (m.eaten) return { goal: b, t: b, base: b, s: E.solve(b, m.items, get), moved: false, limited: false };
      const t = { ...b };
      let moved = false, limited = false;
      if (on && weight > 0) for (const n of NUTRIENTS) {
        const gap = left[n] - ideal[n];
        if (Math.abs(gap) <= QUIET[n]) continue;
        const want = b[n] + gap * weights[i] / weight, [lo, hi] = n === 'k' ? [LOW, HIGH] : [LOW_PF, HIGH_PF];
        t[n] = clamp(want, b[n] * lo, b[n] * hi);
        if (t[n] !== want) limited = true;
        moved = moved || Math.abs(t[n] - b[n]) > Math.min(SEEN[n], n === 'p' ? b.p * .45 : Infinity); // בארוחה קטנה גם שינוי קטן בחלבון בולט
      }
      if (m.adj) { // בקשה מפורשת לארוחה גדולה או קטנה יותר: הכל גדל באותו יחס
        const size = clamp((t.k + m.adj) / t.k, .5, 2);
        NUTRIENTS.forEach(n => t[n] *= size);
      }
      t.c = E.carb(t.k, t.p, t.f);
      const goal = { ...t };
      let s = E.solve(t, m.items, get);
      const carbs = m.items.filter(x => x.cat === 'c'), later = weight - weights[i] > 0;
      if (on && later && !perfect && carbs.length && carbs.every(x => x.g !== null)) {
        const full = E.solve({ ...t, k: 1e6 }, m.items, get); // שומן לפי היעד שלו, בלי להידחק בגלל הפחמימה
        if (full.total.k > t.k) { s = { ...full, left: goal.k - full.total.k }; t.k = full.total.k; }
      }
      const used = perfect ? goal : s.total;
      NUTRIENTS.forEach(n => { left[n] -= used[n]; ideal[n] -= b[n]; });
      weight -= weights[i];
      return { goal, t, base: b, s, moved, limited };
    });
  }

  return { plan, STEP, QUIET, LOW, HIGH, LOW_PF, HIGH_PF };
})();
if (typeof module !== 'undefined') module.exports = Balance;
