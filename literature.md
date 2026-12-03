# Literature check: equivocation against detection-based resilient average consensus

Date of search: 24 Nov 2026. Method: web search and reading summaries only. IEEE Xplore, Google Scholar and the base paper's full citation list were NOT accessible, so "not found" is not "does not exist". Check each claim against the full text before quoting it.

Base paper: Yuan and Ishii, "Resilient Average Consensus with Adversaries via Distributed Detection and Recovery", arXiv:2405.18752, IEEE TAC 70(1), 2025.

## Summary table

| Paper | What it does | Covers a two-faced liar (equivocation)? |
|---|---|---|
| Yuan and Ishii, base paper (TAC 2025) | Algorithms 1-3. Says a Byzantine node can send different values to different neighbours and studies the "malicious" model (same message to all) instead. | No, out of scope by design. |
| Yuan and Ishii, "Secure Consensus with Distributed Detection via Two-hop Communication" (Automatica 2021, arXiv:2101.05087) | Earlier two-hop detection paper. Same malicious vs Byzantine distinction. | No, same malicious model. |
| Dibaji, Safi, Ishii 2019, "Resilient distributed averaging" | Byzantine average consensus. The only Byzantine method in the base paper's comparison table. Uses flooding. | Yes, but a different and heavier approach (flooding), not running-sum detection and recovery. |
| Hadjicostis and Dominguez-Garcia, "Trustworthy Distributed Average Consensus based on Locally Assessed Trust Evaluations" (CDC 2022, arXiv:2309.00920) | Nearest relative. Running-sum scheme with a broadcast assumption. Admits an honest node can become "possibly untrustworthy" when neighbours give conflicting reports; handled by argument, not a full proof. Assumes no two malicious nodes are neighbours. | No. |
| Hadjicostis et al., "Shadow Banning in Directed Graphs for Fault-Tolerant Averaging" (ECC 2025) | Newer running-sum detection scheme. Does not explicitly address Byzantine behaviour or false accusation from manipulated two-hop data. | No. |
| Yuan, Ishii and Wang, "Robust Average Consensus under Byzantine Attacks" (CDC 2024, doi:10.1109/CDC56724.2024.10886555) | By the base paper's authors. Surplus-based averaging with running sums under Byzantine attacks on directed graphs. Detection is ASSUMED (Assumption 3.1). Full text read. | Averaging only. No Byzantine detection algorithm. |
| Local-broadcast model papers (Khan, Tseng, Vaidya and others, e.g. arXiv:1903.11677) | Byzantine agreement. Equivocation is possible when messages are not overheard by other neighbours; under local broadcast, conflicting information can be detected. | Yes, but for Byzantine agreement, not average consensus. |

## Two near-misses to read closely
- arXiv 2309.00920, Section V: how conflicting reports from neighbours are handled.
- ECC 2025 Shadow Banning: false-accusation discussion.

## CDC 2024 paper, read in full (3 Dec 2026)
- Threat model: Byzantine, including different values to different neighbours. The authors call it reasonable for point-to-point networks.
- Detection is not solved: Assumption 3.1 assumes some detection function lets every normal node find all Byzantine in- and out-neighbours by an unknown time.
- Section III.D: they say generalising two-hop detection to ratio consensus (the base paper) is "possible for the malicious model only". Byzantine detection needs more redundancy in the graph, or a signature mechanism. Both are suggestions, not designed or tested.
- Section V: a detection scheme for Byzantine agents is listed as future work.
- Averaging is surplus-based, not the ratio consensus of Algorithm 1. Convergence proof omitted for space.
- Fig. 1 is a 7-node example where node 7 sends two different values to its neighbours; detection there is assumed, not computed.
- Only one citing paper found (Semantic Scholar): multi-armed bandits, also relies on correct detection.

## Our run of Algorithm 3 on the CDC Fig. 1 graph
- The graph does NOT satisfy Assumption 4 (24 violations, f = 1), so this is outside Algorithm 3's guarantees. The CDC paper never claims otherwise.
- Node 7 lying to all three neighbours (two different values): all three flag it, final average correct (2).
- Node 7 lying to only one or two neighbours: only the lied-to nodes flag it, no honest node is accused, but normal nodes settle on 3 (the average including node 7) instead of 2.
- Our ratio-consensus averaging (Algorithm 1) is used, not the CDC surplus-based averaging. Attack values and times are ours.

## What this means for novelty
- Not new: the idea of equivocation, and that broadcast and Byzantine models differ.
- Not new: that the base paper's detection does not extend to Byzantine nodes. The CDC 2024 paper says so itself (see below).
- Possibly new: a concrete demonstration that Algorithm 3 blames honest nodes when one liar deceives only some of its neighbours, including under the literal reading of Step 1a (425 of 425 single-victim runs gave false flags).
- What we add: HOW Algorithm 3 fails (it accuses honest nodes, not only misses the liar), measured on many graphs.
- Suggested wording: "The authors note their detection covers only the malicious model; we show and measure how Algorithm 3 of Yuan and Ishii misfires under equivocation." Avoid claiming a general vulnerability of detection-based consensus.
- Framing question for the supervisor: broadcast is realistic for wireless links, so when can equivocation actually occur (point-to-point links)? A natural FYP-II defence is to force messages to be overheard by neighbours, as the local-broadcast papers suggest.

## Citing papers (checked 3 Dec 2026)
Source: Semantic Scholar, 25 citing papers. Screened by title and abstract only (one had no abstract). Google Scholar showed a CAPTCHA, so it was not checked and may list more.

- No abstract mentions equivocation or false accusation.
- Closest: the CDC 2024 paper (read in full, see above).
- Also related, abstract read: "Secure Average Consensus with Mass Re-Allocation" (ECC 2025, uses a verifier with authentication challenges); "Active Secure Neighbor Selection in Multi-Agent Systems with Byzantine Attacks" (arXiv:2511.19522, resilient control, not average consensus); "Securing Trust-Based Resilient Algorithms Against Smart Malicious Agents" (L-CSS 2025, intermittent liars, trust observations).
- Title only: "Byzantine-resilient random number generation via average consensus" (Systems and Control Letters, doi:10.1016/j.sysconle.2026.106649). Publisher page refused access.

## Google Scholar comparison (user screenshots, 3 Dec 2026)
30 citing items. They cover all of the Semantic Scholar list (its two Prox-DBRO-VR versions appear once) plus 6 more, screened by title and snippet only:
- Lee and Panagou, "Minimal construction of graphs with maximum robustness" (TAC 2026).
- Wang et al., "Dual-Channel Dynamic Event-Triggered Bipartite Consensus ..." (IoT Journal 2026).
- Gao et al., "Open Multiagent Systems Under False Data Injection Attacks" (IEEE Transactions 2026).
- Wu et al., "Resilient Consensus of Open Multiagent Systems: A Dynamic Topology Reconfiguration Approach" (IEEE Transactions 2026).
- Akgun, "Trust-Based Algorithms for Resilient Multi-Agent Systems" (Harvard, 2025).
- Song, "Achieving Resilience for Cyber-Physical Systems: Offline and Online Approaches" (2025).

None of the six appears to address equivocation against detection with recovery. The CDC 2024 paper has since been read.

## Not checked
- Full text of other citing papers.
- Keyword search within the Google Scholar citing articles (Byzantine, equivocation, false accusation).

## Links
- https://arxiv.org/abs/2405.18752
- https://arxiv.org/abs/2101.05087
- https://arxiv.org/abs/2309.00920
- https://aledan.ece.illinois.edu/files/2025/08/ECC_2025.pdf
- https://arxiv.org/abs/1903.11677
