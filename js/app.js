/* =========================================================
   1週間の時計  —  まる時計スケジュール
   保存: localStorage（既定） + 任意で Firebase 同期 + 書き出し/読み込み
   ========================================================= */

/* ---- カテゴリ定義 ---- */
const CATS = {
  sleep:  { name: "すいみん",       emoji: "😴", color: "#3D4B91" },
  school: { name: "がっこう",       emoji: "🏫", color: "#4F93CE" },
  home:   { name: "しゅくだい",     emoji: "✏️", color: "#E8893B" },
  play:   { name: "あそび",         emoji: "🎮", color: "#EF6E85" },
  meal:   { name: "ごはん",         emoji: "🍚", color: "#F3B53C" },
  prep:   { name: "おふろ・したく", emoji: "🛁", color: "#3FB3A6" },
  free:   { name: "じゆう",         emoji: "⭐", color: "#9C7BD6" },
};

const DAYS = [
  ["mon","月"],["tue","火"],["wed","水"],["thu","木"],
  ["fri","金"],["sat","土"],["sun","日"],
];
const WEEKDAYS = ["mon","tue","wed","thu","fri"];
const WEEKEND  = ["sat","sun"];
const labelOf  = key => DAYS.find(d => d[0] === key)[1];

/* ---- 初期テンプレート（はじめて開いたときだけ） ---- */
const STARTER_WEEKDAY = [
  { cat:"sleep",  label:"",             start:1260, end:390  },
  { cat:"prep",   label:"あさのしたく", start:390,  end:450  },
  { cat:"meal",   label:"あさごはん",   start:450,  end:480  },
  { cat:"school", label:"",             start:480,  end:900  },
  { cat:"play",   label:"",             start:930,  end:1020 },
  { cat:"home",   label:"",             start:1020, end:1080 },
  { cat:"meal",   label:"ゆうごはん",   start:1110, end:1170 },
  { cat:"prep",   label:"おふろ",       start:1170, end:1200 },
  { cat:"free",   label:"",             start:1200, end:1260 },
];
const STARTER_WEEKEND = [
  { cat:"sleep",  label:"",             start:1290, end:450  },
  { cat:"meal",   label:"あさごはん",   start:480,  end:540  },
  { cat:"play",   label:"",             start:540,  end:720  },
  { cat:"meal",   label:"おひるごはん", start:720,  end:780  },
  { cat:"home",   label:"",             start:840,  end:900  },
  { cat:"free",   label:"",             start:900,  end:1140 },
  { cat:"meal",   label:"ゆうごはん",   start:1140, end:1200 },
  { cat:"prep",   label:"おふろ",       start:1200, end:1260 },
];

/* ---- 状態 ---- */
const KEY = "ichinichi-week-v1";
const CODE_KEY = "ichinichi-family-code";
let state = { goal: 9, days: {} };
let current = "mon";
let selectedCat = "play";
let applyingRemote = false;

/* ---- 保存・読み込み ---- */
function fillMissingDays() {
  for (const [key] of DAYS) {
    if (!Array.isArray(state.days[key])) {
      state.days[key] = (WEEKEND.includes(key) ? STARTER_WEEKEND : STARTER_WEEKDAY).map(o => ({ ...o }));
    }
  }
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw); state.goal = d.goal ?? 9; state.days = d.days || {}; }
  } catch (e) {}
  fillMissingDays();
  const jsDay = new Date().getDay();
  current = ["sun","mon","tue","wed","thu","fri","sat"][jsDay];
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ goal: state.goal, days: state.days })); } catch (e) {}
  if (!applyingRemote && window.Cloud) Cloud.push(state);
}
function applyState(d) {
  if (!d) return;
  state.goal = d.goal ?? state.goal;
  if (d.days && typeof d.days === "object") state.days = d.days;
  fillMissingDays();
}

