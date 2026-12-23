// Court drawing, looks, coach marks and sample drills.
// Court units: half court, 150 wide x 140 deep (decimetres). Basket at the top.
'use strict';

const LOOKS = {
  tv: {
    name: 'לוח טלוויזיה', floor: '#14171c', line: '#5b6573', paint: '#1e2530', paintLine: '#5b6573',
    oFill: '#ff7a1a', oStroke: '#ff7a1a', oText: '#14171c', x: '#e8edf3', ink: '#ffd23f', rim: '#ff7a1a',
    ui: '#ff7a1a', planks: null, title: null
  },
  wood: {
    name: 'פרקט', floor: '#d9a066', line: '#ffffff', paint: '#1f4fa8', paintLine: '#ffffff',
    oFill: '#1f4fa8', oStroke: '#ffffff', oText: '#ffffff', x: '#c8102e', ink: '#111111', rim: '#e8461e',
    ui: '#1f4fa8', planks: '#c48a52', title: null
  },
  white: {
    name: 'לוח מחיק', floor: '#f7f7f4', line: '#222222', paint: 'none', paintLine: '#222222',
    oFill: '#ffffff', oStroke: '#1d4ed8', oText: '#1d4ed8', x: '#d6262b', ink: '#d6262b', rim: '#222222',
    ui: '#1d4ed8', planks: null, title: null
  },
  club: {
    name: 'הפועל כפר האורנים', floor: '#fbf7f2', line: '#c8102e', paint: '#c8102e', paintLine: '#ffffff',
    oFill: '#c8102e', oStroke: '#ffffff', oText: '#ffffff', x: '#1a1a1a', ink: '#1a1a1a', rim: '#1a1a1a',
    ui: '#c8102e', planks: '#f1e8de', title: 'הפועל כפר האורנים'
  }
};

// One basket end (paint, arcs, lane marks), basket at the top, drawn in half-court units.
function endSVG(L) {
  const s = `stroke="${L.line}" stroke-width="0.7" fill="none"`;
  const paintFill = L.paint === 'none' ? 'none' : L.paint;
  // lane marks along both sides of the paint: a tick, the block, then the 1st-4th spaces
  let lane = '';
  for (const [x0, x1] of [[50.5, 48], [99.5, 102]]) {
    for (const y of [17.5, 31, 39.5, 48]) lane += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${L.line}" stroke-width="0.7"/>`;
    lane += `<rect x="${Math.min(x0, x1)}" y="18.5" width="2.5" height="4" fill="${L.line}"/>`;
  }
  return `<rect x="50.5" y="0" width="49" height="58" fill="${paintFill}" ${L.paint === 'none' ? '' : 'fill-opacity="' + (L.title ? 0.9 : 1) + '"'} stroke="${L.paintLine}" stroke-width="0.7"/>
  ${lane}
  <path d="M57 58 A18 18 0 0 0 93 58" ${s}/>
  <path d="M57 58 A18 18 0 0 1 93 58" stroke="${L.paintLine}" stroke-width="0.7" fill="none" stroke-dasharray="2 2"/>
  <path d="M9 0 V29.9 A67.5 67.5 0 0 0 141 29.9 V0" ${s}/>
  <path d="M62.5 15.75 A12.5 12.5 0 0 0 87.5 15.75" stroke="${L.paintLine}" stroke-width="0.7" fill="none"/>
  <line x1="66" y1="12" x2="84" y2="12" stroke="${L.paintLine}" stroke-width="1.1"/>
  <circle cx="75" cy="15.75" r="2.25" fill="none" stroke="${L.rim}" stroke-width="0.8"/>`;
}
// Half court: 150 x 140. Full court (lengthwise): 150 x 280, our basket at the top.
function courtSVG(L, full) {
  const H = full ? 280 : 140, s = `stroke="${L.line}" stroke-width="0.7" fill="none"`;
  let planks = '';
  if (L.planks) for (let y = 7; y < H + 6; y += 7) planks += `<line x1="-6" y1="${y}" x2="156" y2="${y}" stroke="${L.planks}" stroke-width="0.35"/>`;
  const tx = (y, rot) => `<text x="75" y="${y}" text-anchor="middle" font-size="6" font-weight="700" fill="${L.line}" font-family="Rubik,sans-serif"${rot ? ` transform="rotate(180 75 ${y - 2})"` : ''}>${L.title}</text>`;
  const title = L.title
    ? (full ? tx(112) + tx(172, true) : tx(133)) +
      `<rect x="-6" y="-6" width="162" height="3.4" fill="${L.line}"/><rect x="-6" y="${H + 2.6}" width="162" height="3.4" fill="${L.line}"/>`
    : '';
  const middle = full
    ? `<line x1="0" y1="140" x2="150" y2="140" ${s}/><circle cx="75" cy="140" r="18" ${s}/>${L.title ? `<circle cx="75" cy="140" r="18" fill="${L.paint}" fill-opacity="0.12"/>` : ''}`
    : `<path d="M57 140 A18 18 0 0 1 93 140" ${s}/>`;
  return `<rect x="-6" y="-6" width="162" height="${H + 12}" fill="${L.floor}"/>${planks}
  <rect x="0" y="0" width="150" height="${H}" ${s}/>
  ${endSVG(L)}
  ${full ? `<g transform="translate(0 280) scale(1 -1)">${endSVG(L)}</g>` : ''}
  ${middle}
  ${title}`;
}

