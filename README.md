# Cryptography Simulations Hub — The Thinking Experiment

Interactive, zero-build web simulations for **Introduction to Cryptography** (high school 13-day inquiry course).

**Live Hub:** [https://thinking-experiment-sims.github.io/cryptography-simulations-hub/](https://thinking-experiment-sims.github.io/cryptography-simulations-hub/)  
**Companion Course Site:** [https://thinking-experiment-sims.github.io/intro-crypto-course/](https://thinking-experiment-sims.github.io/intro-crypto-course/)

## Included Simulations (Course Arc)

| Day | Phase | Simulation | Path |
|---|---|---|---|
| Day 2 | Phase 1 · Rearranging | **Spartan Scytale** (3D rod + 2D grid + 5 challenges) | `sims/scytale/` |
| Day 3 | Phase 1 · Substituting | **Caesar Wheel** (Interactive SVG wheel + 4 challenges) | `sims/caesar/` |
| Day 4 | Phase 2 · The Pivot (Attack) | **Frequency Analysis Lab** (EN/ES/FR/DE, bigrams, validation, encode) | `sims/frequency/` |
| Day 5 | Phase 3 · Strengthening | **Vigenère Cipher Studio** (Tabula Recta + live frequency + Kasiski "Crack it" tab) | `sims/vigenere/` |
| Day 9 | Phase 4 · Public Key | **Diffie–Hellman Key Exchange** (BigInt, Web Worker attack, 600-digit scale, MITM) | `sims/diffie-hellman/` |
| Day 12 | Phase 4 · Quantum | **Quantum Key Distribution (BB84)** (Eve f%, Noise n%, up to 10,000 photons, log QBER plot) | `sims/quantum/` |

## Architecture & Design System

- **Zero build step:** Plain HTML, CSS, and vanilla JavaScript. Open `index.html` directly via `file://` or serve statically on GitHub Pages.
- **Shared Thinking Experiment palette:** Uses `src/css/sim-core.css` (teal `#0f7e9b` + amber `#d67b19`, blueprint background `#e9f4fb`, light + dark mode persisted in `localStorage['te-theme']`).
- **Pure logic + unit tests:** All cipher transformations, bijective sample generators, and BB84 quantum measurement logic live in `src/js/crypto.js` and are tested with `node:test`.

## Running Tests Locally

```bash
npm test
```

## Documentation

See [`CRYPTOGRAPHY.md`](CRYPTOGRAPHY.md) for teacher-facing models, worked classroom examples, and common student misconceptions addressed in each simulation.