/* ---- 時間ヘルパー ---- */
const pad = n => String(n).padStart(2, "0");
const fmt = m => `${pad(Math.floor((m % 1440) / 60))}:${pad(m % 60)}`;
const fmtEnd = m => (m === 1440 ? "24:00" : fmt(m));
const dur = (s, e) => ((e - s + 1440) % 1440) || 1440;
const itemsOf = key => state.days[key] || [];
const sleepMinOf = key => itemsOf(key).filter(i => i.cat === "sleep").reduce((a, i) => a + dur(i.start, i.end), 0);

/* ---- かさなり（重複）検出 ---- */
function eachMinute(it, fn) {
  const len = dur(it.start, it.end);
  for (let k = 0, m = it.start; k < len; k++, m++) fn(m % 1440);
}
function overlapIndices(items) {
  const cnt = new Int16Array(1440);
  items.forEach(it => eachMinute(it, m => { cnt[m]++; }));
  const set = new Set();
  items.forEach((it, i) => { let bad = false; eachMinute(it, m => { if (cnt[m] > 1) bad = true; }); if (bad) set.add(i); });
  return set;
}
const dayHasOverlap = key => overlapIndices(itemsOf(key)).size > 0;

/* =========================================================
   時計の描画
   ========================================================= */
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const polar = (cx, cy, r, hours) => { const t = hours / 24 * 2 * Math.PI; return [cx + r * Math.sin(t), cy - r * Math.cos(t)]; };

function sectorPath(cx, cy, ri, ro, t1, t2) {
  const large = (t2 - t1) > 12 ? 1 : 0;
  const [x1o, y1o] = polar(cx, cy, ro, t1), [x2o, y2o] = polar(cx, cy, ro, t2);
  const [x2i, y2i] = polar(cx, cy, ri, t2), [x1i, y1i] = polar(cx, cy, ri, t1);
  return `M ${x1o} ${y1o} A ${ro} ${ro} 0 ${large} 1 ${x2o} ${y2o} L ${x2i} ${y2i} A ${ri} ${ri} 0 ${large} 0 ${x1i} ${y1i} Z`;
}
function segmentsFor(item) {
  const s = item.start / 60, e = item.end / 60;
  return (item.end <= item.start) ? [[s, 24], [0, item.end / 60]] : [[s, e]];
}

/* svg(viewBox 0 0 400 400)に1日分を描く。keyの予定を使う。 */
function paintClock(svg, key) {
  const items = itemsOf(key);
  const CX = 200, CY = 200, RO = 150, RI = 92;
  svg.innerHTML = "";
  svg.appendChild(el("circle", { cx: CX, cy: CY, r: RO, fill: "#EEF0FA" }));
  for (const it of items) {
    const c = CATS[it.cat].color;
    for (const [a, b] of segmentsFor(it)) {
      if (b - a <= 0.001) continue;
      svg.appendChild(el("path", { d: sectorPath(CX, CY, RI, RO, a, b), fill: c, stroke: "#fff", "stroke-width": 1.5 }));
    }
  }
  svg.appendChild(el("circle", { cx: CX, cy: CY, r: RI, fill: "#fff" }));
  for (let h = 0; h < 24; h++) {
    const big = h % 3 === 0;
    const [x1, y1] = polar(CX, CY, RO, h), [x2, y2] = polar(CX, CY, RO - (big ? 13 : 7), h);
    svg.appendChild(el("line", { x1, y1, x2, y2, stroke: "#C9CCE0", "stroke-width": big ? 2 : 1 }));
    if (big) {
      const [lx, ly] = polar(CX, CY, RO - 26, h);
      const t = el("text", { x: lx, y: ly + 5, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: "#6A6F8C", "font-family": "Baloo 2" });
      t.textContent = h; svg.appendChild(t);
    }
  }
  const [sx, sy] = polar(CX, CY, RO + 20, 12); const sun = el("text", { x: sx, y: sy + 8, "text-anchor": "middle", "font-size": 22 }); sun.textContent = "☀️"; svg.appendChild(sun);
  const [mx, my] = polar(CX, CY, RO + 20, 0);  const moon = el("text", { x: mx, y: my + 8, "text-anchor": "middle", "font-size": 20 }); moon.textContent = "🌙"; svg.appendChild(moon);
  const sleepH = sleepMinOf(key) / 60;
  const face = el("text", { x: CX, y: CY - 8, "text-anchor": "middle", "font-size": 40 }); face.textContent = sleepH >= state.goal ? "😊" : "😴"; svg.appendChild(face);
  const num = el("text", { x: CX, y: CY + 30, "text-anchor": "middle", "font-size": 26, "font-weight": 800, fill: "#3D4B91", "font-family": "Baloo 2" }); num.textContent = `${sleepH.toFixed(1)}h`; svg.appendChild(num);
  const cap = el("text", { x: CX, y: CY + 50, "text-anchor": "middle", "font-size": 12, fill: "#6A6F8C" }); cap.textContent = "すいみん"; svg.appendChild(cap);
}

