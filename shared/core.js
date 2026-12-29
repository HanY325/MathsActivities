/* What every game shares: drawing maths, the page's frame, sizing text, countdowns and full screen */
"use strict";
const { board: BOARD, mode: MODE } = document.body.dataset;
const DUO = MODE === "teams";
const TEAMS = DUO ? ["Red Team", "Yellow Team"] : ["Students", "Teacher"];
const TINT = ["r", "y"];
let title = QUESTIONS.title;

const $ = (id) => document.getElementById(id);
const all = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const other = (t) => 3 - t;                                            // teams are 1 and 2
const poss = (name) => name + (/s$/.test(name) ? "’" : "’s");
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/* ---------- Maths (MathJax draws anything written as \( ... \)) ---------- */
let mathsReady;
const maths = new Promise((ok) => (mathsReady = ok));
window.MathJax = {
  tex: { macros: { pounds: "\\text{£}" } },
  svg: { fontCache: "none" },
  options: { enableMenu: false },
  startup: { typeset: false, ready() { MathJax.startup.defaultReady(); MathJax.startup.promise.then(mathsReady); } },
};
{
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-svg.js";
  s.async = true;
  document.head.append(s);
}

const font = Promise.all(["500 1em Figtree", "700 1em Figtree"].map((f) => document.fonts.load(f))).catch(() => {});

/* Draws the maths in el, then runs show. Text is only ever measured after this, with the right font in place. */
function draw(el, show) {
  const slow = setTimeout(show, 4000);         // no internet for the maths: show the plain text rather than nothing
  Promise.all([maths, font]).then(() => { MathJax.typesetClear(); return MathJax.typesetPromise([el]); })
    .catch((e) => console.error(e)).then(() => { clearTimeout(slow); show(); });
}

/* ---------- Sizing text ---------- */
const remSize = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
/* Is el's text too big for it? Measured from what is drawn: MathJax also adds hidden text for screen readers,
   which would count in scrollWidth. */
function over(el) {
  const css = getComputedStyle(el), r = el.getBoundingClientRect(), d = el.firstElementChild, e = d.getBoundingClientRect();
  const left = r.left + parseFloat(css.paddingLeft) - 1, right = r.right - parseFloat(css.paddingRight) + 1;
  if (e.height > r.height - 2 * parseFloat(css.paddingTop) + 1 || e.left < left || e.right > right) return true;
  const drawn = all("mjx-container > svg, .nb", d);
  if (!drawn.length) return d.scrollWidth > d.clientWidth + 1;
  return drawn.some((m) => { const b = m.getBoundingClientRect(); return b.left < left || b.right > right; });
}
/* The biggest size (in rem, steps of .2) that isn't bad: halves the range each time, so about five tries */
function biggest(set, most, least, bad) {
  set(most);
  if (!bad()) return most;
  let lo = 0, hi = Math.round((most - least) * 5);
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); set(least + mid / 5); if (bad()) hi = mid - 1; else lo = mid; }
  set(least + lo / 5);
  return least + lo / 5;
}
/* Runs refit whenever el changes size for any reason: full screen, turning a tablet, a phone's address bar */
const watch = (el, refit) => new ResizeObserver(() => requestAnimationFrame(refit)).observe(el);

/* ---------- Countdown ----------
   Calls each(seconds left) as it runs, then done. Returns a function that stops it. */
function countdown(seconds, each, done, lateFrom = 5) {
  const end = Date.now() + seconds * 1000;
  const tick = () => {
    const left = Math.max(0, end - Date.now()), s = Math.ceil(left / 1000);
    $("bar").style.width = left / seconds / 10 + "%";
    $("clock").classList.toggle("late", s <= lateFrom);
    each(s);
    if (!left) { clearInterval(id); done(); }
  };
  const id = setInterval(tick, 100);
  tick();
  return () => clearInterval(id);
}

/* ---------- Pictures ---------- */
const icon = (d, extra = "") => `<svg class="i" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" ${extra}><path d="${d}"/></svg>`;
const PLAY = '<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3 21 12 6 21Z" fill="currentColor"/></svg>';
const TICK = icon("M4 13 10 19 20 6", 'stroke-width="3.4"'), CROSS = icon("M5 5 19 19M19 5 5 19", 'stroke-width="3.2"');
const GROW = icon("M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15"), SHRINK = icon("M9 4V9H4M20 9H15V4M15 20V15H20M4 15H9V20");
function disc(t) {
  const [fill, edge] = t === 1 ? ["var(--red)", "#8c1815"] : ["var(--yel)", "#a87c00"];
  return `<svg aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="${fill}"/><circle cx="50" cy="50" r="31" fill="none" stroke="${edge}" stroke-width="5"/></svg>`;
}

