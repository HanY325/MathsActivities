/* Connect 4 and Tic-Tac-Toe: answer a question to place a piece, four in a row wins.
   students: Students v Teacher take turns. Pick a column or square, then answer to win it.
   teams:    Red v Yellow. Both teams get a matched question each round, then place if right. */
"use strict";
const C4 = BOARD === "connect4";
const ROWS = C4 ? 6 : 5, COLS = C4 ? 7 : 5, WIN = 4;
const PER_CAT = DUO ? 1 : 2;            // questions in a row from one category before moving on
const CATEGORY_COLOURS = ["#2f5dba", "#3a7d44", "#c95a12", "#12808a", "#8a3fa8", "#a0306e"];
let BANK = questionsFor(QUESTIONS, BOARD, MODE);

/* ---------- Build the page ---------- */
const mark5 = (t) => '<svg aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke-linecap="round">' + (t === 1
  ? '<path d="M20 20 80 80M80 20 20 80" stroke="var(--markr)" stroke-width="13"/>'
  : '<circle cx="50" cy="50" r="31" stroke="var(--ringo)" stroke-width="17"/><circle cx="50" cy="50" r="31" stroke="var(--yel)" stroke-width="13"/>') + "</svg>";
const piece = C4 ? disc : mark5;
const LOAD = "load" in document.body.dataset
  ? `<div class="own"><span>Your own questions</span><button type="button" class="btn" id="loadbtn">Load a CSV file</button><input type="file" id="loadfile" accept=".csv,.tsv,.txt,text/csv" hidden></div>` : "";
const board0 = C4
  ? `<div class="arrows">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" aria-label="Column ${n}"><svg aria-hidden="true" viewBox="0 0 14 12"><path d="M0 0H14L7 12Z" fill="currentColor"/></svg>${n}</button>`).join("")}</div>
     <div class="c4" id="board" role="img"></div>`
  : `<div class="t5" id="board">${'<button type="button"></button>'.repeat(25)}</div>`;
const PUTS = C4 ? "drops a disc" : "claims a square", ENDS = "Four in a row wins: across, down or diagonally.";
buildPage({
  cards: [0, 1].map((i) => ({ picture: piece(i + 1), counts: "correct", extra: `<div class="pips" id="p${i}" aria-hidden="true"></div>` })),
  board: board0,
  topRight: '<button type="button" class="btn go" id="nextbtn"></button>',
  bottomLeft: `<button type="button" class="btn" id="undobtn">${icon("M8 4 3 9 8 14M3 9H14A6 6 0 0 1 14 21H9")}Undo</button>`,
  help: DUO
    ? ["Press <b>Questions</b>. Each team gets a question of the same kind.", "Work it out, then pick an answer for each team and press <b>Reveal answers</b>.", `Each team that is right ${PUTS}.`, ENDS]
    : [`Students go first. Pick a ${C4 ? "column" : "square"}, then answer the question.`, `If you’re right, ${C4 ? "your disc drops there" : "the square is yours"}. If not, you miss that turn.`, "Then it’s the other team’s turn.", ENDS],
  settings: (DUO ? slider("time0", "Thinking time", 60, 0) + "<p>Answers unlock when the time is up.</p>"
    : slider("time0", "Students’ timer", 60, 0) + slider("time1", "Teacher’s timer", 60, 0) + "<p>How long each side has to answer.</p>") + LOAD,
  dialog: { corner: '<span id="rno"></span><span id="left"></span>', above: CLOCK, left: '<button type="button" class="btn" id="skip">Skip</button>' },
});
document.body.insertAdjacentHTML("beforeend", `<div id="review" class="layer" role="dialog" aria-modal="true" aria-labelledby="won"><div class="frameq">
  <div class="ends"><section class="result"><h2 id="won" tabindex="-1"></h2><div id="last"></div><div class="totals">${[0, 1].map((i) => `<div class="${TINT[i]}"><span>${TEAMS[i].replace(" Team", "")}</span><b></b></div>`).join("")}</div></section>
  <section class="missed"><div><h3></h3><button type="button" class="x" id="rclose" aria-label="Back to the board" title="Back to the board">${CROSS}</button></div><ul tabindex="0"></ul></section></div>
  <div class="foot"><div>${TOPICS}</div><div></div><div><button type="button" class="btn" id="redo">Start with these questions</button><button type="button" class="btn go" id="rnew">${PLAY}New Game</button></div></div>