/* =========================================================
   UI 描画
   ========================================================= */
function renderTabs() {
  const box = document.getElementById("days");
  box.innerHTML = "";
  for (const [key, label] of DAYS) {
    const sh = sleepMinOf(key) / 60;
    const low = sh < state.goal;
    const warn = dayHasOverlap(key) ? " ⚠" : "";
    const b = document.createElement("button");
    b.className = "day " + key + (key === current ? " active" : "");
    b.innerHTML = `<span class="d">${label}</span><span class="sh ${low ? "low" : ""}">${sh.toFixed(1)}h${warn}</span>`;
    b.onclick = () => { current = key; render(); };
    box.appendChild(b);
  }
}

function drawStatus() {
  const box = document.getElementById("status");
  const sleepH = sleepMinOf(current) / 60;
  const diff = state.goal - sleepH;
  box.innerHTML = (diff <= 0.001)
    ? `<span class="pill ok">🌙 ねる時間バッチリ！（${sleepH.toFixed(1)}時間）</span>`
    : `<span class="pill low">あと ${diff.toFixed(1)}時間 ねたい（いまは ${sleepH.toFixed(1)}時間）</span>`;
}

const esc = s => s.replace(/[<>&]/g, m => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[m]));

function drawList() {
  const ul = document.getElementById("list");
  const items = itemsOf(current);
  const over = overlapIndices(items);
  document.getElementById("overlapwarn").hidden = over.size === 0;
  ul.innerHTML = "";
  if (!items.length) { ul.innerHTML = `<div class="empty">まだ よていが ありません</div>`; return; }
  const sorted = items.map((it, i) => ({ it, i })).sort((a, b) => a.it.start - b.it.start);
  for (const { it, i } of sorted) {
    const c = CATS[it.cat];
    const li = document.createElement("li");
    if (over.has(i)) li.classList.add("overlap");
    li.innerHTML =
      `<span class="dot" style="background:${c.color}"></span>`
      + `<span class="t">${fmt(it.start)}–${fmtEnd(it.end)}</span>`
      + `<span class="lab">${c.emoji} ${c.name}${it.label ? ` <small>（${esc(it.label)}）</small>` : ""}${over.has(i) ? ` <em class="ovtag">かさなり</em>` : ""}</span>`
      + `<button class="del noprint" title="けす">×</button>`;
    li.querySelector(".del").onclick = () => { items.splice(i, 1); save(); render(); };
    ul.appendChild(li);
  }
}

