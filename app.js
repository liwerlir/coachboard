// Coach board: the coach's side (plan, draw, broadcast) and the girls' side (watch, legend, ask).
'use strict';
{
const { LOOKS, courtSVG, markSVG, TOOLS, LEGEND, iconSVG, ballSVG, sampleDrills, uid, esc, resample } = window.Court;
const $ = id => document.getElementById(id);
const svg = $('board'), gCourt = $('gCourt'), gMarks = $('gMarks'), gDraft = $('gDraft'), gTokens = $('gTokens'), gPins = $('gPins');
const LINE_TOOLS = ['cut', 'dribble', 'pass', 'screen', 'handoff', 'shot', 'pen'];
const COLORS = [null, '#d6262b', '#1d4ed8', '#ffd23f', '#16a34a', '#111111', '#ffffff'];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const clone = o => JSON.parse(JSON.stringify(o));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------- shared drawing ----------
let lookId = null, L = LOOKS.club, fullCourt = false;
const disp = {};          // displayed token positions (for smooth motion)
let shownTokens = [], shownMarks = [], animId = 0;

function setLook(id, full) {
  if (!LOOKS[id]) id = 'club';
  full = !!full;
  if (id === lookId && full === fullCourt) return;
  lookId = id; L = LOOKS[id]; fullCourt = full;
  svg.setAttribute('viewBox', full ? '-6 -6 162 292' : '-6 -6 162 152');
  gCourt.innerHTML = courtSVG(L, full);
  document.documentElement.style.setProperty('--acc', L.ui);
  document.querySelector('meta[name=theme-color]').setAttribute('content', L.ui);
}
function tokenSVG(t, pos, sel) {
  const x = pos.x.toFixed(2), y = pos.y.toFixed(2), ring = sel ? `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${L.ink}" stroke-width="0.6" stroke-dasharray="1.4 1"/>` : '';
  if (t.type === 'ball') return `<g data-tid="${t.id}">${ring}<circle cx="${x}" cy="${y}" r="4" fill="transparent"/>${ballSVG(pos.x, pos.y)}</g>`;
  if (t.type === 'x') return `<g data-tid="${t.id}">${ring}<circle cx="${x}" cy="${y}" r="4.8" fill="transparent"/>
    <path d="M${pos.x - 3} ${pos.y - 3}L${pos.x + 3} ${pos.y + 3}M${pos.x + 3} ${pos.y - 3}L${pos.x - 3} ${pos.y + 3}" stroke="${L.x}" stroke-width="1.3" stroke-linecap="round"/>
    <text x="${pos.x + 4.2}" y="${pos.y + 5}" font-size="3.3" fill="${L.x}" font-family="Rubik,sans-serif" font-weight="700">${t.n || ''}</text></g>`;
  return `<g data-tid="${t.id}">${ring}<circle cx="${x}" cy="${y}" r="4.2" fill="${L.oFill}" stroke="${L.oStroke}" stroke-width="0.8"/>
    <text x="${x}" y="${(pos.y + 1.75).toFixed(2)}" font-size="4.8" text-anchor="middle" fill="${L.oText}" font-family="Rubik,sans-serif" font-weight="700">${esc(t.n)}</text></g>`;
}
function drawTokens(sel) {
  // ball last so it sits on top of the player holding it
  const order = shownTokens.filter(t => t.type !== 'ball').concat(shownTokens.filter(t => t.type === 'ball'));
  gTokens.innerHTML = order.map(t => tokenSVG(t, disp[t.id] || t, sel === t.id)).join('');
}
function drawMarks(marks, selMark) {
  gMarks.innerHTML = marks.map(m => {
    let s = markSVG(m, L, `data-mid="${m.id}"`);
    if (selMark === m.id) s = `<g opacity="0.55">${s}</g>`;
    return s;
  }).join('');
}
// Find the arrow a token travels along between two steps, so the motion follows the drawing.
function travelPath(marks, from, to) {
  if (Math.hypot(from.x - to.x, from.y - to.y) < 1) return null;
  for (const m of marks) {
    if (!m.pts || m.type === 'pen' || m.type === 'shot') continue;
    const s = m.pts[0], e = m.pts[m.pts.length - 1];
    if (dist(s, [from.x, from.y]) < 8 && dist(e, [to.x, to.y]) < 10) return resample(m.pts, 1).concat([[to.x, to.y]]);
  }
  return null;
}
function along(path, t) {
  let total = 0; const segs = [];
  for (let i = 1; i < path.length; i++) { const l = dist(path[i - 1], path[i]); segs.push(l); total += l; }
  let d = total * t;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) { const k = segs[i] ? Math.min(1, d / segs[i]) : 1, a = path[i], b = path[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k }; }
    d -= segs[i];
  }
  return { x: path[path.length - 1][0], y: path[path.length - 1][1] };
}
// Show a step. animate: move tokens smoothly from where they are now.
function showStep(step, opt) {
  const o = opt || {};
  const prevMarks = shownMarks;
  shownTokens = step.tokens; shownMarks = step.marks;
  drawMarks(step.marks, o.selMark);
  const plans = step.tokens.map(t => {
    const from = disp[t.id];
    if (!o.animate || !from) { disp[t.id] = { x: t.x, y: t.y }; return null; }
    return { id: t.id, from: { ...from }, to: t, path: travelPath(prevMarks, from, t) };
  }).filter(Boolean);
  for (const k in disp) if (!step.tokens.some(t => t.id === k)) delete disp[k];
  const my = ++animId;
  if (!plans.length) { drawTokens(o.sel); return; }
  const dur = o.dur || 900, t0 = performance.now();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = now => {
    if (my !== animId) return;
    let k = reduce ? 1 : Math.min(1, (now - t0) / dur);
    const e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    for (const p of plans) disp[p.id] = p.path ? along(p.path, e) : { x: p.from.x + (p.to.x - p.from.x) * e, y: p.from.y + (p.to.y - p.from.y) * e };
    drawTokens(o.sel);
    if (k < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function toBoard(ev) {
  const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return [Math.max(-5, Math.min(155, p.x)), Math.max(-5, Math.min(fullCourt ? 285 : 145, p.y))];
}
function pinSVG(q, mine) {
  const c = q.done ? '#7a828c' : (mine ? L.ui : '#ff3b3b');
  return `<g data-qid="${esc(q.id)}"><path d="M${q.x} ${q.y} l-3.2 -5.5 a3.7 3.7 0 1 1 6.4 0 z" fill="${c}" stroke="#fff" stroke-width="0.5"/><text x="${q.x}" y="${q.y - 6.2}" font-size="4" text-anchor="middle" fill="#fff" font-weight="700" font-family="Rubik,sans-serif">?</text></g>`;
}

// ---------- small UI helpers ----------
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
function openSheet(title, build) {
  $('sheetTitle').textContent = title; $('sheet').hidden = false; sheetBuild = build; build($('sheetBody'));
}
let sheetBuild = null;
function refreshSheet() { if (!$('sheet').hidden && sheetBuild) sheetBuild($('sheetBody')); }
function closeSheet() { $('sheet').hidden = true; sheetBuild = null; }
$('sheetClose').onclick = closeSheet;
$('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
function dialog(title, bodyHTML, buttons) {
  return new Promise(res => {
    $('dlgTitle').textContent = title; $('dlgBody').innerHTML = bodyHTML; $('dlg').hidden = false;
    const box = $('dlgBtns'); box.innerHTML = '';
    buttons.forEach(b => {
      const el = document.createElement('button'); el.textContent = b.label; if (b.cls) el.className = b.cls;
      el.onclick = () => { const val = b.value === 'input' ? ($('dlgIn') ? $('dlgIn').value : '') : b.value; $('dlg').hidden = true; res(val); };
      box.appendChild(el);
    });
    const inp = $('dlgIn'); if (inp) setTimeout(() => inp.focus(), 50);
  });
}
async function ask(title, text, value, multiline) {
  const field = multiline ? `<textarea id="dlgIn" maxlength="400">${esc(value || '')}</textarea>` : `<input id="dlgIn" maxlength="60" value="${esc(value || '')}">`;
  const r = await dialog(title, (text ? `<p>${esc(text)}</p>` : '') + field, [{ label: 'אישור', value: 'input', cls: 'pri' }, { label: 'ביטול', value: null }]);
  return r == null ? null : r.trim();
}
const confirmDlg = (title, text, yes) => dialog(title, `<p>${esc(text)}</p>`, [{ label: yes || 'כן', value: true, cls: 'pri' }, { label: 'ביטול', value: false }]);
function legendHTML() {
  return `<div class="leg">${LEGEND.map(r => `<div class="ic" style="background:${L.floor};color:${L.ink}">${iconSVG(r.k, L)}</div><div><b>${esc(r.t)}</b><small>${esc(r.d)}</small></div>`).join('')}</div>`;
}

// =====================================================================
// GIRLS' SIDE
// =====================================================================
function startPlayer(room, keyStr) {
  document.body.dataset.role = 'player';
  setLook('club');
  let me = store.get('cb.me', null);
  if (!me) { me = { id: uid() + uid(), name: '' }; store.set('cb.me', me); }
  let myQs = store.get('cb.myq.' + room, []);
  let board = null, lastT = 0, link = null, up = 0, asking = false, pubKey = null;

  const top = $('top'), bottom = $('bottom'), under = $('under');
  function header() {
    top.innerHTML = `<div class="title"><b>${esc(board ? board.title : 'הפועל כפר האורנים')}</b><small>${board && board.sn > 1 ? 'שלב ' + (board.si + 1) + ' מתוך ' + board.sn : 'לוח המאמן'}</small></div>
      <span class="chip"><span class="dot ${up ? 'ok' : ''}"></span>${up ? 'מחוברת' : 'מתחברת…'}</span>`;
  }
  function footer() {
    const open = myQs.filter(q => !q.done).length;
    bottom.innerHTML = (asking ? `<div class="hint">געי במקום על המגרש שלא ברור לך</div>` : '') +
      `<div class="bar">${board && board.legend ? '<button id="pLeg">מקרא</button>' : ''}
      <button id="pAsk" class="${asking ? 'on' : 'pri'}">${asking ? 'ביטול' : 'יש לי שאלה'}</button>
      ${myQs.length ? `<button id="pMine">השאלות שלי${open ? ' <span class="badge">' + open + '</span>' : ''}</button>` : ''}</div>`;
    if ($('pLeg')) $('pLeg').onclick = () => openSheet('מקרא: מה כל סימון אומר', b => { b.innerHTML = legendHTML(); });
    $('pAsk').onclick = () => { asking = !asking; footer(); };
    if ($('pMine')) $('pMine').onclick = () => openSheet('השאלות שלי', mineSheet);
  }
  function mineSheet(b) {
    b.innerHTML = myQs.length ? myQs.slice().reverse().map(q => `<div class="q ${q.done ? 'done' : ''}"><div>${esc(q.text)}</div><div class="meta">${esc(q.where || '')} · ${q.done ? 'המאמן סימן שטופל' : 'נשלחה למאמן'}</div>${q.reply ? `<div class="rep">המאמן: ${esc(q.reply)}</div>` : ''}</div>`).join('') : '<p class="wait">עוד לא שאלת כלום</p>';
  }
  function body() {
    under.innerHTML = !board ? '<div class="wait">מחכה למאמן…</div>' :
      (!board.live ? '<div class="wait">המאמן מכין משהו, עוד רגע זה יופיע</div>' : '') + (board.notes ? `<div class="notes">${esc(board.notes)}</div>` : '');
    gPins.innerHTML = myQs.filter(q => q.x != null && board && q.where === board.title).map(q => pinSVG(q, true)).join('');
  }
  async function sendQ(x, y) {
    asking = false; footer();
    const text = await ask('מה לא ברור?', x == null ? '' : 'השאלה תגיע למאמן עם הסימון שלך על המגרש', '', true);
    if (!text) return;
    const q = { id: uid() + uid(), pid: me.id, name: me.name, x, y, text, where: board ? board.title : '', step: board ? board.si : 0, t: Date.now() };
    link && link.pub('q/' + q.id, JSON.stringify(q), true);
    myQs.push(q); store.set('cb.myq.' + room, myQs);
    footer(); body(); toast('השאלה נשלחה למאמן');
  }
  svg.addEventListener('pointerdown', e => {
    if (!asking) return;
    const [x, y] = toBoard(e); sendQ(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
  });

  async function onMsg(sub, text) {
    if (sub === 'board') {
      if (!text) return;
      let m; try { m = JSON.parse(text); } catch (e) { return; }
      if (!pubKey || !(await Net.Keys.verify(pubKey, m.p, m.s))) return;
      const b = JSON.parse(m.p);
      if (b.t <= lastT) return;
      lastT = b.t;
      const first = !board, changedDrill = board && (board.title !== b.title || board.court !== b.court);
      board = b; setLook(b.look, b.court === 'full');
      showStep(b.step, { animate: !first && !changedDrill, dur: b.dur || 900 });
      header(); footer(); body();
    } else if (sub.startsWith('qa/')) {
      if (!text) return;
      let m; try { m = JSON.parse(text); } catch (e) { return; }
      if (!pubKey || !(await Net.Keys.verify(pubKey, m.p, m.s))) return;
      const a = JSON.parse(m.p), q = myQs.find(q => q.id === a.id);
      if (!q) return;
      const isNew = (a.reply && a.reply !== q.reply) || (a.done && !q.done);
      q.done = !!a.done; q.reply = a.reply || q.reply;
      store.set('cb.myq.' + room, myQs); footer(); body(); refreshSheet();
      if (isNew) toast(a.reply ? 'המאמן ענה: ' + a.reply : 'המאמן סימן שהשאלה טופלה');
    }
  }
  function connect() {
    header(); footer(); body();
    link = Net.Link(room, {
      subs: ['board', 'qa/+'], onMsg,
      will: { topic: 'who/' + me.id, payload: '' },
      onStatus: n => { up = n; header(); },
      onConnect: () => hello()
    });
    setInterval(hello, 25000);
    addEventListener('pagehide', () => link && link.pub('who/' + me.id, '', true));
  }
  function hello() { link && link.pub('who/' + me.id, JSON.stringify({ name: me.name, t: Date.now() }), true); }

  function joinScreen() {
    $('stage').hidden = true;
    top.innerHTML = ''; bottom.innerHTML = '';
    under.innerHTML = `<form class="join" id="joinF"><div class="crest">הכ"א</div><h1>לוח המאמן</h1><p>הפועל כפר האורנים. כתבי את השם שלך ותראי כל מה שהמאמן מסמן, בזמן אמת.</p>
      <input id="nm" maxlength="24" autocomplete="given-name" placeholder="השם שלך" value="${esc(me.name)}"><div id="nmErr" style="color:#ff7b7b;font-size:14px"></div><button class="pri">כניסה</button></form>`;
    $('joinF').onsubmit = e => {
      e.preventDefault();
      const n = $('nm').value.trim();
      if (!n) { $('nmErr').textContent = 'צריך לכתוב שם'; return; }
      me.name = n; store.set('cb.me', me);
      $('stage').hidden = false; under.innerHTML = '';
      connect();
    };
  }
  Net.Keys.importPub(keyStr).then(k => { pubKey = k; }, () => toast('הקישור לא תקין, בקשי מהמאמן קישור חדש'));
  joinScreen();
}

// =====================================================================
// COACH'S SIDE
// =====================================================================
function startCoach() {
  document.body.dataset.role = 'coach';
  let S = store.get('cb.state', null);
  if (!S || !S.drills || !S.drills.length) {
    const d = sampleDrills();
    S = { drills: d, cur: d[0].id, step: 0, look: 'club', live: false, legend: true, room: Net.newRoom(), color: null };
  }
  S.live = false;   // every time the app opens, nothing is shown to the girls until the coach says so
  let tool = 'move', sel = null, selMark = null, undo = [], redo = [], playing = null, link = null, up = 0, keys = null;
  const girls = {}, questions = {};
  const save = () => store.set('cb.state', S);
  const drill = () => S.drills.find(d => d.id === S.cur) || S.drills[0];
  const step = () => { const d = drill(); S.step = Math.max(0, Math.min(S.step, d.steps.length - 1)); return d.steps[S.step]; };
  const view = () => setLook(S.look, drill().court === 'full');
  view();

  // ----- change, undo, save, broadcast -----
  function before() { undo.push(JSON.stringify({ cur: S.cur, step: S.step, d: drill() })); if (undo.length > 60) undo.shift(); redo = []; }
  function restore(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify({ cur: S.cur, step: S.step, d: drill() }));
    const s = JSON.parse(from.pop()), i = S.drills.findIndex(d => d.id === s.d.id);
    if (i >= 0) S.drills[i] = s.d; else S.drills.push(s.d);
    S.cur = s.cur; S.step = s.step; sel = selMark = null;
    changed(false);
  }
  function changed(animate) { save(); view(); showStep(step(), { animate, sel, selMark }); header(); stepsBar(); send(); }

  let sendT = null, lastSent = null;
  function payload() {
    const d = drill();
    return { t: Date.now(), live: S.live, look: S.look, court: d.court === 'full' ? 'full' : 'half', legend: S.legend, title: d.name, notes: d.notes || '', si: S.step, sn: d.steps.length, step: step(), dur: playing ? 1100 : 700 };
  }
  function send(now) {
    clearTimeout(sendT);
    const go = async () => {
      if (!link || !keys) return;
      let p;
      if (S.live) { p = payload(); lastSent = p; }
      else p = Object.assign({}, lastSent || payload(), { t: Date.now(), live: false, look: S.look, legend: S.legend });
      const text = JSON.stringify(p);
      link.pub('board', JSON.stringify({ p: text, s: await Net.Keys.sign(keys.priv, text) }), true);
    };
    if (now) go(); else sendT = setTimeout(go, 110);
  }
  async function answer(q, reply, done) {
    q.reply = reply || q.reply; q.done = done || q.done;
    const text = JSON.stringify({ id: q.id, reply: q.reply || '', done: !!q.done });
    link && link.pub('qa/' + q.id, JSON.stringify({ p: text, s: await Net.Keys.sign(keys.priv, text) }), true);
    pins(); header(); refreshSheet();
  }
  function shareLink() { return location.origin + location.pathname + '#r=' + S.room + '&k=' + keys.pub; }

  // ----- connection -----
  function connect() {
    if (link) link.end();
    for (const k in girls) delete girls[k];
    for (const k in questions) delete questions[k];
    link = Net.Link(S.room, {
      subs: ['who/+', 'q/+'],
      onStatus: n => { up = n; header(); },
      onConnect: () => send(true),
      onMsg(sub, text) {
        if (sub.startsWith('who/')) {
          const id = sub.slice(4);
          if (!text) delete girls[id];
          else try { const g = JSON.parse(text); girls[id] = { name: String(g.name || '').slice(0, 24), t: +g.t || 0 }; } catch (e) {}
          header(); refreshSheet();
        } else if (sub.startsWith('q/')) {
          const id = sub.slice(2);
          if (!text) { delete questions[id]; pins(); header(); refreshSheet(); return; }
          try {
            const q = JSON.parse(text);
            if (!q || q.id !== id) return;
            const isNew = !questions[id];
            questions[id] = Object.assign({ done: false }, questions[id] || {}, { id, name: String(q.name || '').slice(0, 24), text: String(q.text || '').slice(0, 400), x: typeof q.x === 'number' ? q.x : null, y: typeof q.y === 'number' ? q.y : null, where: String(q.where || ''), step: +q.step || 0, t: +q.t || 0 });
            if (isNew && Date.now() - questions[id].t < 120000) { toast('שאלה חדשה מ' + questions[id].name); try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} }
          } catch (e) {}
          pins(); header(); refreshSheet();
        } else if (sub.startsWith('qa/')) { /* our own answers echo back */ }
      }
    });
    link && setTimeout(() => {}, 0);
  }
  const online = () => Object.values(girls).filter(g => Date.now() - g.t < 80000);
  const openQs = () => Object.values(questions).filter(q => !q.done);
  setInterval(() => header(), 20000);
  function pins() {
    const d = drill();
    gPins.innerHTML = Object.values(questions).filter(q => q.x != null && q.where === d.name && !q.done).map(q => pinSVG(q, false)).join('');
  }

  // ----- header, steps, toolbar -----
  function header() {
    const d = drill(), n = online().length, oq = openQs().length;
    $('top').innerHTML = `<button class="title" id="hDrills"><b>${esc(d.name)} ▾</b><small>${d.steps.length > 1 ? d.steps.length + ' שלבים' : 'שלב אחד'} · תרגילים</small></button>
      <button id="hLive" class="chip ${S.live ? 'on' : ''}"><span class="dot ${S.live ? 'live' : (up ? 'ok' : '')}"></span>${S.live ? 'משדר' : 'הכנה'}</button>
      <button id="hGirls" class="chip">בנות ${n}${oq ? ' <span class="badge">' + oq + '?</span>' : ''}</button>`;
    $('hDrills').onclick = () => openSheet('תרגילים', drillsSheet);
    $('hLive').onclick = () => openSheet('שיתוף עם הבנות', shareSheet);
    $('hGirls').onclick = () => openSheet('הבנות ושאלות', girlsSheet);
  }
  function stepsBar() {
    const d = drill(), el = $('steps'); if (!el) return;
    el.innerHTML = `<button id="sPrev" aria-label="שלב קודם">›</button><span class="n">שלב ${S.step + 1}/${d.steps.length}</span><button id="sNext" aria-label="שלב הבא">‹</button>
      <button id="sAdd" title="שלב חדש: השחקניות זזות לסוף החצים">+ שלב</button>
      <button id="sPlay" class="${playing ? 'on' : ''}">${playing ? '■ עצור' : '▶ הפעל'}</button>
      <button id="sDel" class="ghost" aria-label="מחיקת שלב">🗑</button>`;
    $('sPrev').onclick = () => goStep(S.step - 1);
    $('sNext').onclick = () => goStep(S.step + 1);
    $('sAdd').onclick = addStep;
    $('sPlay').onclick = () => playing ? stopPlay() : play();
    $('sDel').onclick = delStep;
  }
  function describe(extra) {
    const t = TOOLS.find(t => t.id === tool), el = $('desc');
    el.classList.toggle('sel', !!extra);
    el.innerHTML = extra || `<b>${esc(t.label)}</b><span>${esc(t.desc)}</span>`;
  }
  function toolbar() {
    $('bottom').innerHTML = `<div id="steps"></div><div id="desc"></div>
      <div class="row" id="toolRow">${TOOLS.map(t => `<button class="tool ${t.id === tool ? 'on' : ''}" data-tool="${t.id}">${iconSVG(t.id)}<span>${esc(t.label)}</span></button>`).join('')}</div>
      <div class="row" id="actRow">
        <button class="act" id="aUndo">↶ בטל</button><button class="act" id="aRedo">↷ חזור</button>
        <button class="act" id="aColor"><span class="sw" style="background:${S.color || L.ink}"></span>צבע</button>
        <button class="act" id="aClearMarks">נקה ציורים</button><button class="act" id="aClearAll">נקה הכול</button>
        <button class="act" id="aCourt">${drill().court === 'full' ? 'חצי מגרש' : 'מגרש מלא'}</button>
        <button class="act" id="aReset">שחקניות למקום</button>
        <button class="act" id="aLook">מראה</button><button class="act" id="aLegend">מקרא</button>
      </div>`;
    $('toolRow').onclick = e => {
      const b = e.target.closest('[data-tool]'); if (!b) return;
      tool = b.dataset.tool; sel = selMark = null;
      document.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x.dataset.tool === tool));
      describe(); showStep(step(), { sel, selMark });
    };
    $('aUndo').onclick = () => restore(undo, redo);
    $('aRedo').onclick = () => restore(redo, undo);
    $('aColor').onclick = () => openSheet('צבע לציור', b => {
      b.innerHTML = `<div class="btns">${COLORS.map((c, i) => `<button data-c="${i}" class="${(S.color || null) === c ? 'on' : ''}"><span class="sw" style="background:${c || L.ink}"></span> ${c ? '' : 'רגיל'}</button>`).join('')}</div><p class="wait">הצבע חל על הקו הבא שתצייר${selMark ? ' ועל הסימון שבחרת' : ''}</p>`;
      b.onclick = e => {
        const x = e.target.closest('[data-c]'); if (!x) return;
        S.color = COLORS[+x.dataset.c]; save();
        if (selMark) { const m = step().marks.find(m => m.id === selMark); if (m) { before(); m.color = S.color; changed(false); } }
        closeSheet(); toolbar(); stepsBar(); describe();
      };
    });
    $('aClearMarks').onclick = async () => {
      if (!step().marks.length) return toast('אין ציורים בשלב הזה');
      before(); step().marks = []; selMark = null; changed(false); toast('הציורים נמחקו. אפשר לבטל ↶');
    };
    $('aClearAll').onclick = async () => {
      if (!(await confirmDlg('לנקות הכול?', 'כל השחקניות, היריבות והציורים בשלב הזה יימחקו. אפשר לבטל אחר כך.', 'נקה הכול'))) return;
      before(); const s = step(); s.marks = []; s.tokens = []; sel = selMark = null; changed(false);
    };
    $('aReset').onclick = () => {
      before();
      const s = step();
      const base = [[75, 88], [20, 52], [130, 52], [14, 10], [136, 10]];
      s.tokens = s.tokens.filter(t => t.type !== 'o');
      base.forEach((p, i) => s.tokens.push({ id: 'o' + (i + 1), type: 'o', n: i + 1, x: p[0], y: p[1] }));
      const ball = s.tokens.find(t => t.type === 'ball'); if (ball) { ball.x = 79; ball.y = 84; } else s.tokens.push({ id: 'ball0', type: 'ball', n: 0, x: 79, y: 84 });
      changed(true);
    };
    $('aLook').onclick = () => openSheet('מראה המגרש', lookSheet);
    $('aCourt').onclick = () => {
      before();
      const d = drill(), full = d.court !== 'full';
      d.court = full ? 'full' : 'half';
      if (!full) for (const st of d.steps) { for (const t of st.tokens) t.y = Math.min(t.y, 138); st.marks = st.marks.filter(m => m.pts ? m.pts.every(p => p[1] < 146) : m.y < 146); }
      changed(false); toolbar();
      toast(full ? 'מגרש מלא: הסל שלנו למעלה' : 'חצי מגרש');
    };
    $('aLegend').onclick = () => openSheet('מקרא', b => {
      b.innerHTML = `<div class="toggle"><div>להראות את המקרא לבנות<small>כשזה פועל, אצלן מופיע כפתור "מקרא"</small></div><button id="lgT" class="${S.legend ? 'on' : ''}">${S.legend ? 'פועל' : 'כבוי'}</button></div>` + legendHTML();
      $('lgT').onclick = () => { S.legend = !S.legend; save(); send(); refreshSheet(); };
    });
    stepsBar(); describe();
  }

  // ----- steps and animation -----
  function goStep(i) {
    const d = drill(); if (i < 0 || i >= d.steps.length) return;
    S.step = i; sel = selMark = null; save();
    showStep(step(), { animate: true }); stepsBar(); send(); pins();
  }
  // New step: every player moves to the end of her arrow, the ball follows passes and dribbles.
  function addStep() {
    before();
    const d = drill(), cur = step(), next = { tokens: clone(cur.tokens), marks: [] };
    const orig = clone(cur.tokens), people = next.tokens.filter(t => t.type !== 'ball');
    const ball = next.tokens.find(t => t.type === 'ball');
    // nearest player to a point, looking at where she started and where she ends up
    const who = (p, max, list) => {
      let best = null, bd = max;
      for (const t of people) {
        if (list && !list.includes(t.type)) continue;
        const o = orig.find(x => x.id === t.id);
        const dd = Math.min(Math.hypot(t.x - p[0], t.y - p[1]), o ? Math.hypot(o.x - p[0], o.y - p[1]) : 99);
        if (dd < bd) { bd = dd; best = t; }
      }
      return best;
    };
    let holder = null;
    if (ball) { let bd = 9; for (const t of people) { const dd = Math.hypot(t.x - ball.x, t.y - ball.y); if (dd < bd) { bd = dd; holder = t; } } }
    const lines = cur.marks.filter(m => m.pts && m.pts.length > 1);
    // 1) movement: runs, dribbles, screens
    for (const m of lines) {
      if (!['cut', 'dribble', 'screen'].includes(m.type)) continue;
      const w = who(m.pts[0], 8); if (!w) continue;
      const e = m.pts[m.pts.length - 1]; w.x = +e[0].toFixed(1); w.y = +e[1].toFixed(1);
    }
    // 2) the ball: passes and hand-offs go to whoever is at the end, a shot goes to the basket
    let shot = false;
    for (const m of lines) {
      const s = m.pts[0], e = m.pts[m.pts.length - 1];
      if (m.type === 'pass' || m.type === 'handoff') {
        const from = who(s, 9);
        if (holder && from && from !== holder) continue;
        const to = who(e, 10, ['o']);
        if (to) holder = to; else if (ball) { holder = null; ball.x = e[0]; ball.y = e[1]; }
      } else if (m.type === 'shot') {
        const from = who(s, 9);
        if (!holder || !from || from === holder) { shot = true; holder = null; }
      }
    }
    if (ball && shot) { ball.x = 75; ball.y = 17; }
    else if (ball && holder) { ball.x = +(holder.x + 4).toFixed(1); ball.y = +(holder.y - 4).toFixed(1); }
    d.steps.splice(S.step + 1, 0, next);
    S.step++; sel = selMark = null;
    changed(true);
    toast('שלב חדש: השחקניות עברו לסוף החצים');
  }
  async function delStep() {
    const d = drill();
    if (d.steps.length < 2) return toast('זה השלב היחיד. אפשר "נקה הכול"');
    if (!(await confirmDlg('למחוק את השלב?', 'שלב ' + (S.step + 1) + ' יימחק. אפשר לבטל אחר כך.', 'מחק'))) return;
    before(); d.steps.splice(S.step, 1); S.step = Math.max(0, S.step - 1); changed(false);
  }
  function play() {
    const d = drill();
    if (d.steps.length < 2) return toast('צריך לפחות שני שלבים. לחץ "+ שלב"');
    if (S.step >= d.steps.length - 1) { S.step = 0; showStep(step(), {}); send(true); }
    playing = setInterval(() => {
      if (S.step >= drill().steps.length - 1) return stopPlay();
      S.step++; showStep(step(), { animate: true, dur: 1100 }); send(true); stepsBar();
    }, 1600);
    stepsBar();
  }
  function stopPlay() { clearInterval(playing); playing = null; save(); stepsBar(); send(); }

  // ----- drawing on the court -----
  let drag = null;
  function hitToken(p, types) {
    let best = null, bd = 6.5;
    for (const t of step().tokens) { if (types && !types.includes(t.type)) continue; const d = Math.hypot(t.x - p[0], t.y - p[1]) - (t.type === 'ball' ? 1.5 : 0); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  svg.addEventListener('pointerdown', e => {
    if (playing) stopPlay();
    const p = toBoard(e);
    const pin = e.target.closest('[data-qid]');
    if (pin) { const q = questions[pin.dataset.qid]; if (q) questionDlg(q); return; }
    const markEl = e.target.closest('[data-mid]');
    svg.setPointerCapture(e.pointerId);
    if (tool === 'move') {
      const t = hitToken(p);
      if (t) { before(); drag = { kind: 'tok', t, off: [t.x - p[0], t.y - p[1]], moved: false }; sel = t.id; selMark = null; showStep(step(), { sel }); return; }
      if (markEl) { selMark = markEl.dataset.mid; sel = null; showStep(step(), { selMark }); markSelected(); return; }
      sel = selMark = null; showStep(step(), {}); describe(); return;
    }
    if (tool === 'erase') {
      const t = hitToken(p);
      if (markEl) { before(); step().marks = step().marks.filter(m => m.id !== markEl.dataset.mid); changed(false); return; }
      if (t) { before(); step().tokens = step().tokens.filter(x => x.id !== t.id); changed(false); return; }
      return;
    }
    if (tool === 'o' || tool === 'x') {
      before();
      const used = step().tokens.filter(t => t.type === tool).map(t => t.n);
      let n = 1; while (used.includes(n)) n++;
      step().tokens.push({ id: tool + n, type: tool, n, x: p[0], y: p[1] });
      changed(false); return;
    }
    if (tool === 'ball') {
      before();
      const b = step().tokens.find(t => t.type === 'ball');
      if (b) { b.x = p[0]; b.y = p[1]; } else step().tokens.push({ id: 'ball0', type: 'ball', n: 0, x: p[0], y: p[1] });
      changed(true); return;
    }
    if (tool === 'text') {
      ask('טקסט על המגרש', 'מה לכתוב?', '').then(text => {
        if (!text) return;
        before(); step().marks.push({ id: uid(), type: 'text', x: +p[0].toFixed(1), y: +p[1].toFixed(1), text: text.slice(0, 40), color: S.color || undefined }); changed(false);
      });
      return;
    }
    if (LINE_TOOLS.includes(tool)) {
      let start = p, from = null;
      if (tool !== 'pen') { from = hitToken(p, ['o', 'x']); if (from) start = [from.x, from.y]; }
      drag = { kind: 'line', pts: [start], from };
    }
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const p = toBoard(e);
    if (drag.kind === 'tok') {
      drag.t.x = +(p[0] + drag.off[0]).toFixed(1); drag.t.y = +(p[1] + drag.off[1]).toFixed(1); drag.moved = true;
      disp[drag.t.id] = { x: drag.t.x, y: drag.t.y }; drawTokens(sel); send();
    } else if (drag.kind === 'line') {
      const last = drag.pts[drag.pts.length - 1];
      if (dist(last, p) > 1.2) { drag.pts.push(p); gDraft.innerHTML = markSVG({ type: tool, pts: drag.pts, color: S.color }, L); }
    }
  });
  const endDrag = e => {
    if (!drag) return;
    const d = drag; drag = null; gDraft.innerHTML = '';
    if (d.kind === 'tok') { if (!d.moved) undo.pop(); else changed(false); return; }
    if (d.kind === 'line') {
      let pts = d.pts;
      if (Court.pathLen(pts) < 4) return;
      pts = simplify(pts);
      // start at the edge of the player, end at the edge of a receiving player
      if (d.from) pts = trimStart(pts, 5);
      if (['pass', 'handoff'].includes(tool)) {
        const e2 = pts[pts.length - 1], to = hitToken(e2, ['o']);
        if (to && to !== d.from) { pts[pts.length - 1] = [to.x, to.y]; pts = trimEndPts(pts, 5); }
      }
      before();
      step().marks.push({ id: uid(), type: tool, pts: pts.map(p => [+p[0].toFixed(1), +p[1].toFixed(1)]), color: S.color || undefined });
      changed(false);
    }
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  function simplify(pts) { const r = resample(pts, 3); return r.length > 60 ? resample(pts, Court.pathLen(pts) / 60) : r; }
  function trimStart(pts, d) { return trimEndPts(pts.slice().reverse(), d).reverse(); }
  function trimEndPts(pts, d) {
    const r = pts.slice();
    while (r.length > 2 && d > 0) {
      const a = r[r.length - 2], b = r[r.length - 1], l = dist(a, b);
      if (l > d) { r[r.length - 1] = [b[0] - (b[0] - a[0]) * d / l, b[1] - (b[1] - a[1]) * d / l]; return r; }
      r.pop(); d -= l;
    }
    if (r.length === 2) { const a = r[0], b = r[1], l = dist(a, b); if (l > d + 1) r[1] = [b[0] - (b[0] - a[0]) * d / l, b[1] - (b[1] - a[1]) * d / l]; }
    return r;
  }
  function markSelected() {
    const m = step().marks.find(m => m.id === selMark); if (!m) return;
    const t = TOOLS.find(t => t.id === m.type) || { label: 'טקסט' };
    describe(`<b>נבחר: ${esc(t.label)}</b><span style="flex:1"></span><button id="mDel" class="danger">מחק</button>`);
    $('mDel').onclick = () => { before(); step().marks = step().marks.filter(x => x.id !== selMark); selMark = null; changed(false); describe(); };
  }

  // ----- sheets -----
  function drillsSheet(b) {
    const d = drill();
    b.innerHTML = `<div class="list">${S.drills.map(x => `<div class="item ${x.id === S.cur ? 'cur' : ''}"><button class="grow" data-open="${x.id}">${esc(x.name)}<small>${x.steps.length} ${x.steps.length > 1 ? 'שלבים' : 'שלב'}${x.notes ? ' · ' + esc(x.notes.slice(0, 50)) : ''}</small></button></div>`).join('')}</div>
      <div class="btns"><button class="pri" id="dNew">+ תרגיל חדש</button><button id="dDup">שכפל</button><button id="dRen">שנה שם</button><button id="dDel" class="danger">מחק</button></div>
      <div class="sec">הסבר לתרגיל (הבנות רואות אותו מתחת למגרש)</div>
      <textarea id="dNotes" maxlength="400" placeholder="למשל: 5 עולה לחסום, 1 קוראת את ההגנה">${esc(d.notes || '')}</textarea>
      <div class="sec">גיבוי (כדי שהתרגילים לא ילכו לאיבוד)</div>
      <div class="btns"><button id="bkCopy">העתק גיבוי</button><button id="bkLoad">שחזר מגיבוי</button></div>`;
    b.querySelectorAll('[data-open]').forEach(el => el.onclick = () => {
      if (playing) stopPlay();
      S.cur = el.dataset.open; S.step = 0; sel = selMark = null; undo = []; redo = [];
      for (const k in disp) delete disp[k]; shownMarks = [];
      changed(false); pins(); closeSheet();
    });
    $('dNew').onclick = async () => {
      const name = await ask('תרגיל חדש', 'איך קוראים לתרגיל?', '');
      if (!name) return;
      const court = await dialog('איזה מגרש?', '', [{ label: 'חצי מגרש', value: 'half', cls: 'pri' }, { label: 'מגרש מלא', value: 'full' }]);
      const n = { id: uid(), name, notes: '', court: court || 'half', steps: [{ tokens: [[75, 88], [20, 52], [130, 52], [14, 10], [136, 10]].map((p, i) => ({ id: 'o' + (i + 1), type: 'o', n: i + 1, x: p[0], y: p[1] })).concat([{ id: 'ball0', type: 'ball', n: 0, x: 79, y: 84 }]), marks: [] }] };
      S.drills.push(n); S.cur = n.id; S.step = 0; undo = []; redo = [];
      for (const k in disp) delete disp[k];
      changed(false); closeSheet(); toast('התרגיל נשמר אוטומטית בכל שינוי');
    };
    $('dDup').onclick = () => { const c = clone(d); c.id = uid(); c.name = d.name + ' (עותק)'; delete c.free; S.drills.push(c); S.cur = c.id; changed(false); refreshSheet(); };
    $('dRen').onclick = async () => { const name = await ask('שם התרגיל', '', d.name); if (name) { d.name = name; changed(false); refreshSheet(); } };
    $('dDel').onclick = async () => {
      if (S.drills.length < 2) return toast('צריך להשאיר לפחות תרגיל אחד');
      if (!(await confirmDlg('למחוק את "' + d.name + '"?', 'התרגיל יימחק מהטלפון הזה. אי אפשר לבטל.', 'מחק'))) return;
      S.drills = S.drills.filter(x => x.id !== d.id); S.cur = S.drills[0].id; S.step = 0; undo = []; redo = [];
      changed(false); refreshSheet();
    };
    $('dNotes').oninput = e => { d.notes = e.target.value; save(); send(); };
    $('bkCopy').onclick = async () => {
      const text = 'COACHBOARD1:' + btoa(unescape(encodeURIComponent(JSON.stringify(S.drills))));
      try { await navigator.clipboard.writeText(text); toast('הגיבוי הועתק. שמור אותו בוואטסאפ לעצמך'); }
      catch (e) { dialog('העתק את הגיבוי', `<textarea readonly style="direction:ltr">${esc(text)}</textarea>`, [{ label: 'סגור', value: null }]); }
    };
    $('bkLoad').onclick = async () => {
      const text = await ask('שחזור מגיבוי', 'הדבק כאן את הגיבוי. התרגילים יתווספו לרשימה.', '', true);
      if (!text) return;
      try {
        const list = JSON.parse(decodeURIComponent(escape(atob(text.replace(/^COACHBOARD1:/, '').trim()))));
        if (!Array.isArray(list)) throw 0;
        let added = 0;
        for (const x of list) if (x && x.name && Array.isArray(x.steps)) { x.id = uid(); S.drills.push(x); added++; }
        save(); refreshSheet(); toast(added + ' תרגילים שוחזרו');
      } catch (e) { toast('הגיבוי לא תקין'); }
    };
  }
  function shareSheet(b) {
    const url = shareLink();
    const wa = 'https://wa.me/?text=' + encodeURIComponent('לוח המאמן לאימון 🏀 היכנסו מכאן: ' + url);
    b.innerHTML = `<div class="toggle"><div><b>${S.live ? 'משדר לבנות עכשיו' : 'מצב הכנה'}</b><small>${S.live ? 'כל מה שאתה עושה מופיע אצלן מיד' : 'אתה מכין בשקט. הבנות לא רואות כלום עד שתפעיל'}</small></div><button id="shLive" class="${S.live ? 'on' : 'pri'}">${S.live ? 'הפסק שידור' : 'התחל שידור'}</button></div>
      <div class="sec">הקישור לבנות (קבוע, אפשר לשלוח פעם אחת לכל העונה)</div>
      <div class="link">${esc(url)}</div>
      <div class="btns"><a href="${esc(wa)}" target="_blank" rel="noopener" style="flex:1;display:flex"><button class="pri" style="flex:1" tabindex="-1">שלח בוואטסאפ</button></a><button id="shCopy">העתק קישור</button></div>
      <div class="toggle"><div>מקרא לבנות<small>כפתור "מקרא" אצלן, מה כל סימון אומר</small></div><button id="shLeg" class="${S.legend ? 'on' : ''}">${S.legend ? 'פועל' : 'כבוי'}</button></div>
      <div class="toggle"><div>חיבור<small>${up ? 'מחובר (' + up + ' מתוך 2 שרתים)' : 'מתחבר…'}</small></div><span class="dot ${up ? 'ok' : ''}"></span></div>
      <div class="btns"><button id="shNew" class="ghost danger">קישור חדש</button></div>`;
    $('shLive').onclick = () => { S.live = !S.live; save(); send(true); header(); refreshSheet(); toast(S.live ? 'הבנות רואות עכשיו את הלוח' : 'השידור הופסק'); };
    $('shLeg').onclick = () => { S.legend = !S.legend; save(); send(); refreshSheet(); };
    $('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); } catch (e) { toast('לא הצלחתי להעתיק. סמן את הקישור והעתק ידנית'); } };
    $('shNew').onclick = async () => {
      if (!(await confirmDlg('ליצור קישור חדש?', 'הקישור הישן יפסיק לעבוד, ותצטרך לשלוח לבנות את החדש.', 'צור קישור חדש'))) return;
      S.room = Net.newRoom(); save(); connect(); refreshSheet();
    };
  }
  function girlsSheet(b) {
    const on = online(), qs = Object.values(questions).sort((a, c) => (a.done - c.done) || (c.t - a.t));
    b.innerHTML = `<div class="sec">מחוברות עכשיו (${on.length})</div>
      <div class="names">${on.length ? on.map(g => `<span><span class="dot ok"></span>${esc(g.name)}</span>`).join('') : '<span>עוד אף אחת. שלח להן את הקישור</span>'}</div>
      <div class="sec">שאלות</div>
      ${qs.length ? qs.map(q => `<div class="q ${q.done ? 'done' : ''}"><div class="who">${esc(q.name)}</div><div>${esc(q.text)}</div><div class="meta">${esc(q.where)}${q.x != null ? ' · שלב ' + (q.step + 1) + ' · יש סימון על המגרש' : ''}</div>${q.reply ? `<div class="rep">ענית: ${esc(q.reply)}</div>` : ''}
        <div class="btns">${q.x != null ? `<button data-show="${esc(q.id)}">הראה במגרש</button>` : ''}<button data-rep="${esc(q.id)}">ענה</button>${q.done ? '' : `<button data-done="${esc(q.id)}">טופל ✓</button>`}</div></div>`).join('') : '<p class="wait">אין שאלות. כשבת שואלת, השאלה והסימון שלה מופיעים כאן</p>'}
      ${qs.length ? '<div class="btns"><button id="qClear" class="ghost danger">מחק את כל השאלות</button></div>' : ''}`;
    b.querySelectorAll('[data-show]').forEach(el => el.onclick = () => {
      const q = questions[el.dataset.show], d = S.drills.find(x => x.name === q.where);
      if (d) { S.cur = d.id; S.step = Math.min(q.step, d.steps.length - 1); changed(false); }
      pins(); closeSheet(); toast('השאלה של ' + q.name + ' מסומנת במגרש');
    });
    b.querySelectorAll('[data-rep]').forEach(el => el.onclick = async () => { const q = questions[el.dataset.rep]; const r = await ask('תשובה ל' + q.name, q.text, q.reply || '', true); if (r) answer(q, r, false); });
    b.querySelectorAll('[data-done]').forEach(el => el.onclick = () => answer(questions[el.dataset.done], null, true));
    if ($('qClear')) $('qClear').onclick = async () => {
      if (!(await confirmDlg('למחוק את כל השאלות?', 'הן יימחקו גם מהרשימה שלך.', 'מחק'))) return;
      for (const id in questions) link && link.pub('q/' + id, '', true);
      for (const id in questions) delete questions[id];
      pins(); header(); refreshSheet();
    };
  }
  function questionDlg(q) {
    dialog('שאלה מ' + q.name, `<p>${esc(q.text)}</p>${q.reply ? `<p>ענית: ${esc(q.reply)}</p>` : ''}`,
      [{ label: 'ענה', value: 'r', cls: 'pri' }, { label: 'טופל ✓', value: 'd' }, { label: 'סגור', value: null }]).then(async v => {
      if (v === 'd') answer(q, null, true);
      if (v === 'r') { const r = await ask('תשובה ל' + q.name, q.text, q.reply || '', true); if (r) answer(q, r, false); }
    });
  }
  function lookSheet(b) {
    b.innerHTML = `<div class="looks">${Object.entries(LOOKS).map(([id, l]) => `<button data-look="${id}" class="${id === S.look ? 'on' : ''}"><svg viewBox="-6 -6 162 152">${courtSVG(l)}</svg>${esc(l.name)}</button>`).join('')}</div><p class="wait">הבנות רואות את אותו מראה כמוך</p>`;
    b.querySelectorAll('[data-look]').forEach(el => el.onclick = () => { S.look = el.dataset.look; view(); save(); showStep(step(), { sel, selMark }); toolbar(); send(); pins(); refreshSheet(); });
  }

  // ----- start -----
  save();
  toolbar(); header(); showStep(step(), {}); pins();
  Net.Keys.coach().then(k => { keys = k; connect(); }, () => toast('הדפדפן לא תומך בחתימה. נסה כרום'));
}

// ---------- which side are we? ----------
const h = new URLSearchParams(location.hash.slice(1));
if (h.get('r') && h.get('k')) startPlayer(h.get('r').replace(/[^a-z0-9]/g, '').slice(0, 20), h.get('k'));
else startCoach();
}
