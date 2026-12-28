/* Works on the wording of questions, for the games and the handouts.
     tidy(html)            stops lines breaking in silly places, such as just before a full stop
     questionsFor(...)     one game's questions, from its topic's file
     breakable(html)       lets long maths run on to a second line, for cards
     pairsFor(QUESTIONS)   the Memory Pairs cards, made from the topic's own questions */
"use strict";

/* ---------- Line breaks ----------
   Browsers may break a line on either side of a piece of drawn maths, even just before a full stop.
   So whatever touches maths is held together with it, and a number is held to its unit. */
const MATHS = /(\\\([\s\S]*?\\\))/;
const tidy = (() => {
  const unit = "(?=(?:mm|cm|km|m|mg|kg|g|ml|cl|litres?|miles?|mph|hours?|h|minutes?|min|seconds?|s|days?|weeks?|years?|d\\.p\\.|s\\.f\\.|decimal places?|significant figures?)(?![a-z]))";
  const afterNumber = new RegExp("(\\d) " + unit, "gi"), afterMaths = new RegExp("^ " + unit, "i");
  const hold = (run) => {
    if (!MATHS.test(run) || !run.replace(MATHS, "").replace(/<[^>]*>/g, "")) return run;
    const open = [], parts = run.split(/(<[^>]*>)/), late = [];         // a tag opened or closed only once in here goes outside
    parts.forEach((p, i) => {
      if (/^<\w/.test(p)) open.push(i);
      else if (/^<\//.test(p) && open.length) open.pop();
      else if (/^<\//.test(p)) { late.push(p); parts[i] = ""; }
    });
    const early = open.map((i) => { const tag = parts[i]; parts[i] = ""; return tag; });
    return early.join("") + `<span class="nb">${parts.join("")}</span>` + late.join("");
  };
  return (html) => String(html).split(MATHS).map((s, i) => {
    if (i % 2) return s;
    if (i) s = s.replace(afterMaths, "\u00a0");
    return s.replace(afterNumber, "$1\u00a0").replace(/ (?=(?:mm|cm|km|m|kg|g|ml)(?:[.,?](?:\s|$)|$))/g, "\u00a0").replace(/(decimal|significant) (places?|figures?)/g, "$1\u00a0$2")
      .replace(/ (?=[.,;:?!)…]+(?:[\s<]|$))/g, "\u00a0");
  }).join("").split("<br>").map((line) => line.replace(/(?:\\\([\s\S]*?\\\)|<[^>]*>|[^ \t\n<])+/g, hold)).join("<br>");
})();

/* ---------- One game's questions ----------
   Each topic's file holds every question once, numbered, and lists which numbers each game uses.
   "connect4" instead of a list means both boards share the same ones. */
function questionsFor({ categories, games }, board, mode) {
  const byNumber = {};
  categories.forEach((c) => c.questions.forEach((q) => (byNumber[q.n] = { ...q, c: c.colour, t: c.name })));
  const list = games[board][mode] === "connect4" ? games.connect4[mode] : games[board][mode];
  return list.map((x) => (mode === "teams" ? { c: byNumber[x[0]].c, t: byNumber[x[0]].t, A: byNumber[x[0]], B: byNumber[x[1]] } : byNumber[x]));
}

/* ---------- Memory Pairs ----------
   A card is the question without its instruction: "Factorise \(x^2-9\)" becomes "\(x^2-9\)".
   A topic's "memory" entry names the categories that suit the game, or holds pairs of its own. */
const CARD_RULES = [
  [/^\\\((.*) = \?\\\)$/, "\\($1\\)"],
  [/^Write in figures: <b>(.*)<\/b>$/, "$1"],
  [/^(?:Work out|Evaluate|Expand and simplify|Expand|Simplify the ratio|Simplify|Fully factorise|Factorise fully|Factorise by taking out the highest common factor|Factorise|Solve|Rationalise the denominator of|Complete the square:|What is the exact value of|Write as a single fraction:)(?:<br>| )(\S[\s\S]*?)[?.]?$/, "$1"],
  [/^Write ([\s\S]*?) (?:as an? (?:decimal|percentage|mixed number|improper fraction|recurring decimal|fraction in its simplest form|product of its prime factors|single power of .*)|in its simplest form|in the form .*)$/, "$1"],
  [/^By rounding each number to 1 significant figure, estimate (.*)$/, "Estimate $1"],
  [/^What is the reciprocal of (.*)\?$/, "Reciprocal of $1"],
  [/^What is the value of the digit (.*) in (.*)\?$/, "Value of the $1 in $2"],
  [/^Find the (HCF|LCM|mean|median|mode|range) of (.*)$/, "$1 of $2"],
  [/^Round (.*) to (.*)$/, "$1 to $2"],
  [/^Truncate (.*) to (.*)$/, "$1 truncated to $2"],
  [/^A measurement is (.*?), correct to (.*)\. What is the (lower|upper) bound\?$/, "$3 bound: $1 to $2"],
  [/^(\\\(.*?\\\)) (correct|truncated) to (.*)\. What is the error interval\?$/, "$1 $2 to $3"],
  [/^What single multiplier gives an? (.*)\?$/, "Multiplier for a $1"],
  [/^(Increase|Decrease) (.*?)\.?$/, "$1 $2"],
  [/^Convert (.*) to (.*)$/, "$1 in $2"],
  [/^How many (hours|minutes|seconds) are in (.*)\?$/, "$2 in $1"],
  [/^Make (.*?) the subject of (.*)$/, "$2"],
  [/^Find the \\\(n\\\)th term of (.*)$/, "$1"],
  [/^(?:Find|What is) the gradient of (.*?)\??$/, "Gradient of $1"],
  [/^Where does (.*) cross the (.*)\?$/, "Where $1 crosses the $2"],
  [/^A line has gradient (.*) and passes through (.*)\. What is its equation\?$/, "Gradient $1, through $2"],
  [/^What does (.*) do to the graph of .*\?$/, "$1"],
  [/^(.* is translated .*)\. What is the new equation\?$/, "$1"],
  [/^(?:Find|What is) the (turning|minimum|maximum) point of (.*?)\??$/, "$1 point of $2"],
  [/^Write the equation of a circle, centre (.*), with (.*)$/, "Circle, centre $1, $2"],
  [/^A circle, centre (.*), passes through (.*)\. What is its equation\?$/, "Circle, centre $1, through $2"],
  [/^(.*) is translated by (.*)\. Where does it move to\?$/, "Translate $1 by $2"],
  [/^(.*) is reflected in (?:the line )?(.*)\. Where is its image\?$/, "Reflect $1 in $2"],
  [/^(.*) is rotated (.*)\. Where is its image\?$/, "Rotate $1 $2"],
  [/^(.*) is enlarged by (scale factor .*)\. Where is its image\?$/, "Enlarge $1, $2"],
  [/^Which vector translates (.*) to (.*)\?$/, "Vector from $1 to $2"],
  [/^(\\\(A\\\) is .* and \\\(B\\\) is .*)\. Find (.*)$/, "$2 when $1"],
  [/^Find the magnitude \(length\) of (.*)$/, "Magnitude of $1"],
  [/^What is the sum of the interior angles of (.*)\?$/, "Total of the interior angles of $1"],
  [/^Find one (interior|exterior) angle of (.*)\.$/, "One $1 angle of $2"],
  [/^A circle has (diameter|radius) (.*)\. Find its (circumference|area) in terms of .*$/, "$3 of a circle, $1 $2"],
  [/^(\\\(f\(x\)=.*?\\\))<br>Find (.*)$/, "$1<br>$2"],
  [/^Which is the solution of (.*)\?$/, "$1"],
  [/^How is (.*) shown on a number line\?$/, "$1"],
  [/^Input (.*)\.<br>What is the output\?$/, "$1"],
  [/^((?:Multiply|Subtract|Add|Divide|Square|Double|Halve|I start with) .*?)\.?$/, "$1"],
];
function cardFor(question) {
  const rule = CARD_RULES.find(([pattern]) => pattern.test(question));
  if (!rule) return null;
  const text = question.replace(...rule).replace(/decimal places?/g, "d.p.").replace(/significant figures?/g, "s.f.");
  return text[0].toUpperCase() + text.slice(1);
}

/* What a card is worth, so that 1/2, 0.5 and 50% are never dealt as parts of different pairs.
   Letters are given fixed values; anything it cannot work out is compared by its wording instead. */
function worth(text) {
  const plain = String(text).replace(/<[^>]*>/g, "").trim(), only = /^\\\(([\s\S]*)\\\)$/.exec(plain);
  const words = plain.toLowerCase().replace(/\\text|[\s\\(){},]/g, "");
  if (!only || only[1].includes("\\)")) return words;
  let s = only[1].replace(/\\(?:left|right|,|;|:|!| )/g, "").replace(/\\text\{ ?(.*?)\}/g, (_, u) => `⟨${u}⟩`).replace(/£/g, "");
  let unit = "";
  s = s.replace(/⟨(.*?)⟩(\^\d)?/g, (_, u, p) => { unit += u.trim() + (p || ""); return ""; }).replace(/\^\\circ|\^\{\\circ\}/g, "°");
  let i = 0;
  const skip = () => { while (s[i] === " ") i++; };
  const eat = (t) => { skip(); if (!s.startsWith(t, i)) return false; i += t.length; return true; };
  const need = (t) => { if (!eat(t)) throw 0; };
  const group = () => { if (eat("{")) { const v = sum(); need("}"); return v; } skip(); return /\d/.test(s[i]) ? +s[i++] : atom(); };
  const trig = (f) => { let p = 1; if (eat("^")) p = group(); const bracket = eat("("), v = bracket ? sum() : power(); if (bracket) need(")"); return f(v) ** p; };
  function atom() {
    skip();
    const n = /^\d*\.?\d*(?:\\dot\{?\d\}?\d*)*/.exec(s.slice(i))[0];
    if (n) {
      i += n.length;
      if (!n.includes("dot")) return +n;
      const first = n.indexOf("\\dot"), start = n.slice(0, first), loop = n.slice(first).replace(/\D/g, ""), places = (start.split(".")[1] || "").length;
      return +start + loop / (10 ** loop.length - 1) / 10 ** places;
    }
    if (eat("(")) { const v = sum(); need(")"); return v; }
    if (eat("{")) { const v = sum(); need("}"); return v; }
    if (eat("\\dfrac") || eat("\\frac") || eat("\\tfrac")) { const a = group(); return a / group(); }
    if (eat("\\sqrt")) { let k = 2; if (eat("[")) { k = sum(); need("]"); } const v = group(); return v < 0 && k % 2 ? -((-v) ** (1 / k)) : v ** (1 / k); }
    if (eat("\\pi")) return Math.PI;
    if (eat("\\sin")) return trig(Math.sin); if (eat("\\cos")) return trig(Math.cos); if (eat("\\tan")) return trig(Math.tan);
    if (eat("\\theta")) return .7391;
    if (/[a-zA-Z]/.test(s[i] || "")) return 1.137 + (s.charCodeAt(i++) * .7318) % 2.9;
    throw 0;
  }
  function power() {
    let v = atom();
    for (;;) {
      if (eat("^")) { const k = eat("{") ? [sum(), need("}")][0] : group(); v = v < 0 && k % 1 ? -((-v) ** k) : v ** k; }
      else if (eat("°")) v *= Math.PI / 180;
      else if (eat("\\%")) v /= 100;
      else return v;
    }
  }
  function term() {                          // things written side by side: 4n, 2(x+1), or 2 and a fraction (a mixed number)
    skip();
    const mixed = /^\d+ ?\\[dt]?frac/.test(s.slice(i));
    let v = power();
    if (mixed) v += power();
    for (;;) {
      skip();
      if (!s[i] || /[-+=)\]},;:<>&]/.test(s[i]) || /^\\(?:times|cdot|div|[lg]e|[lg]t|pm|ldots|equiv|approx|end|\\)/.test(s.slice(i))) return v;
      v *= power();
    }
  }
  const signed = () => (eat("-") ? -term() : term());
  function product() {
    let v = term();
    for (;;) { if (eat("\\times") || eat("\\cdot")) v *= signed(); else if (eat("\\div") || eat(":")) v /= signed(); else return v; }
  }
  function sum() {
    let v = eat("-") ? -product() : (eat("+"), product());
    for (;;) { if (eat("+")) v += product(); else if (eat("-")) v -= product(); else return v; }
  }
  try {
    const v = sum();
    skip();
    return i === s.length && isFinite(v) ? Number(v.toPrecision(9)) + unit : words;
  } catch (e) { return words; }
}