function drawTotals() {
  const box = document.getElementById("totals");
  const items = itemsOf(current);
  box.innerHTML = "";
  const sums = {}; let total = 0;
  for (const it of items) { const d = dur(it.start, it.end); sums[it.cat] = (sums[it.cat] || 0) + d; total += d; }
  for (const [k, c] of Object.entries(CATS)) {
    if (!sums[k]) continue;
    const chip = document.createElement("span");
    chip.className = "chip"; chip.style.background = c.color;
    chip.textContent = `${c.emoji} ${(sums[k] / 60).toFixed(1)}h`;
    box.appendChild(chip);
  }
  const remain = (1440 - total) / 60;
  const r = document.createElement("span");
  r.className = "remain" + (remain < 0 ? " over" : "");
  r.textContent = remain < 0 ? `⚠ ${Math.abs(remain).toFixed(1)}h オーバー` : `あき ${remain.toFixed(1)}h`;
  box.appendChild(r);
}

function render() {
  const label = labelOf(current);
  document.getElementById("daytitle").textContent = `${label}よう日`;
  document.getElementById("listtitle").textContent = `${label}よう日 の よてい`;
  renderTabs();
  paintClock(document.getElementById("clock"), current);
  drawStatus();
  drawList();
  drawTotals();
}

/* =========================================================
   入力・コピー
   ========================================================= */
function fillTimeSelects() {
  const s = document.getElementById("start"), e = document.getElementById("end");
  for (let m = 0; m < 1440; m += 15) s.add(new Option(fmt(m), m));
  for (let m = 15; m <= 1440; m += 15) e.add(new Option(fmtEnd(m), m));
  s.value = 930; e.value = 1020;
}
function buildCats() {
  const box = document.getElementById("cats");
  for (const [key, c] of Object.entries(CATS)) {
    const b = document.createElement("button");
    b.className = "cat" + (key === selectedCat ? " sel" : "");
    b.style.setProperty("--pickcolor", c.color);
    b.innerHTML = `<span class="e">${c.emoji}</span>${c.name}`;
    b.onclick = () => {
      selectedCat = key;
      document.querySelectorAll(".cat").forEach(x => x.classList.remove("sel"));
      b.classList.add("sel");
    };
    box.appendChild(b);
  }
}
function addItem() {
  const start = +document.getElementById("start").value;
  const end = +document.getElementById("end").value;
  if (dur(start, end) === 0) return;
  itemsOf(current).push({ cat: selectedCat, label: document.getElementById("label").value.trim(), start, end });
  document.getElementById("label").value = "";
  save(); render();
}
function copyTo(scope) {
  let targets = scope === "weekday" ? WEEKDAYS : scope === "weekend" ? WEEKEND : DAYS.map(d => d[0]);
  targets = targets.filter(t => t !== current);
  if (!targets.length) return;
  const nm = { weekday: "平日", weekend: "週末", all: "ぜんぶの曜日" }[scope];
  if (!confirm(`いまの曜日の予定を ${nm} にコピーします。上書きされますが よいですか？`)) return;
  for (const t of targets) state.days[t] = itemsOf(current).map(o => ({ ...o }));
  save(); render();
}

/* =========================================================
   週まとめ印刷
   ========================================================= */
