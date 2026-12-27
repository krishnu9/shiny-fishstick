# Runaway Snacks

Prototype of a line-drawing game. Draw icing to protect the snacks, then draw again during the attack.

```
npm install
npm test            # replays recorded solutions for every level
npm run typecheck
npm run build       # writes dist/index.html, which runs on its own
npm run build:itch  # writes dist/runaway-snacks-itch.zip, ready to upload to itch.io
```

| File | What it holds |
| --- | --- |
| `src/sim.ts` | The rules and physics, with no drawing, sound or input |
| `src/levels.ts` | The eight levels, written in roles rather than characters |
| `src/themes/snacks.ts` | Names, colours, words and artwork for this cast |
| `src/fonts/` | The Gochi Hand lettering (open licence, included), built into the page so it works offline |
| `src/tutorial.ts` | The three tutorial lessons and the small runner that holds the game still for each one |
| `src/effects.ts` | Flying sprinkles, the pause and shake on a hit |
| `src/theme.ts` | What a cast has to provide |
| `src/main.ts` | Screens, input and the game loop |
| `test/solutions.ts` | A three-star solution for every level |

To try another cast, write a new file in `src/themes/` that fills in `Theme`, then change the one line
in `src/main.ts` that picks it. Changing a level can break its recorded solution, so run the tests after.