// ---------- geometry helpers for marks ----------
function resample(pts, step) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  let rem = step;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let pos = 0;
    while (seg - pos >= rem) {
      pos += rem; const t = pos / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      rem = step;
    }
    rem -= seg - pos;
  }
  const last = pts[pts.length - 1], tail = out[out.length - 1];
  if (Math.hypot(last[0] - tail[0], last[1] - tail[1]) > 0.01) out.push(last);
  return out;
}
function pathLen(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }
function smoothD(pts) {
  if (pts.length < 2) return '';
  if (pts.length === 2) return `M${f(pts[0])} L${f(pts[1])}`;
  let d = `M${f(pts[0])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1)} ${f(c2)} ${f(p2)}`;
  }
  return d;
}
function f(p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }
function dirAtEnd(pts) {
  const e = pts[pts.length - 1];
  for (let i = pts.length - 2; i >= 0; i--) {
    const dx = e[0] - pts[i][0], dy = e[1] - pts[i][1], l = Math.hypot(dx, dy);
    if (l > 1.5) return [dx / l, dy / l];
  }
  return [0, -1];
}
function head(pts, color, size) {
  const e = pts[pts.length - 1], [ux, uy] = dirAtEnd(pts), s = size || 2.6;
  const bx = e[0] - ux * s, by = e[1] - uy * s, px = -uy * s * 0.6, py = ux * s * 0.6;
  return `<path d="M${(bx + px).toFixed(2)} ${(by + py).toFixed(2)} L${e[0].toFixed(2)} ${e[1].toFixed(2)} L${(bx - px).toFixed(2)} ${(by - py).toFixed(2)}" fill="none" stroke="${color}" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function offsetPts(pts, off) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [p[0] - dy / l * off, p[1] + dx / l * off];
  });
}
// Shorten a path at its end by d units (so heads don't overshoot).
function trimEnd(pts, d) {
  const r = pts.slice();
  while (r.length > 2 && d > 0) {
    const a = r[r.length - 2], b = r[r.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > d) { r[r.length - 1] = [b[0] - (b[0] - a[0]) * d / l, b[1] - (b[1] - a[1]) * d / l]; return r; }
    r.pop(); d -= l;
  }
  return r;
}

// Point marks (placed by a tap): text, cone, order number.
const POINT_MARKS = ['text', 'cone', 'num', 'fake'];
const FAKE_KINDS = [['shot', 'הטעיית זריקה'], ['pass', 'הטעיית מסירה'], ['jab', 'צעד הטעיה (ג׳אב)'], ['drive', 'הטעיית חדירה'], ['head', 'הטעיית ראש/כתף']];
// The fake badge: a little burst with ה inside.
function fakeBadge(x, y, r, c, floor) {
  let d = '';
  for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, rr = i % 2 ? r * 0.72 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(2) + ' ' + (y + Math.sin(a) * rr).toFixed(2); }
  return `<path d="${d}Z" fill="#ffc21a" stroke="${c}" stroke-width="${(r * 0.12).toFixed(2)}" stroke-linejoin="round"/><text x="${x}" y="${(y + r * 0.42).toFixed(2)}" font-size="${(r * 1.15).toFixed(2)}" text-anchor="middle" fill="#111" font-family="Rubik,sans-serif" font-weight="800">ה</text>`;
}

// One mark -> SVG string.
function markSVG(m, L, extra) {
  if (m.opt && m.pts && m.pts.length > 1) {
    const inner = markSVG(Object.assign({}, m, { opt: null }), L, '');
    const r = resample(m.pts, 1), p = r[Math.max(0, Math.floor(r.length * 0.55))];
    const col = '#2563eb';
    return `<g ${extra || ''}><g opacity="0.8">${inner}</g><circle cx="${p[0].toFixed(2)}" cy="${p[1].toFixed(2)}" r="3.3" fill="${col}" stroke="#fff" stroke-width="0.6"/><text x="${p[0].toFixed(2)}" y="${(p[1] + 1.45).toFixed(2)}" font-size="4.2" text-anchor="middle" fill="#fff" font-family="Rubik,sans-serif" font-weight="800">${esc(m.opt)}</text></g>`;
  }
  const c = m.color || L.ink, ex = extra || '';
  const base = `fill="none" stroke="${c}" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"`;
  if (m.type === 'text') {
    return `<g ${ex}><rect x="${m.x - 14}" y="${m.y - 5}" width="28" height="7" fill="transparent"/><text x="${m.x}" y="${m.y}" font-size="5" text-anchor="middle" fill="${c}" font-family="Rubik,sans-serif" font-weight="500" paint-order="stroke" stroke="${L.floor}" stroke-width="1.2">${esc(m.text)}</text></g>`;
  }
  if (m.type === 'cone') {
    const x = m.x, y = m.y;
    return `<g ${ex}><circle cx="${x}" cy="${y}" r="4" fill="transparent"/><ellipse cx="${x}" cy="${y + 2.2}" rx="3" ry="0.9" fill="${m.color || '#ff6a00'}" opacity="0.55"/><path d="M${x - 2.2} ${y + 2.2} L${x} ${y - 3} L${x + 2.2} ${y + 2.2} Z" fill="${m.color || '#ff6a00'}" stroke="#7a2e00" stroke-width="0.3"/><path d="M${x - 1.2} ${y} H${x + 1.2}" stroke="#fff" stroke-width="0.6"/></g>`;
  }
  if (m.type === 'fake') {
    const lab = m.text || (FAKE_KINDS.find(k => k[0] === m.kind) || [0, 'הטעיה'])[1];
    return `<g ${ex}><circle cx="${m.x}" cy="${m.y}" r="5" fill="transparent"/>${fakeBadge(m.x, m.y, 3.8, m.color || '#7a5200', L.floor)}
      <text x="${m.x}" y="${(m.y - 5).toFixed(2)}" font-size="3.4" text-anchor="middle" fill="${c}" font-family="Rubik,sans-serif" font-weight="600" paint-order="stroke" stroke="${L.floor}" stroke-width="1">${esc(lab)}</text>${m.ball ? ballSVG(m.x + 4.4, m.y - 3.4, 1.5) : ''}</g>`;
  }
  if (m.type === 'num') {
    return `<g ${ex}><circle cx="${m.x}" cy="${m.y}" r="2.8" fill="${c}" stroke="${L.floor}" stroke-width="0.5"/><text x="${m.x}" y="${(m.y + 1.25).toFixed(2)}" font-size="3.6" text-anchor="middle" fill="${L.floor}" font-family="Rubik,sans-serif" font-weight="700">${esc(m.n)}</text></g>`;
  }
  const pts = m.pts;
  if (!pts || pts.length < 2) return '';
  const hit = `<path d="${smoothD(pts)}" stroke="transparent" stroke-width="5" fill="none"/>`;
  const e = pts[pts.length - 1], [ux, uy] = dirAtEnd(pts);
  const bar = (k, w, sw) => { const bx = e[0] - ux * k, by = e[1] - uy * k, px = -uy * w, py = ux * w; return `<line x1="${(bx + px).toFixed(2)}" y1="${(by + py).toFixed(2)}" x2="${(bx - px).toFixed(2)}" y2="${(by - py).toFixed(2)}" stroke="${c}" stroke-width="${sw || 0.8}" stroke-linecap="round"/>`; };
  let g = '';
  if (m.type === 'cut') g = `<path d="${smoothD(pts)}" ${base}/>` + head(pts, c);
  else if (m.type === 'vcut') {
    // fake cut: the run, with the fake badge at the sharpest turn (where she changes direction)
    let bi = Math.floor(pts.length / 3), best = -1;
    for (let i = 2; i < pts.length - 2; i++) {
      const a = pts[i - 2], b = pts[i], d2 = pts[i + 2];
      const v1 = [b[0] - a[0], b[1] - a[1]], v2 = [d2[0] - b[0], d2[1] - b[1]];
      const l = Math.hypot(...v1) * Math.hypot(...v2); if (!l) continue;
      const turn = 1 - (v1[0] * v2[0] + v1[1] * v2[1]) / l;
      if (turn > best) { best = turn; bi = i; }
    }
    const p = pts[Math.max(0, Math.min(pts.length - 1, bi))];
    g = `<path d="${smoothD(pts)}" ${base} stroke-dasharray="4 1.2 0.6 1.2"/>` + head(pts, c) + fakeBadge(p[0], p[1], 3.2, c, L.floor);
  }
  else if (m.type === 'pass') g = `<path d="${smoothD(pts)}" ${base} stroke-dasharray="2.2 1.8"/>` + head(pts, c);
  else if (m.type === 'pen') g = `<path d="${smoothD(pts)}" ${base}/>`;
  else if (m.type === 'zone') {
    const zc = m.color || L.ui || c;
    return `<g ${ex}><path d="${smoothD(pts)} Z" fill="${zc}" fill-opacity="0.22" stroke="${zc}" stroke-width="0.6" stroke-dasharray="1.6 1.2" stroke-linejoin="round"/></g>`;
  }
  else if (m.type === 'screen') g = `<path d="${smoothD(pts)}" ${base}/>` + bar(0, 3.2, 1.1);
  else if (m.type === 'dribble') {
    const r = resample(pts, 1.6), L2 = pathLen(pts);
    const zig = [];
    let acc = 0;
    for (let i = 0; i < r.length; i++) {
      if (i) acc += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
      if (i === 0 || acc > L2 - 3.5) { zig.push(r[i]); continue; }
      const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, o = (i % 2 ? 1.3 : -1.3);
      zig.push([r[i][0] - dy / l * o, r[i][1] + dx / l * o]);
    }
    let d = `M${f(zig[0])}`; for (let i = 1; i < zig.length; i++) d += ` L${f(zig[i])}`;
    g = `<path d="${d}" ${base}/>` + head(pts, c);
  } else if (m.type === 'shot') {
    const t = trimEnd(pts, 1.2), r = resample(t, 1);
    g = `<path d="${smoothD(offsetPts(r, 0.75))}" ${base}/><path d="${smoothD(offsetPts(r, -0.75))}" ${base}/>` + head(pts, c, 3.2);
  } else if (m.type === 'handoff') {
    g = `<path d="${smoothD(pts)}" ${base}/>` + bar(0, 2.4) + bar(1.4, 2.4);
  // ---- defence ----
  } else if (m.type === 'guard') {
    // tight guarding: line to the player, ends in a "hug" cup
    const cx = e[0] - ux * 1.2, cy = e[1] - uy * 1.2, px = -uy * 2.6, py = ux * 2.6;
    g = `<path d="${smoothD(trimEnd(pts, 1.2))}" ${base} stroke-width="1"/><path d="M${(cx + px).toFixed(2)} ${(cy + py).toFixed(2)} Q${(e[0] + ux * 1.6).toFixed(2)} ${(e[1] + uy * 1.6).toFixed(2)} ${(cx - px).toFixed(2)} ${(cy - py).toFixed(2)}" ${base} stroke-width="1.1"/>`;
  } else if (m.type === 'help') {
    g = `<path d="${smoothD(pts)}" ${base} stroke-width="0.9" stroke-dasharray="0.1 1.5"/>` + head(pts, c);
  } else if (m.type === 'switch') {
    const rev = pts.slice().reverse(), mid = pts[Math.floor(pts.length / 2)];
    g = `<path d="${smoothD(pts)}" ${base}/>` + head(pts, c) + head(rev, c) +
      `<circle cx="${mid[0].toFixed(2)}" cy="${mid[1].toFixed(2)}" r="2.3" fill="${L.floor}" stroke="${c}" stroke-width="0.5"/><text x="${mid[0].toFixed(2)}" y="${(mid[1] + 1.1).toFixed(2)}" font-size="3" text-anchor="middle" fill="${c}" font-family="Rubik,sans-serif" font-weight="700">ח</text>`;
  } else if (m.type === 'double') {
    g = `<path d="${smoothD(pts)}" ${base} stroke-width="1"/>` + head(pts, c) +
      `<circle cx="${e[0].toFixed(2)}" cy="${e[1].toFixed(2)}" r="5.6" fill="none" stroke="${c}" stroke-width="0.6"/><circle cx="${e[0].toFixed(2)}" cy="${e[1].toFixed(2)}" r="6.8" fill="none" stroke="${c}" stroke-width="0.6"/>`;
  } else if (m.type === 'closeout') {
    g = `<path d="${smoothD(pts)}" ${base}/>` + head(pts, c) + bar(3.2, 1.6) + bar(4.6, 1.6) + bar(6, 1.6);
  }
  return `<g ${ex}>${hit}${g}</g>`;
}

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

