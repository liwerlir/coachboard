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

// One mark -> SVG string.
function markSVG(m, L, extra) {
  const c = m.color || L.ink, ex = extra || '';
  const base = `fill="none" stroke="${c}" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"`;
  if (m.type === 'text') {
    return `<text x="${m.x}" y="${m.y}" font-size="5" text-anchor="middle" fill="${c}" font-family="Rubik,sans-serif" font-weight="500" ${ex}>${esc(m.text)}</text>`;
  }
  const pts = m.pts;
  if (!pts || pts.length < 2) return '';
  const hit = `<path d="${smoothD(pts)}" stroke="transparent" stroke-width="5" fill="none"/>`;
  let g = '';
  if (m.type === 'cut') g = `<path d="${smoothD(pts)}" ${base}/>` + head(pts, c);
  else if (m.type === 'pass') g = `<path d="${smoothD(pts)}" ${base} stroke-dasharray="2.2 1.8"/>` + head(pts, c);
  else if (m.type === 'pen') g = `<path d="${smoothD(pts)}" ${base}/>`;
  else if (m.type === 'screen') {
    const e = pts[pts.length - 1], [ux, uy] = dirAtEnd(pts), px = -uy * 3.2, py = ux * 3.2;
    g = `<path d="${smoothD(pts)}" ${base}/><line x1="${(e[0] + px).toFixed(2)}" y1="${(e[1] + py).toFixed(2)}" x2="${(e[0] - px).toFixed(2)}" y2="${(e[1] - py).toFixed(2)}" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/>`;
  } else if (m.type === 'dribble') {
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
    const e = pts[pts.length - 1], [ux, uy] = dirAtEnd(pts), px = -uy * 2.4, py = ux * 2.4;
    let bars = '';
    for (const k of [0, 1.4]) {
      const bx = e[0] - ux * k, by = e[1] - uy * k;
      bars += `<line x1="${(bx + px).toFixed(2)}" y1="${(by + py).toFixed(2)}" x2="${(bx - px).toFixed(2)}" y2="${(by - py).toFixed(2)}" stroke="${c}" stroke-width="0.8"/>`;
    }
    g = `<path d="${smoothD(pts)}" ${base}/>` + bars;
  }
  return `<g ${ex}>${hit}${g}</g>`;
}

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

// ---------- tools and legend (what every sign means in basketball) ----------
const TOOLS = [
  { id: 'move', label: 'הזזה', desc: 'גוררים שחקנית, יריבה או כדור למקום חדש. נגיעה בסימון בוחרת אותו.' },
  { id: 'o', label: 'שחקנית', desc: 'מוסיף שחקנית שלנו עם מספר עמדה: 1 רכזת, 2 קלעית, 3 פורוורד, 4 פאוור פורוורד, 5 סנטרית.' },
  { id: 'x', label: 'הגנה', desc: 'מוסיף X: שחקנית הגנה של היריבה.' },
  { id: 'ball', label: 'כדור', desc: 'שם את הכדור. יש כדור אחד בכל שלב, נגיעה מעבירה אותו.' },
  { id: 'cut', label: 'ריצה', desc: 'חץ רציף: תנועה בלי כדור (קאט). השחקנית רצה לאן שהחץ מצביע.' },
  { id: 'dribble', label: 'כדרור', desc: 'חץ זיגזג: כדרור. השחקנית מתקדמת עם הכדור לכיוון החץ.' },
  { id: 'pass', label: 'מסירה', desc: 'חץ מקווקו: מסירה. הכדור עף מהשחקנית אל מי שהחץ מגיע אליה.' },
  { id: 'screen', label: 'חסימה', desc: 'קו שנגמר ב-T: חסימה (סקרין). השחקנית נעמדת יציב בסוף הקו וחוסמת את המגינה.' },
  { id: 'handoff', label: 'מיד ליד', desc: 'קו עם שני פסים בסוף: מסירה מיד ליד (הנד-אוף). מוסרות את הכדור קרוב, כמעט מגע.' },
  { id: 'shot', label: 'זריקה', desc: 'חץ כפול: זריקה לסל.' },
  { id: 'pen', label: 'עט', desc: 'ציור חופשי: מסמנים אזור, מקיפים, כותבים ביד.' },
  { id: 'text', label: 'טקסט', desc: 'נוגעים במגרש וכותבים מילה, למשל "מהר!" או "לחץ".' },
  { id: 'erase', label: 'מחק', desc: 'נוגעים בסימון, בשחקנית או בכדור והם נמחקים.' }
];
const LEGEND = [
  { k: 'o', t: 'שחקנית שלנו', d: 'המספר הוא העמדה: 1 רכזת, 2 קלעית, 3 פורוורד, 4 פאוור, 5 סנטרית' },
  { k: 'x', t: 'שחקנית הגנה', d: 'X היא יריבה ששומרת' },
  { k: 'ball', t: 'כדור', d: 'אצל מי הכדור עכשיו' },
  { k: 'cut', t: 'ריצה בלי כדור', d: 'חץ רציף: רצים לאן שהחץ מראה' },
  { k: 'dribble', t: 'כדרור', d: 'חץ זיגזג: מתקדמים עם הכדור' },
  { k: 'pass', t: 'מסירה', d: 'חץ מקווקו: הכדור עובר' },
  { k: 'screen', t: 'חסימה', d: 'קו עם T: עומדים יציב וחוסמים' },
  { k: 'handoff', t: 'מיד ליד', d: 'שני פסים: מוסרים מקרוב' },
  { k: 'shot', t: 'זריקה', d: 'חץ כפול: זורקים לסל' }
];