/* ---------- The page's frame: a card for each team either side of the board, a full-page dialog, and two small panels ---------- */
const HOME = location.protocol === "file:" ? "../index.html" : "../";
const TOPICS = `<a class="btn" href="${HOME}">${icon("M15 5 8 12 15 19", 'stroke-width="3"')}All topics</a>`;
const FULL = '<button type="button" class="btn sq full" aria-label="Full screen" title="Full screen"></button>';
const CLOCK = '<div id="clock"><div id="bar"></div></div>';
const slider = (id, label, max, value) => `<div class="timer"><label for="${id}">${label}</label><input id="${id}" type="range" min="0" max="${max}" value="${value}"><output for="${id}"></output></div>`;
const teamCard = (i, { picture, counts, extra = "" }) => `<section class="card ${TINT[i]} ${i ? "rc" : "lc"}"><h2>${TEAMS[i]}</h2><div class="in">${picture}<div class="score" id="s${i}"></div><div>${counts}</div>${extra}</div></section>`;
const opener = (id, name, face) => `<button type="button" class="btn sq" data-opens="${id}" aria-label="${name}" title="${name}">${face}</button>`;
const sheet = (id, name, body) => `<dialog id="${id}" class="sheet" aria-labelledby="${id}h"><form method="dialog"><h2 id="${id}h">${name}</h2>${body}<button class="btn go">Done</button></form></dialog>`;
function buildPage({ cards, board, dialog, help, settings, bottomLeft = "", topRight = "" }) {
  document.body.insertAdjacentHTML("afterbegin", `
<main id="game">
  <div class="lt">${TOPICS}</div>${teamCard(0, cards[0])}
  <div class="lb">${opener("help", "How to play", "<b>?</b>")}${opener("settings", "Settings", icon("M4 7H11M17 7H20M4 17H7M13 17H20M14 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", 'stroke-width="2.4"'))}${bottomLeft}</div>
  <div class="panel"><h1></h1><div id="status" role="status"></div>${board}</div>
  <div class="rt">${topRight}</div>${teamCard(1, cards[1])}
  <div class="rb"><button type="button" class="btn" id="newbtn">New Game</button>${FULL}</div>
</main>
<div id="modal" class="layer" role="dialog" aria-modal="true" aria-labelledby="cat"><div class="frameq">
  <div class="top"><div id="rnd">${dialog.corner}</div><h2 id="cat"></h2><button type="button" id="xbtn" class="x" aria-label="Close">${CROSS}</button></div>
  ${dialog.above || ""}<div id="panels"></div>
  <div class="foot"><div>${dialog.left}${FULL}</div><div id="msg" role="status"></div><div><button type="button" class="btn go" id="go"></button></div></div>
</div></div>
${sheet("help", "How to play", `<ol>${help.map((x) => `<li>${x}</li>`).join("")}</ol>`)}${sheet("settings", "Settings", settings)}`);
  all(".timer input").forEach((x) => { x.oninput = () => (x.nextElementSibling.textContent = +x.value ? x.value + " s" : "Off"); x.oninput(); });
  all("[data-opens]").forEach((b) => (b.onclick = () => $(b.dataset.opens).showModal()));
  all(".sheet").forEach((d) => (d.onclick = (e) => { if (e.target === d) d.close(); }));      // a click outside the panel
  fullScreen();
  showTitle();
}
function showTitle() {
  const h = document.querySelector(".panel h1");
  h.textContent = title;
  h.className = title.length > 32 ? "long" : title.length > 25 ? "mid" : "";
}
function say(text, t) {
  const s = $("status");
  s.textContent = text;
  s.className = (t ? TINT[t - 1] : "") + (text.length > 44 ? " small" : "");
  all(".card").forEach((c, i) => { c.classList.toggle("on", t === i + 1); c.classList.toggle("off", !!t && t !== i + 1); });
}
const teamWins = (t) => TEAMS[t - 1] + (TEAMS[t - 1].endsWith("s") ? " win!" : " wins!");

/* ---------- Full screen ---------- */
function fullScreen() {
  const root = document.documentElement, buttons = all(".full");
  const on = () => document.fullscreenElement || document.webkitFullscreenElement;
  const draw = () => buttons.forEach((b) => { b.innerHTML = on() ? SHRINK : GROW; b.title = on() ? "Leave full screen" : "Full screen"; b.setAttribute("aria-label", b.title); });
  buttons.forEach((b) => {
    b.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);      // iPhones can't do it
    b.onclick = () => { const r = on() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (root.requestFullscreen || root.webkitRequestFullscreen).call(root); if (r) r.catch(() => {}); };
  });
  ["fullscreenchange", "webkitfullscreenchange"].forEach((e) => document.addEventListener(e, draw));
  draw();
}
