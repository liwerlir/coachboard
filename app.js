// Coach board: the coach's side (plan, draw, broadcast) and the girls' side (watch, legend, ask).
'use strict';
{
const { FAKE_KINDS, LOOKS, courtSVG, markSVG, TOOLS, LEGEND, GROUPS, SHAPES, FUN_COLORS, POINT_MARKS, iconSVG, ballSVG, sampleDrills, uid, esc, resample } = window.Court;
const $ = id => document.getElementById(id);
const svg = $('board'), gCourt = $('gCourt'), gMarks = $('gMarks'), gDraft = $('gDraft'), gTokens = $('gTokens'), gPins = $('gPins');
const LINE_TOOLS = ['vcut', 'cut', 'dribble', 'pass', 'screen', 'handoff', 'shot', 'pen', 'zone', 'guard', 'help', 'switch', 'double', 'closeout'];
const COLORS = [null, '#d6262b', '#1d4ed8', '#ffd23f', '#16a34a', '#111111', '#ffffff'];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const clone = o => JSON.parse(JSON.stringify(o));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------- shared drawing ----------
let lookId = null, L = LOOKS.club, fullCourt = false, zoomPart = 'all';
const VIEWS = { half: '-6 -6 162 152', all: '-6 -6 162 292', ours: '-6 -6 162 152', theirs: '-6 134 162 152' };
let viewZoom = null;   // the girls' pinch zoom, set on their side
function applyView() {
  let vb;
  if (!fullCourt) vb = VIEWS.half;
  else if (zoomPart === 'all') vb = VIEWS.all;
  else {   // zoomed: fill the width and show as much of that half as the screen allows
    const r = svg.getBoundingClientRect();
    const h = Math.max(152, Math.min(292, r.width > 0 ? 162 * r.height / r.width : 152));
    const y = zoomPart === 'ours' ? -6 : 286 - h;
    vb = '-6 ' + y.toFixed(1) + ' 162 ' + h.toFixed(1);
  }
  svg.setAttribute('viewBox', viewZoom ? viewZoom(vb) : vb);
}
addEventListener('resize', () => applyView());
const disp = {};          // displayed token positions (for smooth motion)
// The team: roster, who plays which position, the girls' own markers, star of practice.
let TEAM = null, ME_RID = null;
const girlOf = n => { const rid = TEAM && TEAM.lineup && TEAM.lineup[n]; return rid ? (TEAM.roster || []).find(g => g.id === rid) || null : null; };
const myGirl = () => ME_RID && TEAM ? (TEAM.roster || []).find(g => g.id === ME_RID) || null : null;
let shownTokens = [], shownMarks = [], animId = 0, lastDur = 0;

function setLook(id, full) {
  if (!LOOKS[id]) id = 'club';
  full = !!full;
  if (id === lookId && full === fullCourt) return;
  lookId = id; L = LOOKS[id]; fullCourt = full;
  applyView();
  gCourt.innerHTML = courtSVG(L, full);
  document.documentElement.style.setProperty('--acc', L.ui);
  document.querySelector('meta[name=theme-color]').setAttribute('content', L.ui);
}
function tokenSVG(t, pos, sel) {
  const x = pos.x.toFixed(2), y = pos.y.toFixed(2), ring = sel ? `<circle cx="${x}" cy="${y}" r="6.4" fill="none" stroke="${L.ink}" stroke-width="0.6" stroke-dasharray="1.4 1"/>` : '';
  const shadow = `<ellipse cx="${x}" cy="${(pos.y + 4).toFixed(2)}" rx="3.8" ry="1.1" fill="#000" opacity="0.18"/>`;
  if (t.type === 'ball') return `<g data-tid="${t.id}">${ring}<circle cx="${x}" cy="${y}" r="4" fill="transparent"/><ellipse cx="${x}" cy="${(pos.y + 2.3).toFixed(2)}" rx="2" ry="0.6" fill="#000" opacity="0.2"/>${ballSVG(pos.x, pos.y)}</g>`;
  if (t.type === 'x') return `<g data-tid="${t.id}">${ring}${shadow}<circle cx="${x}" cy="${y}" r="4.8" fill="transparent"/>
    <path d="M${pos.x - 3} ${pos.y - 3}L${pos.x + 3} ${pos.y + 3}M${pos.x + 3} ${pos.y - 3}L${pos.x - 3} ${pos.y + 3}" stroke="${L.x}" stroke-width="1.4" stroke-linecap="round"/>
    <text x="${pos.x + 4.2}" y="${pos.y + 5}" font-size="3.3" fill="${L.x}" font-family="Rubik,sans-serif" font-weight="700">${t.n || ''}</text></g>`;
  const girl = girlOf(t.n), rid = girl && girl.id;
  const style = TEAM && TEAM.fun && rid && TEAM.styles && TEAM.styles[rid];
  const shape = style && SHAPES[style.shape] ? SHAPES[style.shape] : SHAPES.circle;
  const fill = style && /^#[0-9a-f]{6}$/i.test(style.color) ? style.color : L.oFill;
  const txt = style ? (style.color === '#ffc21a' ? '#111' : '#fff') : L.oText;
  const stroke = style ? '#ffffff' : L.oStroke;
  const me = girl && rid === ME_RID;
  const mg = myGirl(), benchMe = !me && mg && !Object.values((TEAM && TEAM.lineup) || {}).includes(ME_RID) && +mg.pos === +t.n;
  let extra = '';
  if (me) extra += `<circle cx="${x}" cy="${y}" r="6.5" fill="none" stroke="${L.ui}" stroke-width="0.9"><animate attributeName="r" values="6;8.5;6" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0.3;1" dur="1.6s" repeatCount="indefinite"/></circle>
    <g><rect x="${(pos.x - 4).toFixed(2)}" y="${(pos.y - 11.6).toFixed(2)}" width="8" height="4.6" rx="2.3" fill="${L.ui}"/><text x="${x}" y="${(pos.y - 8.2).toFixed(2)}" font-size="3.4" text-anchor="middle" fill="#fff" font-family="Rubik,sans-serif" font-weight="700">את</text></g>`;
  if (benchMe) extra += `<circle cx="${x}" cy="${y}" r="6.6" fill="none" stroke="${L.ui}" stroke-width="0.7" stroke-dasharray="1.2 1"/>`;
  if (TEAM && TEAM.star && rid && TEAM.star.rid === rid) extra += `<path transform="translate(${(pos.x + 4.2).toFixed(2)} ${(pos.y - 4.2).toFixed(2)}) scale(0.42)" d="${SHAPES.star.d}" fill="#ffc21a" stroke="#7a5200" stroke-width="0.8"/>`;
  const name = TEAM && TEAM.names && girl ? `<text x="${x}" y="${(pos.y + 8.4).toFixed(2)}" font-size="3.6" text-anchor="middle" fill="${L.ink}" font-family="Rubik,sans-serif" font-weight="500" paint-order="stroke" stroke="${L.floor}" stroke-width="0.9">${esc(girl.name)}</text>` : '';
  return `<g data-tid="${t.id}">${ring}${shadow}<path transform="translate(${x} ${y})${style ? '' : ' scale(0.95)'}" d="${shape.d}" fill="${fill}" stroke="${stroke}" stroke-width="0.8" stroke-linejoin="round"/>
    <text x="${x}" y="${(pos.y + 1.75).toFixed(2)}" font-size="${style && style.shape === 'star' ? 3.8 : 4.6}" text-anchor="middle" fill="${txt}" font-family="Rubik,sans-serif" font-weight="700">${esc(t.n)}</text>${name}${extra}</g>`;
}
function drawTokens(sel) {
  // ball last so it sits on top of the player holding it
  const order = shownTokens.filter(t => t.type !== 'ball').concat(shownTokens.filter(t => t.type === 'ball'));
  gTokens.innerHTML = order.map(t => tokenSVG(t, disp[t.id] || t, sel === t.id)).join('');
}
let marksHTML = null;
function drawMarks(marks, selMark) {
  const html = marks.map(m => {
    let s = markSVG(m, L, `data-mid="${m.id}"`);
    if (selMark === m.id) s = `<g opacity="0.55">${s}</g>`;
    return s;
  }).join('');
  if (html === marksHTML && gMarks.childElementCount === marks.length) return;   // nothing changed: leave the drawings alone
  marksHTML = html; gMarks.innerHTML = html;
}
// ---------- every phone moves to the newest version by itself ----------
const APP_V = '16';
let updBusy = () => !$('dlg').hidden || !$('sheet').hidden;
async function checkVersion() {
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.text()).trim();
    if (!v || v === APP_V || updBusy()) return;
    if (sessionStorage.getItem('cb.upd') === v) return;   // tried once already, don't loop
    sessionStorage.setItem('cb.upd', v);
    location.replace(location.pathname + '?u=' + v + location.hash);
  } catch (e) {}
}
checkVersion();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
setInterval(checkVersion, 90000);
// Find the arrow a token travels along between two steps, so the motion follows the drawing.
const MOVE_MARKS = ['cut', 'vcut', 'dribble', 'screen'];
const nextMove = (marks, used, p, id) => {
  const ok = m => !used.has(m) && m.pts && m.pts.length > 1 && MOVE_MARKS.includes(m.type) && !m.opt;
  return marks.find(m => ok(m) && id && m.who === id && dist(m.pts[0], p) < 12) || marks.find(m => ok(m) && !m.who && dist(m.pts[0], p) < 8);
};
function travelPath(marks, from, to, id) {
  if (Math.hypot(from.x - to.x, from.y - to.y) < 1) return null;
  const used = new Set(), path = [[from.x, from.y]];
  let cur = [from.x, from.y], m;
  while ((m = nextMove(marks, used, cur, id)) && used.size < 8) {
    used.add(m);
    path.push(...resample(m.pts, 1));
    const e = m.pts[m.pts.length - 1];
    const f = marks.find(f => f.type === 'fake' && dist([f.jx != null ? f.jx : f.x, f.jy != null ? f.jy : f.y], e) < 9);
    if (f) { // the fake: a quick shake sideways at the joint
      const a = m.pts[Math.max(0, m.pts.length - 4)], l = dist(a, e) || 1, vx = -(e[1] - a[1]) / l, vy = (e[0] - a[0]) / l;
      for (const k of [2.6, -2.6, 2, -1.4, 0]) path.push([e[0] + vx * k, e[1] + vy * k]);
    }
    cur = e;
  }
  if (used.size && dist(cur, [to.x, to.y]) < 10) { path.push([to.x, to.y]); return path; }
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
  const plans = step.tokens.map(t => {
    const from = disp[t.id];
    if (!o.animate || !from) { disp[t.id] = { x: t.x, y: t.y }; return null; }
    return { id: t.id, from: { ...from }, to: t, path: travelPath(prevMarks, from, t, t.id) };
  }).filter(Boolean);
  for (const k in disp) if (!step.tokens.some(t => t.id === k)) delete disp[k];
  const bp = plans.find(p => p.to.type === 'ball');
  if (bp) {
    const carrier = plans.find(p => p !== bp && p.path && dist([p.from.x, p.from.y], [bp.from.x, bp.from.y]) < 9 && dist([p.to.x, p.to.y], [bp.to.x, bp.to.y]) < 9);
    if (carrier) { bp.follow = carrier; bp.off = [bp.to.x - carrier.to.x, bp.to.y - carrier.to.y]; }
  }
  const longest = plans.reduce((a, p) => Math.max(a, p.path ? Court.pathLen(p.path) : 0), 0);
  const my = ++animId;
  gMarks.style.opacity = ''; gMarks.classList.remove('appear');
  if (!plans.length) { drawMarks(step.marks, o.selMark); drawTokens(o.sel); return; }
  if (o.live) {   // a live edit by the coach: glide straight there, the arrows stay put
    drawMarks(step.marks, o.selMark);
    const t0 = performance.now(), dur = 160;
    const f = now => {
      if (my !== animId) return;
      const k = Math.min(1, (now - t0) / dur);
      for (const p of plans) disp[p.id] = { x: p.from.x + (p.to.x - p.from.x) * k, y: p.from.y + (p.to.y - p.from.y) * k };
      drawTokens(o.sel);
      if (k < 1) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    return;
  }
  // Move along the old arrows while they fade, then a clean court, then the new arrows appear.
  drawMarks(prevMarks.filter(m => m.pts), null);
  const dur = Math.max(o.dur || 900, Math.min(4200, longest * 16)), t0 = performance.now();
  lastDur = dur;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = now => {
    if (my !== animId) return;
    let k = reduce ? 1 : Math.min(1, (now - t0) / dur);
    const e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    const ee = longest > 60 ? k : e;   // long runs: steady pace, short moves: ease in and out
    for (const p of plans) if (!p.follow) disp[p.id] = p.path ? along(p.path, ee) : { x: p.from.x + (p.to.x - p.from.x) * e, y: p.from.y + (p.to.y - p.from.y) * e };
    for (const p of plans) if (p.follow) { const c = disp[p.follow.id]; disp[p.id] = { x: c.x + p.off[0], y: c.y + p.off[1] }; }
    drawTokens(o.sel);
    gMarks.style.opacity = String(Math.max(0, 1 - k * 1.25));
    if (k < 1) return requestAnimationFrame(frame);
    (gMarks.innerHTML = '', marksHTML = ''); gMarks.style.opacity = '';
    if (!step.marks.length) return;
    setTimeout(() => {
      if (my !== animId) return;
      drawMarks(step.marks, o.selMark);
      gMarks.classList.remove('appear'); void gMarks.getBBox; gMarks.classList.add('appear');
    }, reduce ? 0 : 450);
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
  return `<div class="leg">${LEGEND.map(r => r.g ? `<div class="legG">${esc(r.g)}</div>` : `<div class="ic" style="background:${L.floor};color:${L.ink}">${iconSVG(r.k, L)}</div><div><b>${esc(r.t)}</b><small>${esc(r.d)}</small></div>`).join('')}</div>`;
}
// A girl's own marker, drawn big for the picker.
function markerPreview(style, n, size) {
  const sh = SHAPES[style.shape] || SHAPES.circle, txt = style.color === '#ffc21a' ? '#111' : '#fff';
  return `<svg viewBox="-7 -7 14 14" width="${size || 64}" height="${size || 64}" aria-hidden="true"><path d="${sh.d}" fill="${style.color}" stroke="#fff" stroke-width="0.7" stroke-linejoin="round"/><text y="1.7" font-size="${style.shape === 'star' ? 3.8 : 4.6}" text-anchor="middle" fill="${txt}" font-family="Rubik,sans-serif" font-weight="700">${esc(n)}</text></svg>`;
}
function confetti(title, sub) {
  const box = document.createElement('div');
  box.className = 'party';
  let bits = '';
  for (let i = 0; i < 70; i++) bits += `<i style="left:${Math.random() * 100}%;background:${FUN_COLORS[i % FUN_COLORS.length]};animation-delay:${(Math.random() * 1.2).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s;transform:rotate(${Math.round(Math.random() * 360)}deg)"></i>`;
  box.innerHTML = `${bits}<div class="partyCard"><svg viewBox="-7 -7 14 14" width="90" height="90"><path d="${SHAPES.star.d}" fill="#ffc21a" stroke="#7a5200" stroke-width="0.5"/></svg><h2></h2><p></p><button class="pri">תודה!</button></div>`;
  box.querySelector('h2').textContent = title; box.querySelector('p').textContent = sub;
  box.querySelector('button').onclick = () => box.remove();
  document.body.appendChild(box);
  try { navigator.vibrate && navigator.vibrate([80, 60, 160]); } catch (e) {}
}

const EMOJI = ['👍', '🔥', '💪', '🤔', '😍', '🏀'];
// An emoji floats up over the court, with who sent it.
function floatEmoji(e, name) {
  if (!EMOJI.includes(e)) return;
  const el = document.createElement('div');
  el.className = 'floatE';
  el.style.left = (12 + Math.random() * 70) + '%';
  el.innerHTML = '<b></b><small></small>';
  el.querySelector('b').textContent = e; el.querySelector('small').textContent = name || '';
  $('stage').appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
// A short happy burst when a girl comes in.
function welcome(title, sub) {
  const box = document.createElement('div');
  box.className = 'party soft';
  let bits = '';
  for (let i = 0; i < 40; i++) bits += `<i style="left:${Math.random() * 100}%;background:${i % 2 ? '#c8102e' : '#ffffff'};animation-delay:${(Math.random() * .6).toFixed(2)}s;animation-duration:${(1.6 + Math.random()).toFixed(2)}s"></i>`;
  box.innerHTML = `${bits}<div class="hello"><div class="bounce">🏀</div><h2></h2><p></p></div>`;
  box.querySelector('h2').textContent = title; box.querySelector('p').textContent = sub || '';
  box.onclick = () => box.remove();
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}
// Quiz answers on the court: a dot with the first letter of each name; the right spot in green.
function quizSVG(list, correct, mineId) {
  let out = '';
  if (correct) out += `<circle cx="${correct[0]}" cy="${correct[1]}" r="${QUIZ_R}" fill="#27c46b" fill-opacity="0.18" stroke="#27c46b" stroke-width="0.8" stroke-dasharray="2 1.4"/><text x="${correct[0]}" y="${correct[1] - QUIZ_R - 1.5}" font-size="4" text-anchor="middle" fill="#27c46b" font-weight="700" font-family="Rubik,sans-serif">התשובה</text>`;
  for (const a of list) {
    const ok = correct ? dist([a.x, a.y], correct) <= QUIZ_R : null;
    const c = ok === null ? (a.id === mineId ? '#2563eb' : '#7c3aed') : ok ? '#27c46b' : '#9aa3ad';
    out += `<g><circle cx="${a.x}" cy="${a.y}" r="2.6" fill="${c}" stroke="#fff" stroke-width="0.5"/><text x="${a.x}" y="${(a.y + 1.2).toFixed(2)}" font-size="3" text-anchor="middle" fill="#fff" font-weight="700" font-family="Rubik,sans-serif">${esc((a.name || '?').slice(0, 1))}</text></g>`;
  }
  return out;
}
const QUIZ_R = 13;
let gQuiz = null;
function drawQuiz(html) {
  if (!gQuiz) { gQuiz = document.createElementNS('http://www.w3.org/2000/svg', 'g'); gQuiz.id = 'gQuiz'; svg.insertBefore(gQuiz, gPins); }
  gQuiz.innerHTML = html || '';
}

// =====================================================================
// GIRLS' SIDE
// =====================================================================
function startPlayer(room, keyStr) {
  document.body.dataset.role = 'player';
  setLook('club');
  // The coach opening the girls' link on his own phone watches as a guest and never joins the list
  const coachPhone = ((store.get('cb.state', null) || {}).teams || []).some(t => t.room === room);
  let me = coachPhone ? { id: 'coach' + uid(), name: 'המאמן', guest: true } : store.get('cb.me', null);
  if (!me) { me = { id: uid() + uid(), name: '' }; store.set('cb.me', me); }
  if (!me.style) me.style = { shape: 'star', color: FUN_COLORS[Math.floor(Math.random() * 8)] };
  let myQs = store.get('cb.myq.' + room, []);
  let board = null, lastT = 0, link = null, up = 0, asking = false, pubKey = null, joined = false, rosterKey = null;
  let coachOn = null, lib = null, libT = 0, practice = null, lastReact = 0, myAns = null, seenQuiz = null;
  const pending = [];

  const top = $('top'), bottom = $('bottom'), under = $('under');
  const team = () => (board && board.team) || null;
  const teamName = () => (board && board.teamName) || 'הפועל כפר האורנים';
  const isLive = () => !!(board && board.live && coachOn !== false);
  function header() {
    if (!joined) return;
    const g = myGirl();
    if (practice) {
      top.innerHTML = `<div class="title"><b>${esc(practice.d.name)}</b><small>צפייה לבד · שלב ${practice.step + 1} מתוך ${practice.d.steps.length}</small></div><span class="chip"><span class="dot ${up ? 'ok' : ''}"></span>${up ? 'מחוברת' : 'מתחברת…'}</span>`;
      return;
    }
    top.innerHTML = `<div class="title"><b>${esc(board && isLive() ? board.title : teamName())}</b><small>${board && isLive() && board.sn > 1 ? 'שלב ' + (board.si + 1) + ' מתוך ' + board.sn : 'לוח המאמן'}${g ? ' · ' + esc(g.name) + (g.num ? ' #' + esc(g.num) : '') : ''}</small></div>
      <span class="chip"><span class="dot ${up ? 'ok' : ''}"></span>${up ? 'מחוברת' : 'מתחברת…'}</span>`;
  }
  function footer() {
    if (!joined) return;
    const open = myQs.filter(q => !q.done).length, t = team();
    if (practice) {
      const p = practice;
      bottom.innerHTML = `<div id="steps"><button id="xPrev" aria-label="שלב קודם">›</button><span class="n">שלב ${p.step + 1}/${p.d.steps.length}</span><button id="xNext" aria-label="שלב הבא">‹</button><button id="xPlay" class="${p.timer ? 'on' : 'pri'}">${p.timer ? '■ עצור' : '▶ הפעל'}</button></div>
        <div class="bar"><button id="xList">תרגילים</button>${board && board.legend ? '<button id="pLeg">מקרא</button>' : ''}<button id="xBack" class="pri">חזרה ללוח של המאמן</button></div>`;
      $('xPrev').onclick = () => pGo(p.step - 1);
      $('xNext').onclick = () => pGo(p.step + 1);
      $('xPlay').onclick = () => p.timer ? pStop() : pPlay();
      $('xList').onclick = () => openSheet('תרגילים לצפייה', libSheet);
      $('xBack').onclick = leavePractice;
      if ($('pLeg')) $('pLeg').onclick = () => openSheet('מקרא: מה כל סימון אומר', b => { b.innerHTML = legendHTML(); });
      return;
    }
    const nLib = lib ? lib.drills.length : 0, live = isLive();
    bottom.innerHTML = (asking ? `<div class="hint">געי במקום על המגרש שלא ברור לך</div>` : '') +
      (live ? `<div class="reacts">${EMOJI.map(e => `<button data-e="${e}" aria-label="תגובה ${e}">${e}</button>`).join('')}</div>` : '') +
      `<div class="bar">${board && board.legend ? '<button id="pLeg">מקרא</button>' : ''}
      ${me.rid ? '<button id="pStyle">העיצוב שלי</button>' : ''}
      <button id="pAsk" class="${asking ? 'on' : 'pri'}">${asking ? 'ביטול' : 'יש לי שאלה'}</button>
      ${myQs.length ? `<button id="pMine">השאלות שלי${open ? ' <span class="badge">' + open + '</span>' : ''}</button>` : ''}</div>
      ${nLib ? `<div class="bar"><button id="pLib" class="libB">📚 תרגילים לצפייה (${nLib})</button></div>` : ''}`;
    bottom.querySelectorAll('[data-e]').forEach(el => el.onclick = () => react(el.dataset.e));
    if ($('pLib')) $('pLib').onclick = () => openSheet('תרגילים לצפייה', libSheet);
    if ($('pLeg')) $('pLeg').onclick = () => openSheet('מקרא: מה כל סימון אומר', b => { b.innerHTML = legendHTML(); });
    if ($('pStyle')) $('pStyle').onclick = () => openSheet('העיצוב שלי', styleSheet);
    $('pAsk').onclick = () => { asking = !asking; footer(); };
    if ($('pMine')) $('pMine').onclick = () => openSheet('השאלות שלי', mineSheet);
  }
  function styleSheet(b) {
    const g = myGirl(), n = g ? g.pos || g.num : 1;
    const t = team();
    b.innerHTML = `<div class="stylePrev">${markerPreview(me.style, n, 96)}<p>${t && t.fun ? 'ככה כולן יראו אותך על המגרש' : 'נשמר אצל המאמן. כשהוא יפעיל עיצוב אישי, כולן יראו אותך ככה'}</p></div>
      <div class="sec">צורה</div><div class="shapes">${Object.entries(SHAPES).map(([k, s]) => `<button data-sh="${k}" class="${me.style.shape === k ? 'on' : ''}">${markerPreview({ shape: k, color: me.style.color }, n, 40)}<span>${esc(s.name)}</span></button>`).join('')}</div>
      <div class="sec">צבע</div><div class="colors">${FUN_COLORS.map(c => `<button data-co="${c}" class="${me.style.color === c ? 'on' : ''}" aria-label="צבע"><span class="sw" style="background:${c}"></span></button>`).join('')}</div>`;
    b.insertAdjacentHTML('beforeend', me.guest ? '' : '<div class="btns"><button id="notMe" class="ghost">זו לא אני · להחליף שם</button></div>');
    if ($('notMe')) $('notMe').onclick = async () => {
      const ok = await dialog('להחליף שם?', '<p>תחזרי למסך הכניסה ותבחרי את השם שלך.</p>', [{ label: 'כן', value: true, cls: 'pri' }, { label: 'ביטול', value: false }]);
      if (!ok) return;
      link && link.pub('who/' + me.id, '', true);
      me = { id: uid() + uid(), name: '', style: me.style }; store.set('cb.me', me);
      joined = false; ME_RID = null; signUp = false; closeSheet(); joinScreen(); header();
    };
    b.querySelectorAll('[data-sh]').forEach(el => el.onclick = () => { me.style.shape = el.dataset.sh; store.set('cb.me', me); hello(); refreshSheet(); });
    b.querySelectorAll('[data-co]').forEach(el => el.onclick = () => { me.style.color = el.dataset.co; store.set('cb.me', me); hello(); refreshSheet(); });
  }
  function mineSheet(b) {
    b.innerHTML = myQs.length ? myQs.slice().reverse().map(q => `<div class="q ${q.done ? 'done' : ''}"><div>${esc(q.text)}</div><div class="meta">${esc(q.where || '')} · ${q.done ? 'המאמן סימן שטופל' : 'נשלחה למאמן'}</div>${q.reply ? `<div class="rep">המאמן: ${esc(q.reply)}</div>` : ''}</div>`).join('') : '<p class="wait">עוד לא שאלת כלום</p>';
  }
  function body() {
    if (!joined) return;
    const t = team(), star = t && t.star && (t.roster || []).find(g => g.id === t.star.rid);
    if (practice) { under.innerHTML = practice.d.notes ? `<div class="notes">${esc(practice.d.notes)}</div>` : ''; gPins.innerHTML = ''; drawQuiz(''); return; }
    const qz = board && isLive() && board.quiz;
    under.innerHTML = !isLive() ? `<div class="waitBig"><div class="bounce">🏀</div><b>${board && coachOn !== false ? 'המאמן מכין את האימון' : 'האימון עוד לא התחיל'}</b><span>כשהמאמן יתחיל לשדר, הלוח יופיע כאן לבד${lib && lib.drills.length ? '. בינתיים אפשר לצפות בתרגילים' : ''}</span></div>` :
      `<div class="askHint">🤔 לא הבנת משהו? <b>געי במגרש</b> במקום הזה ושאלי את המאמן · 🤏 שתי אצבעות לזום</div>` +
      (qz ? `<div class="quizBan"><b>🧠 חידון:</b> ${esc(qz.q)}<small>${qz.res ? (myAns && qz.res.some(a => a.id === me.id && a.ok) ? 'צדקת! 🎯' : 'התשובה מסומנת בירוק') : myAns ? 'התשובה שלך נשלחה ✓ אפשר לשנות בנגיעה' : 'געי במגרש במקום של התשובה'}</small></div>` : '') +
      (star ? `<div class="starLine">כוכבת האימון: <b></b></div>` : '') +
      (board.notes ? `<div class="notes">${esc(board.notes)}</div>` : '');
    const sl = under.querySelector('.starLine b'); if (star && sl) sl.textContent = star.name;
    gPins.innerHTML = myQs.filter(q => q.x != null && board && q.where === board.title).map(q => pinSVG(q, true)).join('');
    $('stage').hidden = !!(joined && !isLive());
    if (qz && qz.res) drawQuiz(quizSVG(qz.res, qz.correct, me.id));
    else if (qz && myAns && myAns.qid === qz.id) drawQuiz(quizSVG([{ id: me.id, name: me.name, x: myAns.x, y: myAns.y }], null, me.id));
    else drawQuiz('');
  }
  // ----- reactions -----
  function react(e) {
    if (Date.now() - lastReact < 800) return;
    lastReact = Date.now();
    link && link.pub('re/' + me.id, JSON.stringify({ e, n: me.name, t: Date.now() }), false);
    floatEmoji(e, 'את');
  }
  // ----- quiz -----
  function answerQuiz(x, y) {
    const qz = board.quiz;
    myAns = { qid: qz.id, x, y };
    link && link.pub('qz/' + qz.id + '/' + me.id, JSON.stringify({ name: me.name, x, y, t: Date.now() }), true);
    body();
  }
  function quizResult() {
    const qz = board && board.quiz;
    if (!qz || !qz.res || seenQuiz === qz.id) return;
    seenQuiz = qz.id;
    const mine = qz.res.find(a => a.id === me.id);
    if (mine && mine.ok) confetti('צדקת! 🎯', 'קראת נכון את המהלך');
    else if (mine) toast('כמעט! התשובה הנכונה מסומנת בירוק');
  }
  // ----- drills the coach opened for watching -----
  function libSheet(b) {
    b.innerHTML = lib && lib.drills.length ? `<div class="list">${lib.drills.map((d, i) => `<div class="item ${practice && practice.d.id === d.id ? 'cur' : ''}"><button class="grow" data-li="${i}">${esc(d.name)}<small>${d.steps.length} ${d.steps.length > 1 ? 'שלבים' : 'שלב'}${d.court === 'full' ? ' · מגרש מלא' : ''}</small></button></div>`).join('')}</div><p class="wait">אפשר לדפדף בין השלבים וללחוץ "הפעל" כמה פעמים שרוצים</p>` : '<p class="wait">המאמן עוד לא פתח תרגילים</p>';
    b.querySelectorAll('[data-li]').forEach(el => el.onclick = () => { enterPractice(lib.drills[+el.dataset.li]); closeSheet(); });
  }
  function enterPractice(d) {
    if (practice) pStop();
    practice = { d, step: 0, timer: null };
    for (const k in disp) delete disp[k];
    setLook(board ? board.look : 'club', d.court === 'full');
    $('stage').hidden = false; drawQuiz(''); gPins.innerHTML = '';
    showStep(d.steps[0], {});
    header(); footer(); body();
  }
  function pGo(i, anim) {
    const p = practice; if (!p) return;
    i = Math.max(0, Math.min(p.d.steps.length - 1, i));
    const fwd = i === p.step + 1;
    p.step = i; showStep(p.d.steps[i], { animate: anim !== false && fwd, dur: 1100 });
    header(); footer();
  }
  function pPlay() {
    const p = practice; if (!p) return;
    if (p.step >= p.d.steps.length - 1) { p.step = 0; for (const k in disp) delete disp[k]; showStep(p.d.steps[0], {}); }
    const tick = () => {
      if (!practice || !practice.timer) return;
      if (p.step >= p.d.steps.length - 1) return pStop();
      lastDur = 1100; pGo(p.step + 1); p.timer = setTimeout(tick, lastDur + 1900); footer();
    };
    p.timer = setTimeout(tick, 1200); footer();
  }
  function pStop() { if (practice) { clearTimeout(practice.timer); practice.timer = null; footer(); } }
  function leavePractice() {
    pStop(); practice = null;
    for (const k in disp) delete disp[k];
    if (board && board.step) { setLook(board.look, board.court === 'full'); showStep(board.step, {}); }
    header(); footer(); body();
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
  // ---- zoom: two fingers pinch, one finger moves a zoomed court, a tap asks ----
  let zs = 1, zc = null;   // scale and centre in court units
  const parseVB = vb => vb.split(/\s+/).map(Number);
  let baseVB = [-6, -6, 162, 152];
  viewZoom = vb => {
    baseVB = parseVB(vb);
    if (zs <= 1.01) { zs = 1; zc = null; zoomBtns(); return vb; }
    const [bx, by, bw, bh] = baseVB, w = bw / zs, h = bh / zs;
    if (!zc) zc = [bx + bw / 2, by + bh / 2];
    zc[0] = Math.max(bx + w / 2, Math.min(bx + bw - w / 2, zc[0]));
    zc[1] = Math.max(by + h / 2, Math.min(by + bh - h / 2, zc[1]));
    zoomBtns();
    return [zc[0] - w / 2, zc[1] - h / 2, w, h].map(n => n.toFixed(2)).join(' ');
  };
  function setZoom(s, at) {
    const old = zs; zs = Math.max(1, Math.min(4, s));
    if (zs > 1) {
      const [bx, by, bw, bh] = baseVB;
      if (!zc) zc = [bx + bw / 2, by + bh / 2];
      if (at) { const k = old / zs; zc = [at[0] + (zc[0] - at[0]) * k, at[1] + (zc[1] - at[1]) * k]; }
    }
    applyView();
  }
  function resetZoom() { zs = 1; zc = null; applyView(); }
  $('stage').insertAdjacentHTML('beforeend', '<div id="zoomBar"><button id="zIn" aria-label="התקרבות">＋</button><button id="zOut" aria-label="התרחקות">－</button><button id="zFit" aria-label="כל המגרש">⤢</button></div>');
  const zoomBtns = () => { const z = $('zFit'), o = $('zOut'); if (z) { z.hidden = zs <= 1; o.hidden = zs <= 1; } };
  $('zIn').onclick = () => setZoom(zs * 1.5);
  $('zOut').onclick = () => setZoom(zs / 1.5);
  $('zFit').onclick = resetZoom;
  const ptrs = new Map();
  let gest = null;
  const unitsPerPx = () => { const r = svg.getBoundingClientRect(), vb = parseVB(svg.getAttribute('viewBox')); return Math.max(vb[2] / r.width, vb[3] / r.height); };
  svg.addEventListener('pointerdown', e => {
    if (practice) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    try { svg.setPointerCapture(e.pointerId); } catch (er) {}
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      gest = { kind: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s0: zs, mid: toBoard({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 }) };
    } else if (ptrs.size === 1) gest = { kind: 'tap', x: e.clientX, y: e.clientY, t: Date.now(), pt: toBoard(e), moved: false };
  });
  svg.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId) || !gest) return;
    const last = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (gest.kind === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      setZoom(gest.s0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / gest.d0, gest.mid);
    } else if (gest.kind === 'tap' || gest.kind === 'pan') {
      if (gest.kind === 'tap' && Math.hypot(e.clientX - gest.x, e.clientY - gest.y) > 8) gest.kind = 'pan';
      if (gest.kind === 'pan' && zs > 1 && zc) { const u = unitsPerPx(); zc[0] -= (e.clientX - last[0]) * u; zc[1] -= (e.clientY - last[1]) * u; applyView(); }
    }
  });
  const ptrEnd = e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    const g = gest;
    if (ptrs.size === 0) gest = null;
    else if (g && g.kind === 'pinch') gest = { kind: 'pan' };   // one finger left after a pinch: keep moving, never a tap
    if (!g || g.kind !== 'tap' || e.type === 'pointercancel' || Date.now() - g.t > 600) return;
    const [x, y] = g.pt.map(v => Math.round(v * 10) / 10);
    const qz = board && isLive() && board.quiz;
    if (qz && !qz.res && !asking) return answerQuiz(x, y);
    if (isLive() || asking) sendQ(x, y);
  };
  svg.addEventListener('pointerup', ptrEnd);
  svg.addEventListener('pointercancel', ptrEnd);
  // stop the phone from zooming the whole page (that is what got stuck)
  ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  function celebrate() {
    const t = team();
    if (!t || !t.star || !joined) return;
    const seen = store.get('cb.star.' + room, 0);
    if (seen >= t.star.t) return;
    store.set('cb.star.' + room, t.star.t);
    const g = (t.roster || []).find(x => x.id === t.star.rid);
    if (!g) return;
    if (g.id === me.rid) confetti('את כוכבת האימון!', 'המאמן בחר בך היום. כל הכבוד!');
    else toast('כוכבת האימון: ' + g.name);
  }

  async function onMsg(sub, text) {
    if (!pubKey) { pending.push([sub, text]); return; }
    if (sub === 'board') {
      if (!text) return;
      let m; try { m = JSON.parse(text); } catch (e) { return; }
      if (!(await Net.Keys.verify(pubKey, m.p, m.s))) return;
      const b = JSON.parse(m.p);
      if (b.t <= lastT) return;
      lastT = b.t;
      const first = !board, changedDrill = board && (board.title !== b.title || board.court !== b.court);
      TEAM = b.team || null;
      const prev = board;
      board = b;
      if (!practice && !b.live) { gDraft.innerHTML = ''; }
      else if (!practice) {
        setLook(b.look, b.court === 'full');
        const wasOff = !prev || !prev.live || !prev.step;
        if (wasOff || changedDrill) resetZoom();
        const newStep = wasOff || prev.si !== b.si || changedDrill;
        const same = prev && !newStep && JSON.stringify(prev.step) === JSON.stringify(b.step);
        if (!same) showStep(b.step, newStep ? { animate: !wasOff && !changedDrill, dur: b.dur || 900 } : { animate: true, live: true });
        gDraft.innerHTML = b.draft && b.live ? markSVG(b.draft, L) : '';
      }
      if (b.quiz && myAns && myAns.qid !== b.quiz.id) myAns = null;
      if (b.quiz && b.quiz.res) quizResult();
      if (!joined) { const k = JSON.stringify((b.team && b.team.roster) || []); if (k !== rosterKey) { const firstList = rosterKey === null; rosterKey = k; if (firstList || document.querySelector('.roster')) joinScreen(); } return; }
      header(); footer(); body(); refreshSheet(); celebrate();
    } else if (sub === 'coach') {
      coachOn = text === '1'; header(); footer(); body();
    } else if (sub === 'lib') {
      if (!text) { lib = null; footer(); body(); return; }
      let m; try { m = JSON.parse(text); } catch (e) { return; }
      if (!(await Net.Keys.verify(pubKey, m.p, m.s))) return;
      const L2 = JSON.parse(m.p);
      if (L2.t < libT) return;
      libT = L2.t; lib = L2;
      if (practice) { const d = lib.drills.find(x => x.id === practice.d.id); if (!d) leavePractice(); else practice.d = d; }
      footer(); body(); refreshSheet();
    } else if (sub.startsWith('re/')) {
      if (!joined || sub === 're/' + me.id) return;
      try { const r = JSON.parse(text); if (Date.now() - r.t < 15000) floatEmoji(r.e, String(r.n || '').slice(0, 14)); } catch (e) {}
    } else if (sub.startsWith('qa/')) {
      if (!text) return;
      let m; try { m = JSON.parse(text); } catch (e) { return; }
      if (!(await Net.Keys.verify(pubKey, m.p, m.s))) return;
      const a = JSON.parse(m.p), q = myQs.find(q => q.id === a.id);
      if (!q) return;
      const isNew = (a.reply && a.reply !== q.reply) || (a.done && !q.done);
      q.done = !!a.done; q.reply = a.reply || q.reply;
      store.set('cb.myq.' + room, myQs); footer(); body(); refreshSheet();
      if (isNew) toast(a.reply ? 'המאמן ענה: ' + a.reply : 'המאמן סימן שהשאלה טופלה');
    }
  }
  function hello() {
    if (!joined) return;
    if (me.guest) return;
    link && link.pub('who/' + me.id, JSON.stringify({ name: me.name, rid: me.rid || null, reg: me.reg || null, style: me.style, t: Date.now() }), true);
  }
  // Listen from the start, so the team list is there for the join screen.
  link = Net.Link(room, {
    subs: ['board', 'qa/+', 'coach', 'lib', 're/+'], onMsg,
    will: { topic: 'who/' + me.id, payload: '' },
    onStatus: n => { up = n; header(); },
    onConnect: () => hello()
  });
  setInterval(hello, 25000);
  addEventListener('pagehide', () => link && joined && link.pub('who/' + me.id, '', true));

  function enter(firstTime) {
    joined = true; ME_RID = me.rid || null; if (!me.guest) store.set('cb.me', me);
    $('stage').hidden = false; under.innerHTML = '';
    if (board && board.step) { setLook(board.look, board.court === 'full'); showStep(board.step, {}); }
    header(); footer(); body(); hello(); celebrate();
    welcome('היי ' + me.name + '! 🏀', firstTime ? 'ברוכה הבאה ל' + teamName() : 'יאללה, נכנסת');
    if (firstTime) setTimeout(() => openSheet('העיצוב שלי', styleSheet), 1800);
  }
  let signUp = false;
  const POS = ['רכזת', 'קלעית', 'פורוורד', 'פאוור', 'סנטרית'];
  function joinScreen() {
    if (joined) return;
    const roster = ((team() && team().roster) || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'he'));
    // already signed up on this phone: straight in
    if (me.rid && (roster.some(g => g.id === me.rid) || me.reg)) { enter(false); return; }
    if (me.guest) {
      $('stage').hidden = true; top.innerHTML = ''; bottom.innerHTML = '';
      under.innerHTML = `<div class="join fest"><div class="joinTop"><div class="crest">הכ"א</div></div><h1>זה הקישור של הבנות</h1>
        <p>אתה המאמן. מכאן אפשר רק לראות מה הבנות רואות. לא תופיע ברשימה שלהן.</p>
        <button class="pri" id="gView">לראות כמו הבנות</button><button class="ghost" id="gCoach">ללוח המאמן</button></div>`;
      $('gView').onclick = () => enter(false);
      $('gCoach').onclick = () => { location.href = location.pathname; };
      return;
    }
    $('stage').hidden = true;
    top.innerHTML = ''; bottom.innerHTML = '';
    const form = signUp || !roster.length;
    under.innerHTML = `<form class="join fest" id="joinF"><div class="joinTop"><div class="bounce big">🏀</div><div class="crest">הכ"א</div></div><h1>${esc(teamName())}</h1><p class="chant">${esc((team() && team().chant) || 'יאללה הפועל! 🔴⚪')}</p>
      ${form ? `<p>${roster.length ? 'ברוכה הבאה! ספרי לנו מי את, פעם אחת וזהו.' : 'ספרי לנו מי את, פעם אחת וזהו, ואז תעצבי לעצמך סימון משלך.'}</p>
        <div class="form"><label>השם שלך<input id="nm" maxlength="20" autocomplete="given-name" placeholder="שם פרטי" value="${esc(me.name)}"></label>
        <label>מספר חולצה (אם את יודעת)<input id="nnum" inputmode="numeric" maxlength="2" placeholder="למשל 7"></label>
        <label>עמדה (אם את יודעת)<select id="npos"><option value="">לא יודעת</option>${POS.map((n, i) => `<option value="${i + 1}">${i + 1} · ${n}</option>`).join('')}</select></label></div>
        <div id="nmErr" style="color:#ff7b7b;font-size:14px"></div><button class="pri">כניסה</button>
        ${roster.length ? '<button type="button" id="backList" class="ghost">חזרה לרשימה</button>' : ''}`
      : `<p>מי את? געי בשם שלך.</p>
        <div class="roster">${roster.map(g => `<button type="button" data-rid="${esc(g.id)}"><b>${esc(g.num || '·')}</b>${esc(g.name)}</button>`).join('')}</div>
        <button type="button" id="imNew">אני לא ברשימה, אני חדשה</button>`}
      ${!board ? '<p class="small">מתחברת ללוח…</p>' : ''}</form>`;
    under.querySelectorAll('[data-rid]').forEach(el => el.onclick = async () => {
      const g = roster.find(x => x.id === el.dataset.rid);
      if (!g) return;
      const ok = await dialog('זו את?', `<p class="big">${esc(g.name)}${g.num ? ' #' + esc(g.num) : ''}</p>`, [{ label: 'כן, זו אני', value: true, cls: 'pri' }, { label: 'לא', value: false }]);
      if (!ok) return;
      me.rid = g.id; me.name = g.name; me.reg = null; enter(false);
    });
    if ($('imNew')) $('imNew').onclick = () => { signUp = true; joinScreen(); };
    if ($('backList')) $('backList').onclick = () => { signUp = false; joinScreen(); };
    $('joinF').onsubmit = async e => {
      e.preventDefault();
      if (!form) return;
      const n = $('nm').value.trim().slice(0, 20);
      if (!n) { $('nmErr').textContent = 'צריך לכתוב שם'; return; }
      const same = roster.find(g => g.name.trim() === n);
      if (same) {
        const mine = await dialog('כבר יש ' + n + ' ברשימה', `<p>${esc(same.name)}${same.num ? ' #' + esc(same.num) : ''}: זו את?</p>`, [{ label: 'כן, זו אני', value: true, cls: 'pri' }, { label: 'לא, אני מישהי אחרת', value: false }]);
        if (mine) { me.rid = same.id; me.name = same.name; me.reg = null; enter(false); return; }
      }
      me.name = n; me.rid = 'g' + me.id.slice(0, 12);
      me.reg = { name: n, num: $('nnum').value.replace(/\D/g, '').slice(0, 2), pos: +$('npos').value || 0 };
      enter(true);
    };
  }
  Net.Keys.importPub(keyStr).then(k => { pubKey = k; pending.splice(0).forEach(([s, t]) => onMsg(s, t)); }, () => toast('הקישור לא תקין, בקשי מהמאמן קישור חדש'));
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
  if (!S.folders) {
    S.folders = [['attack', 'התקפה'], ['defence', 'הגנה'], ['break', 'מתפרצות'], ['special', 'מצבים מיוחדים'], ['warm', 'חימום ותרגול']].map(([id, name]) => ({ id, name }));
    const guess = { 'פיק אנד רול מהראש': 'attack', 'הורנס': 'attack', 'הגנת אזור 2-3': 'defence', 'מתפרצת 3 על 2 (מגרש מלא)': 'break' };
    for (const x of S.drills) if (!x.free && x.folder === undefined) x.folder = guess[x.name] || null;
  }
  if (!S.team) S.team = { roster: [], lineup: {}, styles: {}, fun: false, names: true, star: null };
  // Several teams: each has its own link (room), girls list and drills opened for watching.
  if (!S.teams) { S.teams = [{ id: 't1', name: 'הפועל כפר האורנים', room: S.room, team: S.team, shared: [] }]; S.curTeam = 't1'; }
  const curT = () => S.teams.find(t => t.id === S.curTeam) || S.teams[0];
  S.curTeam = curT().id; S.room = curT().room; S.team = curT().team; delete S.quiz;
  TEAM = S.team;
  let group = 'people';
  let tool = 'move', sel = null, selMark = null, undo = [], redo = [], playing = null, link = null, up = 0, keys = null;
  const girls = {}, questions = {};
  const save = () => { const t = curT(); t.room = S.room; t.team = S.team; store.set('cb.state', Object.assign({}, S, { team: undefined, room: undefined })); };
  const drill = () => S.drills.find(d => d.id === S.cur) || S.drills[0];
  const step = () => { const d = drill(); S.step = Math.max(0, Math.min(S.step, d.steps.length - 1)); return d.steps[S.step]; };
  const view = () => { const f = drill().court === 'full'; if (!f) zoomPart = 'all'; document.body.classList.toggle('full', f); setLook(S.look, f); applyView(); if ($('quick')) quickBar(); };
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
  function changed(animate) { save(); view(); showStep(step(), { animate, sel, selMark }); header(); stepsBar(); send(); if ((curT().shared || []).includes(S.cur)) publishLib(); quizDraw(); }

  let sendT = null, lastSent = null;
  function payload() {
    const d = drill();
    return { t: Date.now(), live: S.live, teamName: curT().name, quiz: quizPayload(), team: teamPayload(), look: S.look, court: d.court === 'full' ? 'full' : 'half', legend: S.legend, title: d.name, notes: d.notes || '', si: S.step, sn: d.steps.length, step: step(), dur: 1100, draft: liveDraft() };
  }
  // What the girls get while he prepares: the team, never the board
  function offAir() {
    return { t: Date.now(), live: false, quiz: null, teamName: curT().name, team: teamPayload(), look: S.look, court: 'half', legend: S.legend, title: '', notes: '', si: 0, sn: 0, step: null, dur: 1100 };
  }
  function liveDraft() {
    if (!drag || drag.kind !== 'line' || drag.pts.length < 2) return null;
    return { type: tool, color: S.color || undefined, pts: drag.pts.filter((p, i, a) => i % 2 === 0 || i === a.length - 1).map(p => [+p[0].toFixed(1), +p[1].toFixed(1)]) };
  }
  function teamPayload() {
    const t = S.team;
    return { roster: t.roster.map(g => ({ id: g.id, name: g.name, num: g.num, pos: g.pos })), lineup: t.lineup, styles: t.fun ? t.styles : {}, fun: !!t.fun, names: !!t.names, star: t.star, chant: t.chant || '' };
  }
  function send(now) {
    if (now) clearTimeout(sendT);
    const go = async () => {
      if (!link || !keys) return;
      let p;
      p = S.live ? payload() : offAir();
      const text = JSON.stringify(p);
      link.pub('board', JSON.stringify({ p: text, s: await Net.Keys.sign(keys.priv, text) }), true);
    };
    if (now) { sendT = null; go(); }
    else if (!sendT) sendT = setTimeout(() => { sendT = null; go(); }, 60);
  }
  async function answer(q, reply, done) {
    q.reply = reply || q.reply; q.done = done || q.done;
    const text = JSON.stringify({ id: q.id, reply: q.reply || '', done: !!q.done });
    link && link.pub('qa/' + q.id, JSON.stringify({ p: text, s: await Net.Keys.sign(keys.priv, text) }), true);
    pins(); header(); refreshSheet();
  }
  let libTimer = null;
  function publishLib() {
    clearTimeout(libTimer);
    libTimer = setTimeout(async () => {
      if (!link || !keys) return;
      const ids = curT().shared || [];
      const drills = ids.map(id => S.drills.find(d => d.id === id)).filter(Boolean).map(d => ({ id: d.id, name: d.name, notes: d.notes || '', court: d.court === 'full' ? 'full' : 'half', steps: d.steps }));
      if (!drills.length) { link.pub('lib', '', true); return; }
      const text = JSON.stringify({ t: Date.now(), drills });
      if (text.length > 240000) { toast('התרגילים הפתוחים גדולים מדי. פתח פחות תרגילים'); return; }
      link.pub('lib', JSON.stringify({ p: text, s: await Net.Keys.sign(keys.priv, text) }), true);
    }, 600);
  }
  function libPickSheet(b) {
    const ids = curT().shared || (curT().shared = []);
    const list = S.drills.filter(d => !d.free);
    b.innerHTML = `<p class="wait">הבנות יוכלו לפתוח את התרגילים שתסמן, לדפדף בשלבים וללחוץ "הפעל", גם כשאתה לא משדר. הן לא יכולות לשנות כלום</p>
      <div class="list">${list.map(d => `<label class="item pick"><input type="checkbox" data-sh="${d.id}" ${ids.includes(d.id) ? 'checked' : ''}><span class="grow">${esc(d.name)}<small>${d.folder ? esc(folderName(d.folder)) + ' · ' : ''}${d.steps.length} ${d.steps.length > 1 ? 'שלבים' : 'שלב'}</small></span></label>`).join('')}</div>
      <div class="btns"><button class="pri" id="lpDone">סיום (${ids.length} פתוחים)</button>${ids.length ? '<button id="lpNone" class="ghost danger">סגור את כולם</button>' : ''}</div>`;
    b.querySelectorAll('[data-sh]').forEach(el => el.onchange = () => {
      const id = el.dataset.sh, t = curT();
      t.shared = el.checked ? (t.shared || []).concat(id) : (t.shared || []).filter(x => x !== id);
      save(); publishLib(); refreshSheet();
    });
    $('lpDone').onclick = () => { closeSheet(); toast(curT().shared.length ? 'התרגילים פתוחים לבנות' : 'אין תרגילים פתוחים'); };
    if ($('lpNone')) $('lpNone').onclick = () => { curT().shared = []; save(); publishLib(); refreshSheet(); };
  }
  function shareLink() { return location.origin + location.pathname + '#r=' + S.room + '&k=' + keys.pub; }

  // ----- quiz: a question, the girls tap their answer on the court -----
  let quizAns = {}, pickRight = false;
  function quizPayload() {
    const q = S.quiz; if (!q) return null;
    const out = { id: q.id, q: q.q };
    if (q.correct) { out.correct = q.correct; out.res = Object.values(quizAns).map(a => ({ id: a.id, name: a.name, x: a.x, y: a.y, ok: dist([a.x, a.y], q.correct) <= QUIZ_R })); }
    return out;
  }
  function quizDraw() {
    if (!S.quiz) return drawQuiz('');
    drawQuiz(quizSVG(Object.values(quizAns), S.quiz.correct, null));
  }
  function quizBar() {
    let el = $('quizBar');
    if (!S.quiz) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'quizBar'; $('stage').appendChild(el); }
    const n = Object.keys(quizAns).length, on = online().length;
    const ok = S.quiz.correct ? Object.values(quizAns).filter(a => dist([a.x, a.y], S.quiz.correct) <= QUIZ_R).length : 0;
    el.innerHTML = `<div class="qq">🧠 ${esc(S.quiz.q)}</div><div class="qn">${S.quiz.correct ? ok + ' צדקו מתוך ' + n : n + ' ענו' + (on ? ' מתוך ' + on : '')}</div>
      ${S.quiz.correct ? '' : `<button id="qzRight" class="${pickRight ? 'on' : 'pri'}">${pickRight ? 'געי בתשובה הנכונה' : 'סמן תשובה'}</button>`}<button id="qzEnd">סיים</button>`;
    if ($('qzRight')) $('qzRight').onclick = () => { pickRight = !pickRight; quizBar(); };
    $('qzEnd').onclick = () => stopQuiz();
  }
  async function startQuiz() {
    if (!S.live) {
      if (!(await confirmDlg('להתחיל שידור?', 'החידון עובד רק כשהבנות רואות את הלוח.', 'התחל שידור וחידון'))) return;
      S.live = true; header();
    }
    const presets = ['לאן השחקנית רצה עכשיו?', 'לאן מוסרים?', 'איפה את צריכה לעמוד?', 'מאיפה תבוא החסימה?'];
    const pick = await dialog('חידון', '<p>מה לשאול? הבנות עונות בנגיעה על המגרש</p>', presets.map(p => ({ label: p, value: p })).concat([{ label: 'לכתוב לבד', value: '_own' }, { label: 'ביטול', value: null }]));
    if (!pick) return;
    let q = pick;
    if (pick === '_own') { q = await ask('חידון', 'השאלה לבנות', ''); if (!q) return; }
    S.quiz = { id: uid(), q: q.slice(0, 80) }; quizAns = {}; pickRight = false;
    closeSheet(); drawerOpen(false); quizBar(); quizDraw(); send(true);
    toast('החידון נשלח. כשכולן ענו, לחץ "סמן תשובה" וגע במקום הנכון');
  }
  function stopQuiz(silent) {
    if (!S.quiz) return;
    if (link) for (const pid in quizAns) link.pub('qz/' + S.quiz.id + '/' + pid, '', true);
    S.quiz = null; quizAns = {}; pickRight = false; quizBar(); quizDraw();
    if (!silent) send(true);
  }

  // ----- connection -----
  function connect() {
    if (link) link.end();
    for (const k in girls) delete girls[k];
    for (const k in questions) delete questions[k];
    quizAns = {};
    link = Net.Link(S.room, {
      subs: ['who/+', 'q/+', 'qz/+/+', 're/+'],
      will: { topic: 'coach', payload: '0' },
      onStatus: n => { up = n; header(); },
      onConnect: () => { link.pub('coach', '1', true); send(true); publishLib(); },
      onMsg(sub, text) {
        if (sub.startsWith('re/')) {
          try { const r = JSON.parse(text); if (Date.now() - r.t < 15000) floatEmoji(r.e, String(r.n || '').slice(0, 14)); } catch (e) {}
          return;
        }
        if (sub.startsWith('qz/')) {
          const [, qid, pid] = sub.split('/');
          if (!S.quiz || qid !== S.quiz.id || !text) return;
          try { const a = JSON.parse(text); if (typeof a.x === 'number' && typeof a.y === 'number') quizAns[pid] = { id: pid, name: String(a.name || '').slice(0, 20), x: a.x, y: a.y }; } catch (e) {}
          quizDraw(); quizBar();
          return;
        }
        if (sub.startsWith('who/')) {
          const id = sub.slice(4);
          if (!text) delete girls[id];
          else try {
            const g = JSON.parse(text);
            let rid = typeof g.rid === 'string' && S.team.roster.some(x => x.id === g.rid) ? g.rid : null;
            const reg = g.reg;
            if (reg && typeof g.rid === 'string' && /^g[a-z0-9]{4,24}$/.test(g.rid) && typeof reg.name === 'string' && reg.name.trim()) {
              const v = { name: reg.name.trim().slice(0, 20), num: String(reg.num || '').replace(/\D/g, '').slice(0, 2), pos: Math.max(0, Math.min(5, +reg.pos || 0)) };
              const known = S.team.roster.find(x => x.id === g.rid);
              if (!known) {
                if (S.team.roster.length < 40) {
                  S.team.roster.push(Object.assign({ id: g.rid, self: true }, v));
                  if (v.pos && !S.team.lineup[v.pos]) S.team.lineup[v.pos] = g.rid;
                  rid = g.rid; save(); send();
                  if (+g.t > Date.now() - 120000) toast(v.name + ' הצטרפה לקבוצה');
                }
              } else if (!known.edited) { Object.assign(known, v); save(); }
            }
            girls[id] = { name: String(g.name || '').slice(0, 24), rid, t: +g.t || 0 };
            const st = g.style;
            if (rid && st && SHAPES[st.shape] && FUN_COLORS.includes(st.color)) {
              const old = S.team.styles[rid];
              if (!old || old.shape !== st.shape || old.color !== st.color) {
                S.team.styles[rid] = { shape: st.shape, color: st.color }; save();
                if (S.team.fun) { showStep(step(), { sel, selMark }); send(); }
              }
            }
          } catch (e) {}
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
    miniBar();
    const d = drill(), n = online().length, oq = openQs().length;
    $('top').innerHTML = `<button class="title" id="hDrills"><b>${esc(d.name)} ▾</b><small>${d.free ? 'לא שמור · ' : d.folder ? esc(folderName(d.folder)) + ' · ' : ''}${d.steps.length > 1 ? d.steps.length + ' שלבים' : 'שלב אחד'} · ספריית תרגילים</small></button>
      <button id="hLive" class="chip ${S.live ? 'on' : ''}"><span class="dot ${S.live ? 'live' : (up ? 'ok' : '')}"></span>${S.live ? 'משדר' : 'הכנה'}</button>
      <button id="hTeam" class="chip" aria-label="הקבוצה">${esc(S.teams.length > 1 ? curT().name.slice(0, 9) : 'קבוצה')}</button><button id="hGirls" class="chip">בנות ${n}${oq ? ' <span class="badge">' + oq + '?</span>' : ''}</button>`;
    $('hDrills').onclick = () => openSheet('ספריית התרגילים', drillsSheet);
    $('hLive').onclick = () => openSheet('שיתוף עם הבנות', shareSheet);
    $('hGirls').onclick = () => openSheet('הבנות ושאלות', girlsSheet);
    $('hTeam').onclick = () => openSheet('הקבוצה: ' + curT().name, teamSheet);
  }
  function stepsBar() {
    miniBar();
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
  // Always-on quick tools beside the court: move, pen, eraser, undo, zoom and a bigger court.
  let optMode = false;
  const OPT_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה'];
  function quickBar() {
    let q = $('quick');
    if (!q) { q = document.createElement('div'); q.id = 'quick'; $('stage').appendChild(q); }
    const full = drill().court === 'full';
    const zl = { all: 'כל המגרש', ours: 'חצי עליון', theirs: 'חצי תחתון' };
    q.innerHTML = [['move', '✥', 'הזזה'], ['pen', '✎', 'עט'], ['erase', '⌫', 'מחק']].map(([id, ic, lb]) =>
      `<button data-q="${id}" class="${tool === id ? 'on' : ''}" aria-label="${lb}"><b>${ic}</b><span>${lb}</span></button>`).join('')
      + `<button data-q="opt" class="optQ ${optMode ? 'on' : ''}" aria-label="אופציות"><b>א/ב</b><span>אופציות</span></button><button data-q="fakeq" class="fakeQ ${tool === 'vcut' || tool === 'fake' ? 'on' : ''}" aria-label="הטעיה"><b>ה</b><span>הטעיה</span></button><button data-q="undo" aria-label="בטל"><b>↶</b><span>בטל</span></button>`
      + (full ? `<button data-q="zoom" aria-label="זום"><b>⌕</b><span>${zl[zoomPart]}</span></button>` : '')
      + `<button data-q="fs" class="${isFs() ? 'on' : ''}" aria-label="מסך מלא"><b>${isFs() ? '⤡' : '⤢'}</b><span>${isFs() ? 'רגיל' : 'מסך מלא'}</span></button>`;
    q.onclick = async e => {
      const b = e.target.closest('[data-q]'); if (!b) return;
      const k = b.dataset.q;
      if (k === 'undo') { restore(undo, redo); return; }
      if (k === 'opt') {
        optMode = !optMode; quickBar();
        if (optMode && (tool === 'move' || tool === 'erase' || tool === 'pen')) { tool = 'pass'; document.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x.dataset.tool === tool)); describe(); quickBar(); }
        toast(optMode ? 'מצב אופציות: כל חץ שתצייר יקבל אות (א, ב, ג). בחר מסירה, זריקה או כדרור' : 'מצב אופציות כבוי');
        return;
      }
      if (k === 'fakeq') {
        const f = await dialog('הטעיה', '<p><b>עם כדור:</b> נוגעים בשחקנית ובוחרים זריקה, מסירה, ג׳אב…<br><b>בלי כדור:</b> מציירים ריצה עם שינוי כיוון.</p>', [{ label: 'עם כדור', value: 'fake', cls: 'pri' }, { label: 'בלי כדור', value: 'vcut', cls: 'pri' }, { label: 'ביטול', value: null }]);
        if (!f) return;
        tool = f; sel = selMark = null;
        document.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x.dataset.tool === tool));
        describe(); showStep(step(), {}); quickBar();
        toast(f === 'fake' ? 'געי בשחקנית שעושה את ההטעיה' : 'צייר באצבע את הריצה עם שינוי הכיוון');
        return;
      }
      if (k === 'zoom') { zoomPart = { all: 'ours', ours: 'theirs', theirs: 'all' }[zoomPart]; applyView(); quickBar(); return; }
      if (k === 'fs') { setFs(!isFs()); return; }
      tool = k; sel = selMark = null;
      document.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x.dataset.tool === tool));
      describe(); showStep(step(), {}); quickBar();
    };
  }
  // ----- full screen: the court fills the screen, the tools sit in a drawer behind a round button -----
  const isFs = () => document.body.classList.contains('fs');
  function drawerOpen(on) { document.body.classList.toggle('drawer', !!on && isFs()); const f = $('fab'); if (f) f.innerHTML = on && isFs() ? '✕' : '<b>☰</b><span>כלים</span>'; }
  function setFs(on) {
    document.body.classList.toggle('fs', on); drawerOpen(false);
    store.set('cb.fs', on);
    try { if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
    quickBar(); miniBar(); setTimeout(applyView, 60); setTimeout(applyView, 400);
  }
  function fsParts() {
    if ($('fab')) return;
    const fab = document.createElement('button'); fab.id = 'fab'; fab.setAttribute('aria-label', 'כלים'); document.body.appendChild(fab);
    const mini = document.createElement('div'); mini.id = 'mini'; document.body.appendChild(mini);
    const scrim = document.createElement('div'); scrim.id = 'scrim'; document.body.appendChild(scrim);
    fab.onclick = () => drawerOpen(!document.body.classList.contains('drawer'));
    scrim.onclick = () => drawerOpen(false);
    drawerOpen(false);
  }
  function miniBar() {
    const el = $('mini'); if (!el) return;
    const d = drill(), n = online().length, oq = openQs().length;
    el.innerHTML = `<button id="mPrev" aria-label="שלב קודם">›</button><span>${S.step + 1}/${d.steps.length}</span><button id="mNext" aria-label="שלב הבא">‹</button>
      <button id="mAdd">+ שלב</button><button id="mPlay" class="${playing ? 'on' : ''}">${playing ? '■' : '▶'}</button>
      <button id="mLive" class="${S.live ? 'live' : ''}"><span class="dot ${S.live ? 'live' : (up ? 'ok' : '')}"></span>${n}${oq ? '<span class="badge">' + oq + '?</span>' : ''}</button>`;
    $('mPrev').onclick = () => goStep(S.step - 1);
    $('mNext').onclick = () => goStep(S.step + 1);
    $('mAdd').onclick = addStep;
    $('mPlay').onclick = () => playing ? stopPlay() : play();
    $('mLive').onclick = () => openSheet('שיתוף עם הבנות', shareSheet);
  }
  function toolbar() {
    $('bottom').innerHTML = `<div class="drawerTop"><button id="dwDrills">📚 תרגילים</button><button id="dwShare">📡 שידור</button><button id="dwTeam">👥 קבוצה</button><button id="dwGirls">💬 בנות</button></div><div id="steps"></div><div id="desc"></div>
      <div class="cats" id="catRow">${GROUPS.map(g => `<button data-group="${g.id}" class="${g.id === group ? 'on' : ''}">${esc(g.label)}</button>`).join('')}</div>
      <div class="row" id="toolRow"></div>
      <div class="row" id="actRow">
        <button class="act" id="aUndo">↶ בטל</button><button class="act" id="aRedo">↷ חזור</button>
        <button class="act" id="aColor"><span class="sw" style="background:${S.color || L.ink}"></span>צבע</button>
        <button class="act" id="aClearMarks">נקה ציורים</button><button class="act" id="aClearAll">נקה הכול</button>
        <button class="act" id="aCourt">${drill().court === 'full' ? 'חצי מגרש' : 'מגרש מלא'}</button>
        <button class="act" id="aReset">שחקניות למקום</button>
        <button class="act" id="aQuiz">🧠 חידון</button><button class="act" id="aLook">מראה</button><button class="act" id="aLegend">מקרא</button>
      </div>`;
    const fillTools = () => {
      const ids = ['move', 'erase'].concat(GROUPS.find(g => g.id === group).tools);
      $('toolRow').innerHTML = ids.map((id, i) => { const t = TOOLS.find(x => x.id === id); return `${i === 2 ? '<span class="sep"></span>' : ''}<button class="tool ${id === tool ? 'on' : ''}" data-tool="${id}">${iconSVG(id)}<span>${esc(t.label)}</span></button>`; }).join('');
    };
    fillTools();
    quickBar();
    $('catRow').onclick = e => {
      const b = e.target.closest('[data-group]'); if (!b) return;
      group = b.dataset.group;
      document.querySelectorAll('#catRow button').forEach(x => x.classList.toggle('on', x.dataset.group === group));
      const first = GROUPS.find(g => g.id === group).tools[0];
      tool = first; sel = selMark = null; fillTools(); describe(); showStep(step(), {}); quickBar();
    };
    $('toolRow').onclick = e => {
      const b = e.target.closest('[data-tool]'); if (!b) return;
      tool = b.dataset.tool; sel = selMark = null;
      document.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x.dataset.tool === tool));
      describe(); showStep(step(), { sel, selMark }); quickBar();
      if (isFs()) { drawerOpen(false); toast(TOOLS.find(t => t.id === tool).label); }
    };
    $('dwDrills').onclick = () => { drawerOpen(false); openSheet('ספריית התרגילים', drillsSheet); };
    $('dwShare').onclick = () => { drawerOpen(false); openSheet('שיתוף עם הבנות', shareSheet); };
    $('dwTeam').onclick = () => { drawerOpen(false); openSheet('הקבוצה: ' + curT().name, teamSheet); };
    $('dwGirls').onclick = () => { drawerOpen(false); openSheet('הבנות ושאלות', girlsSheet); };
    $('aUndo').onclick = () => restore(undo, redo);
    $('aQuiz').onclick = () => S.quiz ? toast('יש חידון פתוח. סיים אותו קודם') : startQuiz();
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
    const lines = cur.marks.filter(m => m.pts && m.pts.length > 1 && !m.opt);
    const owner = (m, p, max) => (m.who && people.find(t => t.id === m.who)) || who(p, max);
    // 1) movement: runs, dribbles, screens
    for (const m of lines) {
      if (!['cut', 'vcut', 'dribble', 'screen'].includes(m.type)) continue;
      const w = owner(m, m.pts[0], 8); if (!w) continue;
      const e = m.pts[m.pts.length - 1]; w.x = +e[0].toFixed(1); w.y = +e[1].toFixed(1);
    }
    // 2) the ball: passes and hand-offs go to whoever is at the end, a shot goes to the basket
    let shot = false;
    for (const m of lines) {
      const s = m.pts[0], e = m.pts[m.pts.length - 1];
      if (m.type === 'pass' || m.type === 'handoff') {
        const from = owner(m, s, 9);
        if (holder && from && from !== holder) continue;
        const to = who(e, 10, ['o']);
        if (to) holder = to; else if (ball) { holder = null; ball.x = e[0]; ball.y = e[1]; }
      } else if (m.type === 'shot') {
        const from = owner(m, s, 9);
        if (!holder || !from || from === holder) { shot = true; holder = null; }
      }
    }
    if (ball && shot) { ball.x = 75; ball.y = 17; }
    else if (ball && holder) { ball.x = +(holder.x + 4).toFixed(1); ball.y = +(holder.y - 4).toFixed(1); }
    d.steps.splice(S.step + 1, 0, next);
    S.step++; sel = selMark = null;
    changed(true);
    toast('שלב חדש: השחקניות זזו והמגרש נקי. סמן את המהלך הבא');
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
    const tick = () => {
      if (!playing) return;
      if (S.step >= drill().steps.length - 1) return stopPlay();
      lastDur = 1100; S.step++; showStep(step(), { animate: true, dur: 1100 }); send(true); stepsBar();
      playing = setTimeout(tick, lastDur + 1900);
    };
    playing = setTimeout(tick, 1500);
    stepsBar();
  }
  function stopPlay() { clearTimeout(playing); playing = null; save(); stepsBar(); send(); }

  // ----- drawing on the court -----
  let drag = null;
  updBusy = () => !!drag || !!playing || !$("dlg").hidden;
  // the end of a movement arrow near a point (to continue the same move)
  function arrowEnd(p, max) {
    let best = null, bd = max;
    for (const m of step().marks) {
      if (!m.pts || !MOVE_MARKS.includes(m.type)) continue;
      const e = m.pts[m.pts.length - 1], d = dist(e, p);
      if (d < bd) { bd = d; best = [e[0], e[1]]; best.who = m.who; }
    }
    return best;
  }
  function hitToken(p, types) {
    let best = null, bd = 6.5;
    for (const t of step().tokens) { if (types && !types.includes(t.type)) continue; const d = Math.hypot(t.x - p[0], t.y - p[1]) - (t.type === 'ball' ? 1.5 : 0); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  svg.addEventListener('pointerdown', e => {
    if (playing) stopPlay();
    const p = toBoard(e);
    if (pickRight && S.quiz) {
      S.quiz.correct = [+p[0].toFixed(1), +p[1].toFixed(1)]; pickRight = false;
      quizDraw(); quizBar(); send(true);
      return;
    }
    const pin = e.target.closest('[data-qid]');
    if (pin) { const q = questions[pin.dataset.qid]; if (q) questionDlg(q); return; }
    const markEl = e.target.closest('[data-mid]');
    svg.setPointerCapture(e.pointerId);
    if (tool === 'move') {
      const t = hitToken(p);
      if (t) { before(); drag = { kind: 'tok', t, off: [t.x - p[0], t.y - p[1]], moved: false }; sel = t.id; selMark = null; showStep(step(), { sel }); return; }
      if (markEl) {
        selMark = markEl.dataset.mid; sel = null;
        const m = step().marks.find(m => m.id === selMark);
        if (m && POINT_MARKS.includes(m.type)) { before(); drag = { kind: 'pm', m, off: [m.x - p[0], m.y - p[1]], moved: false }; }
        showStep(step(), { selMark }); markSelected(); return;
      }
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
    if (tool === 'cone') {
      before(); step().marks.push({ id: uid(), type: 'cone', x: +p[0].toFixed(1), y: +p[1].toFixed(1) }); changed(false); return;
    }
    if (tool === 'fake') {
      const on = hitToken(p, ['o', 'x']);
      const joint = on ? null : arrowEnd(p, 9);
      const at = on ? [on.x - 10, on.y - 2] : joint ? [joint[0] - 11, joint[1] + 1] : p;
      const ballT = step().tokens.find(t => t.type === 'ball');
      const hasBall = !!(on && ballT && Math.hypot(ballT.x - on.x, ballT.y - on.y) < 9);
      dialog('איזו הטעיה?', '', FAKE_KINDS.map(([k, n]) => ({ label: n, value: k })).concat([{ label: 'לכתוב לבד', value: '_own' }, { label: 'ביטול', value: null }])).then(async k => {
        if (!k) return;
        let text;
        if (k === '_own') { text = await ask('הטעיה', 'מה ההטעיה? למשל: הטעיה שמאלה, פורצת ימינה', ''); if (!text) return; }
        before(); step().marks.push({ id: uid(), type: 'fake', kind: k === '_own' ? 'own' : k, text: text ? text.slice(0, 30) : undefined, ball: !on, jx: joint ? +joint[0].toFixed(1) : undefined, jy: joint ? +joint[1].toFixed(1) : undefined, x: +at[0].toFixed(1), y: +Math.max(-3, at[1]).toFixed(1), color: S.color || undefined }); changed(false);
      });
      return;
    }
    if (tool === 'num') {
      const n = step().marks.filter(m => m.type === 'num').reduce((a, m) => Math.max(a, m.n || 0), 0) + 1;
      before(); step().marks.push({ id: uid(), type: 'num', n, x: +p[0].toFixed(1), y: +p[1].toFixed(1), color: S.color || undefined }); changed(false); return;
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
      if (tool !== 'pen' && tool !== 'zone') {
        from = hitToken(p, ['o', 'x']);
        const j = arrowEnd(p, 7);
        let ownerId = null;
        if (j && (!from || dist(j, p) < Math.hypot(from.x - p[0], from.y - p[1]))) { start = [j[0], j[1]]; from = null; ownerId = j.who || null; }
        else if (from) start = [from.x, from.y];
        else {   // a finger that starts a little off the player still belongs to her
          let bd = 14;
          for (const t of step().tokens) { if (t.type === 'ball') continue; const dd = Math.hypot(t.x - p[0], t.y - p[1]); if (dd < bd) { bd = dd; from = t; } }
          if (from) start = [from.x, from.y];
        }
        drag = { kind: 'line', pts: [start], from, owner: from ? from.id : ownerId };
        return;
      }
      drag = { kind: 'line', pts: [start], from };
    }
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const p = toBoard(e);
    if (drag.kind === 'pm') {
      drag.m.x = +(p[0] + drag.off[0]).toFixed(1); drag.m.y = +(p[1] + drag.off[1]).toFixed(1); drag.moved = true;
      drawMarks(step().marks, selMark); send();
    } else if (drag.kind === 'tok') {
      drag.t.x = +(p[0] + drag.off[0]).toFixed(1); drag.t.y = +(p[1] + drag.off[1]).toFixed(1); drag.moved = true;
      disp[drag.t.id] = { x: drag.t.x, y: drag.t.y }; drawTokens(sel); send();
    } else if (drag.kind === 'line') {
      const last = drag.pts[drag.pts.length - 1];
      if (dist(last, p) > 1.2) { drag.pts.push(p); gDraft.innerHTML = markSVG({ type: tool, pts: drag.pts, color: S.color }, L); if (S.live) send(); }
    }
  });
  const endDrag = e => {
    if (!drag) return;
    const d = drag; drag = null; gDraft.innerHTML = '';
    if (d.kind === 'tok' || d.kind === 'pm') { if (!d.moved) undo.pop(); else changed(false); return; }
    if (d.kind === 'line') {
      let pts = d.pts;
      if (Court.pathLen(pts) < 4) return;
      pts = simplify(pts);
      // start at the edge of the player, end at the edge of a receiving player
      if (d.from) pts = trimStart(pts, 5);
      if (tool === 'zone' && Court.pathLen(pts) < 15) return;
      // arrows that end on a player snap to her: passes to our players, defence to whoever it marks
      const snap = { pass: ['o'], handoff: ['o'], guard: ['o', 'x'], double: ['o', 'x'], closeout: ['o', 'x'], switch: ['o', 'x'] }[tool];
      if (snap) {
        const e2 = pts[pts.length - 1], to = hitToken(e2, snap);
        if (to && to !== d.from) { pts[pts.length - 1] = [to.x, to.y]; if (tool !== 'double') pts = trimEndPts(pts, tool === 'guard' ? 4.6 : 5); }
      }
      before();
      const mk = { id: uid(), type: tool, pts: pts.map(p => [+p[0].toFixed(1), +p[1].toFixed(1)]), color: S.color || undefined };
      if (d.owner) mk.who = d.owner;
      if (optMode && tool !== 'pen' && tool !== 'zone') {
        const used = step().marks.filter(m => m.opt).map(m => m.opt);
        mk.opt = OPT_LETTERS.find(l => !used.includes(l)) || OPT_LETTERS[OPT_LETTERS.length - 1];
      }
      step().marks.push(mk);
      changed(false);
      if (mk.opt) toast('אופציה ' + mk.opt + "'");
      else if (!mk.who && ['cut', 'vcut', 'dribble', 'screen'].includes(tool)) toast('החץ לא מחובר לשחקנית: התחל אותו על השחקנית כדי שתזוז');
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
  // ----- the drill library: folders, search, "for the next game", save from the free board -----
  let libFolder = 'all', libQuery = '';
  const folderName = id => (S.folders.find(f => f.id === id) || {}).name || '';
  const blankStep = () => ({ tokens: [[75, 88], [20, 52], [130, 52], [14, 10], [136, 10]].map((p, i) => ({ id: 'o' + (i + 1), type: 'o', n: i + 1, x: p[0], y: p[1] })).concat([{ id: 'ball0', type: 'ball', n: 0, x: 79, y: 84 }]), marks: [] });
  function openDrill(id) {
    if (playing) stopPlay();
    S.cur = id; S.step = 0; sel = selMark = null; undo = []; redo = [];
    for (const k in disp) delete disp[k]; shownMarks = [];
    changed(false); pins();
  }
  // One dialog for name, folder and (for a new drill) court.
  async function drillDlg(title, name, folder, withCourt) {
    const fo = `<option value="">בלי תיקייה</option>` + S.folders.map(f => `<option value="${f.id}" ${f.id === folder ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
    const r = await dialog(title, `<div class="form"><label>שם התרגיל<input id="dName" maxlength="40" value="${esc(name || '')}" placeholder="למשל: פיק אנד רול שמאל"></label>
      <label>תיקייה<select id="dFolder">${fo}</select></label>
      ${withCourt ? `<label>מגרש<select id="dCourt"><option value="half">חצי מגרש</option><option value="full">מגרש מלא</option></select></label>` : ''}</div>`,
      [{ label: 'שמור', value: 'ok', cls: 'pri' }, { label: 'ביטול', value: null }]);
    if (r !== 'ok') return null;
    const n = $('dName').value.trim().slice(0, 40);
    if (!n) { toast('צריך שם לתרגיל'); return null; }
    return { name: n, folder: $('dFolder').value || null, court: withCourt ? $('dCourt').value : null };
  }
  async function pickFolder(cur) {
    const btns = [{ label: 'בלי תיקייה', value: '-' }].concat(S.folders.map(f => ({ label: f.name, value: f.id, cls: f.id === cur ? 'pri' : '' })));
    btns.push({ label: 'ביטול', value: null });
    const r = await dialog('להעביר לתיקייה', '', btns);
    return r == null ? undefined : (r === '-' ? null : r);
  }
  function drillsSheet(b) {
    const d = drill();
    const free = S.drills.find(x => x.free);
    const count = f => S.drills.filter(x => !x.free && (f === 'all' || (f === 'fav' ? x.fav : f === 'none' ? !x.folder : x.folder === f))).length;
    const q = libQuery.trim().toLowerCase();
    let list = S.drills.filter(x => !x.free);
    if (libFolder === 'fav') list = list.filter(x => x.fav);
    else if (libFolder === 'none') list = list.filter(x => !x.folder);
    else if (libFolder !== 'all') list = list.filter(x => x.folder === libFolder);
    if (q) list = S.drills.filter(x => !x.free && (x.name.toLowerCase().includes(q) || (x.notes || '').toLowerCase().includes(q) || folderName(x.folder).toLowerCase().includes(q)));
    list.sort((a, c) => (c.fav ? 1 : 0) - (a.fav ? 1 : 0) || a.name.localeCompare(c.name, 'he'));
    const chips = [['all', 'הכול'], ['fav', '★ למשחק']].concat(S.folders.map(f => [f.id, f.name])).concat(count('none') ? [['none', 'בלי תיקייה']] : []);
    const row = x => `<div class="item ${x.id === S.cur ? 'cur' : ''}">
        <button class="favB ${x.fav ? 'on' : ''}" data-fav="${x.id}" aria-label="למשחק הקרוב">${x.fav ? '★' : '☆'}</button>
        <button class="grow" data-open="${x.id}">${esc(x.name)}<small>${x.id === S.cur ? 'פתוח עכשיו · ' : ''}${x.folder ? esc(folderName(x.folder)) + ' · ' : ''}${x.steps.length} ${x.steps.length > 1 ? 'שלבים' : 'שלב'}${x.court === 'full' ? ' · מגרש מלא' : ''}</small></button>
        <button class="more" data-more="${x.id}" aria-label="אפשרויות">⋯</button></div>`;
    b.innerHTML = `<input id="lQ" type="search" placeholder="חיפוש תרגיל" value="${esc(libQuery)}" autocomplete="off">
      <div class="chips">${chips.map(([id, n]) => `<button data-f="${id}" class="${!q && libFolder === id ? 'on' : ''}">${esc(n)} <span>${count(id)}</span></button>`).join('')}<button id="fAdd" class="ghost">+ תיקייה</button></div>
      ${free && !q && libFolder === 'all' ? `<div class="item ${free.id === S.cur ? 'cur' : ''}"><span class="favB">✎</span><button class="grow" data-open="${free.id}">לוח חופשי<small>לצייר ולשחק בלי לשמור${free.id === S.cur ? ' · פתוח עכשיו' : ''}</small></button></div>` : ''}
      <div class="list" style="margin-top:6px">${list.length ? list.map(row).join('') : `<p class="wait">${q ? 'לא מצאתי תרגיל כזה' : libFolder === 'fav' ? 'סמן ☆ ליד תרגילים כדי שיחכו לך כאן למשחק' : 'אין עדיין תרגילים בתיקייה הזו'}</p>`}</div>
      ${!['all', 'fav', 'none'].includes(libFolder) && !q ? `<div class="btns"><button id="fRen" class="ghost">שנה שם תיקייה</button><button id="fDel" class="ghost danger">מחק תיקייה</button></div>` : ''}
      <div class="btns"><button class="pri" id="dNew">+ תרגיל חדש</button>${d.free ? '<button id="dSaveFree">שמור את הלוח כתרגיל</button>' : ''}${S.drills.some(x => x.fav) ? '<button id="favClear" class="ghost">נקה ★</button>' : ''}</div>
      ${d.free ? '' : `<div class="sec">הסבר ל"${esc(d.name)}" (הבנות רואות אותו מתחת למגרש)</div>
      <textarea id="dNotes" maxlength="400" placeholder="למשל: 5 עולה לחסום, 1 קוראת את ההגנה">${esc(d.notes || '')}</textarea>`}
      <div class="sec">גיבוי (כדי שהתרגילים לא ילכו לאיבוד)</div>
      <div class="btns"><button id="bkCopy">העתק גיבוי</button><button id="bkLoad">שחזר מגיבוי</button></div>`;
    const qEl = $('lQ');
    qEl.oninput = () => { libQuery = qEl.value; const pos = qEl.selectionStart; refreshSheet(); const n = $('lQ'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} };
    b.querySelectorAll('[data-f]').forEach(el => el.onclick = () => { libFolder = el.dataset.f; libQuery = ''; refreshSheet(); });
    b.querySelectorAll('[data-open]').forEach(el => el.onclick = () => { openDrill(el.dataset.open); closeSheet(); });
    b.querySelectorAll('[data-fav]').forEach(el => el.onclick = () => { const x = S.drills.find(y => y.id === el.dataset.fav); x.fav = !x.fav; save(); refreshSheet(); });
    b.querySelectorAll('[data-more]').forEach(el => el.onclick = async () => {
      const x = S.drills.find(y => y.id === el.dataset.more);
      const act = await dialog(x.name, x.notes ? `<p>${esc(x.notes)}</p>` : '', [
        { label: 'פתח', value: 'open', cls: 'pri' }, { label: 'שנה שם', value: 'ren' }, { label: 'העבר לתיקייה', value: 'move' },
        { label: 'שכפל', value: 'dup' }, { label: 'מחק', value: 'del', cls: 'danger' }, { label: 'סגור', value: null }]);
      if (act === 'open') { openDrill(x.id); closeSheet(); }
      if (act === 'ren') { const n = await ask('שם התרגיל', '', x.name); if (n) { x.name = n.slice(0, 40); save(); header(); send(); refreshSheet(); } }
      if (act === 'move') { const f = await pickFolder(x.folder); if (f !== undefined) { x.folder = f; save(); header(); refreshSheet(); toast(f ? 'הועבר ל' + folderName(f) : 'הוצא מהתיקייה'); } }
      if (act === 'dup') { const c = clone(x); c.id = uid(); c.name = x.name + ' (עותק)'; c.fav = false; S.drills.push(c); save(); refreshSheet(); toast('נוצר עותק'); }
      if (act === 'del') {
        if (!(await confirmDlg('למחוק את "' + x.name + '"?', 'התרגיל יימחק מהטלפון הזה. אי אפשר לבטל.', 'מחק'))) return;
        S.drills = S.drills.filter(y => y.id !== x.id);
        if (S.cur === x.id) openDrill((S.drills.find(y => y.free) || S.drills[0]).id); else save();
        refreshSheet();
      }
    });
    $('fAdd').onclick = async () => {
      const n = await ask('תיקייה חדשה', 'למשל: אינבאונד, נגד לחץ, חימום', '');
      if (!n) return;
      const f = { id: uid(), name: n.slice(0, 24) }; S.folders.push(f); libFolder = f.id; save(); refreshSheet();
    };
    if ($('fRen')) $('fRen').onclick = async () => { const f = S.folders.find(x => x.id === libFolder); const n = await ask('שם התיקייה', '', f.name); if (n) { f.name = n.slice(0, 24); save(); header(); refreshSheet(); } };
    if ($('fDel')) $('fDel').onclick = async () => {
      const f = S.folders.find(x => x.id === libFolder), k = count(f.id);
      if (!(await confirmDlg('למחוק את התיקייה "' + f.name + '"?', k ? 'התרגילים שבה (' + k + ') לא יימחקו, הם יעברו ל"בלי תיקייה".' : 'התיקייה ריקה.', 'מחק תיקייה'))) return;
      S.drills.forEach(x => { if (x.folder === f.id) x.folder = null; });
      S.folders = S.folders.filter(x => x.id !== f.id); libFolder = 'all'; save(); header(); refreshSheet();
    };
    $('dNew').onclick = async () => {
      const inFolder = S.folders.some(f => f.id === libFolder) ? libFolder : null;
      const v = await drillDlg('תרגיל חדש', '', inFolder, true);
      if (!v) return;
      const n = { id: uid(), name: v.name, folder: v.folder, notes: '', court: v.court || 'half', steps: [blankStep()] };
      S.drills.push(n); openDrill(n.id); closeSheet(); toast('התרגיל נשמר לבד בכל שינוי');
    };
    if ($('dSaveFree')) $('dSaveFree').onclick = async () => {
      const inFolder = S.folders.some(f => f.id === libFolder) ? libFolder : null;
      const v = await drillDlg('לשמור את מה שציירת', '', inFolder, false);
      if (!v) return;
      const c = clone(d); c.id = uid(); c.name = v.name; c.folder = v.folder; delete c.free; c.fav = false;
      S.drills.push(c);
      d.steps = [blankStep()]; d.notes = ''; d.court = 'half';   // the free board starts clean again
      openDrill(c.id); closeSheet(); toast('נשמר בשם "' + c.name + '"' + (c.folder ? ' בתיקייה ' + folderName(c.folder) : ''));
    };
    if ($('favClear')) $('favClear').onclick = () => { S.drills.forEach(x => x.fav = false); save(); refreshSheet(); };
    if ($('dNotes')) $('dNotes').oninput = e => { d.notes = e.target.value; save(); send(); };
    $('bkCopy').onclick = async () => {
      const text = 'COACHBOARD1:' + btoa(unescape(encodeURIComponent(JSON.stringify({ drills: S.drills, folders: S.folders, team: S.team }))));
      try { await navigator.clipboard.writeText(text); toast('הגיבוי הועתק. שמור אותו בוואטסאפ לעצמך'); }
      catch (e) { dialog('העתק את הגיבוי', `<textarea readonly style="direction:ltr">${esc(text)}</textarea>`, [{ label: 'סגור', value: null }]); }
    };
    $('bkLoad').onclick = async () => {
      const text = await ask('שחזור מגיבוי', 'הדבק כאן את הגיבוי. התרגילים יתווספו לרשימה.', '', true);
      if (!text) return;
      try {
        const list = JSON.parse(decodeURIComponent(escape(atob(text.replace(/^COACHBOARD1:/, '').trim()))));
        const data = Array.isArray(list) ? { drills: list } : list;
        if (!data || !Array.isArray(data.drills)) throw 0;
        if (data.team && data.team.roster && !S.team.roster.length) { S.team = data.team; TEAM = S.team; }
        for (const f of data.folders || []) if (f && f.name && !S.folders.some(x => x.id === f.id)) S.folders.push({ id: String(f.id), name: String(f.name).slice(0, 24) });
        let added = 0;
        for (const x of data.drills) if (x && x.name && Array.isArray(x.steps) && !x.free) { x.id = uid(); if (x.folder && !S.folders.some(f => f.id === x.folder)) x.folder = null; S.drills.push(x); added++; }
        save(); refreshSheet(); toast(added + ' תרגילים שוחזרו');
      } catch (e) { toast('הגיבוי לא תקין'); }
    };
  }
  function shareSheet(b) {
    const url = shareLink();
    const wa = 'https://wa.me/?text=' + encodeURIComponent('לוח המאמן של ' + curT().name + ' 🏀 היכנסו מכאן: ' + url);
    b.innerHTML = `<div class="toggle"><div><b>${S.live ? 'משדר לבנות עכשיו' : 'מצב הכנה'}</b><small>${S.live ? 'כל מה שאתה עושה מופיע אצלן מיד' : 'אתה מכין בשקט. הבנות לא רואות כלום עד שתפעיל'}</small></div><button id="shLive" class="${S.live ? 'on' : 'pri'}">${S.live ? 'הפסק שידור' : 'התחל שידור'}</button></div>
      <div class="sec">הקישור לבנות של ${esc(curT().name)} (קבוע לכל העונה)</div>
      <div class="link">${esc(url)}</div>
      <div class="btns"><a href="${esc(wa)}" target="_blank" rel="noopener" style="flex:1;display:flex"><button class="pri" style="flex:1" tabindex="-1">שלח בוואטסאפ</button></a><button id="shCopy">העתק קישור</button></div>
      <div class="toggle"><div><b>תרגילים לצפייה</b><small>${(curT().shared || []).length ? (curT().shared || []).length + ' תרגילים פתוחים. הבנות מריצות אותם לבד' : 'פתח לבנות תרגילים שיוכלו לראות ולהריץ לבד'}</small></div><button id="shLib">בחר</button></div>
      <div class="toggle"><div>מקרא לבנות<small>כפתור "מקרא" אצלן, מה כל סימון אומר</small></div><button id="shLeg" class="${S.legend ? 'on' : ''}">${S.legend ? 'פועל' : 'כבוי'}</button></div>
      <div class="toggle"><div>חיבור<small>${up ? 'מחובר (' + up + ' מתוך 2 שרתים)' : 'מתחבר…'}</small></div><span class="dot ${up ? 'ok' : ''}"></span></div>
      <div class="btns"><button id="shNew" class="ghost danger">קישור חדש</button></div>`;
    $('shLive').onclick = () => { S.live = !S.live; save(); send(true); header(); refreshSheet(); toast(S.live ? 'הבנות רואות עכשיו את הלוח' : 'השידור הופסק'); };
    $('shLeg').onclick = () => { S.legend = !S.legend; save(); send(); refreshSheet(); };
    $('shLib').onclick = () => openSheet('תרגילים פתוחים לבנות', libPickSheet);
    $('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); } catch (e) { toast('לא הצלחתי להעתיק. סמן את הקישור והעתק ידנית'); } };
    $('shNew').onclick = async () => {
      if (!(await confirmDlg('ליצור קישור חדש?', 'הקישור הישן יפסיק לעבוד, ותצטרך לשלוח לבנות את החדש.', 'צור קישור חדש'))) return;
      S.live = false; await retireLink(); lastSent = null;
      S.room = Net.newRoom(); save(); connect(); header(); refreshSheet();
    };
  }
  // Close the old link politely: the girls there see the practice is over.
  async function retireLink() {
    const old = link; link = null;
    if (!old || !keys) { if (old) old.end(); return; }
    const p = offAir();
    const text = JSON.stringify(p);
    old.pub('board', JSON.stringify({ p: text, s: await Net.Keys.sign(keys.priv, text) }), true);
    old.pub('coach', '0', true);
    setTimeout(() => old.end(), 1500);
  }
  async function switchTeam(id) {
    if (id === S.curTeam) return;
    S.live = false; stopQuiz(true);
    await retireLink();
    lastSent = null;
    save();
    S.curTeam = id; const t = curT(); S.room = t.room; S.team = t.team; TEAM = S.team;
    save(); connect(); header(); showStep(step(), {}); refreshSheet();
    if ($('sheetTitle').textContent.startsWith('הקבוצה')) $('sheetTitle').textContent = 'הקבוצה: ' + t.name;
    toast('עברת לקבוצה: ' + t.name);
  }
  async function newTeam() {
    const name = await ask('קבוצה חדשה', 'למשל: נערות ב׳, קטסל, בוגרות', '');
    if (!name) return;
    const t = { id: uid(), name: name.slice(0, 30), room: Net.newRoom(), team: { roster: [], lineup: {}, styles: {}, fun: false, names: true, star: null }, shared: [] };
    S.teams.push(t); switchTeam(t.id);
    toast('נוצרה קבוצה עם קישור משלה. שלח לבנות שלה את הקישור מ"הכנה"');
  }
  // ----- the team: roster, starting five, "that's you", own markers, star of practice -----
  function teamChanged() { save(); showStep(step(), { sel, selMark }); send(true); refreshSheet(); }
  async function girlDlg(g) {
    const posOpts = [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${g && +g.pos === n ? 'selected' : ''}>${n} · ${['רכזת', 'קלעית', 'פורוורד', 'פאוור', 'סנטרית'][n - 1]}</option>`).join('');
    const r = await dialog(g ? 'עריכת שחקנית' : 'שחקנית חדשה',
      `<div class="form"><label>שם<input id="gName" maxlength="20" value="${esc(g ? g.name : '')}" placeholder="שם פרטי"></label>
       <label>מספר חולצה<input id="gNum" inputmode="numeric" maxlength="2" value="${esc(g ? g.num : '')}" placeholder="7"></label>
       <label>עמדה<select id="gPos">${posOpts}</select></label></div>`,
      [{ label: 'שמור', value: 'ok', cls: 'pri' }, { label: 'ביטול', value: null }]);
    if (r !== 'ok') return null;
    const name = $('gName').value.trim().slice(0, 20), num = $('gNum').value.replace(/\D/g, '').slice(0, 2), pos = +$('gPos').value || 1;
    if (!name) { toast('צריך שם'); return null; }
    return { name, num, pos };
  }
  function teamSheet(b) {
    const t = S.team, R = t.roster.slice().sort((a, c) => (+a.num || 99) - (+c.num || 99));
    const opt = (pos) => `<option value="">—</option>` + R.map(g => `<option value="${esc(g.id)}" ${t.lineup[pos] === g.id ? 'selected' : ''}>${esc(g.num ? '#' + g.num + ' ' : '')}${esc(g.name)}</option>`).join('');
    b.innerHTML = `<div class="sec">הקבוצות שלך</div>
      <div class="chips teams">${S.teams.map(x => `<button data-team="${x.id}" class="${x.id === S.curTeam ? 'on' : ''}">${esc(x.name)}</button>`).join('')}<button id="tNew" class="ghost">+ קבוצה</button></div>
      <p class="wait">לכל קבוצה קישור משלה, רשימת בנות משלה ותרגילים פתוחים משלה. ספריית התרגילים שלך משותפת לכולן</p>
      <div class="btns"><button id="tRen" class="ghost">שנה שם קבוצה</button><button id="tChant" class="ghost">קריאת הקבוצה</button>${S.teams.length > 1 ? '<button id="tDel" class="ghost danger">מחק קבוצה</button>' : ''}</div>
      <div class="toggle"><div><b>"זו את!"</b><small>כל בת בוחרת את עצמה מהרשימה, והעיגול שלה מאיר אצלה בטלפון. השמות מופיעים מתחת לעיגולים</small></div><button id="tNames" class="${t.names ? 'on' : ''}">${t.names ? 'פועל' : 'כבוי'}</button></div>
      <div class="toggle"><div><b>להראות את העיצוב האישי</b><small>כל בת מעצבת לעצמה סימון (כוכב, לב, ברק, כתר…) והוא נשמר אצלך. כשזה פועל, כולן רואות אותו על המגרש</small></div><button id="tFun" class="${t.fun ? 'on' : ''}">${t.fun ? 'פועל' : 'כבוי'}</button></div>
      <div class="sec">החמישייה על המגרש (מי היא כל עיגול)</div>
      <div class="lineup">${[1, 2, 3, 4, 5].map(n => `<label><span class="pn">${n}</span><select data-pos="${n}">${opt(n)}</select></label>`).join('')}</div>
      <div class="sec">הבנות בקבוצה (${R.length})</div>
      <div class="list">${R.length ? R.map(g => {
        const st = t.styles[g.id], isStar = t.star && t.star.rid === g.id;
        return `<div class="item">${st && t.fun ? markerPreview(st, g.pos, 34) : `<span class="numB">${esc(g.num || '?')}</span>`}
          <div class="grow" style="padding-top:4px">${esc(g.name)}<small>${g.pos ? 'עמדה ' + esc(g.pos) : 'בלי עמדה'}${g.num ? ' · חולצה ' + esc(g.num) : ''}${g.self ? ' · נרשמה לבד' : ''}</small></div>
          <button data-star="${esc(g.id)}" class="${isStar ? 'on' : ''}" aria-label="כוכבת האימון">★</button>
          <button data-edit="${esc(g.id)}" aria-label="עריכה">✎</button></div>`;
      }).join('') : '<p class="wait">עוד אין בנות ברשימה. כשבת נכנסת בפעם הראשונה היא נרשמת לבד ומופיעה כאן. אפשר גם להוסיף ידנית</p>'}</div>
      <div class="btns"><button class="pri" id="tAdd">+ הוסף שחקנית</button>${t.star ? '<button id="tUnstar">בטל כוכבת</button>' : ''}</div>
      <p class="wait">★ = כוכבת האימון: אצלה בטלפון קופצת חגיגה, וכולן רואות כוכב על העיגול שלה</p>`;
    b.querySelectorAll('[data-team]').forEach(el => el.onclick = () => switchTeam(el.dataset.team));
    $('tNew').onclick = newTeam;
    $('tRen').onclick = async () => { const n = await ask('שם הקבוצה', '', curT().name); if (n) { curT().name = n.slice(0, 30); save(); send(true); header(); refreshSheet(); } };
    $('tChant').onclick = async () => { const n = await ask('קריאת הקבוצה', 'מופיעה לבנות במסך הכניסה', t.chant || 'יאללה הפועל! 🔴⚪'); if (n != null && n !== '') { t.chant = n.slice(0, 50); teamChanged(); } };
    if ($('tDel')) $('tDel').onclick = async () => {
      const cur = curT();
      if (!(await confirmDlg('למחוק את "' + cur.name + '"?', 'הרשימה והקישור של הקבוצה יימחקו. התרגילים נשארים בספרייה.', 'מחק קבוצה'))) return;
      S.live = false; stopQuiz(true);
      if (link) link.pub('lib', '', true);
      await retireLink(); lastSent = null;
      const other = S.teams.find(x => x.id !== cur.id);
      S.teams = S.teams.filter(x => x.id !== cur.id);
      S.curTeam = other.id; S.room = other.room; S.team = other.team; TEAM = S.team;
      save(); connect(); header(); showStep(step(), {}); refreshSheet();
      $('sheetTitle').textContent = 'הקבוצה: ' + other.name;
      toast('הקבוצה נמחקה');
    };
    $('tNames').onclick = () => { t.names = !t.names; teamChanged(); };
    $('tFun').onclick = () => { t.fun = !t.fun; teamChanged(); toast(t.fun ? 'הבנות יכולות לעצב את הסימון שלהן' : 'עיצוב אישי כבוי'); };
    b.querySelectorAll('[data-pos]').forEach(el => el.onchange = () => {
      const pos = el.dataset.pos, rid = el.value;
      for (const k in t.lineup) if (t.lineup[k] === rid) delete t.lineup[k];
      if (rid) t.lineup[pos] = rid; else delete t.lineup[pos];
      teamChanged();
    });
    b.querySelectorAll('[data-star]').forEach(el => el.onclick = () => {
      const rid = el.dataset.star;
      t.star = t.star && t.star.rid === rid ? null : { rid, t: Date.now() };
      teamChanged();
      if (t.star) toast('כוכבת האימון: ' + t.roster.find(g => g.id === rid).name + (S.live ? '' : '. היא תראה את זה כשתתחיל לשדר'));
    });
    b.querySelectorAll('[data-edit]').forEach(el => el.onclick = async () => {
      const g = t.roster.find(x => x.id === el.dataset.edit);
      const act = await dialog(g.name, '', [{ label: 'ערוך', value: 'e', cls: 'pri' }, { label: 'הסר מהקבוצה', value: 'd', cls: 'danger' }, { label: 'סגור', value: null }]);
      if (act === 'e') { const v = await girlDlg(g); if (v) { Object.assign(g, v, { edited: true }); teamChanged(); } }
      if (act === 'd' && await confirmDlg('להסיר את ' + g.name + '?', 'היא תצא מהרשימה ומהחמישייה.', 'הסר')) {
        t.roster = t.roster.filter(x => x.id !== g.id);
        for (const k in t.lineup) if (t.lineup[k] === g.id) delete t.lineup[k];
        delete t.styles[g.id]; if (t.star && t.star.rid === g.id) t.star = null;
        teamChanged();
      }
    });
    $('tAdd').onclick = async () => {
      const v = await girlDlg(null); if (!v) return;
      const g = Object.assign({ id: uid() }, v);
      t.roster.push(g);
      if (!t.lineup[g.pos]) t.lineup[g.pos] = g.id;
      teamChanged();
    };
    if ($('tUnstar')) $('tUnstar').onclick = () => { t.star = null; teamChanged(); };
  }
  function girlsSheet(b) {
    const on = online(), qs = Object.values(questions).sort((a, c) => (a.done - c.done) || (c.t - a.t));
    b.innerHTML = `<div class="sec">מחוברות עכשיו (${on.length})</div>
      <div class="names">${on.length ? on.map(g => `<span><span class="dot ok"></span>${esc(g.name)}${g.rid ? "" : " (לא מהרשימה)"}</span>`).join('') : '<span>עוד אף אחת. שלח להן את הקישור</span>'}</div>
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
  fsParts();
  toolbar(); header(); showStep(step(), {}); pins();
  if (store.get('cb.fs', false)) { document.body.classList.add('fs'); quickBar(); miniBar(); setTimeout(applyView, 60); }
  Net.Keys.coach().then(k => { keys = k; connect(); }, () => toast('הדפדפן לא תומך בחתימה. נסה כרום'));
}

// ---------- which side are we? ----------
const h = new URLSearchParams(location.hash.slice(1));
if (h.get('r') && h.get('k')) startPlayer(h.get('r').replace(/[^a-z0-9]/g, '').slice(0, 20), h.get('k'));
else startCoach();
}
