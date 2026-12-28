#!/usr/bin/env python3
"""Rebuilds every game page, the home page and the PDF handouts from questions/*.js.

    python3 tools/build.py                       everything
    python3 tools/build.py expanding-brackets    one topic (or several)
    python3 tools/build.py --pages               pages only, no handouts

Handouts need Google Chrome and:  pip install playwright
The look and rules of the games are in shared/game.css and shared/game.js: no rebuild needed for those.
"""
import html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOARDS = [("connect4", "Connect 4"), ("tictactoe", "Tic-Tac-Toe")]
MODES = [("students", "Students vs Teacher"), ("teams", "Red vs Yellow")]
esc = html.escape

# Old addresses that now point at a renamed game, so existing links keep working
MOVED = {
    "standard-form-7-nov": "standard-form",
    "standard-form-9-nov": "standard-form",
    "advanced-factorisation-students-v-teacher": "connect4-advanced-factorisation-and-rearranging",
    "advanced-factorisation-red-v-yellow": "connect4-advanced-factorisation-and-rearranging-red-v-yellow",
    "factorising-quadratics-1": "connect4-factorising-quadratics-red-v-yellow",
    "factorising-quadratics-2": "connect4-factorising-quadratics",
}
OWN_QUESTIONS = {"factorising-quadratics"}   # games with a button to load a CSV of your own questions


def folder(slug, board, mode):
    return ("connect4-" if board == "connect4" else "") + slug + ("-red-v-yellow" if mode == "teams" else "")


def load(slug):
    text = (ROOT / "questions" / f"{slug}.js").read_text()
    q = json.loads(text[text.index("{"):text.rindex("}") + 1])
    for mode, _ in MODES:
        if q["tictactoe"][mode] == "connect4":
            q["tictactoe"][mode] = q["connect4"][mode]
    return q


def pdf_name(title, board, mode):
    name = f"{title} {dict(BOARDS)[board]} {dict(MODES)[mode]} Questions and Answers"
    return re.sub(r"[^A-Za-z0-9]+", "_", name.replace("’", "")) + ".pdf"


