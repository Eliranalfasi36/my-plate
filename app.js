{
const $=i=>document.getElementById(i), E=Engine, KEY='my-plate-v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const CAT={p:'חלבון',c:'פחמימה',f:'שומן',v:'ירקות'}, STN={r:'נא',c:'מבושל'};
const NAMES={3:['ארוחת בוקר','ארוחת צהריים','ארוחת ערב'],4:['ארוחת בוקר','ארוחת צהריים','ארוחת ביניים','ארוחת ערב'],5:['ארוחת בוקר','ביניים בבוקר','ארוחת צהריים','ביניים אחר הצהריים','ארוחת ערב'],6:['ארוחת בוקר','ביניים בבוקר','ארוחת צהריים','ביניים אחר הצהריים','ארוחת ערב','לפני השינה']};
const DEF={b:[['p',494],['c',2062],['f',3223],['v',3793]],n:[['p',8803],['c',2730],['f',4443],['v',3663]],s:[['p',9707],['c',8199],['f',1815]],e:[['p',1561],['c',3449],['f',1898],['v',3839]],s2:[['p',532],['c',2566],['f',1858]]};
const KIND={3:'bne',4:'bnse',5:['b','s2','n','s','e'],6:['b','s2','n','s','e','s2']};
const fresh=()=>({v:1,u:{act:1,goal:'keep'},ov:null,n:4,wt:null,st:{p:'r',c:'c'},my:STAPLES.map(f=>({id:f.id,fav:0})),foods:{},stBy:{},avoid:'',days:{}});
let S=fresh(), ui={tab:'day',open:-1,date:iso(new Date()),more:{},q:'',xq:'',draft:null,setup:false}, DB=null, undo=null, tt;
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const date=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const n0=x=>Math.round(x).toLocaleString('he-IL');
const get=id=>S.foods[id]||STAPLES.find(f=>f.id===id);
const stOf=f=>{const w=S.stBy[f.id]||S.st[f.cat]||'c';return f.s[w]?w:Object.keys(f.s)[0]};
const words=()=>S.avoid.split(/[,\n]/).map(x=>x.trim()).filter(x=>x.length>1), banned=n=>words().some(w=>n.includes(w));
const T=()=>{const t=E.targets(S.u);if(t.err)return S.ov&&t.err!=='minor'?null:null;return S.ov?{...t,...S.ov,c:E.carb(S.ov.k,S.ov.p,S.ov.f)}:t};
const weights=()=>S.wt&&S.wt.length===S.n?S.wt:KIND[S.n]&&[...KIND[S.n]].map(k=>k[0]==='s'?6:10);
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}}
function load(o){if(o&&o.u&&Array.isArray(o.my))S={...fresh(),...o}}
try{load(JSON.parse(localStorage.getItem(KEY)))}catch{}
function defaults(i){return DEF[[...KIND[S.n]][i]].map(([cat,c])=>{const f=get('s'+c)||STAPLES.find(x=>x.cat===cat);return f&&!banned(f.n)?{id:f.id,cat,st:stOf(f),g:cat==='v'?100:null}:null}).filter(Boolean)}
function day(){
  const t=T();let d=S.days[ui.date];
  if(!d){const prev=Object.keys(S.days).filter(k=>k<ui.date).sort().pop(), src=prev&&S.days[prev].meals.length===S.n?S.days[prev].meals:null;
    d=S.days[ui.date]={meals:Array.from({length:S.n},(_,i)=>({items:src?JSON.parse(JSON.stringify(src[i].items)):defaults(i),eaten:null})),extra:[],t:null}}
  if(!d.t||ui.date>=iso(new Date())){ // ימים שעברו נשארים עם היעד שהיה בהם
    d.t={k:t.k,p:t.p,f:t.f,c:t.c};d.w=weights();
    while(d.meals.length<S.n)d.meals.push({items:defaults(d.meals.length),eaten:null});
    if(d.meals.length>S.n)d.meals=d.meals.filter((m,i)=>i<S.n||m.eaten);
    while(d.w.length<d.meals.length)d.w.push(0);
  }
  d.items=undefined;return d}
const live=m=>m.items.filter(i=>{const f=get(i.id);return f&&!banned(f.n)}); // מאכל שהוסתר יוצא גם מארוחות קיימות
function calc(d){const ts=E.split(d.t,d.w);return d.meals.map((m,i)=>({t:ts[i],s:E.solve(ts[i],live(m),get),m}))}
const mealTotal=x=>x.m.eaten?E.sum(x.m.eaten.map(i=>i.m)):x.s.total;
const unit=(f,g)=>{if(!f.u||g<=0)return'';const q=Math.round(g/f.u*2)/2;return q>0?`כ-${q} ${f.un==='ביצה'&&q!==1?'ביצים':f.un}`:''};

