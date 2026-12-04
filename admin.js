/* 집사 기록장 전용 코드: 날짜 더하기, 기록 종류, 몸무게 그래프 (소개 화면에서는 안 불러와요) */

const addMonths = (d, n) => {
  const b = parseDate(d);
  const t = new Date(b.y, b.m - 1 + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(Math.min(b.day, last))}`;
};
const sdate = d => { const b = parseDate(d); return `${b.m}.${b.day}`; };

const KINDS = {
  vaccine:  { label: "접종", color: "#4A90D9" },
  deworm:   { label: "구충", color: "#2E9E6B" },
  vet:      { label: "병원", color: "#E0892B" },
  medicine: { label: "약",   color: "#B45FB3" },
  etc:      { label: "기타", color: "#7d5f66" }
};

/* 몸무게 꺾은선 그래프 (SVG). series = [{color, name, points:[{d, g}]}] */
function weightChart(el, series) {
  const draw = () => {
    const W = Math.max(el.clientWidth, 260), H = el.clientHeight || 220;
    const all = series.flatMap(s => s.points);
    if (!all.length) { el.innerHTML = ""; return; }
    const L = 46, R = 14, T = 14, B = 30;
    const xs = all.map(p => dayNum(p.d)), ys = all.map(p => p.g);
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    if (x0 === x1) { x0 -= 15; x1 += 15; }
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const padY = Math.max(150, (y1 - y0) * 0.2);
    y0 -= padY; y1 += padY;
    const X = v => L + (v - x0) / (x1 - x0) * (W - L - R);
    const Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
    const ticks = [0, 0.5, 1].map(f => y0 + (y1 - y0) * f);
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="몸무게 그래프">`;
    svg += ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#f3c9d6" stroke-dasharray="4 4"/>` +
      `<text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#7d5f66">${kg(v)}</text>`).join("");
    const first = all.reduce((a, p) => dayNum(p.d) < dayNum(a.d) ? p : a);
    const last = all.reduce((a, p) => dayNum(p.d) > dayNum(a.d) ? p : a);
    svg += `<text x="${L}" y="${H - 8}" font-size="12" fill="#7d5f66">${sdate(first.d)}</text>`;
    svg += `<text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="12" fill="#7d5f66">${sdate(last.d)}</text>`;
    for (const s of series) {
      const pts = [...s.points].sort((a, b) => dayNum(a.d) - dayNum(b.d));
      if (!pts.length) continue;
      svg += `<polyline fill="none" stroke="${s.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${pts.map(p => `${X(dayNum(p.d))},${Y(p.g)}`).join(" ")}"/>`;
      svg += pts.map(p => `<circle cx="${X(dayNum(p.d))}" cy="${Y(p.g)}" r="4.5" fill="#fff" stroke="${s.color}" stroke-width="2.5"><title>${esc(s.name)} ${sdate(p.d)} ${kg(p.g)}kg</title></circle>`).join("");
    }
    el.innerHTML = svg + "</svg>";
  };
  el._draw = draw;
  draw();
  if (!el._ro) { el._ro = new ResizeObserver(() => el._draw && el._draw()); el._ro.observe(el); }
}

/* 몸무게 요약 문장: "최근 5.35kg (지난번보다 +0.10kg)" */
function weightSummary(rows) {
  if (!rows.length) return "";
  const s = [...rows].sort((a, b) => dayNum(b.measured_on) - dayNum(a.measured_on) || b.id - a.id);
  let txt = `${kg(s[0].weight_g)}kg`;
  if (s[1]) {
    const diff = (s[0].weight_g - s[1].weight_g) / 1000;
    txt += ` (지난번보다 ${diff >= 0 ? "+" : ""}${diff.toFixed(2)}kg)`;
  }
  return txt;
}
