# I-Love-You — A Magical Flower Forest for Samiya

A romantic, interactive 3D flower forest built with **React, TypeScript, Three.js and React Three Fiber**.

## Experience

1. **Entrance** — a cinematic dusk screen with falling petals: *"Welcome to Your Little Paradise, Samiya 🌸"* and the **Enter Your Garden** button.
2. **Loading** — a stem grows and blooms while the garden is built.
3. **Garden** — a camera glides in through a rose arch into a forest of cherry blossoms, winding paths, grass, bushes, butterflies, fireflies and drifting petals. Roses, tulips, sunflowers, daisies, lilies, hydrangeas, peonies, lavender, bluebells, daffodils, orchids, jasmine and wisteria all grow in beds around the forest.
   - Flowers sway in the wind (GPU vertex shader, instanced).
   - Hover a flower for a soft glow; tap it for a little romantic note.
   - A few hidden golden roses and a secret heart of cherry blossoms hold surprise messages.
4. **Giant Floral Love Circle** — the centrepiece in the middle of the forest. *"I LOVE YOU SAMIYA"* is spelled out in roses (red, white and pink) that are placed by sampling the glyphs, with a heart of roses beneath, a symmetrical rose border, a tulip ring and a hydrangea ring. **Aerial view** flies the camera high above it.
5. **Our surprise** — a glowing heart made of flowers, with the message *"Every flower in this garden is beautiful, but none of them is as beautiful as you, Samiya."* followed by *"With love, Your Yousuf ❤️"*.

Controls: drag to look around, scroll/pinch to zoom, tap flowers for messages. The HUD has sound on/off, **Aerial view**, **Walk the paths**, **Our surprise** and **⟵ Entrance** (returns to the entrance screen).

Audio is generated in the browser (no sound files): gentle wind, birdsong and a soft instrumental loop, toggled with the sound button.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
```

## Where to customise

- `src/messages.ts` — all romantic texts (flower notes, secret messages, finale lines).
- `src/components/Welcome.tsx` — the entrance heading and subtitle.
- `src/garden/layout.ts` — the forest layout, paths, trees, and the love-circle lettering (`I LOVE YOU` / `SAMIYA`, heart and border sizes via `K`).
- `src/garden/flowers.ts` — the flower catalogue (shapes, colours, heights).
- `src/garden/cameraBus.ts` — camera poses for the intro, walk, aerial, finale and entrance moves.
- `src/audio/ambient.ts` — the procedural ambience and music.

## Project structure

```
src/
  App.tsx                 phase flow (welcome → loading → garden), HUD wiring
  garden/
    Garden.tsx            R3F scene, lighting, sky, paths, trees, hover/click, camera rig, finale heart
    layout.ts             procedural world: paths, trees, bushes, grass, flower beds, love circle, finale heart
    flowers.ts            flower geometries + instanced batch builder
    Effects.tsx           grass, butterflies, falling petals, fireflies
    sway.ts               wind sway patch for instanced materials
    cameraBus.ts          camera move commands and poses
    utils.ts              seeded RNG, glow textures, heart sampling
  components/             Welcome, Loading, Hud, MessageCard, Finale
  audio/ambient.ts        Web Audio ambience + music
  messages.ts             all romantic copy
```