function plate(sum,t,eaten){
  const parts=[['p',sum.p*4],['c',sum.c*4],['f',sum.f*9]],all=parts.reduce((a,b)=>a+b[1],0)||1;let a=-Math.PI/2;
  const pt=(r,x)=>[(200+r*Math.cos(x)).toFixed(1),(150+r*Math.sin(x)).toFixed(1)];
  const col={p:'#c92f22',c:'#f0a63a',f:'#71831b'},tx={p:'#fff',c:'#231815',f:'#fff'};
  const w=parts.map(([k,v])=>{const s=v/all*Math.PI*2*.9999,b=a+s,m=a+s/2,[x,y]=pt(82,m);const p=`<path d="M${pt(108,a)}A108 108 0 ${s>Math.PI?1:0} 1 ${pt(108,b)}L${pt(54,b)}A54 54 0 ${s>Math.PI?1:0} 0 ${pt(54,a)}Z" fill="${col[k]}" stroke="#fff" stroke-width="4"/>`+(s>.5?`<text x="${x}" y="${y}" text-anchor="middle" fill="${tx[k]}" font-weight="700" font-size="14">${CAT[k]}</text><text x="${x}" y="${+y+16}" text-anchor="middle" fill="${tx[k]}" font-size="14">${n0(sum[k])} ג׳</text>`:'');a=b;return p}).join('');
  return `<svg class="plate" viewBox="0 0 400 304" direction="rtl" role="img" aria-label="התפריט היום: ${n0(sum.k)} קלוריות, ${n0(sum.p)} גרם חלבון, ${n0(sum.c)} גרם פחמימה, ${n0(sum.f)} גרם שומן">
  <ellipse cx="204" cy="162" rx="141" ry="138" fill="#00000026"/><circle cx="200" cy="150" r="140" fill="#fff"/><circle cx="200" cy="150" r="118" fill="#f4eee4"/>${w}<circle cx="200" cy="150" r="52" fill="#fff"/>
  <text x="200" y="152" text-anchor="middle" font-size="27" font-weight="700" fill="#231815">${n0(sum.k)}</text><text x="200" y="171" text-anchor="middle" font-size="14" fill="#231815">קלוריות</text>
  <g fill="light-dark(#fff,#d9cfbd)"><path d="M22 62v52q0 12 9 15v108q0 9 6 9t6-9V129q9-3 9-15V62h-5v44h-5V62h-10v44h-5V62z"/><path d="M362 60q18 24 18 70l-10 8v99q0 9-6 9t-6-9V60z"/></g></svg>`}
const bar=(k,l,v,t)=>`<div class="bar" style="--k:var(--${k})"><span class="sm">${l}</span><i><b style="width:${Math.min(100,v/t*100||0)}%"></b></i><span class="sm"><b style="display:inline;background:none">${n0(v)}</b> מתוך ${n0(t)}</span></div>`;

function vDay(){
  const d=day(),L=calc(d),plan=E.sum([...L.map(mealTotal),...d.extra.map(x=>x.m)]),ate=E.sum([...L.filter(x=>x.m.eaten).map(mealTotal),...d.extra.map(x=>x.m)]);
  const D=date(ui.date),today=iso(new Date())===ui.date;
  return `<div class="top"><div class="in"><div class="row day" style="flex-wrap:nowrap"><button data-a="day" data-v="-1" aria-label="יום קודם">▸ יום קודם</button><div><h1>${today?'היום':D.toLocaleDateString('he-IL',{weekday:'long'})}</h1><p class="sm" style="text-align:center">${D.toLocaleDateString('he-IL',{day:'numeric',month:'long'})}</p></div><button data-a="day" data-v="1" aria-label="יום הבא">יום הבא ◂</button></div>
  ${plate(plan,d.t)}
  <p style="text-align:center;font-weight:600;margin:8px 0">מתוכנן ${n0(plan.k)} מתוך יעד של ${n0(d.t.k)}. ${ate.k?`נאכלו ${n0(ate.k)}, נשארו ${n0(Math.max(0,d.t.k-ate.k))}.`:'עוד לא סומן מה נאכל.'}</p>
  <div class="bars">${bar('p','חלבון שנאכל',ate.p,d.t.p)}${bar('c','פחמימה שנאכלה',ate.c,d.t.c)}${bar('f','שומן שנאכל',ate.f,d.t.f)}</div></div></div>
  <div class="in">${L.map((x,i)=>meal(x,i,d)).join('')}
  <section style="margin-top:28px"><h2>אכלתי משהו אחר</h2>
  ${d.extra.map((x,i)=>`<div class="food"><div>${esc(x.n)}<div class="sm mut">${x.g} גרם, ${n0(x.m.k)} קלוריות</div></div><button data-a="xdel" data-v="${i}">הסרה</button></div>`).join('')}
  <div class="row" style="flex-wrap:nowrap"><input id="xq" data-ui="xq" value="${esc(ui.xq)}" placeholder="חיפוש מאכל" aria-label="חיפוש מאכל שנאכל" autocomplete="off"><input id="xg" data-ui="xg" inputmode="numeric" style="width:96px;flex:none" value="${esc(ui.xg??'100')}" aria-label="כמות בגרמים"><span>גרם</span></div>
  ${ui.xq.trim().length>1?results(ui.xq,'xadd','אכלתי'):''}</section></div>`}
