"""Figures for the evaluation harness.

  python experiments/harness_plot.py            # reads harness_results.csv, writes harness.png
"""
import csv, os, sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, ".."))
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

INK, MUTED, GRID = "#191919", "#666666", "#e6e6e6"
# outcome = state, so status colours; every segment is also labelled
OUTCOME = [("CORRECT", "correct", "#0aac23"), ("FALSE_FLAG", "honest node flagged", "#dc3c3d"),
           ("WRONG_AVG", "wrong average", "#fbb315"), ("NO_CONSENSUS", "no consensus", "#f18a59")]
ATTACKS = [("broadcast", "lie to all", "#257de0"), ("partial", "lie to some", "#f47230"),
           ("single", "lie to one", "#00b894")]
NAMES = {"clean": "no attacker", **{k: v for k, v, _ in ATTACKS}}


def load(path):
    with open(path, newline="") as fh:
        return list(csv.DictReader(fh))


def main(directory=HERE):
    rows = load(os.path.join(directory, "harness_results.csv"))
    by = {s: [r for r in rows if r["scenario"] == s] for s in NAMES}
    plt.rcParams.update({"font.size": 9, "text.color": INK, "axes.labelcolor": INK,
                         "xtick.color": MUTED, "ytick.color": MUTED, "axes.edgecolor": GRID})
    fig, (a, b, c) = plt.subplots(1, 3, figsize=(14, 4.2), gridspec_kw={"width_ratios": [1.35, 1, 1]})

    # (a) outcome share
    order = ["clean", "broadcast", "partial", "single"]
    left = np.zeros(len(order))
    for key, label, colour in OUTCOME:
        share = np.array([Counter(r["outcome"] for r in by[s])[key] / len(by[s]) * 100 for s in order])
        if not share.any():
            continue
        a.barh(range(len(order)), share, left=left, color=colour, label=label, height=0.62,
               edgecolor="white", linewidth=1.5)
        for y, (l, v) in enumerate(zip(left, share)):
            if v >= 8:
                a.text(l + v / 2, y, f"{v:.0f}%", ha="center", va="center", fontsize=9,
                       color="white" if key == "FALSE_FLAG" else INK, fontweight="bold")
        left += share
    a.set_yticks(range(len(order)), [f"{NAMES[s]}\n({len(by[s])} runs)" for s in order])
    a.invert_yaxis(); a.set_xlim(0, 100); a.set_xlabel("share of runs (%)")
    a.set_title("Outcome", loc="left", fontweight="bold", pad=24)
    a.legend(loc="lower left", bbox_to_anchor=(0, 1.0), ncol=4, frameon=False, fontsize=8)

    # (b) false-flag rate by how the lie is split over the attacker's out-neighbours
    VMAX, TMAX = 7, 6                                   # last row / column means "this many or more"
    hit, total = np.zeros((VMAX, TMAX + 1)), np.zeros((VMAX, TMAX + 1))
    for s, _, _ in ATTACKS:
        for r in by[s]:
            lied = len(r["victims"].split())
            cell = (min(lied, VMAX) - 1, min(int(r["out_degree"]) - lied, TMAX))
            hit[cell] += r["outcome"] == "FALSE_FLAG"; total[cell] += 1
    rate = np.ma.masked_where(total == 0, 100 * hit / np.maximum(total, 1))
    ramp = LinearSegmentedColormap.from_list("blue", ["#eef5fe", "#9dc8f7", "#338ced", "#0e3d7e"])
    b.pcolormesh(rate, cmap=ramp, vmin=0, vmax=100, edgecolors="white", linewidth=1.5)
    for (y, x), n in np.ndenumerate(total):
        if n:
            b.text(x + 0.5, y + 0.5, f"{rate[y, x]:.0f}%\nn={n:.0f}", ha="center", va="center",
                   fontsize=6.5, color="white" if rate[y, x] > 55 else INK)
    b.set_xticks(np.arange(TMAX + 1) + 0.5, [str(t) for t in range(TMAX)] + [f"{TMAX}+"])
    b.set_yticks(np.arange(VMAX) + 0.5, [str(v) for v in range(1, VMAX)] + [f"{VMAX}+"])
    b.set_xlabel("out-neighbours told the truth")
    b.set_ylabel("out-neighbours lied to")
    b.set_title("Runs with an honest node flagged", loc="left", fontweight="bold", pad=24)

    # (c) final error: cumulative share of runs, log x so exact and wrong runs both show
    floor = 1e-15
    for s, label, colour in ATTACKS:
        err = np.sort([max(float(r["error"]), floor) for r in by[s] if r["error"] != ""])
        share = np.arange(1, len(err) + 1) / len(by[s]) * 100
        c.step(np.r_[floor, err, 1e3], np.r_[0, share, share[-1] if len(share) else 0],
               where="post", color=colour, lw=2, label=label)
    c.set_xscale("log"); c.set_xlim(floor, 1e3); c.set_ylim(0, 104)
    c.set_xlabel("final error (largest over normal nodes)\ncurves stop below 100% where estimates are undefined")
    c.set_ylabel("runs with error at most this (%)")
    c.set_title("Error in the final average", loc="left", fontweight="bold", pad=24)
    c.legend(loc="lower left", bbox_to_anchor=(0, 1.0), ncol=3, frameon=False, fontsize=8)

    b.spines[:].set_visible(False); b.tick_params(length=0)
    for ax in (a, c):
        ax.spines[["top", "right"]].set_visible(False)
        ax.grid(axis="x" if ax is a else "y", color=GRID, lw=0.8)
        ax.set_axisbelow(True); ax.tick_params(length=0)
    graphs = len({r["graph"] for r in rows})
    fig.suptitle(f"Algorithm 3 on {graphs} random graphs satisfying Assumption 4 (f = 1)",
                 x=0.01, ha="left", fontsize=11, fontweight="bold")
    fig.tight_layout(w_pad=2.5)
    path = os.path.join(directory, "harness.png")
    fig.savefig(path, dpi=160)
    print("wrote", path)


if __name__ == "__main__":
    main(*sys.argv[1:2])