// ---------- tools and legend (what every sign means in basketball) ----------
const TOOLS = [
  { id: 'move', label: 'הזזה', desc: 'גוררים שחקנית, יריבה, כדור, קונוס או מספר. נגיעה בקו בוחרת אותו.' },
  { id: 'erase', label: 'מחק', desc: 'נוגעים בסימון, בשחקנית או בכדור והם נמחקים.' },
  { id: 'o', label: 'שחקנית', desc: 'מוסיף שחקנית שלנו עם מספר עמדה: 1 רכזת, 2 קלעית, 3 פורוורד, 4 פאוור פורוורד, 5 סנטרית.' },
  { id: 'x', label: 'יריבה', desc: 'מוסיף X: שחקנית של היריבה (שומרת עלינו).' },
  { id: 'ball', label: 'כדור', desc: 'שם את הכדור. יש כדור אחד בכל שלב, נגיעה מעבירה אותו.' },
  { id: 'cut', label: 'ריצה', desc: 'חץ רציף: ריצה בלי כדור (קאט). להמשך הריצה באותו שלב: מתחילים חץ חדש מסוף החץ.' },
  { id: 'dribble', label: 'כדרור', desc: 'חץ זיגזג: כדרור. להמשך המהלך באותו שלב: מתחילים חץ חדש מסוף החץ (אפשר הטעיה באמצע).' },
  { id: 'pass', label: 'מסירה', desc: 'חץ מקווקו: מסירה. הכדור עף מהשחקנית אל מי שהחץ מגיע אליה.' },
  { id: 'screen', label: 'חסימה', desc: 'קו שנגמר ב-T: חסימה (סקרין). השחקנית נעמדת יציב בסוף הקו וחוסמת את המגינה.' },
  { id: 'handoff', label: 'מיד ליד', desc: 'קו עם שני פסים בסוף: מסירה מיד ליד (הנד-אוף). מוסרות את הכדור קרוב, כמעט מגע.' },
  { id: 'shot', label: 'זריקה', desc: 'חץ כפול: זריקה לסל.' },
  { id: 'vcut', label: 'הטעיה בלי כדור', desc: 'מציירים את הריצה עם שינוי הכיוון (למשל V). במקום שהיא משנה כיוון מופיע ה: שם מטעים את המגינה ואז פורצים לכיוון השני.' },
  { id: 'fake', label: 'הטעיה עם כדור', desc: 'נוגעים בשחקנית, או בסוף חץ הכדרור (באמצע מהלך), ובוחרים: הטעיית זריקה, מסירה, צעד ג׳אב, חדירה, ראש/כתף, או כותבים לבד.' },
  { id: 'guard', label: 'צמודה', desc: 'קו שנגמר בחיבוק: שמירה צמודה. נצמדים לשחקנית ולא נותנים לה לקבל כדור.' },
  { id: 'help', label: 'עזרה', desc: 'חץ מנוקד: הגנת עזרה. עוזבים לרגע את השחקנית שלך וסוגרים את הדרך לסל.' },
  { id: 'switch', label: 'החלפה', desc: 'חץ דו-כיווני עם ח: החלפה. שתי מגינות מתחלפות בשחקניות שהן שומרות.' },
  { id: 'double', label: 'דאבל', desc: 'חץ שנגמר בעיגול כפול: דאבל-טים. שתיים סוגרות יחד על מי שמחזיקה בכדור.' },
  { id: 'closeout', label: 'קלוז-אאוט', desc: 'חץ עם שלושה פסים: קלוז-אאוט. רצים לשחקנית עם הכדור ובסוף צעדים קטנים, יד למעלה.' },
  { id: 'cone', label: 'קונוס', desc: 'מניחים קונוס על המגרש: נקודה לתרגיל, לפנייה או לעצירה.' },
  { id: 'zone', label: 'אזור', desc: 'מקיפים אזור באצבע והוא נצבע: אזור אחריות, אזור לזריקה או מקום לעמוד בו.' },
  { id: 'num', label: 'סדר', desc: 'מספרים לפי הסדר: 1, 2, 3... כדי להראות מה קורה קודם.' },
  { id: 'pen', label: 'עט', desc: 'ציור חופשי: מקיפים, מסמנים, כותבים ביד.' },
  { id: 'text', label: 'טקסט', desc: 'נוגעים במגרש וכותבים מילה, למשל "מהר!" או "לחץ".' }
];
const GROUPS = [
  { id: 'people', label: 'שחקניות', tools: ['o', 'x', 'ball'] },
  { id: 'attack', label: 'התקפה', tools: ['cut', 'dribble', 'pass', 'screen', 'handoff', 'shot', 'vcut', 'fake'] },
  { id: 'defence', label: 'הגנה', tools: ['guard', 'help', 'switch', 'double', 'closeout'] },
  { id: 'extra', label: 'עוד', tools: ['cone', 'zone', 'num', 'pen', 'text'] }
];
const LEGEND = [
  { g: 'על המגרש' },
  { k: 'o', t: 'שחקנית שלנו', d: 'המספר הוא העמדה: 1 רכזת, 2 קלעית, 3 פורוורד, 4 פאוור, 5 סנטרית' },
  { k: 'x', t: 'יריבה', d: 'X היא שחקנית של הקבוצה השנייה' },
  { k: 'ball', t: 'כדור', d: 'אצל מי הכדור עכשיו' },
  { g: 'התקפה' },
  { k: 'cut', t: 'ריצה בלי כדור', d: 'חץ רציף: רצים לאן שהחץ מראה' },
  { k: 'dribble', t: 'כדרור', d: 'חץ זיגזג: מתקדמים עם הכדור' },
  { k: 'pass', t: 'מסירה', d: 'חץ מקווקו: הכדור עובר' },
  { k: 'screen', t: 'חסימה', d: 'קו עם T: עומדים יציב וחוסמים' },
  { k: 'handoff', t: 'מיד ליד', d: 'שני פסים: מוסרים מקרוב' },
  { k: 'shot', t: 'זריקה', d: 'חץ כפול: זורקים לסל' },
  { k: 'vcut', t: 'הטעיה בלי כדור', d: 'קו עם ה: מטעים לכיוון אחד ופורצים לשני' },
  { k: 'opt', t: 'אופציות א, ב, ג', d: 'עיגול כחול עם אות: מה אפשר לעשות בסוף המהלך. קוראות את ההגנה ובוחרות' },
  { k: 'fake', t: 'הטעיה עם כדור', d: 'ה צהוב עם כדור: מטעים (זריקה, מסירה, ג׳אב) לפני הפעולה' },
  { g: 'הגנה' },
  { k: 'guard', t: 'שמירה צמודה', d: 'קו עם חיבוק: נצמדים ולא נותנים לקבל' },
  { k: 'help', t: 'עזרה', d: 'חץ מנוקד: סוגרים את הדרך לסל' },
  { k: 'switch', t: 'החלפה', d: 'חץ לשני הכיוונים: מתחלפות בשמירה' },
  { k: 'double', t: 'דאבל-טים', d: 'עיגול כפול: שתיים על מי שמחזיקה בכדור' },
  { k: 'closeout', t: 'קלוז-אאוט', d: 'שלושה פסים: רצים ובסוף צעדים קטנים, יד למעלה' },
  { g: 'עוד סימונים' },
  { k: 'cone', t: 'קונוס', d: 'נקודה בתרגיל' },
  { k: 'zone', t: 'אזור צבוע', d: 'האזור שלך או אזור לזריקה' },
  { k: 'num', t: 'מספר בעיגול', d: 'הסדר: מה קורה קודם' }
];