function meal(x,i,d){
  const {m,s,t}=x,open=ui.open===i,tot=mealTotal(x),name=(NAMES[d.meals.length]||[])[i]||'ארוחה '+(i+1);
  const txt=(m.eaten||s.items.map(i=>({n:i.food.n,g:i.g}))).filter(i=>i.g>0).map(i=>`${esc(i.n)} ${i.g} ג׳`).join(', ');
  return `<article class="meal ${m.eaten?'done':''}"><button class="head" id="mh${i}" data-a="open" data-v="${i}" aria-expanded="${open}"><span class="sp"><h3>${name}</h3><span class="sum">${txt||'עוד לא נבחרו מאכלים'}</span></span><strong>${n0(tot.k)}<span class="sm mut"> / ${n0(t.k)}</span></strong></button>
  ${!open?'':m.eaten?`<div class="row" style="padding-bottom:16px"><button class="line" data-a="uneat" data-v="${i}">ביטול הסימון ועריכה</button></div>`:`
  ${Object.keys(CAT).map(c=>group(x,i,c)).join('')}
  ${status(s,t)}
  <div class="row" style="padding:6px 0 20px"><button class="go" data-a="eat" data-v="${i}">אכלתי את זה</button><span class="sm mut">חלבון ${n0(tot.p)} ג׳, פחמימה ${n0(tot.c)} ג׳, שומן ${n0(tot.f)} ג׳</span></div>`}</article>`}
function status(s,t){
  const tol=Math.max(15,t.k*.04);let h='';
  if(s.left<-tol)h=`הארוחה עוברת את היעד ב-${n0(-s.left)} קלוריות. ${s.items.some(i=>i.cat==='p'&&i.v[2]>8)?'מקור החלבון שומני, אז לא נשאר מקום לפחמימה. אפשר לבחור מקור רזה יותר או לשלב שני מקורות.':'כדאי להקטין את אחת הכמויות.'}`;
  else if(s.left>tol)h=`נשארו ${n0(s.left)} קלוריות. ${s.items.some(i=>i.cat==='c')?'אפשר להוסיף עוד פחמימה והכמות תתאים לבד.':'בחירת פחמימה תשלים אותן.'}`;
  if(s.leftP>5&&s.items.some(i=>i.cat==='p'))h+=` חסרים ${n0(s.leftP)} גרם חלבון. מקור נוסף ישלים אותם.`;
  return h?`<p class="note" role="status">${h}</p>`:''}
function group({m,s,t},mi,c){
  const mine=S.my.map(r=>({...r,f:get(r.id)})).filter(r=>r.f&&r.f.cat===c&&!banned(r.f.n));
  const chosen=s.items.filter(i=>i.cat===c),rest=mine.filter(r=>!chosen.some(i=>i.id===r.id)).sort((a,b)=>b.fav-a.fav);
  const key=mi+c,lim=ui.more[key]?999:Math.max(5,rest.filter(r=>r.fav).length);
  const opt=(f,on)=>{const st=on?on.st:stOf(f),g=on?on.g:E.preview(t,live(m),f,c,st,get),a=`data-m="${mi}" data-c="${c}" data-id="${esc(f.id)}"`,both=f.s.r&&f.s.c;
    return `<div class="opt ${on?'on':''}" style="--k:var(--${c})"><button class="pick" id="pk${mi}${c}${esc(f.id)}" data-a="tap" ${a} aria-pressed="${!!on}"><span>${esc(f.n)}${both||f.s.r?` <span class="sm mut">${STN[st]||''}</span>`:''}</span></button><span class="g">${g>0?g+' ג׳':'<small>אין מקום</small>'}<small>${unit(f,g)}</small></span>
    ${on?`<div class="edit"><input id="g${mi}${c}${esc(f.id)}" data-g ${a} inputmode="numeric" value="${on.raw??on.g}" aria-label="כמות ${esc(f.n)} בגרמים"><span>גרם</span>${both?`<span class="seg">${['r','c'].map(z=>`<button data-a="st" ${a} data-v="${z}" aria-pressed="${st===z}">${STN[z]}</button>`).join('')}</span>`:''}${!on.auto&&c!=='v'?`<button data-a="auto" ${a}>כמות אוטומטית</button>`:''}</div>`:''}</div>`};
  return `<div class="grp" style="--k:var(--${c})"><h3>${CAT[c]}</h3>${chosen.map(i=>opt(i.food,{...i,raw:m.items.find(z=>z.id===i.id&&z.cat===c).g})).join('')}${rest.slice(0,lim).map(r=>opt(r.f)).join('')}${rest.length>lim?`<button data-a="more" data-v="${key}">עוד ${rest.length-lim} מאכלים</button>`:''}${!mine.length?'<p class="mut">אין מאכלים בקבוצה הזו. אפשר להוסיף במסך "המאכלים שלי".</p>':''}</div>`}

