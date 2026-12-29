/* Memory Pairs: twelve cards (or sixteen), all in matching pairs. Turn over two; if they match, the pair is yours.
   Cards that don't match stay up for as long as that team's slider in Settings says, then the turn passes. */
"use strict";
const BANK = pairsFor(QUESTIONS);
buildPage({
  cards: [0, 1].map((i) => ({ picture: disc(i + 1), counts: "pairs" })),
  board: `${CLOCK}<div class="mem idle" id="board"></div>`,
  topRight: '<button type="button" class="btn go" id="nextbtn"></button>',
  help: ["Press <b>Start</b>, then turn over two cards.", "If the question and answer match, your team keeps the pair.", "If not, remember where they are. They turn back over and it’s the other team’s turn.", "The team with the most pairs wins."],
  settings: `<fieldset class="count"><legend>Cards</legend><div><label><input type="radio" name="count" value="12" checked><span>12</span></label><label><input type="radio" name="count" value="16"><span>16</span></label></div></fieldset>
    <p id="locked" hidden>Start a new game to change the number of cards.</p>
    <label class="again"><span>Go again after a match</span><input type="checkbox" id="again"></label>
    ${[0, 1].map((i) => slider("look" + i, `${TEAMS[i]}: cards stay up`, 30, 10)).join("")}<p>How long two cards that don’t match stay up. If it’s off, press <b>Next team</b> when you’re ready.</p>`,
  dialog: { corner: "", left: TOPICS },
});

/* phase: idle   dealt, waiting for Start      play   turning cards over
          look   no match, cards still up      match  a pair was found      over   finished */
let phase, team, first = 1, cards, found, open, score, buttons, stopLook = () => {}, pause, deals = 0;
const dealt = new Map();                       // how often each pair has been dealt, so unused ones come first

/* One pair from each category, or as even a share as there can be. No two pairs may have cards worth the same:
   if two answers were both 12, or one card 0.5 and another 50%, a fair match would be marked wrong. */
function choosePairs(most) {
  const names = [...new Set(BANK.map((p) => p.t))];
  let best = [];
  for (let go = 0; go < 60 && best.length < most; go++) {
    const order = shuffle([...names]), got = [], used = new Set();
    for (let k = 0; got.length < most && k < names.length * most; k++) {
      const free = shuffle(BANK.filter((p) => p.t === order[k % order.length] && !p.keys.some((x) => used.has(x))));
      const p = free.sort((a, b) => (dealt.get(a) || 0) - (dealt.get(b) || 0))[0];
      if (p) { got.push(p); p.keys.forEach((x) => used.add(x)); }
    }
    if (got.length > best.length) best = got;
  }
  best.forEach((p) => dealt.set(p, (dealt.get(p) || 0) + 1));
  return best;
}

function newGame() {
  stopLook(); clearTimeout(pause);
  $("modal").classList.remove("on");
  team = first; first = other(first);          // the teams take turns to go first
  phase = "idle"; open = []; found = [];
  score = [0, 0];
  const deal = ++deals, pairs = choosePairs(+document.querySelector("[name=count]:checked").value / 2);
  cards = shuffle(pairs.flatMap((pair) => [{ pair, text: pair.q }, { pair, text: pair.a }]));
  const board = $("board");
  board.classList.toggle("wide", pairs.length < 7);
  board.classList.add("dealing");
  board.innerHTML = cards.map((c, i) => {
    const picture = c.text === c.pair.a ? diagramFor(c.text) : "", words = c.text.split(MATHS).some((s, k) => !(k % 2) && /\w/.test(s.replace(/<[^>]*>/g, "")));
    return `<button type="button" aria-label="Card ${i + 1}"><span class="flip"><div class="back" aria-hidden="true">${i + 1}</div><div class="face"${words ? " data-words=1" : ""}><div>${picture || breakable(tidy(c.text))}</div></div></span></button>`;
  }).join("");
  buttons = all("button", board);
  buttons.forEach((b, i) => (b.onclick = () => turnOver(i)));
  draw(board, () => { if (deal === deals) { fitCards(); board.classList.remove("dealing"); } });
  render();
}

/* Every card at its biggest. Maths stays on one line if that is big enough to read; if not, it breaks at an equals
   or inequality sign, and only then between terms. Words can use as many lines as they like. */
