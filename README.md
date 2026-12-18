# 星灯りピンボール

An original pinball game you can play in your phone browser. Bounce the ball to catch creatures and evolve them, and fill your dex as you travel between areas.

▶ **Play: https://horiyuto.github.io/starling-pinball/**

## Features

- **No screen switching**: the whole tall table scrolls smoothly as it follows the ball. "Whole view" or "Zoom" is also available.
- **Two tables**: あかつき台 and よぞら台. Each area has different creatures that appear (41 in total).
- **Modes**: catch, evolve, area move, slot, and bonus stages (2 kinds plus a boss).
- **Meteor shower**: light all three different star bumpers for 15 seconds of 5× bumper points. Hit any star bumper five more times during the shower for a one-time 50,000-point bonus. A beat-synced backing part and rising chimes follow your progress. The constellation resets when time runs out or you lose a ball.
- **Sound effects and BGM**: generated in real time with the Web Audio API. All music is original.
- **Saving**: high scores and the dex are saved in the browser (localStorage).
- No dependencies and no external network access. Just static HTML, CSS, and JavaScript.

## Controls

| Action | Smartphone | Keyboard |
|---|---|---|
| Left flipper | Tap the left half of the screen | `←` / `Z` |
| Right flipper | Tap the right half of the screen | `→` / `/` |
| Launch | Hold the round button, then release | `Space` |
| Nudge | Round button (during play) | `↑` |
| Pause | Button at top right | `P` |

Sound plays, so turn off your phone's silent mode before playing.

## Run locally

Open `index.html` directly in a browser to play. No build step is needed.

## Structure

```
index.html      screen structure
css/style.css   styling
js/data.js      creature, area, and table data
js/physics.js   ball physics and table shape
js/game.js      game rules (modes, stages, scoring)
js/sprites.js   pixel-art sprite generation
js/audio.js     sound effects and BGM (Web Audio)
js/render.js    Canvas drawing
js/main.js      input, HUD, screen transitions
```

## About this work

The table design, creatures, sprites, music, and code are all original to this work.