// Small icon for a tool or legend row (drawn on a 30x20 box).
function iconSVG(k, L) {
  const c = L ? L.ink : 'currentColor';
  const fakeL = { ink: c, floor: L ? L.floor : 'transparent' };
  const P = { pts: [[3, 15], [12, 9], [27, 5]] };
  const tok = (inner) => `<svg viewBox="0 0 30 20" aria-hidden="true">${inner}</svg>`;
  const thick = s => s.replace(/stroke-width="0\.[5-9]"/g, 'stroke-width="1.5"').replace(/stroke-width="1(\.1)?"/g, 'stroke-width="2"');
  switch (k) {
    case 'move': return tok(`<path d="M15 3v14M8 10h14M15 3l-2.5 2.5M15 3l2.5 2.5M15 17l-2.5-2.5M15 17l2.5-2.5M8 10l2.5-2.5M8 10l2.5 2.5M22 10l-2.5-2.5M22 10l-2.5 2.5" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
    case 'o': return tok(`<circle cx="15" cy="10" r="7" fill="${L ? L.oFill : 'none'}" stroke="${L ? L.oStroke : 'currentColor'}" stroke-width="1.4"/><text x="15" y="13.6" font-size="10" text-anchor="middle" fill="${L ? L.oText : 'currentColor'}" font-family="Rubik,sans-serif" font-weight="700">1</text>`);
    case 'x': return tok(`<path d="M10 5l10 10M20 5L10 15" stroke="${L ? L.x : 'currentColor'}" stroke-width="2" stroke-linecap="round"/>`);
    case 'ball': return tok(ballSVG(15, 10, 2.4));
    case 'text': return tok(`<text x="15" y="15" font-size="14" text-anchor="middle" fill="currentColor" font-family="Rubik,sans-serif" font-weight="700">א</text>`);
    case 'erase': return tok(`<path d="M9 15l-3-3 8-8 7 7-5 4z M6 17h18" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linejoin="round"/>`);
    case 'cone': return tok(`<g transform="translate(15 10) scale(2) translate(-15 -10)">${markSVG({ type: 'cone', x: 15, y: 9.5 }, fakeL)}</g>`);
    case 'opt': return tok(`<path d="M4 15 L20 6" stroke="${c}" stroke-width="1.5" stroke-dasharray="3 2" opacity="0.8"/><circle cx="22" cy="10" r="6" fill="#2563eb" stroke="#fff" stroke-width="1"/><text x="22" y="13.3" font-size="9" text-anchor="middle" fill="#fff" font-family="Rubik,sans-serif" font-weight="800">א</text>`);
    case 'fake': return tok(fakeBadge(13, 10, 7, '#7a5200') + ballSVG(22, 5, 2.6));
    case 'vcut': return tok(`<path d="M3 16 L14 7 L18 12 L27 4" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="5 1.5 1 1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 4 l-4.2 0.6 M27 4 l-1.2 4" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>` + fakeBadge(14, 7, 4, c));
    case 'num': return tok(`<g transform="translate(15 10) scale(2.2) translate(-15 -10)">${markSVG({ type: 'num', x: 15, y: 10, n: 1, color: L ? L.ink : '#888' }, { ink: c, floor: L ? L.floor : '#fff' })}</g>`);
    case 'zone': return tok(`<path d="M5 12 C5 4 25 3 25 10 C25 17 8 18 5 12Z" fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="1.2" stroke-dasharray="2.5 2"/>`);
    case 'double': return tok(thick(markSVG({ type: 'double', pts: [[3, 15], [12, 11], [20, 8]] }, fakeL)).replace(/r="5.6"/, 'r="3.6"').replace(/r="6.8"/, 'r="5.4"').replace(/stroke-width="1.5"\/><circle/g, 'stroke-width="1"/><circle'));
    default: return tok(thick(markSVG({ type: k, pts: P.pts.map(p => p.slice()) }, fakeL)));
  }
}
function ballSVG(x, y, s) {
  const k = s || 1;
  return `<g transform="translate(${x} ${y}) scale(${k})"><circle r="2.3" fill="#e8742c" stroke="#5a2708" stroke-width="0.35"/><path d="M-2.3 0H2.3M0 -2.3V2.3M-1.6 -1.6Q0 0 -1.6 1.6M1.6 -1.6Q0 0 1.6 1.6" stroke="#5a2708" stroke-width="0.3" fill="none"/><circle cx="-0.8" cy="-0.9" r="0.7" fill="#fff" opacity="0.35"/></g>`;
}

// ---------- the girls' own markers ----------
const SHAPES = {
  circle: { name: 'עיגול', d: 'M0 -4.4A4.4 4.4 0 1 1 0 4.4A4.4 4.4 0 1 1 0 -4.4Z' },
  star: { name: 'כוכב', d: (() => { let d = ''; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.7 : 5.6, a = -Math.PI / 2 + i * Math.PI / 5; d += (i ? 'L' : 'M') + (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a) + 0.4).toFixed(2); } return d + 'Z'; })() },
  heart: { name: 'לב', d: 'M0 4.8C-1.5 3.6 -5.2 1.3 -5.2 -1.6A2.7 2.7 0 0 1 0 -2.9A2.7 2.7 0 0 1 5.2 -1.6C5.2 1.3 1.5 3.6 0 4.8Z' },
  shield: { name: 'מגן', d: 'M0 -4.9L4.4 -3.3V0.3C4.4 3 2.2 4.4 0 5.2C-2.2 4.4 -4.4 3 -4.4 0.3V-3.3Z' },
  diamond: { name: 'יהלום', d: 'M0 -5.4L5 0L0 5.4L-5 0Z' },
  hex: { name: 'משושה', d: 'M0 -4.9L4.3 -2.45V2.45L0 4.9L-4.3 2.45V-2.45Z' },
  bolt: { name: 'ברק', d: 'M1.4 -5.4L-3.8 0.8H-0.6L-1.6 5.4L3.8 -0.9H0.6Z' },
  crown: { name: 'כתר', d: 'M-5 3.6V-3L-2.5 -0.6L0 -4.4L2.5 -0.6L5 -3V3.6Z' }
};
const FUN_COLORS = ['#c8102e', '#ff7a1a', '#ffc21a', '#16a34a', '#06b6d4', '#2563eb', '#9333ea', '#ec4899', '#111111'];

// ---------- sample drills ----------
function uid() { return Math.random().toString(36).slice(2, 9); }
function T(type, n, x, y) { return { id: type + n, type, n, x, y }; }
function M(type, pts) { return { id: uid(), type, pts }; }
function sampleDrills() {
  const five = () => [T('o', 1, 75, 88), T('o', 2, 20, 52), T('o', 3, 130, 52), T('o', 4, 14, 10), T('o', 5, 136, 10)];
  return [
    {
      id: uid(), name: 'לוח חופשי', notes: '', free: true,
      steps: [{ tokens: five().concat([T('ball', 0, 79, 84)]), marks: [] }]
    },
    {
      id: uid(), name: 'פיק אנד רול מהראש', notes: '5 עולה לחסום ל-1. 1 מכדררת שמאלה מעל החסימה, 5 מתגלגלת לסל. 1 מוסרת ל-5 או זורקת.',
      steps: [
        { tokens: [T('o', 1, 75, 88), T('o', 2, 20, 52), T('o', 3, 130, 52), T('o', 4, 14, 10), T('o', 5, 100, 50), T('ball', 0, 79, 84)],
          marks: [M('screen', [[100, 50], [93, 66], [84, 80]])] },
        { tokens: [T('o', 1, 75, 88), T('o', 2, 20, 52), T('o', 3, 130, 52), T('o', 4, 14, 10), T('o', 5, 84, 80), T('ball', 0, 79, 84)],
          marks: [M('dribble', [[75, 88], [66, 82], [56, 68]]), M('cut', [[84, 80], [84, 58], [82, 36]])] },
        { tokens: [T('o', 1, 56, 68), T('o', 2, 20, 52), T('o', 3, 130, 52), T('o', 4, 14, 10), T('o', 5, 82, 36), T('ball', 0, 60, 64)],
          marks: [M('pass', [[56, 68], [68, 50], [78, 39]])] },
        { tokens: [T('o', 1, 56, 68), T('o', 2, 20, 52), T('o', 3, 130, 52), T('o', 4, 14, 10), T('o', 5, 82, 36), T('ball', 0, 86, 32)],
          marks: [M('shot', [[84, 30], [76.5, 19]])] }
      ]
    },
    {
      id: uid(), name: 'הורנס', notes: '4 ו-5 בגבהות. 1 מוסרת ל-4, 5 חוסמת ל-1 ו-1 חותכת לסל.',
      steps: [
        { tokens: [T('o', 1, 75, 92), T('o', 4, 52, 62), T('o', 5, 98, 62), T('o', 2, 12, 10), T('o', 3, 138, 10), T('ball', 0, 79, 88)],
          marks: [M('pass', [[75, 92], [62, 78], [54, 66]])] },
        { tokens: [T('o', 1, 75, 92), T('o', 4, 52, 62), T('o', 5, 98, 62), T('o', 2, 12, 10), T('o', 3, 138, 10), T('ball', 0, 56, 58)],
          marks: [M('screen', [[98, 62], [90, 74], [84, 84]]), M('cut', [[75, 92], [88, 82], [96, 60], [86, 30]])] },
        { tokens: [T('o', 1, 86, 30), T('o', 4, 52, 62), T('o', 5, 84, 84), T('o', 2, 12, 10), T('o', 3, 138, 10), T('ball', 0, 56, 58)],
          marks: [M('pass', [[52, 62], [70, 46], [84, 33]])] }
      ]
    },
    {
      id: uid(), name: 'מתפרצת 3 על 2 (מגרש מלא)', court: 'full', notes: '5 לוקחת ריבאונד ומוסרת מהר ל-1 בצד. 1 מכדררת באמצע, 2 ו-3 רצות בקווים. 1 מוסרת למי שפנויה.',
      steps: [
        { tokens: [T('o', 5, 75, 250), T('o', 1, 118, 236), T('o', 2, 30, 210), T('o', 3, 120, 205), T('o', 4, 60, 225), T('ball', 0, 79, 246)],
          marks: [M('pass', [[75, 250], [100, 246], [114, 239]])] },
        { tokens: [T('o', 5, 75, 250), T('o', 1, 118, 236), T('o', 2, 30, 210), T('o', 3, 120, 205), T('o', 4, 60, 225), T('ball', 0, 122, 232)],
          marks: [M('dribble', [[118, 236], [95, 190], [76, 110], [75, 70]]), M('cut', [[30, 210], [18, 150], [16, 70], [30, 40]]), M('cut', [[120, 205], [132, 150], [134, 70], [120, 40]])] },
        { tokens: [T('o', 5, 75, 250), T('o', 1, 75, 70), T('o', 2, 30, 40), T('o', 3, 120, 40), T('o', 4, 60, 225), T('ball', 0, 79, 66)],
          marks: [M('pass', [[75, 70], [55, 58], [35, 44]]), M('cut', [[75, 250], [75, 180], [75, 130]])] },
        { tokens: [T('o', 5, 75, 130), T('o', 1, 75, 70), T('o', 2, 30, 40), T('o', 3, 120, 40), T('o', 4, 60, 225), T('ball', 0, 34, 36)],
          marks: [M('dribble', [[30, 40], [45, 28], [60, 20]]), M('shot', [[60, 20], [72, 16.5]])] }
      ]
    },
    {
      id: uid(), name: 'הגנת אזור 2-3', notes: 'שתיים למעלה, שלוש למטה. זזות יחד עם הכדור, ידיים למעלה.',
      steps: [
        { tokens: [T('x', 1, 58, 66), T('x', 2, 92, 66), T('x', 3, 32, 30), T('x', 4, 75, 22), T('x', 5, 118, 30),
                   T('o', 1, 75, 95), T('o', 2, 22, 60), T('o', 3, 128, 60), T('o', 4, 12, 12), T('o', 5, 138, 12), T('ball', 0, 79, 91)],
          marks: [] },
        { tokens: [T('x', 1, 40, 58), T('x', 2, 74, 70), T('x', 3, 22, 36), T('x', 4, 62, 24), T('x', 5, 98, 28),
                   T('o', 1, 75, 95), T('o', 2, 22, 60), T('o', 3, 128, 60), T('o', 4, 12, 12), T('o', 5, 138, 12), T('ball', 0, 26, 56)],
          marks: [{ id: uid(), type: 'text', x: 75, y: 112, text: 'זזות לצד של הכדור' }] }
      ]
    }
  ];
}

window.Court = { FAKE_KINDS, POINT_MARKS, GROUPS, SHAPES, FUN_COLORS, LOOKS, courtSVG, markSVG, TOOLS, LEGEND, iconSVG, ballSVG, sampleDrills, uid, esc, resample, smoothD, pathLen };
