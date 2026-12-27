# I love you — an interactive digital love letter

A dark, cinematic single-page experience: "I love you" in 60 languages swirls,
densifies and morphs into a softly lit portrait, with a live VS Code–style panel at the bottom.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
```

## Customise

| What | Where |
| --- | --- |
| Portrait image | `public/portrait.jpg` and `PORTRAIT_SRC` in `src/config.ts` |
| Languages in the cloud | `src/data/languages.ts` |
| Intro, overlay, code lines, counter, CTA copy | `src/config.ts` |
| Timing of each beat | `TIMING` in `src/config.ts` (morph timing: `src/lib/particleEngine.ts`) |
| Background music | `src/lib/ambientMusic.ts` (generated pad; swap for an `<audio>` loop if preferred) |

Use a portrait only of someone who has agreed to be shown. The repo ships with a fictional placeholder.

## Structure

- `src/lib/particleEngine.ts` — canvas text cloud: pre-rendered glowing sprites, orbit → portrait morph
- `src/components/Stage.tsx` — camera pull-back, portrait with bloom/grain/vignette, overlay text, labels
- `src/components/CodePanel.tsx` — typing editor panel with highlighting, cursor and live counter
- `src/components/Intro.tsx`, `Cta.tsx`, `MusicToggle.tsx`