/* Cards are narrow, so long maths may run on to a second line, but only between its terms or brackets.
   Each side of an equation or inequality is a "grp", so that it can be kept whole where there is room. */
const breakable = (html) => html.split(MATHS).map((s, i) => {
  const inside = s.slice(2, -2), length = inside.replace(/\\[a-zA-Z]+|[{}\\ ^]/g, "").length;
  if (!(i % 2) || /\\begin|\\left/.test(s) || length < 9 && html.length > s.length) return s;     // short maths in a sentence stays whole
  const groups = [[""]];
  let depth = 0;
  for (const t of inside.match(/\\(?:text\{[^}]*\}|[a-zA-Z]+|.)|[\s\S]/g)) {
    const parts = groups[groups.length - 1], before = parts[parts.length - 1].trim();
    if (!depth && before) {
      const alone = groups.length + parts.length === 2 && before.length < 3;                      // the y of y = 2x + 1 is not left on its own
      const unary = /(?:^|[=(]|\\(?:times|div|[lg]e|[lg]t|pm)|\})$/.test(before) && !/\}$/.test(before);
      if (/^(?:=|\\(?:[lg]e|[lg]t))$/.test(t) && !alone) groups.push(["{}"]);
      else if (/^\\text\{ (?:or|and) \}$/.test(t)) groups.push([""]);
      else if (/^(?:[-+]|\\times|\\div)$/.test(t) && !unary) parts.push("{}");
      else if (t === "(" && before.endsWith(")")) parts.push("");
    }
    if ("({[".includes(t)) depth++; else if (")}]".includes(t)) depth--;
    const now = groups[groups.length - 1];
    now[now.length - 1] += t;
    if (!depth && t === "\\ " && before.endsWith(",")) now.push("");
  }
  return groups.map((g) => `<span class="grp">${g.filter(Boolean).map((p) => `\\(${p}\\)`).join("<wbr>")}</span>`).join("<wbr>");
}).join("");

function pairsFor({ categories, memory }) {
  const own = memory.categories, from = own || categories.filter((c) => memory.includes(c.name)), seen = new Set(), pairs = [];
  from.forEach((c) => c.questions.forEach(({ q, a }) => {
    const card = own ? q : cardFor(q);
    if (!card || seen.has(card)) return;
    seen.add(card);
    pairs.push({ t: c.name, c: c.colour, q: card, a, keys: [...new Set([worth(card), worth(a)])] });
  }));
  return pairs;
}