</div></div>`);
const cells = C4 ? all(".arrows button") : all("#board button");
cells.forEach((b, i) => (b.onclick = () => (C4 ? press(i) : press(i % 5, Math.floor(i / 5)))));

/* ---------- Game state ----------
   board[row][col]: 0 empty, 1 first team, 2 second team (row 0 is the top)
   phase: idle    waiting for a column or square (students) or for "Questions" (teams)
          think   teams only: questions showing, answers locked until the time is up
          answer  waiting for an answer      reveal  marked, waiting for the button
          place   teams only: a team that was right is placing      over    finished   */
let board, phase, team, round, nextFirst, queue, hist, score, pool, catOrder, catNext, slotCat, curCat, curItem;
let target, picks = [], stopClock = () => {}, turnNo = 0;
let asked, showing = [], starters, starter, winner, ending;      // asked: every question answered so far, for the dots and the review

function newGame(first = []) {             // first: questions to ask before any others
  stopClock(); clearTimeout(ending);
  all(".layer").forEach((x) => x.classList.remove("on"));
  board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  team = round = nextFirst = 1;
  phase = "idle";
  queue = []; hist = []; asked = []; starters = [...first]; winner = 0;
  score = [{ ok: 0, n: 0 }, { ok: 0, n: 0 }];
  pool = shuffle([...BANK]); catOrder = []; catNext = 0; curItem = null;
  render();
}

/* ---------- Choosing questions: work round the categories in a random order ---------- */
function fromCat(cat) {
  if (!pool.some((x) => x.t === cat)) pool.push(...shuffle(BANK.filter((x) => x.t === cat)));
  curCat = cat;
  curItem = pool.splice(pool.findIndex((x) => x.t === cat), 1)[0];
  return curItem;
}
function nextQuestion() {
  if (!catOrder.length) catOrder = shuffle([...new Set(BANK.map((x) => x.t))]);
  slotCat = catOrder[Math.floor(catNext++ / PER_CAT) % catOrder.length];
  starter = starters.length > 0;
  if (starter) {
    curItem = starters.shift();
    pool = pool.filter((x) => x !== curItem);
    slotCat = curCat = curItem.t;
    return curItem;
  }
  return fromCat(slotCat);
}
function skipQuestion() {               // a different category, and the skipped question goes to the back
  if (curItem) pool.push(curItem);
  starter = false;
  let others = catOrder.filter((c) => c !== slotCat && c !== curCat);
  if (!others.length) others = catOrder.filter((c) => c !== curCat);
  return fromCat(others.length ? others[Math.floor(Math.random() * others.length)] : curCat);
}

/* ---------- Drawing the front page ---------- */
function render(winning, fresh) {
  const placing = DUO ? phase === "place" : phase === "idle";
  const t = DUO ? queue[0] : team;
  document.body.classList.toggle("won", !!winning);
  const won = (r, c) => !!winning && winning.some(([a, b]) => a === r && b === c);
  if (C4) {
    cells.forEach((b, c) => (b.disabled = !placing || !!board[0][c]));
    let html = "", words = [];
    board.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return;
      const isNew = fresh && fresh[0] === r && fresh[1] === c;
      html += `<div class="disc${won(r, c) ? " w" : ""}${isNew ? " drop" : ""}" style="--n:${r};left:${c * 100 / 7}%;top:${r * 100 / 6}%">${piece(v)}</div>`;
      words.push(`column ${c + 1} row ${6 - r} ${TEAMS[v - 1]}`);
    }));
    let holes = "", rims = "";
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) { holes += `<circle cx="${c + .5}" cy="${r + .5}" r=".44" fill="#000"/>`; rims += `<circle cx="${c + .5}" cy="${r + .5}" r=".45"/>`; }
    $("board").innerHTML = html + `<svg class="frame" viewBox="0 0 7 6" preserveAspectRatio="none" aria-hidden="true"><defs><mask id="m"><rect width="7" height="6" fill="#fff"/>${holes}</mask></defs><rect width="7" height="6" fill="var(--blue)" mask="url(#m)"/><g fill="none" stroke="var(--deep)" stroke-width=".05">${rims}</g></svg>`;
    $("board").setAttribute("aria-label", "Board: " + (words.join(", ") || "empty"));
  } else {
    cells.forEach((b, i) => {
      const r = Math.floor(i / 5), c = i % 5, v = board[r][c];
      b.innerHTML = v ? piece(v) : `<span aria-hidden="true">${"ABCDE"[c]}${r + 1}</span>`;
      b.disabled = !placing || !!v;
      b.className = (won(r, c) ? "w" : "") + (fresh && fresh[0] === r && fresh[1] === c ? " pop" : "");
      b.setAttribute("aria-label", "ABCDE"[c] + (r + 1) + (v ? ", " + TEAMS[v - 1] : ", empty"));
    });
    $("board").className = "t5" + (DUO && phase === "place" ? " " + TINT[t - 1] : "");
  }
  score.forEach((s, i) => {
    $("s" + i).innerHTML = `${s.ok}<small>/${s.n}</small>`;
    $("p" + i).innerHTML = asked.filter((x) => x.team === i).slice(-20).map((x) => `<i${x.ok ? "" : ' class="no"'}></i>`).join("");
  });
  $("undobtn").disabled = !hist.length;
  $("nextbtn").innerHTML = PLAY + (phase === "over" ? "Review" : "Questions");
  $("nextbtn").hidden = !DUO && phase !== "over";
  $("nextbtn").disabled = phase !== "idle" && phase !== "over";
  if (phase === "over") return;
  if (!DUO) say(poss(TEAMS[team - 1]) + (C4 ? " turn: pick a column" : " turn: pick a square"), team);
  else if (phase === "place") say(TEAMS[t - 1] + (C4 ? ": pick a column" : t === 1 ? ": place your X" : ": place your O"), t);
  else say(round === 1 && !hist.length ? "Press Questions to begin" : `Round ${round}: press Questions`);
}

/* ---------- Placing a piece ---------- */
function press(c, r) {
  if (C4) { r = 5; while (r >= 0 && board[r][c]) r--; }
  if (r < 0 || board[r][c]) return;
  if (DUO) { if (phase === "place") put(r, c, queue[0]); }
  else if (phase === "idle") { target = [r, c]; ask(nextQuestion()); }
}
function put(r, c, t) {
  board[r][c] = t;
  hist.push({ t, r, c, ok: true, rd: round });
  if (DUO) queue.shift();
  const line = findWin(r, c, t);
  if (line || board.every((row) => row.every(Boolean))) {
    phase = "over";
    winner = line ? t : 0;
    render(line, [r, c]);
    ending = setTimeout(review, 2600);         // time to see the winning line first
    if (line) say(teamWins(t), t); else say("It’s a draw!");
    return;
  }
  if (DUO) {
    if (!queue.length) { round++; phase = "idle"; }
  } else { team = other(t); phase = "idle"; }
  render(null, [r, c]);
}
function findWin(row, col, t) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [[row, col]];
    for (const s of [1, -1]) {
      let r = row + dr * s, c = col + dc * s;
      while (board[r] && board[r][c] === t) { line.push([r, c]); r += dr * s; c += dc * s; }
    }
    if (line.length >= WIN) return line;
  }
  return null;
}
function undo() {
  if ($("modal").classList.contains("on") || !hist.length) return;
  clearTimeout(ending);
  const last = hist.pop();
  if (last.r != null) board[last.r][last.c] = 0;
  if (DUO) {                                   // that team places it again
    queue = [last.t, ...queue];
    round = last.rd;
    phase = "place";
  } else {                                     // that question no longer counts, and the turn is played again
    score[last.t - 1].n--;
    if (last.ok) score[last.t - 1].ok--;
    asked.pop();
    team = last.t;
    catNext = Math.max(0, catNext - 1);
    phase = "idle";
  }
  render();
}

/* ---------- Asking ---------- */
function startRound() { if (phase === "idle") ask(nextQuestion()); }
function ask(item) {
  const turn = ++turnNo;
  const qs = DUO ? (Math.random() < .5 ? [item.A, item.B] : [item.B, item.A]) : [item];
  picks = qs.map(() => null);
  showing = qs.map((q) => ({ q, options: shuffle([q.a, ...q.w.slice(0, 3)]) }));
  phase = DUO ? "think" : "answer";
  $("rno").textContent = DUO ? "Round " + round : "";
  $("cat").innerHTML = tidy(item.t);
  $("panels").className = "loading" + (DUO ? " wait" : "");
  $("panels").innerHTML = qs.map((q, i) => {
    const t = DUO ? i : team - 1;
    return `<section class="q ${TINT[t]}"><div class="ph"><span>${TEAMS[t]}</span><span class="res" role="status"></span><span class="sc">${score[t].ok}/${score[t].n}</span></div>
      <div class="qt${diagramFor(q.q) ? " pic" : ""}"><div>${tidy(q.q)}</div>${diagramFor(q.q)}</div><div class="opts">${showing[i].options.map((v, k) =>
        `<button type="button"${v === q.a ? " data-ok" : ""}><span class="lt2">${"ABCD"[k]}</span><span class="ov"><div>${diagramFor(v) || tidy(v)}</div></span></button>`).join("")}</div></section>`;
  }).join("");
  all(".q").forEach((p, i) => all(".opts button", p).forEach((b) => (b.onclick = () => choose(i, b))));
  $("msg").textContent = DUO ? "Work it out: answers unlock when the time is up." : "";
  $("go").innerHTML = PLAY + "Answer now";
  $("go").disabled = false;
  $("go").hidden = !DUO;
  $("skip").style.visibility = "";
  $("clock").hidden = true;
  $("left").textContent = "";
  $("modal").classList.add("on");

  let started = false;
  draw($("modal"), () => {
    if (turn !== turnNo) return;
    fit();
    $("panels").classList.remove("loading");
    if (!started) { started = true; startClock(+$("time" + (DUO ? 0 : team - 1)).value); }
  });
}

/* Questions with a diagram: beside the words or below them, whichever lets both be bigger */
function fitPictures(box, rem) {
  const pics = all(".qt.pic").map((el) => {
    const css = getComputedStyle(el), svg = el.querySelector("svg.diagram"), [, , vw, vh] = svg.getAttribute("viewBox").split(" ").map(Number);
    return { el, svg, vw, vh, words: el.firstElementChild, W: el.clientWidth - 2 * parseFloat(css.paddingLeft), H: el.clientHeight - 2 * parseFloat(css.paddingTop) };
  });
  pics.forEach((p) => { p.svg.style.display = "none"; p.words.style.maxWidth = ""; });    // out of the way while the words are measured
  const gap = 1.4 * rem, unit = 19 / rem;       // unit: how many rem tall the diagram's labels are at full size
  let win = null;
  for (let f = 4.4; f >= 1.8; f -= .2) {
    box.style.setProperty("--qf", f * rem + "px");
    const plans = pics.map((p) => {
      let best = { score: -1 };
      for (const row of [true, false]) {
        for (const share of row ? [.4, .5, .6] : [1]) {
          const w = row ? p.W * share - gap : p.W;
          p.words.style.width = (row ? p.W * (1 - share) : p.W) + "px";
          const r = p.words.getBoundingClientRect(), wide = all("mjx-container > svg", p.words).some((m) => m.getBoundingClientRect().width > r.width + 1);
          const h = row ? p.H : p.H - r.height - gap * .5;
          if (wide || r.height > p.H || h <= 0) continue;
          const k = Math.min(w / p.vw, h / p.vh, 3.7 / unit);
          const score = Math.min(k * unit / 2.7, f / 3.5) + .1 * Math.min(k * unit / 2.7, 1.3) + .05 * f / 3.5;
          if (score > best.score) best = { score, row, k, width: p.words.style.width };
        }
      }
      return best;
    });
    const score = Math.min(...plans.map((x) => x.score));
    if (!win || score > win.score) win = { score, f, plans };
  }
  box.style.setProperty("--qf", win.f * rem + "px");
  pics.forEach((p, i) => {
    const x = win.plans[i];
    p.el.classList.toggle("down", !x.row);
    p.words.style.width = x.row ? "auto" : "";
    p.words.style.maxWidth = x.row ? x.width : "";
    p.svg.style.display = "";
    p.svg.style.width = p.vw * x.k + "px";
    p.svg.style.height = p.vh * x.k + "px";
  });
  return win.f;
}

/* Biggest text that fits: answers two by two, or one per row when that lets them be bigger */
function fit() {
  const box = $("panels"), rem = remSize();
  $("cat").className = $("cat").textContent.length > 38 ? "long" : "";
  box.style.setProperty("--qf", 1.4 * rem + "px");      // forget the last question's size, so the same question always looks the same
  const panels = all(".q"), qts = all(".qt"), ovs = all(".ov");
  const wordy = Math.max(...panels.map((p) => p.querySelector(".qt").textContent.trim().length)) > 45;
  const pictures = !!box.querySelector(".qt.pic");
  let room = pictures ? .46 : wordy ? .62 : .76;   // share of the panel the answers may take: more when the question is short
  const tall = () => panels.some((p) => p.querySelector(".opts").offsetHeight > (p.clientHeight - 5.4 * rem) * room);
  const size = (name, most, least, bad) => biggest((f) => box.style.setProperty(name, f * rem + "px"), most, least, bad);
  const answers = () => size("--af", 4.6, 1.4, () => tall() || ovs.some(over));
  const layout = () => {
    box.classList.remove("rows");
    const grid = answers();
    box.classList.add("rows");
    const rows = answers();
    if (rows >= grid + .4) return rows;
    box.classList.remove("rows");
    return answers();
  };
  let got = layout();
  for (const more of pictures ? [.56] : wordy ? [.74] : []) {      // small answers: take some space from the question
    if (got >= (pictures ? 2.8 : 3.2)) break;
    room = more;
    got = layout();
  }
  const most = pictures ? fitPictures(box, rem) : wordy ? 4.6 : DUO ? 5.4 : 7;
  const plain = qts.filter((el) => !el.classList.contains("pic"));
  if (plain.length) size("--qf", most, 1.4, () => plain.some(over));
}
watch($("panels"), () => { if ($("modal").classList.contains("on") && !$("panels").classList.contains("loading")) fit(); });

function startClock(seconds) {
  stopClock();
  if (!seconds) return;
  $("clock").hidden = false;
  fit();
  stopClock = countdown(seconds, (s) => ($("left").textContent = s + " s"), () => { if (DUO) unlock(); else mark(null); });
}

/* ---------- Answering ---------- */
function unlock() {                            // teams: thinking time is over
  if (phase !== "think") return;
  stopClock();
  phase = "answer";
  $("panels").classList.remove("wait");
  $("left").textContent = "";
  $("msg").textContent = "Pick an answer for each team, then reveal.";
  $("go").textContent = "Reveal answers";
  $("go").disabled = true;
}
function choose(i, b) {
  if (phase !== "answer") return;
  if (!DUO) { mark(b); return; }
  all(".sel", b.parentNode).forEach((x) => { x.classList.remove("sel"); x.removeAttribute("aria-pressed"); });
  b.classList.add("sel");
  b.setAttribute("aria-pressed", "true");
  picks[i] = b;
  $("go").disabled = !picks.every(Boolean);
}
function colour(panel, picked) {
  all(".opts button", panel).forEach((b) => {
    b.disabled = true;
    b.classList.remove("sel");
    // The tick or cross goes beside the letter, never beside the answer, so the text keeps the room it was sized for
    const sign = (look, label, pic) => { b.classList.add(look); b.firstElementChild.insertAdjacentHTML("beforeend", `<span class="tick" role="img" aria-label="${label}">${pic}</span>`); };
    if ("ok" in b.dataset) sign("good", "Correct answer", TICK); else if (b === picked) sign("bad", "Wrong answer", CROSS);
  });
  $("panels").classList.add("shown");
}
function keep(i, team, b) {                    // for the review: what was asked, and what was picked (nothing if time ran out)
  const { q, options } = showing[i];
  asked.push({ team, q, item: curItem, ok: !!b && "ok" in b.dataset, picked: b ? options[[...b.parentNode.children].indexOf(b)] : null });
}
function mark(b) {                             // students v teacher: one answer, marked straight away
  if (phase !== "answer") return;
  stopClock();
  phase = "reveal";
  const ok = !!b && "ok" in b.dataset, s = score[team - 1], panel = document.querySelector(".q");
  s.n++; if (ok) s.ok++;
  keep(0, team - 1, b);
  picks = [ok];
  colour(panel, b);
  panel.querySelector(".res").textContent = ok ? "Correct" : b ? "Wrong" : "Time’s up";
  panel.querySelector(".sc").textContent = s.ok + "/" + s.n;
  const pass = "Turn passes to " + (team === 1 ? "the Teacher" : "the Students") + ".";
  $("msg").textContent = ok ? (C4 ? "Correct! The disc drops." : `Correct! ${team === 1 ? "X" : "O"} goes in that square.`) : (b ? "Not quite. " : "Time’s up! ") + pass;
  $("go").innerHTML = PLAY + "Continue";
  ready();
}
function reveal() {                            // teams: mark both at once
  phase = "reveal";
  const ok = picks.map((b) => "ok" in b.dataset);
  all(".q").forEach((panel, i) => {
    score[i].n++; if (ok[i]) score[i].ok++;
    keep(i, i, picks[i]);
    colour(panel, picks[i]);
    panel.querySelector(".res").textContent = ok[i] ? "Correct" : "Wrong";
    panel.querySelector(".sc").textContent = score[i].ok + "/" + score[i].n;
  });
  // When both are right, the teams take turns to place first
  const first = nextFirst;
  if (ok[0] && ok[1]) nextFirst = other(first);
  queue = [first, other(first)].filter((t) => ok[t - 1]);
  const what = C4 ? " drops a disc." : queue[0] === 1 ? " places an X." : " places an O.";
  $("msg").textContent = queue.length === 2 ? "Both correct: " + TEAMS[first - 1] + " places first this round."
    : queue.length ? TEAMS[queue[0] - 1] + what : "Nobody was right: nothing placed this round.";
  $("go").innerHTML = PLAY + (queue.length ? "Place" : "Next round");
  ready();
}
function ready() {
  $("go").hidden = false;
  $("go").disabled = false;
  $("skip").style.visibility = "hidden";
  $("go").focus({ preventScroll: true });
}
function carryOn() {
  $("modal").classList.remove("on");
  if (DUO) {
    if (queue.length) phase = "place"; else { round++; phase = "idle"; }
    render();
  } else if (picks[0]) put(...target, team);
  else {
    hist.push({ t: team, r: null, ok: false });
    team = other(team);
    phase = "idle";
    render();
  }
}
function closeQuestion() {                     // the X: put the question back as if it was never asked
  if (!$("modal").classList.contains("on")) return;
  if (phase === "reveal") { carryOn(); return; }
  stopClock();
  turnNo++;
  $("modal").classList.remove("on");
  if (curItem) { (starter ? starters : pool).unshift(curItem); curItem = null; }
  catNext = Math.max(0, catNext - 1);
  phase = "idle";
  render();
}

/* ---------- The end: who won, the final board, and every question that was answered wrongly ---------- */
function review() {
  const wrong = asked.filter((x) => !x.ok), box = $("review"), words = (v) => `<div>${diagramFor(v) || breakable(tidy(v))}</div>`;
  $("won").textContent = $("status").textContent;
  $("won").className = winner ? TINT[winner - 1] : "";
  const last = $("board").cloneNode(true);
  last.removeAttribute("id");
  last.inert = true;
  all(".drop, .pop", last).forEach((x) => x.classList.remove("drop", "pop"));
  $("last").replaceChildren(last);
  all(".totals b", box).forEach((x, i) => (x.textContent = score[i].ok + "/" + score[i].n));
  box.querySelector("h3").textContent = wrong.length ? "Worth going over" : "Every answer was right";
  box.querySelector("ul").innerHTML = wrong.map(({ team: t, q, picked }) => `<li><div class="ask"><span class="who ${TINT[t]}">${TEAMS[t]}</span><div class="fits"><div>${tidy(q.q)}</div></div></div>${diagramFor(q.q)}
    <div class="ans"><b>Picked</b><div class="fits">${picked === null ? "<div>No answer</div>" : words(picked)}</div></div><div class="ans right"><b>Answer</b><div class="fits">${words(q.a)}</div></div></li>`).join("");
  $("redo").hidden = !wrong.length;
  box.querySelector("ul").classList.add("loading");
  box.classList.add("on");
  box.querySelector("ul").scrollTop = 0;
  $("won").focus({ preventScroll: true });
  draw(box, () => { box.querySelector("ul").classList.remove("loading"); fitReview(); });
}
function fitReview() {
  const rem = remSize();
  all("#review .fits").forEach((el) => biggest((f) => (el.style.fontSize = f * rem + "px"), el.closest(".ans") ? 2.6 : 2.4, 1.2, () => over(el)));
}
watch($("review"), () => { if ($("review").classList.contains("on")) fitReview(); });
const closeReview = () => $("review").classList.remove("on");
$("rclose").onclick = closeReview;
$("rnew").onclick = () => newGame();
$("redo").onclick = () => newGame([...new Set(asked.filter((x) => !x.ok).map((x) => x.item))]);

$("go").onclick = () => { if (phase === "think") unlock(); else if (phase === "answer") reveal(); else if (phase === "reveal") carryOn(); };
$("skip").onclick = () => { if (phase === "think" || phase === "answer") { stopClock(); ask(skipQuestion()); } };
$("xbtn").onclick = closeQuestion;
$("undobtn").onclick = undo;
$("newbtn").onclick = () => newGame();
$("nextbtn").onclick = () => (phase === "over" ? review() : startRound());
addEventListener("keydown", (e) => { if (e.key === "Escape") { closeQuestion(); closeReview(); } });

/* ---------- Your own questions, from a spreadsheet saved as CSV ----------
   Columns: category, color, pair, question, correct, wrong1, wrong2, wrong3 (a header row is fine).
   color can be blank. pair is only for Red v Yellow: two rows in a category with the same pair number are
   shown together; blank means rows pair up in order. A first row "#title,My quiz" sets the title.
   Load it from Settings (Factorising Quadratics), or add ?q=file.csv to any game's address. */
function parseCSV(text) {
  text = text.replace(/^\ufeff/, "");
  const head = text.split(/\r?\n/, 1)[0], d = head.split("\t").length > head.split(",").length ? "\t" : ",";
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === d) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = ""; rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}
function loadQuestions(text) {
  const items = [], problems = [], colours = {};
  let newTitle = null, used = 0;
  parseCSV(text).forEach((r, i) => {
    if (r[0].startsWith("#")) { if (r[0].toLowerCase() === "#title" && r[1]) newTitle = r[1]; return; }
    if (r[0].toLowerCase() === "category") return;
    const [cat, colour, pair, q, ...opts] = r, four = opts.slice(0, 4), name = cat || "Questions";
    if (!q || four.length < 4 || four.some((o) => !o)) { problems.push(`Row ${i + 1} needs a question, an answer and 3 wrong answers`); return; }
    if (new Set(four).size < 4) { problems.push(`Row ${i + 1} has two answers the same`); return; }
    colours[name] = colours[name] || (/^#[0-9a-f]{6}$/i.test(colour) ? colour : CATEGORY_COLOURS[used++ % CATEGORY_COLOURS.length]);
    items.push({ c: colours[name], t: esc(name), pair, q: esc(q).replace(/\n/g, "<br>"), a: esc(four[0]), w: four.slice(1).map(esc) });
  });
  let bank = items;
  if (DUO) {
    bank = [];
    for (const t of new Set(items.map((x) => x.t))) {
      const mine = items.filter((x) => x.t === t), groups = {};
      mine.filter((x) => x.pair).forEach((x) => (groups[x.pair] = groups[x.pair] || []).push(x));
      const loose = mine.filter((x) => !x.pair);
      Object.values(groups).forEach((g) => { while (g.length > 1) bank.push({ c: g[0].c, t, A: g.shift(), B: g.shift() }); loose.push(...g); });
      while (loose.length > 1) bank.push({ c: loose[0].c, t, A: loose.shift(), B: loose.shift() });
      if (loose.length) problems.push(`one question in ${t} has no partner`);
    }
  }
  if (!bank.length) { say("No questions found" + (problems[0] ? ": " + problems[0] : "")); return; }
  BANK = bank;
  if (newTitle) { title = document.title = newTitle; showTitle(); }
  newGame();
  say(`Loaded ${bank.length} ${DUO ? "pair" : "question"}${bank.length === 1 ? "" : "s"}` + (problems.length ? ` (${problems.length} skipped: ${problems[0]})` : ""));
  if (problems.length) console.warn(problems.join("\n"));
}
if ($("loadbtn")) {
  $("loadbtn").onclick = () => $("loadfile").click();
  $("loadfile").onchange = (e) => { $("settings").close(); const f = e.target.files[0]; e.target.value = ""; if (f) f.text().then(loadQuestions); };
}

newGame();
{
  const src = new URLSearchParams(location.search).get("q");
  if (src) fetch(src, { cache: "no-store" }).then((r) => (r.ok ? r.text() : Promise.reject())).then(loadQuestions).catch(() => say("That questions file couldn’t be opened"));
}
