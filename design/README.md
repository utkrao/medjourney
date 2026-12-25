# MedJourney design

**For:** the founder and whoever picks up design in the founder's own setup.

This folder holds the design that was built on a private Claude Design canvas ("MedJourney Sprint 0 design preview"). It has 14 boards: the homepage, the design system and the AI Trip Planner screens (desktop, phone and a Bengali sample). The design note behind them is `Sprint-1/design/planner-ux-notes.md`. The written design system is `Sprint-0/02-Design-System-v1.md`.

## What's here

| Folder | What it is | How to use it |
|---|---|---|
| `canvas-source/` | The canvas's own files: `canvas.json` (board positions and titles) and one `.dc.html` file per board. Copied from the canvas on 24 Dec 2026. | This is the editable source. The files render inside a Claude Design canvas, not on their own in a browser, because they rely on the canvas's runtime. A developer can still read the layout, copy and styles in them. Fonts load from Google Fonts. |
| `exports/` | Picture and document exports of the boards, downloaded from the canvas by the founder. | Use these to import into Figma (below) or to review the design anywhere. |

## Boards

| File | Board |
|---|---|
| `Main.dc.html` | Homepage |
| `Design-System.dc.html` | Design system v1 |
| `Planner-Options.dc.html` | Planner: options and plan (Sprint 0 preview) |
| `Planner-Mobile.dc.html` | Planner: phone (Sprint 0 preview) |
| `Planner-01-Intake.dc.html` | 01 Intake and planner notice |
| `Planner-02-Progress.dc.html` | 02 Staged progress and streaming |
| `Planner-03-Options.dc.html` | 03 Options comparison |
| `Planner-04-Plan.dc.html` | 04 Plan detail, costs and "Why this?" |
| `Planner-05-Refine.dc.html` | 05 Chat refinement, lock and regenerate |
| `Planner-06-Notices.dc.html` | 06 Notices |
| `Planner-07-Save-Request.dc.html` | 07 Save, sign-up and "Request this journey" |
| `Planner-08-Phone-A.dc.html` | 08 Phone 360: intake to plan |
| `Planner-09-Phone-B.dc.html` | 09 Phone 360: "Why this?", chat, notice, request |
| `Planner-10-Bengali.dc.html` | 10 Bengali sample (360) |

## Getting the design into your own Figma

No tool here produces a native Figma file, and the canvas has no Figma export. These routes work:

1. **Pictures, for reference (simplest).** On the canvas, use the download button above any board, then **All artboards → PNG** (one .zip) and **All artboards → PDF**. Save both into `exports/`. In Figma, drag the PNGs onto a page. They come in as images you can trace over, not editable layers.
2. **Editable layers, board by board.** On the canvas, right-click a board, then **Copy as → SVG**, and paste into Figma. Figma turns SVG into vector layers and text. Do this while you still have the canvas open, or save each SVG into `exports/svg/` first, so you keep them after the move.
3. **Editable layers from HTML.** On the canvas, download a board as **HTML** into `exports/html/`. In Figma, an HTML-to-Figma import plugin (html.to.design is one; check it suits you) can turn the page into layers.

Exports cover the boards only. Sticky notes on the canvas are left out. Their text is also in `canvas-source/canvas.json` under `notes`.
