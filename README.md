# MathsActivities
Connect 4 and Tic-Tac-Toe (four in a row) maths games. Open `index.html` for the full list.

Each topic has four games, each in its own folder with a PDF handout of its questions, answers and options:

| Game | Folder |
| --- | --- |
| Connect 4, Students vs Teacher | `connect4-<topic>/` |
| Connect 4, Red vs Yellow | `connect4-<topic>-red-v-yellow/` |
| Tic-Tac-Toe, Students vs Teacher | `<topic>/` |
| Tic-Tac-Toe, Red vs Yellow | `<topic>-red-v-yellow/` |

## Making changes
- **Questions:** edit `questions/<topic>.js`, then run `python3 tools/build.py <topic>` to remake that topic's handouts. The games pick up the change without this step. `"connect4"` in place of a list means both boards share the same questions.
- **Diagrams:** `shared/diagrams.js` draws them from the words and numbers of a question, so a changed number changes its picture too. A question worded in a new way simply has no diagram until a pattern for it is added there.
- **Look and rules of every game:** `shared/game.css` and `shared/game.js`.
- **New topic:** add its questions file, add it to `questions/topics.json`, then run the build for that topic.

The handouts need Google Chrome and `pip install playwright`. Each game needs the `shared` and `questions` folders beside it, so move or copy the whole project rather than a single folder.
