---
name: RAC workbench
description: Dark instrument for testing resilient average consensus on your own networks
colors:
  canvas: "#08090b"
  panel: "#121418"
  raised: "#1b1e24"
  border: "#2b2f37"
  link: "#3a414c"
  text: "#e6e8eb"
  text-secondary: "#9aa1ab"
  accent: "#2dd4bf"
  on-accent: "#0a0b0d"
  state-normal: "#5aa9ff"
  state-attacker: "#ff6b5e"
  state-accused: "#ffbf47"
  state-undefined: "#8b93a0"
  export-bg: "#ffffff"
  export-text: "#1c1c1a"
  export-normal: "#1f5fbf"
  export-attacker: "#b8232f"
  export-accused: "#8a5a00"
  export-undefined: "#6b7280"
typography:
  title:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1.25
  heading:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.3
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
  data:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.sm}"
    padding: "6px 16px"
  button-secondary:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "12px"
  node:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
    rounded: "9999px"
    size: "44px"
---

# RAC workbench design

Agreed with the project team on 5 December 2026. Replaces the light workbench look. Layout,
motion and build stages are in [docs/plans/2026-12-05-instrument-design.md](docs/plans/2026-12-05-instrument-design.md).

## Overview

A dark, precise instrument in which the network is alive. The mood comes from a near-black
canvas, thin borders and one teal accent, after a reference the team chose: a dark graph
analytics tool with a canvas, feed, timeline and table. Every colour and every movement carries
meaning about the algorithm; nothing is decorative. Dark theme only for now; exported figures
are light.

## Colors

- **Surfaces:** canvas, panel and raised are three steps of near-black. No gradients or glows.
- **Text:** main text 15:1 on panels, secondary 7.1:1.
- **Accent (teal):** actions, the selected node ring and focus. Only one filled button per view
  (Run). Teal never marks a node state, so blue means only "normal node".
- **State colours** (all at least 6:1 on panels): blue normal, red attacker, amber honest node
  accused, grey undefined. Red and amber pass colour-blind separation; marks back them up.
- **Links** are deliberately faint (1.8:1) so nodes and messages stand out.
- **Exports** use the light set, all at least 4.8:1 on white.

## Typography

IBM Plex Sans for the interface and IBM Plex Mono for numbers, steps and node IDs, so values
line up. Both are bundled with the app (works offline). Scale: 22 / 16 / 14 / 12 px.

## Layout

Icon rail, collapsible setup panel, the network canvas taking about two thirds of the height,
the verdict and event feed on the right, a curve timeline under the canvas, and a data drawer
closed at the bottom. Details in the plan file.

## Elevation & Depth

Flat. Depth comes from the three surface steps and 1px borders. Floating elements (node card,
command bar, menus) use `raised` with one soft shadow `0 8px 24px rgb(0 0 0 / 0.45)`.

## Shapes

Every node is a circle. States differ by fill, ring style and a mark:

| State | Circle | Mark |
|---|---|---|
| Normal | blue ring, dark centre | none |
| Attacker | solid red | A |
| Attacker detected | solid red | ✕ |
| Honest node accused | solid amber | ! |
| Undefined | dashed grey ring | ? |
| Two-faced attacker | outer ring split: blue arc to truth-hearers, red arc to lie-hearers | A |
| Selected | extra teal ring outside | |

Messages on links are small dots; the lie is a red diamond. Corners: 6px controls, 8px panels,
12px floating cards.

## Components

Buttons, inputs, tabs, the node card, the command bar, feed items, the timeline strip and the
data drawer. Every interactive component has default, hover, focus (teal ring), active,
disabled and loading states. Icons come from one outline icon set; no text symbols as icons.

## Do's and Don'ts

- Do show the verdict and "inside or outside the paper's guarantees" whenever a result shows.
- Do make every movement show something the algorithm does; respect reduced motion.
- Do keep exports light and readable in black and white.
- Don't add colours for decoration, gradients, glows or glass.
- Don't use teal for node states, or blue for actions.
- Don't show invented data (avatars, users, statistics).
