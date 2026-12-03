# Algorithm 3 evaluation: 300 random graphs, 3000 runs

| scenario | runs | correct | false flag (95% CI) | wrong average | no consensus | some neighbour detects attacker | median steps | all neighbours detect | median honest pairs flagged | estimate undefined | median error (defined runs) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| clean | 300 | 100.0% | 0.0% (0.0% to 1.3%) | 0.0% | 0.0% | n/a | n/a | n/a | 0 | 0.0% | 1.91e-14 |
| broadcast | 900 | 100.0% | 0.0% (0.0% to 0.4%) | 0.0% | 0.0% | 100.0% | 1 | 100.0% | 0 | 0.0% | 2.13e-14 |
| partial | 900 | 54.7% | 45.3% (42.1% to 48.6%) | 0.0% | 0.0% | 100.0% | 1 | 95.8% | 0 | 45.0% | 2.33e-14 |
| single | 900 | 0.0% | 100.0% (99.6% to 100.0%) | 0.0% | 0.0% | 100.0% | 1 | 0.0% | 13 | 87.1% | 4.39 |

Error is the largest gap between a normal node's final estimate and the true average of the normal nodes. An estimate is undefined when some normal node's z falls to zero; those runs are left out of the median error.

## False-flag rate by graph size

| nodes | clean | broadcast | partial | single |
|---|---|---|---|---|
| 8 | 0/100 | 0/300 | 139/300 | 300/300 |
| 10 | 0/100 | 0/300 | 140/300 | 300/300 |
| 12 | 0/100 | 0/300 | 129/300 | 300/300 |
