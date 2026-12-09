# QSflix

**Visualise before you measure.** An interactive visual learning platform for quantity surveying students, starting with UiTM. Live at https://qsflix.dpdns.org

## What's here

| Path | What it is |
|---|---|
| `index.html` | Landing page with the element viewer and the take-off sheet (#takeoff): pad footing, strip footing, column, site clearance and WBLFF |
| `lab/site-clearance/` | **Site Clearance Lab** (Pembersihan Tapak): 3D site with undergrowth, trees, stumps and hedges, measured to SMM2 D.2–D.5 |
| `lab/wblff/` | **WBLFF Lab**: topsoil, reduce level, trench, rock, water, blinding, foundation, formwork, brickwork, DPC, hardcore, DPM, bed |
| `lab/engine.js` | Shared engine: 3D scene, take-off, Dig & Merge, dimension paper, rounds |
| `lab/scenarios/` | One data file per site version (SC-1, SC-2, random, WB-1, WB-2, WB-3) |

## How the labs teach

1. **One by one (Satu-satu).** Every tree, stump, hedge run, area and trench run is taken off on its own and starts as timesing `1/`.
2. **Precise description match.** Lines merge only when every field of the description is identical. If they differ, the different words show in red with the SMM2 rule.
3. **Timesing grows.** Equal lines become `1/·1/` and then `2/`. Different dimensions sit under one description. Trench runs can be added in the waste column into one girth, with corner adjustments.
4. Each merge shows a check: Σ squaring of the pieces = the merged squaring.

Rounds: Count (site clearance), Dig & Merge, Sort (optional), Order, Square it, Query list.

## Adding a site version

Copy a file in `lab/scenarios/`, change the outline, entities and pieces, and import it in the lab page. No engine changes are needed.

Measured to SMM2 (Malaysia), following the UiTM DQS101 notes. Built with Three.js 0.160.
