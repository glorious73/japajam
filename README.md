# JapaJam

An original 3D browser fighting game featuring **Glorious** and **Dolar**, one neon-sakura arena, and a CPU opponent. Built with TypeScript, Three.js, and Vite. All character models, arena scenery, effects, and audio are generated in code—no external game assets are required.

> Created with **Mistral 5 Nano** running on **Strix Halo**.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite (usually `http://localhost:5173`).

## Production build

```bash
npm run build
npm run preview
```

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` | Free movement across the arena |
| `J` | Light attack; press again during a light attack to chain a combo |
| `K` | Heavy attack |
| `L` | Character special (costs 30 energy) |
| `F` | Guard; tap just before impact for a perfect parry |
| `Space` | Jump |
| `Shift` | Dodge with brief invulnerability |
| `Esc` | Pause / resume |

## First-version features

- Original realistic-proportioned low-poly fighter models and animations
- Distinct Solar Rush and Void special moves
- Light/heavy combos, guarding, perfect parries, dodges, jumping, and hit stun
- Easy, Normal, and Hard CPU difficulties
- Best-of-three rounds, 60-second timer, health and energy HUD
- Neon lighting, bloom, particles, cherry petals, procedural music, and sound effects
- Character selection, pause, rematch, victory, and defeat screens

## Project structure

- `src/game.ts` — combat, AI, rounds, input, and camera
- `src/character.ts` — procedural fighter models and animation rigs
- `src/arena.ts` — 3D arena and environment
- `src/effects.ts` — hit sparks and special-move particles
- `src/audio.ts` — procedural Web Audio music and sound effects
- `src/main.ts` — renderer, UI, and application flow
- `src/style.css` — menus, HUD, and responsive presentation
