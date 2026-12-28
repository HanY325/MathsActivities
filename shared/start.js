/* Every game page is just this script. The page says which game it is:
     <body data-topic="circles" data-board="connect4 | tictactoe | memory" data-mode="students | teams">
   and this loads the topic's questions, the parts all games share, then the game itself. */
"use strict";
{
  const { topic, board } = document.body.dataset;
  const parts = [`../questions/${topic}.js`, "../shared/words.js", "../shared/diagrams.js", "../shared/core.js", `../shared/${board === "memory" ? "memory" : "quiz"}.js`];
  parts.forEach((src) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = false;                     // keep them in this order
    document.head.append(s);
  });
}
