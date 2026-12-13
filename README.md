# Vanishing XO (إكس أو المتلاشية)

A twist on Tic-Tac-Toe where each player can only keep **3 marks** on the board. Place a 4th mark and your oldest one disappears.

Built with HTML, CSS and vanilla JavaScript. No backend, no build step. Available in **Arabic (RTL)** and **English (LTR)**.

### 🎮 [Play it live](https://yossef-ghozal.github.io/xo-game/)

![Vanishing XO screenshot](assets/screenshot-1.jpeg)
![Vanishing XO screenshot](assets/screenshot-2.jpeg)
![Vanishing XO screenshot](assets/screenshot-3.jpeg)

---

## How the game works

- The board is a normal 3×3 grid and players take turns placing `X` and `O`.
- Each player can have at most **3 marks** on the board at a time.
- When you place a 4th mark, your **oldest mark vanishes** automatically.
- Wins are checked **after** the oldest mark is removed, so you can't win with a mark that just vanished.
- Because nobody ever has more than 3 marks, the board never fills up. A round is a **draw** if the same full game state happens 3 times, or if 60 moves pass with no winner.

---

## Features

- **Two modes:** Player vs Player, and Player vs Computer.
- **4 AI levels:** Easy, Mid, Hard and Insane (Hard and Insane use Minimax with Alpha-Beta Pruning).
- **Multi-round matches:** 1 to 25 rounds with a live scoreboard and a match summary.
- **Smart Undo:** brings back moves, including marks that had vanished.
- **Player profiles and match history:** stats per player, with JSON export and import.
- **Download board:** save any finished round as a PNG image.
- **Themes and extras:** Dark and Light themes, win animations, confetti and sound effects.

---

## Built with

|        Tool        |                      Used for                       |
|--------------------|-----------------------------------------------------|
| HTML5		     | Page structure 					   |
| CSS3 	       	     | Themes, responsive layout, animations 	 	   |
| Vanilla JavaScript | Game logic, AI, UI 				   |
| Browser APIs       | `localStorage`, Canvas (PNG export), SVG, Web Audio |

---

## Project structure

```text
├── index.html        # Page markup
├── style.css         # Styles, themes, RTL/LTR layout
├── script.js         # UI, navigation, AI turns
├── js/
│   ├── engine.js     # Game rules, mark queues, undo, draw detection
│   ├── ai.js         # The four AI levels
│   ├── storage.js    # localStorage, profiles, history, JSON import/export
│   ├── i18n.js       # Arabic and English text
│   ├── audio.js      # Sound effects
│   └── canvas.js     # PNG board export
└── tests/
    └── run-tests.js  # Automated tests
```
---

## Author

**Yossef Ghozal** · Backend .NET Developer in Training

[GitHub](https://github.com/Yossef-Ghozal) · [LinkedIn](https://www.linkedin.com/in/yossef-ghozal-92b310398)
