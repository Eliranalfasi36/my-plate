// משתמשים במכשיר: שמירה בדפדפן, כל משתמש במפתח נפרד. אין שרת ואין סיסמאות.
// INDEX: {v, last, list: [{id, name, pending}]}. הזיהוי הוא לפי id, לכן אפשר לשנות שם.
var Profiles = (() => {
  const { S } = Store;
  const INDEX = 'my-plate-profiles', DATA = 'my-plate-p-', TAB = 'my-plate-tab';
  const OLD = 'my-plate-v1'; // הגרסה הקודמת. מועתק פעם אחת ולא משתנה
  let id = null;       // המשתמש בלשונית הזו
  let key = null;      // המפתח שאליו נשמר
  let lastRaw = null;  // מה שהלשונית הזו קראה או כתבה לאחרונה
  let problem = '';    // תקלת שמירה שצריך לספר עליה

  const FULL = 'השמירה נכשלה, כנראה שנגמר המקום בדפדפן. כדאי להעתיק גיבוי מההגדרות.';
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch { return false; } };
  const erase = k => { try { localStorage.removeItem(k); } catch {} };
  const parse = raw => { try { return JSON.parse(raw); } catch { return null; } };
  const index = () => { const x = parse(read(INDEX)); return x && Array.isArray(x.list) ? x : null; };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const list = () => index()?.list || [];
  const others = () => list().filter(p => p.id !== id);
  const entry = () => list().find(p => p.id === id);
  const setIndex = change => { const x = index() || { v: 1, last: null, list: [] }; change(x); return write(INDEX, JSON.stringify(x)); };
  const taken = name => others().some(p => p.name && p.name === name.trim());
  function freeName(name) { // "דנה" תפוס: "דנה 2"
    let n = name.trim() || 'משתמש', i = 2;
    const base = n;
    while (list().some(p => p.name === n)) n = base + ' ' + i++;
    return n;
  }

  // פתיחת משתמש בלשונית הזו
  function use(next, raw = read(DATA + next)) {
    id = next; key = DATA + next; lastRaw = raw;
    Store.replace(Store.fresh());
    Store.load(parse(raw));
    try { sessionStorage.setItem(TAB, id); } catch {}
    setIndex(x => x.last = id);
  }

  function start() {
    const x = index();
    if (x) {
      let tab = null;
      try { tab = sessionStorage.getItem(TAB); } catch {}
      const pick = [tab, x.last, x.list[0]?.id].find(i => x.list.some(p => p.id === i));
      return pick ? use(pick) : create();
    }
    const old = read(OLD), data = parse(old);
    if (!data?.u || !Array.isArray(data.my)) return create();
    // מעבר מהגרסה הקודמת: מעתיקים, קוראים חזרה, ורק אז רושמים את המשתמש
    const first = newId();
    if (write(DATA + first, old) && setIndex(i => i.list.push({ id: first, name: data.name || '' })) && index()?.list[0]?.id === first) return use(first);
    erase(DATA + first); erase(INDEX);
    problem = FULL; key = OLD; lastRaw = old; // ממשיכים לעבוד על הנתונים הישנים
    Store.load(data);
  }

  // משתמש חדש וריק. pending עד שההגדרה מסתיימת. raw: נתונים מגיבוי
  function create(raw = null, name = '') {
    const next = newId(), pending = !raw;
    if (!write(DATA + next, raw || JSON.stringify(Store.fresh())) || !setIndex(x => x.list.push({ id: next, name, ...(pending ? { pending: 1 } : {}) }))) {
      erase(DATA + next); problem = FULL;
      return false;
    }
    use(next);
    return true;
  }

  function save() {
    if (!key) return;
    const raw = JSON.stringify(S);
    if (raw !== lastRaw) {
      if (id && !entry()) return; // נמחק בלשונית אחרת: לא מחזירים אותו לחיים
      if (!write(key, raw)) { problem = problem || FULL; return; }
      lastRaw = raw;
    }
    const e = id && entry();
    if (e && (e.name !== S.name || e.pending && S.step === null)) setIndex(x => { const p = x.list.find(p => p.id === id); p.name = S.name; if (S.step === null) delete p.pending; });
  }

  // שינוי שנעשה בלשונית אחרת. מחזיר 'gone' אם המשתמש נמחק, true אם נטענו נתונים חדשים
  function sync() {
    if (!id) return false;
    if (index() && !entry()) return 'gone';
    const raw = read(key);
    if (!raw || raw === lastRaw) return false;
    const data = parse(raw);
    if (!data) return false;
    lastRaw = raw;
    return Store.load(data);
  }

  // מחיקה. מחזירה פונקציה שמשחזרת
  function remove(gone = id) {
    const raw = read(DATA + gone), at = list().findIndex(p => p.id === gone), item = list()[at], wasLast = list().length === 1;
    const old = at === 0 ? read(OLD) : null; // העותק מהגרסה הקודמת שייך למשתמש הראשון ונמחק איתו
    erase(DATA + gone);
    if (old) erase(OLD);
    setIndex(x => x.list = x.list.filter(p => p.id !== gone));
    const next = list().find(p => !p.pending) || list()[0];
    next ? use(next.id) : create();
    const temp = wasLast ? id : null; // המשתמש הריק שנפתח במקום האחרון
    return () => {
      if (!write(DATA + gone, raw)) { problem = FULL; return; }
      setIndex(x => { if (temp) x.list = x.list.filter(p => p.id !== temp); x.list.splice(at, 0, item); });
      if (old) write(OLD, old);
      if (temp) erase(DATA + temp);
      use(gone);
    };
  }

  // ביטול של משתמש חדש באמצע ההגדרה וחזרה לקודם
  function cancelNew(back) {
    const gone = id, to = others().find(p => p.id === back) || others().find(p => !p.pending) || others()[0];
    if (!to) return false;
    erase(DATA + gone);
    setIndex(x => x.list = x.list.filter(p => p.id !== gone));
    use(to.id);
    return true;
  }

  const takeProblem = () => { const p = problem; problem = ''; return p; };
  return { start, save, sync, use, create, remove, cancelNew, list, others, taken, freeName, takeProblem, current: () => id, isPending: () => !!entry()?.pending, KEYS: { INDEX, DATA, OLD } };
})();