const norm=s=>s.replace(/["'׳״,]/g,' ').replace(/\s+/g,' ').trim();
function results(q,act,label){
  if(!DB){fetchDB();return `<p class="note">${DB===false?'לא הצלחתי לטעון את המאגר. בדקו חיבור ונסו שוב.':'טוען את המאגר…'}</p>`}
  const w=norm(q).split(' ');
  const pool=[...Object.values(S.foods).filter(f=>f.own),...STAPLES].map(f=>{const st=stOf(f);return{id:f.id,n:f.n+(STN[st]?', '+STN[st]:''),v:f.s[st],top:1}}).concat(act==='xadd'||act==='add'?DB:[]);
  const hit=pool.filter(r=>{r.z=r.z||norm(r.n);return w.every(x=>r.z.includes(x))&&!banned(r.n)&&!(act==='add'&&S.my.some(m=>m.id===r.id))}).map(r=>[(r.top?-30:0)+(r.z.startsWith(w[0])?-15:0)+r.z.length,r]).sort((a,b)=>a[0]-b[0]).slice(0,25).map(x=>x[1]);
  return hit.length?hit.map(r=>`<div class="food"><div>${esc(r.n)}<div class="sm mut">ל-100 גרם: ${n0(r.v[0])} קלוריות, חלבון ${r.v[1]}, שומן ${r.v[2]}, פחמימה ${r.v[3]}</div></div><button class="line" data-a="${act}" data-id="${esc(r.id)}">${label}</button></div>`).join(''):'<p class="note">לא נמצא מאכל מתאים. אפשר להוסיף אותו ידנית לפי האריזה, במסך "המאכלים שלי".</p>'}
let busy=false;function fetchDB(){if(busy)return;busy=true;fetch('foods.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{DB=j.map(r=>({id:'d'+r[0],n:r[1],v:r.slice(2)}));draw()}).catch(()=>{DB=false;draw();DB=null;setTimeout(()=>busy=false,3000)})}

function vFoods(){
  const d=ui.draft;
  return `<div class="top"><div class="in"><h1>המאכלים שלי</h1><p style="margin-top:8px">מה שנמצא כאן מופיע כאפשרות בארוחות. מאכלים עם כוכב מופיעים ראשונים.</p></div></div><div class="in">
  ${d?form(d):`<section><h2>הוספת מאכל</h2><input id="q" data-ui="q" value="${esc(ui.q)}" placeholder="חיפוש במאגר, למשל: קינואה מבושלת" aria-label="חיפוש במאגר" autocomplete="off">${ui.q.trim().length>1?results(ui.q,'add','הוספה'):''}<p style="margin-top:10px"><button class="line" data-a="new">הוספה ידנית לפי האריזה</button></p></section>
  ${Object.keys(CAT).map(c=>`<section><h2 style="color:var(--${c})">${CAT[c]}</h2>${S.my.filter(r=>get(r.id)?.cat===c).sort((a,b)=>b.fav-a.fav).map(r=>{const f=get(r.id),st=stOf(f),v=f.s[st];return `<div class="food"><button class="star" data-a="fav" data-id="${esc(f.id)}" aria-pressed="${!!r.fav}" aria-label="מועדף: ${esc(f.n)}">${r.fav?'★':'☆'}</button><div>${esc(f.n)} <span class="sm mut">${STN[st]||''}</span>${banned(f.n)?' <b class="sm">מוסתר לפי הרשימה שלך</b>':''}<div class="sm mut">${n0(v[0])} קלוריות, חלבון ${v[1]}, שומן ${v[2]}, פחמימה ${v[3]}</div></div><button data-a="edit" data-id="${esc(f.id)}">עריכה</button><button data-a="del" data-id="${esc(f.id)}" aria-label="הסרת ${esc(f.n)}">✕</button></div>`}).join('')||'<p class="mut">אין עדיין.</p>'}</section>`).join('')}`}
  <p class="sm mut">הערכים הם ל-100 גרם, ממאגר התזונה הלאומי של משרד הבריאות (data.gov.il). במוצר ארוז כדאי לעדכן לפי התווית. המאגר לא כולל מידע על אלרגנים.</p></div>`}
function form(d){
  const sts=d.kind==='x'?['x']:['r','c'].filter(k=>d.s[k]||d.kind==='rc');
  return `<section class="f"><h2 class="w">${d.id?'עריכת מאכל':'מאכל חדש'}</h2><label class="w"><span>שם</span><input id="dn" data-d="n" value="${esc(d.n)}"></label><div class="w seg full" role="group" aria-label="קבוצה">${Object.keys(CAT).map(c=>`<button data-a="dcat" data-v="${c}" aria-pressed="${d.cat===c}">${CAT[c]}</button>`).join('')}</div>
  ${sts.map(k=>`<h3 class="w">ל-100 גרם ${STN[k]||''}</h3>${['קלוריות','חלבון','שומן','פחמימה'].map((l,i)=>`<label><span>${l}</span><input id="d${k}${i}" data-d="s" data-k="${k}" data-i="${i}" inputmode="decimal" value="${esc(d.s[k]?.[i]??'')}"></label>`).join('')}`).join('')}
  ${ui.err?`<p class="w note bad" role="alert">${ui.err}</p>`:''}<div class="w row"><button class="go" data-a="dsave">שמירה</button><button data-a="dcancel">ביטול</button></div></section>`}

function vSet(first){
  const u=S.u,t=E.targets(u),F=(k,l,a='')=>`<label><span>${l}</span><input id="u${k}" data-u="${k}" inputmode="decimal" value="${esc(u[k]??'')}" ${a}></label>`;
  const seg=(k,o,cur)=>`<div class="seg full">${o.map(([v,l])=>`<button data-a="set" data-k="${k}" data-v="${v}" aria-pressed="${String(cur)===String(v)}">${l}</button>`).join('')}</div>`;
  const N={med:'סימנת הריון, הנקה או מצב רפואי, לכן היעד הוא שמירה על המשקל. את היעד המדויק צריך לקבל מרופא או מדיאטנית.',under:'המשקל כבר נמוך ביחס לגובה, לכן לא חושב גירעון. היעד הוא שמירה על המשקל, וכדאי להתייעץ עם רופא או דיאטנית.',floor:'היעד הועלה כדי לא לרדת מתחת לצריכה הבסיסית של הגוף.'};
  const cur=T();
  const res=t.err==='minor'?'<p class="note bad" role="alert">החישוב מתאים לגיל 18 ומעלה. מתחת לגיל הזה הצרכים שונים, וכדאי לבנות תפריט עם הורה ודיאטנית.</p>':t.err?'<p class="note">היעדים יופיעו כאן אחרי מילוי גיל, מין, גובה ומשקל.</p>':`<div class="tot"><div><b>${n0(cur.k)}</b>קלוריות</div><div><b>${n0(cur.p)}</b>חלבון</div><div><b>${n0(cur.c)}</b>פחמימה</div><div><b>${n0(cur.f)}</b>שומן</div></div>${t.notes.map(n=>`<p class="note">${N[n]}</p>`).join('')}`;
  return `<div class="top"><div class="in"><h1>${first?'הצלחת שלי':'הגדרות'}</h1><p style="margin-top:8px">${first?'ממלאים פעם אחת, ומקבלים תפריט יומי בגרמים. כל החלפה של מאכל מעדכנת את שאר הארוחה.':'כל שינוי כאן מעדכן את התפריט של היום והלאה.'}</p></div></div><div class="in">
  <section class="f"><h2 class="w">הפרטים שלי</h2><div class="w">${seg('sex',[['m','גבר'],['f','אישה']],u.sex)}</div>${F('a','גיל')}${F('h','גובה בס״מ')}${F('w','משקל בק״ג')}<label><span>אימונים בשבוע</span><select id="uact" data-u="act">${['כמעט בלי','1 עד 3','3 עד 5','6 ומעלה'].map((l,i)=>`<option value="${i}" ${+u.act===i?'selected':''}>${l}</option>`).join('')}</select></label>
  <div class="w"><span style="font-weight:600">המטרה</span>${seg('goal',[['lose','ירידה'],['keep','שמירה'],['gain','עלייה במסה']],u.goal)}</div>
  <label class="w chk"><input type="checkbox" id="umed" data-u="med" ${u.med?'checked':''}><span style="margin:0;font-weight:400">הריון, הנקה או מצב רפואי שמשפיע על התזונה</span></label></section>
  <section><h2>היעד היומי</h2>${res}${t.err?'':`<details ${S.ov?'open':''}><summary style="min-height:44px;cursor:pointer;font-weight:600">שינוי ידני של היעד</summary><div class="f" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[['k','קלוריות'],['p','חלבון בגרם'],['f','שומן בגרם']].map(([k,l])=>`<label><span>${l}</span><input id="ov${k}" data-ov="${k}" inputmode="numeric" value="${esc(ui.ov?.[k]??cur[k])}"></label>`).join('')}</div>${ui.err?`<p class="note bad" role="alert">${ui.err}</p>`:''}<div class="row" style="margin-top:10px"><button class="line" data-a="ov">עדכון היעד</button>${S.ov?'<button data-a="ovx">חזרה לחישוב האוטומטי</button>':''}</div></details><p class="sm mut">החישוב הוא הערכה לפי נוסחת מיפלין סנט ג׳אור, ולא תחליף לייעוץ של דיאטנית. כחמישית מהחלבון מגיעה מהפחמימות ומהירקות, לכן מקור החלבון בכל ארוחה ממלא 80% מהיעד.</p>`}</section>
  <section><h2>הארוחות</h2>${seg('n',[3,4,5,6].map(x=>[x,x]),S.n)}<div class="row" style="margin:12px 0"><span>חלוקה מהירה:</span><button class="line" data-a="wt" data-v="even">שווה</button><button class="line" data-a="wt" data-v="am">יותר בבוקר</button><button class="line" data-a="wt" data-v="pm">יותר בערב</button></div>
  ${(()=>{const w=weights(),s=w.reduce((a,b)=>a+b,0);return w.map((x,i)=>`<div class="food"><div>${NAMES[S.n][i]}</div><button class="line" data-a="w" data-i="${i}" data-v="-1" aria-label="פחות ל${NAMES[S.n][i]}">−</button><b style="width:96px;text-align:center">${Math.round(x/s*100)}%${cur?`<br><span class="sm mut">${n0(cur.k*x/s)} קל׳</span>`:''}</b><button class="line" data-a="w" data-i="${i}" data-v="1" aria-label="יותר ל${NAMES[S.n][i]}">+</button></div>`).join('')})()}</section>
  <section><h2>איך שוקלים</h2><p class="mut sm" style="margin-bottom:8px">זו ברירת המחדל. אפשר להחליף לכל מאכל בתוך הארוחה.</p><div class="f">${[['p','חלבון'],['c','פחמימה']].map(([c,l])=>`<div><span style="font-weight:600">${l}</span>${seg('st'+c,[['r','נא'],['c','מבושל']],S.st[c])}</div>`).join('')}</div></section>
  <section><h2>אלרגיות ומה לא אוכלים</h2><label><span class="sm">מילים מופרדות בפסיק, למשל: בוטנים, טונה</span><input id="avoid" data-av value="${esc(S.avoid)}"></label><p class="note sm">מאכלים שהמילה מופיעה בשמם יוסתרו. זה סינון לפי שם בלבד: המאגר לא יודע מה מכיל כל מוצר, לכן באלרגיה חייבים לבדוק את האריזה.</p></section>
  ${first?`<button class="go" style="width:100%;min-height:54px" data-a="start" ${t.err?'disabled style="opacity:.5"':''}>בניית התפריט שלי</button>`:`<section><h2>גיבוי</h2><p class="sm mut">הנתונים נשמרים רק במכשיר הזה. מעתיקים את הטקסט ושומרים אותו, ומדביקים אותו במכשיר אחר.</p><textarea id="bk" data-ui="bk" rows="3" dir="ltr" aria-label="טקסט גיבוי">${esc(ui.bk||'')}</textarea><div class="row" style="margin-top:8px"><button class="line" data-a="copy">העתקת גיבוי</button><button class="line" data-a="restore">שחזור מהטקסט</button></div></section>`}</div>`}

function draw(){
  const a=document.activeElement,id=a&&a.id,pos=a&&a.selectionStart;
  const first=ui.setup||!T();
  $('app').innerHTML=first?vSet(true):ui.tab==='day'?vDay():ui.tab==='foods'?vFoods():vSet(false);
  $('nav').hidden=first;$('nav').innerHTML=[['day','התפריט'],['foods','המאכלים שלי'],['set','הגדרות']].map(([k,l])=>`<button data-a="tab" data-v="${k}" ${ui.tab===k?'aria-current="page"':''}>${l}</button>`).join('');
  if(id&&$(id)){$(id).focus({preventScroll:true});try{if(pos!=null)$(id).setSelectionRange(pos,pos)}catch{}}
  save()}
function toast(t,u){clearTimeout(tt);undo=u||null;$('toast').innerHTML=`<span>${esc(t)}</span>${u?'<button data-a="undo">ביטול</button>':''}`;$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,5000)}
const snap=()=>JSON.stringify(S);
const NEW=()=>({n:'',cat:'p',kind:'x',s:{x:['','','','']}});
const A={
  tab(v){ui.tab=v;ui.err='';ui.draft=null;ui.ov=null;scrollTo(0,0)},
  day(v){const d=date(ui.date);d.setDate(d.getDate()+ +v);ui.date=iso(d);ui.open=-1},
  open(v){ui.open=ui.open===+v?-1:+v},more(v){ui.more[v]=1},
  tap(v,e){const d=day(),x=calc(d)[e.m],f=get(e.id);x.m.items=E.tap(x.t,live(x.m),f,e.c,stOf(f),get)},
  st(v,e){const i=item(e);i.st=v;S.stBy[e.id]=v},auto(v,e){const m=S.days[ui.date].meals[e.m];m.items.forEach(i=>{if(i.cat===e.c&&i.g===null&&i.id!==e.id)i.drop=1});m.items=m.items.filter(i=>!i.drop);item(e).g=null},
  eat(v){const u=snap(),x=calc(day())[v];x.m.eaten=x.s.items.filter(i=>i.g>0).map(i=>({n:i.food.n,g:i.g,m:i.m}));ui.open=-1;toast('הארוחה סומנה כנאכלה',u)},
  uneat(v){day().meals[v].eaten=null},
  xadd(v,e){const g=+ui.xg||(ui.xg==null?100:0);if(!(g>0&&g<=3000))return toast('צריך כמות בגרמים');const r=find(e.id);day().extra.push({n:r.n,g,m:E.macro(r.v,g)});ui.xq='';toast('נוסף ליום')},
  xdel(v){const u=snap();day().extra.splice(v,1);toast('הוסר',u)},
  add(v,e){const r=find(e.id);let c;if(e.id[0]==='d'){c=E.guess(r.v);S.foods[r.id]={id:r.id,n:r.n,cat:c,s:{x:r.v}}}else c=get(e.id).cat;S.my.unshift({id:e.id,fav:0});ui.q='';toast(`נוסף לקבוצת ${CAT[c]}. אפשר לשנות בעריכה.`)},
  fav(v,e){const r=S.my.find(r=>r.id===e.id);r.fav=r.fav?0:1},
  del(v,e){const u=snap();S.my=S.my.filter(r=>r.id!==e.id);toast('המאכל הוסר מהרשימה',u)},
  new(){ui.draft=NEW();ui.err='';scrollTo(0,0)},edit(v,e){ui.draft=JSON.parse(JSON.stringify(get(e.id)));ui.err='';scrollTo(0,0)},dcancel(){ui.draft=null},dcat(v){ui.draft.cat=v},
  dsave(){const d=ui.draft,s={};if(!d.n.trim())return ui.err='חסר שם למאכל.';
    for(const k in d.s){const x=d.s[k].map(z=>z===''?NaN:+String(z).replace(',','.'));if(x.some(z=>!(z>=0))||!(x[0]>0)&&x[0]!==0)return ui.err='צריך למלא את כל ארבעת הערכים במספרים.';if(x[0]>900||x[1]+x[2]+x[3]>101)return ui.err='הערכים לא אפשריים ל-100 גרם. כדאי לבדוק מול האריזה.';const est=4*x[1]+9*x[2]+4*x[3];if(Math.abs(est-x[0])>Math.max(40,x[0]*.35))return ui.err=`הקלוריות לא מתאימות לרכיבים: לפי החלבון, השומן והפחמימה יוצאות בערך ${n0(est)}.`;s[k]=x}
    if(d.cat==='p'&&!Object.values(s).every(x=>x[1]>0)||d.cat==='f'&&!Object.values(s).every(x=>x[2]>0))return ui.err=`כדי להיות בקבוצת ${CAT[d.cat]} המאכל צריך להכיל ${CAT[d.cat]}.`;
    const isNew=!d.id,old=!isNew&&get(d.id).cat;d.id=d.id||'u'+Date.now();S.foods[d.id]={...d,n:d.n.trim(),s,own:1};if(isNew)S.my.unshift({id:d.id,fav:0});
    if(old&&old!==d.cat)for(const k in S.days)S.days[k].meals.forEach(m=>{m.items=m.items.filter(i=>i.id!==d.id)});
    ui.draft=null;ui.err='';toast('נשמר')},
  set(v,e){const k=e.k;if(k==='n'){S.n=+v;S.wt=null}else if(k==='stp'||k==='stc'){const c=k[2];S.st[c]=v;for(const id in S.stBy)if(get(id)?.cat===c)delete S.stBy[id];const d=S.days[ui.date];if(d)d.meals.forEach(m=>m.items.forEach(i=>{if(i.cat===c&&i.g===null)i.st=stOf(get(i.id)||{s:{x:1}})}))}else S.u[k]=v},
  w(v,e){const w=[...weights()];w[e.i]=Math.max(2,Math.min(30,w[e.i]+ +v));S.wt=w},
  wt(v){const n=S.n,b=[...KIND[n]].map(k=>k[0]==='s'?6:10);S.wt=v==='even'?b.map(()=>10):b.map((x,i)=>Math.round(x*(1+.4*(v==='am'?1:-1)*(1-2*i/(n-1)))))},
  ov(){const t=E.targets(S.u),c=T(),o={k:+(ui.ov?.k??c.k),p:+(ui.ov?.p??c.p),f:+(ui.ov?.f??c.f)};
    if(!(o.k>=t.min))return ui.err=`אי אפשר לקבוע יעד נמוך מ-${n0(t.min)} קלוריות. ליעד כזה צריך ליווי מקצועי.`;if(!(o.k<=7000&&o.p>=30&&o.p<=400&&o.f>=20&&o.f<=300)||4*o.p+9*o.f>o.k)return ui.err='המספרים לא מסתדרים יחד: החלבון והשומן צריכים להיכנס בתוך הקלוריות.';
    S.ov=o;ui.ov=null;ui.err='';toast(o.k<t.bmr?'עודכן. היעד נמוך מהצריכה הבסיסית של הגוף, וכדאי להתייעץ עם דיאטנית.':'היעד עודכן')},
  ovx(){S.ov=null;ui.ov=null;ui.err=''},start(){if(T()){ui.setup=false;ui.tab='day';ui.open=1;scrollTo(0,0)}},
  copy(){ui.bk=snap();const t=ui.bk;(navigator.clipboard?.writeText(t)||Promise.reject()).then(()=>toast('הגיבוי הועתק')).catch(()=>toast('הטקסט מוכן. סמנו והעתיקו אותו.'))},
  restore(){const u=snap();try{const o=JSON.parse(ui.bk);if(!o.u||!Array.isArray(o.my)||!o.days)throw 0;load(o);toast('הנתונים שוחזרו',u)}catch{toast('הטקסט אינו גיבוי תקין')}},
  undo(){if(undo){S=JSON.parse(undo);undo=null;$('toast').hidden=true}}
};
const item=e=>S.days[ui.date].meals[e.m].items.find(i=>i.id===e.id&&i.cat===e.c);
const find=id=>{if(id[0]==='d'&&!S.foods[id])return DB.find(r=>r.id===id);const f=get(id),st=stOf(f);return{id,n:f.n+(STN[st]?', '+STN[st]:''),v:f.s[st]}};
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-a]');if(!b||b.disabled)return;A[b.dataset.a](b.dataset.v,b.dataset);draw()});
document.addEventListener('focusin',ev=>{if(ev.target.matches('[data-g]'))ev.target.select()});
document.addEventListener('input',ev=>{const e=ev.target,d=e.dataset,num=s=>s.replace(',','.').replace(/[^\d.]/g,'');
  if('g'in d){const v=e.value.replace(/\D/g,'');item(d).g=v===''?'':Math.min(3000,+v)}
  else if(d.u){if(!T())ui.setup=true;S.u[d.u]=e.type==='checkbox'?e.checked:d.u==='act'?+e.value:num(e.value)}
  else if(d.ov){(ui.ov=ui.ov||{...T()})[d.ov]=num(e.value);return}
  else if('av'in d)S.avoid=e.value;
  else if(d.d==='n'){ui.draft.n=e.value;return}else if(d.d==='s'){ui.draft.s[d.k][d.i]=e.value;return}
  else if(d.ui){ui[d.ui]=e.value;if(d.ui==='bk')return}else return;
  draw()});
const h=self.claude?.hot;h?.snapshot?.(()=>({S,ui}));
const boot=d=>{if(d?.S){load(d.S);Object.assign(ui,d.ui)}if(!T())ui.setup=true;draw()};
h?.ready?h.ready(boot):boot(h?.data);
if(!self.claude&&'serviceWorker'in navigator&&document.querySelector('link[rel=manifest]'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
