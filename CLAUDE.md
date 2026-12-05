# RAC-Simulator: project context for Claude Code

## What this is
Final year project (FAST-NUCES Karachi) by Sameer Rajani (group leader), Minaal Fatima Jilani and Hamza Nasir Lodi. Supervisor: Abuzar Zafar. FYP-I defence Jan 2027, FYP-II June 2027.

Topic: Resilient Average Consensus (RAC). Base paper: Yuan and Ishii, arXiv:2405.18752, IEEE TAC 70(1), 2025. An earlier FYP proposal was rejected for lacking novelty, so novelty claims must be careful and honest.

Plan: FYP-I = working simulator and toolkit plus a seeded vulnerability proof of concept (equivocation / two-faced liar). FYP-II = attacker optimization plus a learned detector, possibly an equivocation-resistant defence.

## Code map
- `rac_sim/`: graph, agent, attacks, detectors, alg2, alg3, sim, paper (graphs from the paper's figures), validate (checks a user network against the paper's conditions).
- `webapp/`: web app (design in `docs/plans/`). `backend/` is a FastAPI server over `rac_sim`; `frontend/` is the React page: a dark workbench with an animated network, timeline, event feed, Story mode, command bar, compare and export (visual system `DESIGN.md`, product facts `PRODUCT.md`, plan `docs/plans/2026-12-05-instrument-design.md`; tests: `npm test` there). Build it with `npm install && npm run build` in `webapp/frontend`. Tests: `python -m pytest webapp/tests`.
- `tests/`: run with `python -m pytest -m "not slow"` (238 passing at last run with the slow one, including `webapp/tests`). On Windows use `python`, not `python3`.
- `experiments/`: equivocation sweeps, ablation, literal Step 1a check (`literal_step1a.py`).
- `run_demo*.py`, `draw_*.py`, `reproduce_paper.py`: figures. `literature.md`: literature check.
- Alg 1 = averaging with recovery. Alg 2 = shared-noticeboard detection (undirected, f-total). Alg 3 = fully distributed detection (directed, f-local).

## Our three Alg 3 interpretation decisions (1 confirmed by supervisor; 2 and 3 awaiting confirmation)
1. Accept a relayed value or ID once at least f+1 copies agree (paper first says more than m/2, then for f-local says at least f+1 distinct in-neighbours, Sec. V-A). Confirmed by supervisor, Dec 2026.
2. "Faulty reporter" = relay whose report contradicts what node i knows; a missing report is blamed only if i `can_verify` it.
3. "For the second time" = one-step grace: a mismatch must persist more than one step. Claims are judged against knowledge at the START of the step.
Questions for the supervisor are in the FYP Project doc `questions-for-abuzar.md`.

## Key findings so far
- All Section VI experiments of the paper reproduce (close, not identical).
- Equivocation (a liar that deceives only some out-neighbours) makes Alg 3 flag honest nodes: 425/425 single-victim runs, robust to grace 0/1/3/10, to switching off `can_verify` (decision 2) and to a literal Step 1a reading. `can_verify` is still needed: without it honest nodes flag each other on the paper's Fig. 6(a) graph. Broadcast (all neighbours lied to) is handled correctly.
- Many-seed harness (`experiments/harness.py`, 300 random Assumption-4 graphs, 8/10/12 nodes, 3000 runs): no attacker and lie-to-all were 100% correct; lie to one out-neighbour gave false flags in 900/900; lie to some in 45% (42 to 49%). The attacker was flagged by some neighbour after 1 step in every attack run. In 87% of lie-to-one runs some honest node's estimate ends undefined. Random graphs are dense.
- Wording to use: "Algorithm 3 misfires under equivocation", not a general vulnerability of detection-based consensus. Literature search found no direct prior work (see `literature.md`), but other citing papers were screened by abstract only.

## Open items
- Literal-mode Step 1b not tested. Eq. 8, 9, 10 checked against the typeset arXiv PDF (3 Dec 2026): code matches. IEEE published version not compared.
- Why only victim pair (1,2) on Fig 5b is CORRECT is untraced.
- CDC 2024 Byzantine paper (Yuan, Ishii, Wang) read: it assumes detection, says two-hop detection works for the malicious model only, and leaves Byzantine detection as future work. So do NOT claim we discovered that Algorithm 3 does not cover Byzantine nodes; our contribution is showing and measuring how it fails. Byzantine detection is a candidate FYP-II target.
- Citing papers screened via Semantic Scholar and Google Scholar (30 items, titles, abstracts or snippets only). No equivocation overlap seen.
- Next build steps: web demo, report writing, roles for Minaal and Hamza.

## Working rules
- Do not overstate novelty. Lemma 1 of Alg 2 is the paper's own result, not ours.
- Keep paper-reproduction tests green before and after any change to `alg2.py` or `alg3.py`.
- The user prefers short, plain-language explanations. Avoid double hyphens.