// Small icon for a tool or legend row (drawn on a 30x20 box).
function iconSVG(k, L) {
  const c = L ? L.ink : 'currentColor';
  const fakeL = { ink: c };
  const P = { pts: [[3, 15], [12, 9], [27, 5]] };
  const tok = (inner) => `<svg viewBox="0 0 30 20" aria-hidden="true">${inner}</svg>`;
  switch (k) {
    case 'move': return tok(`<path d="M15 3v14M8 10h14M15 3l-2.5 2.5M15 3l2.5 2.5M15 17l-2.5-2.5M15 17l2.5-2.5M8 10l2.5-2.5M8 10l2.5 2.5M22 10l-2.5-2.5M22 10l-2.5 2.5" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
    case 'o': return tok(`<circle cx="15" cy="10" r="7" fill="${L ? L.oFill : 'none'}" stroke="${L ? L.oStroke : 'currentColor'}" stroke-width="1.4"/><text x="15" y="13.6" font-size="10" text-anchor="middle" fill="${L ? L.oText : 'currentColor'}" font-family="Rubik,sans-serif" font-weight="700">1</text>`);
    case 'x': return tok(`<path d="M10 5l10 10M20 5L10 15" stroke="${L ? L.x : 'currentColor'}" stroke-width="2" stroke-linecap="round"/>`);
    case 'ball': return tok(ballSVG(15, 10, 2.4));
    case 'text': return tok(`<text x="15" y="15" font-size="14" text-anchor="middle" fill="currentColor" font-family="Rubik,sans-serif" font-weight="700">א</text>`);
    case 'erase': return tok(`<path d="M9 15l-3-3 8-8 7 7-5 4z M6 17h18" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linejoin="round"/>`);
    default: {
      const m = { type: k, pts: P.pts.map(p => p.slice()) };
      const svg = markSVG(m, fakeL).replace(/stroke-width="0.8"/g, 'stroke-width="1.5"').replace(/stroke-width="1.1"/g, 'stroke-width="2"');
      return tok(svg);
    }
  }
}
function ballSVG(x, y, s) {
  const k = s || 1;
  return `<g transform="translate(${x} ${y}) scale(${k})"><circle r="2.3" fill="#e8742c" stroke="#5a2708" stroke-width="0.35"/><path d="M-2.3 0H2.3M0 -2.3V2.3M-1.6 -1.6Q0 0 -1.6 1.6M1.6 -1.6Q0 0 1.6 1.6" stroke="#5a2708" stroke-width="0.3" fill="none"/></g>`;
}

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

window.Court = { LOOKS, courtSVG, markSVG, TOOLS, LEGEND, iconSVG, ballSVG, sampleDrills, uid, esc, resample, smoothD, pathLen };
