# Dry-Pen — Hustle Craft

A local-first dark chalkboard desktop teaching & presentation whiteboard built for technical educators, live sessions, and tutorial recording.

## Download (Windows)

Download the latest standalone Windows installer (`Dry-Pen-Setup-*.exe`) from [**Releases**](https://github.com/tanwarronak/dry-pen/releases/latest).

> If Windows SmartScreen appears on first launch of an unsigned build, click **More info → Run anyway**.

## Features

- **Textured Dark Chalkboard Stage (16:9)** — plus Clean Dark, Dot Grid, and Crisp Whiteboard themes.
- **Persistent Top-Left Brand Header** — defaults to **Hustle Craft** (customizable brand name, accent color, logo upload, and corner placement).
- **Smooth Pressure-Sensitive Ink** — Dry-Pen, Soft Chalk, Highlighter, Stroke Eraser (+ stylus barrel-button eraser), and a live color-matched chalk point cursor.
- **Teaching & CS Primitives** — Two-tone inline multi-color slide text (`{gold:Dynamic }Programming`), bullet lists, curved & straight arrows, geometric shapes, 1D/2D indexed Array / DP Table generator, and a fading Laser Pointer.
- **Base Layer vs. Ink Layer** — Clear handwritten annotations (`Ctrl+Shift+Backspace`) while keeping prepared slide titles, DP tables, and imported PDFs intact.
- **Multi-Slide Deck & Zen Recording Mode** — Collapsible thumbnail strip, keyboard navigation (`←`/`→`), and zero-chrome fullscreen recording mode (`Tab` / `F11`).
- **Local-First `.drypen` Files, PDF Import & Exports** — Native Save/Open dialogs, `.drypen` file association, crash-recovery auto-save, multi-page PDF import, and branded PNG (`1080p`/`4K`), SVG, and multi-page PDF exports.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `1` – `5` | Chalk White, Hustle Gold, Electric Cyan, Warm Coral, Fresh Mint |
| `P` / `C` / `H` | Dry-Pen / Soft Chalk / Highlighter |
| `E` / `L` | Stroke Eraser / Fading Laser Pointer |
| `A` / `S` / `R` / `O` / `N` | Curved Arrow / Straight Arrow / Rect / Ellipse / Line |
| `G` / `T` / `V` | Array Table / Slide Text / Select & Move |
| `[` / `]` | Decrease / Increase stroke size |
| `←` / `→` | Previous / Next slide |
| `Tab` / `F11` | Toggle Zen Recording Mode / Fullscreen |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |
| `Ctrl+Shift+Backspace` | Clear ink only (keeps base slide text/PDFs) |
| `Ctrl+S` / `Ctrl+O` | Save / Open `.drypen` deck |

## Local Development & Packaging

```powershell
npm install
npm run dev        # Start Vite dev server (http://localhost:1420)
npm test           # Run Vitest unit tests
npm run build      # Typecheck & build frontend bundle
npm run dist:win   # Build standalone Windows NSIS installer (release/Dry-Pen-Setup-*.exe)
```