function buildWeekSheet() {
  const grid = document.getElementById("weekgrid");
  grid.innerHTML = "";
  for (const [key, label] of DAYS) {
    const card = document.createElement("div");
    card.className = "wcard";
    const sh = (sleepMinOf(key) / 60).toFixed(1);
    const svg = el("svg", { viewBox: "0 0 400 400", class: "wclock" });
    paintClock(svg, key);
    card.innerHTML = `<div class="wname">${label}よう日　<span class="wsleep">😴 ${sh}h</span></div>`;
    card.appendChild(svg);
    const list = document.createElement("div");
    list.className = "wlist";
    list.innerHTML = itemsOf(key).slice().sort((a, b) => a.start - b.start)
      .map(it => `${fmt(it.start)}–${fmtEnd(it.end)} ${CATS[it.cat].emoji}${it.label ? esc(it.label) : CATS[it.cat].name}`)
      .join("<br>");
    card.appendChild(list);
    grid.appendChild(card);
  }
}
function printWeek() {
  buildWeekSheet();
  document.body.classList.add("print-week");
  const done = () => { document.body.classList.remove("print-week"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  setTimeout(() => window.print(), 60);
}

/* =========================================================
   同期・バックアップ
   ========================================================= */
function setSyncStatus(s) {
  const dot = document.getElementById("syncdot");
  const txt = document.getElementById("syncstatus");
  const hint = document.getElementById("synchint");
  dot.className = "syncdot";
  hint.textContent = "";
  if (s.state === "unconfigured") {
    txt.textContent = "ローカル保存のみ（同期は未設定）";
    hint.textContent = "端末間で同期するには js/config.js に Firebase 設定を貼ってください（README参照）。";
  } else if (s.state === "connecting") { dot.classList.add("wait"); txt.textContent = `接続中…（${s.code}）`; }
  else if (s.state === "connected")    { dot.classList.add("ok");   txt.textContent = `同期中：${s.code}`; }
  else if (s.state === "error")        { dot.classList.add("err");  txt.textContent = "同期エラー"; hint.textContent = s.message || ""; }
  else                                 { txt.textContent = "ローカル保存のみ"; }
}
function onRemote(data) {
  applyingRemote = true;
  applyState(data);
  const g = document.getElementById("goal");
  g.value = state.goal;
  document.getElementById("goalval").textContent = state.goal.toFixed(1) + "時間";
  render();
  applyingRemote = false;
}
function connectCloud(codeInput) {
  const code = (codeInput ?? document.getElementById("famcode").value).trim();
  if (!code) return;
  localStorage.setItem(CODE_KEY, code);
  document.getElementById("famcode").value = code;
  Cloud.connect(code, { onRemote, onStatus: setSyncStatus, seed: () => state });
}
function disconnectCloud() {
  localStorage.removeItem(CODE_KEY);
  Cloud.disconnect();
}
function randomCode() {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = ""; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)];
  return "fam-" + s;
}
function exportData() {
  const blob = new Blob([JSON.stringify({ goal: state.goal, days: state.days }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ichinichi-schedule.json";
  a.click();
  URL.revokeObjectURL(a.href);
}
function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      applyState(JSON.parse(reader.result));
      const g = document.getElementById("goal");
      g.value = state.goal;
      document.getElementById("goalval").textContent = state.goal.toFixed(1) + "時間";
      save(); render();
      alert("読み込みました。");
    } catch (e) { alert("ファイルを読み込めませんでした。"); }
  };
  reader.readAsText(file);
}

/* =========================================================
   初期化
   ========================================================= */
function init() {
  fillTimeSelects();
  buildCats();

  document.getElementById("add").onclick = addItem;
  document.getElementById("print").onclick = () => window.print();
  document.getElementById("printweek").onclick = printWeek;
  document.getElementById("resetday").onclick = () => {
    if (confirm(`${labelOf(current)}よう日 の予定を ぜんぶ けしても いいですか？`)) { state.days[current] = []; save(); render(); }
  };
  document.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => copyTo(b.dataset.copy));

  const g = document.getElementById("goal");
  g.value = state.goal;
  document.getElementById("goalval").textContent = state.goal.toFixed(1) + "時間";
  g.oninput = () => {
    state.goal = +g.value;
    document.getElementById("goalval").textContent = state.goal.toFixed(1) + "時間";
    save(); render();
  };

  // 同期 UI
  document.getElementById("connect").onclick = () => connectCloud();
  document.getElementById("disconnect").onclick = disconnectCloud;
  document.getElementById("makecode").onclick = () => { document.getElementById("famcode").value = randomCode(); };
  document.getElementById("export").onclick = exportData;
  document.getElementById("importfile").onchange = (e) => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ""; };

  // 同期の初期状態
  const savedCode = localStorage.getItem(CODE_KEY);
  if (window.Cloud && Cloud.configured()) {
    if (savedCode) { document.getElementById("famcode").value = savedCode; connectCloud(savedCode); }
    else setSyncStatus({ state: "local" });
  } else {
    setSyncStatus({ state: "unconfigured" });
  }

  render();
}

load();
init();
