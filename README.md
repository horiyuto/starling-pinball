# 星灯りピンボール

An original pinball game you can play in your phone browser. Bounce the ball to catch creatures and evolve them, and fill your dex as you travel between areas.

▶ **Play: https://horiyuto.github.io/starling-pinball/**

## Features

- **No screen switching**: the whole tall table scrolls smoothly as it follows the ball. "Whole view" or "Zoom" is also available.
- **Two tables**: あかつき台 and よぞら台. Each area has different creatures that appear (41 in total).
- **Modes**: catch, evolve, area move, slot, and bonus stages (2 kinds plus a boss).
- **Meteor shower**: light all three different star bumpers for 15 seconds of 5× bumper points. Hit any star bumper five more times during the shower for a one-time 50,000-point bonus. A beat-synced backing part and rising chimes follow your progress. The constellation resets when time runs out or you lose a ball.
- **Original music**: each table has a 48-bar stereo synth-pop loop. あかつき台 pairs a bright bell hook with a disco bass line (120 BPM, 96 seconds); よぞら台 answers with a softer minor-key theme (112.5 BPM, 102.4 seconds). Meteor accompaniment follows the beat and harmony. Web Audio also synthesizes the sound effects, jingles and other scene music.
- **Saving**: high scores and the dex are saved in the browser (localStorage).
- No dependencies or third-party requests. The game and both soundtracks are served from the same site.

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

Serve the folder over HTTP (for example, `python -m http.server 8000`) and open `http://localhost:8000/` for the stereo soundtracks. Opening `index.html` directly still works with synthesized table music, which also plays if the selected audio file cannot load or decode. No build step is needed.

## Structure

```
index.html      screen structure
css/style.css   styling
audio/*.mp3     original stereo table music, with overlap for gapless looping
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