function fitCards() {
  const board = $("board"), rem = remSize();
  board.classList.add("measure");
  all(".face", board).forEach((el) => {
    const set = (f) => (el.style.fontSize = f * rem + "px");
    let best = 0, look = "";
    for (const [name, enough] of [["line", el.dataset.words ? 3 : 1.9], ["sides", 1.9], ["", 0]]) {
      el.classList.remove("line", "sides");
      if (name) el.classList.add(name);
      const size = biggest(set, 4, 1.2, () => over(el));
      if (size >= best + .3 && !over(el) || !best) [best, look] = [over(el) ? 0 : size, name];
      if (best >= enough) break;
    }
    el.classList.remove("line", "sides");
    if (look) el.classList.add(look);
    set(best || 1.2);
  });
  board.classList.remove("measure");
}

function render() {
  const name = TEAMS[team - 1], playing = phase !== "idle" && phase !== "over", waiting = phase === "look" && !+$("look" + (team - 1)).value;
  score.forEach((n, i) => { $("s" + i).textContent = n; $("s" + i).nextElementSibling.textContent = n === 1 ? "pair" : "pairs"; });
  $("board").classList.toggle("idle", phase !== "play");
  $("clock").classList.toggle("on", phase === "look" && !waiting);
  $("nextbtn").innerHTML = PLAY + (playing ? "Next team" : "Start");
  $("nextbtn").disabled = phase !== "idle" && phase !== "look";
  all("[name=count]").forEach((x) => (x.disabled = playing));      // only between games
  $("locked").hidden = !playing;
  $("newbtn").classList.toggle("go", phase === "over");
  const says = {
    idle: `${name} go first: press Start`,
    play: `${name}: turn over ${open.length ? "one more card" : "two cards"}`,
    look: waiting ? "No match. Remember them, then press Next team" : "No match. Remember where they are",
    match: "It’s a match!",
    over: score[0] === score[1] ? "It’s a draw!" : teamWins(score[0] > score[1] ? 1 : 2),
  };
  say(DUO && phase === "idle" ? `${name} goes first: press Start` : says[phase], phase === "over" ? (score[0] === score[1] ? 0 : score[0] > score[1] ? 1 : 2) : team);
}

function turnOver(i) {
  if (phase !== "play" || cards[i].done || open.includes(i)) return;
  open.push(i);
  buttons[i].classList.add("up");
  buttons[i].removeAttribute("aria-label");    // so that a screen reader reads the card itself
  if (open.length === 2) {
    const [a, b] = open.map((k) => cards[k]);
    if (a.pair === b.pair) {
      phase = "match";
      score[team - 1]++;
      found.push({ ...a.pair, by: team });
      open.forEach((k) => { cards[k].done = true; buttons[k].classList.add(TINT[team - 1]); });
      open = [];
      pause = setTimeout(() => {
        if (found.length * 2 === cards.length) { finish(); return; }
        if (!$("again").checked) team = other(team);
        phase = "play";
        render();
      }, 1100);
    } else {
      phase = "look";
      const seconds = +$("look" + (team - 1)).value;
      if (seconds) stopLook = countdown(seconds, () => {}, nextTeam, 2);
    }
  }
  render();
}
function nextTeam() {
  stopLook();
  open.forEach((k) => { buttons[k].classList.remove("up"); buttons[k].setAttribute("aria-label", "Card " + (k + 1)); });
  open = [];
  team = other(team);
  phase = "play";
  render();
}

function finish() {
  phase = "over";
  render();
  $("cat").textContent = $("status").textContent;
  $("msg").textContent = `${TEAMS[0]} ${score[0]}, ${TEAMS[1]} ${score[1]}`;
  $("go").innerHTML = PLAY + "New game";
  $("panels").innerHTML = `<div class="found" style="--n:${Math.ceil(found.length / 2)}">${found.map((p) => `<div class="${TINT[p.by - 1]}">${[p.q, p.a].map((v, k) => `<div class="side"><div>${k && diagramFor(v) || breakable(tidy(v))}</div></div>`).join("")}</div>`).join("")}</div>`;
  $("modal").classList.add("on");
  draw($("panels"), fitFound);
}
function fitFound() {
  const rem = remSize(), sides = all(".found .side");
  biggest((f) => $("panels").style.setProperty("--pf", f * rem + "px"), 3.4, 1.2, () => sides.some(over));
}

const closeEnd = () => $("modal").classList.remove("on");
$("nextbtn").onclick = () => { if (phase === "idle") { phase = "play"; render(); } else if (phase === "look") nextTeam(); };
$("newbtn").onclick = $("go").onclick = newGame;
all("[name=count]").forEach((x) => (x.onchange = () => { if (phase === "idle") first = team; newGame(); }));
$("xbtn").onclick = closeEnd;
addEventListener("keydown", (e) => { if (e.key === "Escape") closeEnd(); });
watch($("board"), () => { if (!$("board").classList.contains("dealing")) fitCards(); });
watch($("panels"), () => { if ($("modal").classList.contains("on")) fitFound(); });

newGame();