def game_page(slug, title, board, mode):
    own = " data-load" if slug in OWN_QUESTIONS else ""
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}: {dict(BOARDS)[board]}, {dict(MODES)[mode]}</title>
<link rel="stylesheet" href="../shared/game.css">
</head>
<body data-board="{board}" data-mode="{mode}"{own}>
<script src="../questions/{slug}.js"></script>
<script src="../shared/diagrams.js"></script>
<script src="../shared/game.js"></script>
</body>
</html>
"""


# ---------------------------------------------------------------- handouts
HANDOUT_CSS = """
@page { size: A4; margin: 14mm 12.7mm 17mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 10pt/1.25 Arial, Helvetica, sans-serif; color: #222; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h1 { margin: 0; font-size: 20pt; line-height: 1.2; color: #2f5dba; }
.sub { margin: 1mm 0 2.6mm; font-size: 12.5pt; color: #555; }
table { width: 100%; border-collapse: collapse; margin-bottom: 2.6mm; border: .3mm solid var(--c); }
thead { display: table-row-group; break-after: avoid; break-inside: avoid; }
.cat th { background: var(--c); color: #fff; font-size: 11.5pt; text-align: left; padding: 1.1mm 2.2mm; }
.head th { background: color-mix(in srgb, var(--c) 14%, #fff); font-size: 8.5pt; text-align: left; padding: 1mm 1.4mm; }
tr { break-inside: avoid; } .head, .cat { break-after: avoid; }
td { padding: 1.35mm 1.4mm; border-top: .25mm solid #d9d9d9; vertical-align: middle; }
.pair { break-inside: avoid; }
.b td:not(.n) { border-top-style: dashed; }
.n { width: 8.5mm; text-align: center; font-weight: 700; color: var(--c); }
.ab { width: 6mm; text-align: center; font-weight: 700; color: #666; }
.a { background: #edf7ef; color: #1b6b2c; }
.a { width: 17%; min-width: 24mm; } .o { width: 41%; }
.o span.w { display: inline-block; margin: .45mm .6mm .45mm 0; padding: .35mm 1.5mm; border: .25mm solid #d5d5d5; border-radius: 1.1mm; background: #f3f3f3; color: #444; }
mjx-container { margin: 0 !important; font-size: 108% !important; }
.pic { display: flex; align-items: center; gap: 2mm; } .pic > div { flex: 1; }
table:has(.pic) .o { width: 29%; } table:has(.pic) .a { width: 14%; }
.diagram { flex: none; height: min(calc(var(--h) * .13mm), 23mm); width: auto; max-width: 34mm; display: block; }
.diagram text { fill: currentColor; font-family: Arial, sans-serif; font-weight: 700; } .diagram .v { font-family: "Times New Roman", serif; font-style: italic; font-size: 1.12em; }
.a .diagram, .w .diagram { height: 9mm; --dbg: #fff; } .w .diagram { display: inline-block; vertical-align: middle; }
"""


def handout_html(title, board, mode, bank):
    name = f"{title} {dict(BOARDS)[board]}"
    cats = {}
    for q in bank:
        cats.setdefault(q["t"], []).append(q)
    wrong = lambda q: "".join(f'<span class="w">{w}</span> ' for w in q["w"])
    out, n = [], 0
    for cat, qs in cats.items():
        cols = 4 if mode == "students" else 5
        rows = ""
        first = "#" if mode == "students" else "Pair"
        head = f'<tr class="cat"><th colspan="{cols}">{cat}</th></tr><tr class="head"><th>{first}</th>{"" if mode == "students" else "<th></th>"}<th>Question</th><th>Answer</th><th>Other options</th></tr>'
        for i, q in enumerate(qs):
            n += 1
            if mode == "students":
                body = f'<tr><td class="n">{n}</td><td class="qq">{q["q"]}</td><td class="a">{q["a"]}</td><td class="o">{wrong(q)}</td></tr>'
            else:
                cells = [f'<td class="ab">{k}</td><td class="qq">{q[k]["q"]}</td><td class="a">{q[k]["a"]}</td><td class="o">{wrong(q[k])}</td>' for k in "AB"]
                body = f'<tr><td class="n" rowspan="2">{n}</td>{cells[0]}</tr><tr class="b">{cells[1]}</tr>'
            # the heading stays on the same page as the first question
            rows += f'<tbody class="pair">{head if i == 0 else ""}{body}</tbody>'
        out.append(f'<table style="--c:{qs[0]["c"]}">{rows}</table>')
    if mode == "teams":
        name += ": Red vs Yellow"
        sub = f"Red Team vs Yellow Team: {len(bank)} matched pairs"
    else:
        sub = f"Students vs Teacher: {len(bank)} questions"
    return f'<section><h1>{esc(name)}</h1><div class="sub">{sub}</div>{"".join(out)}</section>'


def make_handouts(jobs):
    from playwright.sync_api import sync_playwright
    page_html = f"""<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><style>{HANDOUT_CSS}</style>
<script>MathJax = {{ options: {{ enableMenu: false }}, startup: {{ typeset: false }} }};</script>
<script src="https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-chtml.js"></script></head><body></body></html>"""
    footer = '<div style="width:100%;text-align:center;font:bold 7pt Arial;color:#222">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>'
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page()
        page.set_content(page_html)
        page.add_script_tag(path=str(ROOT / "shared" / "diagrams.js"))
        page.wait_for_function("window.MathJax && MathJax.startup && MathJax.startup.promise")
        page.evaluate("() => MathJax.startup.promise")
        for i, (path, title, content) in enumerate(jobs, 1):
            bad = page.evaluate("""async ([title, content]) => {
                document.title = title;
                MathJax.typesetClear();
                document.body.innerHTML = content;
                document.querySelectorAll('.qq').forEach(e => { const d = diagramFor(e.innerHTML); if (d) e.innerHTML = `<div class="pic"><div>${e.innerHTML}</div>${d}</div>`; });
                document.querySelectorAll('.a, .w').forEach(e => { const d = diagramFor(e.innerHTML); if (d) e.innerHTML = d; });
                await MathJax.typesetPromise();
                await document.fonts.ready;
                return [...document.querySelectorAll('mjx-merror, [data-mjx-error], mjx-mtext[style*="red"], mjx-mstyle[style*="red"]')].map(e => e.textContent)
                  .concat([...document.querySelectorAll('td, th')].filter(e => /\\\\[a-z(]/i.test(e.textContent)).map(e => e.textContent));
            }""", [title, content])
            if bad:
                problems.append((path.parent.name, bad[:3]))
            page.pdf(path=str(path), prefer_css_page_size=True, print_background=True,
                     display_header_footer=True, header_template="<span></span>", footer_template=footer)
            if i % 20 == 0 or i == len(jobs):
                print(f"handouts {i}/{len(jobs)}", flush=True)
        browser.close()

    for p in problems:
        print("maths not drawn properly:", *p)


# ---------------------------------------------------------------- home page
def sid(strand):
    return re.sub(r"[^a-z]+", "-", strand.lower())


def home(topics, titles):
    blocks, strand = [], None
    for t in topics:
        if t["strand"] != strand:
            if strand:
                blocks.append("</section>")
            strand = t["strand"]
            blocks.append(f'<section class="strand" id="{sid(strand)}"><h2>{esc(strand)}</h2>'
                          '<div class="cols" aria-hidden="true"><span></span><span>Connect 4</span><span>Tic-Tac-Toe</span></div>')
        cells = ""
        for board, bname in BOARDS:
            links = ""
            for mode, mname in MODES:
                f = folder(t["slug"], board, mode)
                what = f'{esc(t["name"])}, {bname}, {mname}'
                links += (f'<li class="{mode}"><a class="play" href="{f}/index.html" aria-label="Play {what}">{mname}</a>'
                          f'<a class="pdf" href="{f}/{pdf_name(titles[t["slug"]], board, mode)}" aria-label="Handout for {what} (PDF)" title="Questions, answers and options (PDF)">Handout</a></li>')
            cells += f'<div class="board"><h4>{bname}</h4><ul>{links}</ul></div>'
        blocks.append(f'<article data-name="{esc((t["name"] + " " + t["strand"]).lower())}"><h3>{esc(t["name"])}</h3>{cells}</article>')
    blocks.append("</section>")
    page = (ROOT / "tools" / "home.html").read_text()
    jump = " ".join(f'<a href="#{sid(s)}">{esc(s)}</a>' for s in dict.fromkeys(t["strand"] for t in topics))
    return page.replace("{{JUMP}}", jump).replace("{{TOPICS}}", "\n".join(blocks)).replace("{{COUNT}}", str(len(topics)))


def main():
    args = sys.argv[1:]
    only = [a for a in args if not a.startswith("--")]
    topics = json.loads((ROOT / "questions" / "topics.json").read_text())
    titles, jobs = {}, []
    for t in topics:
        q = load(t["slug"])
        titles[t["slug"]] = q["title"]
        if only and t["slug"] not in only:
            continue
        for board, _ in BOARDS:
            for mode, _ in MODES:
                d = ROOT / folder(t["slug"], board, mode)
                d.mkdir(exist_ok=True)
                (d / "index.html").write_text(game_page(t["slug"], q["title"], board, mode))
                pdf = d / pdf_name(q["title"], board, mode)
                jobs.append((pdf, pdf.stem.replace("_", " "), handout_html(q["title"], board, mode, q[board][mode])))
    for old, new in MOVED.items():
        d = ROOT / old
        d.mkdir(exist_ok=True)
        (d / "index.html").write_text(f'<!DOCTYPE html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<title>This game has moved</title>\n'
                                      f'<meta http-equiv="refresh" content="0; url=../{new}/">\n<link rel="canonical" href="../{new}/">\n</head>\n'
                                      f'<body><p>This game has moved: <a href="../{new}/">open it here</a>.</p></body>\n</html>\n')
    (ROOT / "index.html").write_text(home(topics, titles))
    if "--pages" not in args:
        make_handouts(jobs)


if __name__ == "__main__":
    main()
