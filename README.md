# Letter Bingo

Letter Bingo is an offline React, TypeScript and Vite alphabet game for children and families. It supports English, Simplified Chinese and Japanese UI; uppercase, lowercase and mixed letter modes; 3x3, 4x4 and 5x5 boards; and local female/male letter recordings.

## Install and run

Run `npm install`, then `npm run dev`. Use `npm run build` for a production build, `npm test` for Vitest, `npm run audio:validate` for the A-Z audio check, and `npm run test:e2e` for Playwright. Run `npx playwright install chromium` once if the browser is missing.

## Game, themes and audio

The four themes are Orbital Command, Mecha Circuit, Crystal Garden and Dream Atelier. Each changes board geometry, palette, ambient R3F scene, Web Audio feedback and Bingo celebration treatment. The background-music switch starts a local Web Audio ambient loop only after a user gesture. It has no network, provider, copyright or asset dependency; its enabled preference is stored locally. The source letter files remain in `asset/audio/letters`; Vite copies used by the game are in `public/audio/letters`.

Generated visual assets are kept in `src/assets/generated`. Runtime backgrounds use 1280px WebP variants (33-98 KB each); the original generated PNG files are retained as source material. Theme image and R3F scene imports are lazy-loaded. The verified production build has a roughly 207 KB main JavaScript chunk before gzip and a separate 3D chunk; Vite still reports that the async 3D chunk exceeds its advisory threshold.

## Screenshots and verification

Eight current game-stage screenshots are in `test-results/visual`: desktop and mobile renders for all four themes. The latest checks passed: build, 11 Vitest tests, Playwright game and visual flows, and 26/26 A-Z files for each voice. Playwright runs with one worker intentionally because parallel local server startup was unreliable on this workstation.

## Agent handoff and monitoring

`handoff.md` is the shared source of progress, ownership, test results and next action. Run `powershell -ExecutionPolicy Bypass -File scripts/agent-watch.ps1 -Once` for a safe one-time status check, or `powershell -ExecutionPolicy Bypass -File scripts/start-agent-watch.ps1` to start the guarded 10-minute watcher. It writes to `logs/agent-orchestrator.log`, prevents a second watcher with `.agent-watch.lock`, detects `.agent-lock`, and records a concrete Codex or Claude takeover action after 20 minutes without handoff updates. It never recursively launches agents.

Codex implements, tests and updates the handoff; Claude reviews visual, accessibility and interaction evidence before returning ownership to Codex. Do not edit source audio files. Fullscreen relies on the browser Fullscreen API, and browser audio may require an explicit toggle after a page reload.
