# Workbench redesign

Date: 5 December 2026. Status: built on branch `webapp-workbench`. Replaces the screen, and
extends the purpose, of [the first design](2026-12-03-web-frontend-design.md).

## Purpose

A research tool that others can use: set up an experiment, trust the result, repeat it and take
the data away. Hosting is wanted and will be handled separately.

## Screen (layout A, "workbench")

- **Top bar:** experiment name, undo, redo, new, open, save, guide, Run.
- **Left:** tabs Network (preset, starting values), Attack (attackers, who hears the lie,
  compare), Settings (algorithm, f, steps).
- **Centre:** editing tools and the condition badge, the network, then a timeline with jump
  buttons and the chart, zoomed on the early part.
- **Right:** a plain-language verdict, the selected node (value, what it did, why it was
  accused) and the list of runs.

## Behaviour

- After an edit the last result stays, marked out of date, with a button to restore its setup.
  The drawing shows run states only when the setup matches the run.
- Accusation arrows show what is new at the current step; a selected node shows its history.
- An experiment file holds network, attackers and settings. Files saved earlier (network only)
  still open. The current experiment is also kept in the browser.
- Runs are kept in the browser (IndexedDB) until removed, and removal can be undone. Any two can
  be compared. "All neighbours vs only one"
  runs both and compares them.
- Every result states whether it was inside the paper's guarantees. A gap that is still shrinking
  reads as "still converging", not as a failure.
- Nodes can be selected with the keyboard, and nodes and links added from forms.
- Export: settings, condition check, page build and the full result (JSON), values (CSV), accusations (CSV), chart (SVG).

## Not built

Batch runs, attack types other than the one-time lie, hosting
limits, and a Playwright click-through.
