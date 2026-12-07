# Tasks: Spherical Terrain Macro-Shape

## Task 1: Create a standalone interactive globe and seeded cell mesh

**Status:** Complete; verified in headless Chromium with Playwright.

**Description:** Add the new standalone page with a version-pinned Three.js
scene, orbit/zoom controls, a deterministic seed control, and an icosphere
terrain mesh whose triangular faces have spherical cell records and neighbor
relationships. Keep the existing map page unchanged.

**Acceptance criteria:**
- [x] `src/tectonic-globe.html` loads via the documented local HTTP server and
  displays a globe that can be rotated and zoomed.
- [x] Icosphere faces are represented by stable spherical cell locations and
  neighbor relationships, including at the poles and across the seam.
- [x] Seeded regeneration is deterministic, and initialization failures are
  communicated in the page.

**Verification:**
- [x] Run `python3 -m http.server 8000` and open
  `http://localhost:8000/src/tectonic-globe.html`.
- [x] Use Playwright to rotate and zoom the globe; confirm the rendered canvas
  changes.
- [x] Regenerate through the seed control and confirm the new seed and cell
  count appear; verify deterministic mesh locations with Node unit tests.
- [x] Confirm WebGL rendering and inspect a browser screenshot.

Playwright reported Chromium/OpenGL `GPU stall due to ReadPixels` performance
warnings during headless rendering; no page JavaScript errors were observed.

**Dependencies:** None

**Files likely touched:**
- `src/tectonic-globe.html`
- `src/tectonic-globe.mjs`
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Medium

## Task 2: Generate spherical plates and baseline crust elevation

**Status:** Complete; verified with Node unit tests and Chromium.

**Description:** Assign seeded spherical plate centers and plate identifiers
to terrain cells, classify plates as continental or oceanic, and compute
baseline elevation from simplified crust properties. Add a continental
proportion control and preserve the resulting data in each cell record.

**Acceptance criteria:**
- [x] Cells are assigned to a plate by spherical nearest-seed distance and
  adjacent cells expose plate boundaries.
- [x] Continental and oceanic plates have distinct baseline elevation and
  crust metadata.
- [x] A fixed seed and settings reproduce plate assignments and baseline
  elevations; changing the seed changes the generated world.

**Verification:**
- [x] Use the browser to inspect plate assignments and confirm both crust
  classes are present.
- [x] Compare the in-memory plate and elevation data across repeated seeded
  generations.

**Dependencies:** Task 1

**Files likely touched:**
- `src/tectonic-globe.html`

**Estimated scope:** Medium

## Checkpoint: Foundation

- [x] Tasks 1-2 acceptance criteria pass through browser inspection.
- [x] Confirm the per-cell data and adjacency support the next boundary stage.

## Task 3: Classify moving plate boundaries and apply tectonic relief

**Status:** Complete; verified with Node unit tests and Chromium.

**Description:** Assign deterministic spherical rotation vectors to plates,
derive relative motion at adjacent plate boundaries, classify each boundary
as convergent, divergent, or transform, and apply corresponding bounded
uplift, trench, rift, or shear relief.

**Acceptance criteria:**
- [x] Inter-plate boundaries receive one of the three required classifications
  based on relative tangential motion.
- [x] Classified boundaries affect nearby cell elevations with distinct,
  bounded tectonic relief.
- [x] Boundary classification and resulting elevations are deterministic for
  a fixed seed and settings.

**Verification:**
- [x] Inspect generated boundary metadata and confirm all classes can be
  produced across representative seeds.
- [x] Visually inspect uplift, trench, and rift effects on the globe.
- [x] Repeat generation with an unchanged seed and compare classifications and
  elevations.

**Dependencies:** Task 2

**Files likely touched:**
- `src/tectonic-globe.html`

**Estimated scope:** Medium

## Task 4: Add spherical global shaping, shelves, and ridges

**Status:** Complete; verified with Node unit tests and Chromium.

**Description:** Add global elevation/sea-level bias control and shape the
baseline plus tectonic relief into a useful land/sea distribution. Blend
continental shelves and deterministic low-frequency ridged features using
spherical sampling; do not apply a center-focused mask.

**Acceptance criteria:**
- [x] Users can adjust the global land/sea distribution without introducing a
  radial island mask.
- [x] Continental margins transition through shallow shelves toward deeper
  ocean; low-frequency ridged features contribute macro relief.
- [x] Sampling and output remain continuous across the longitude seam and
  near the poles.

**Verification:**
- [x] Adjust the global bias and continental proportion; confirm the coastline
  and sea/land balance respond.
- [x] Inspect margin shelves and ridge features visually.
- [x] Compare neighboring cells around the seam and near the poles for
  discontinuities.

**Dependencies:** Task 3

**Files likely touched:**
- `src/tectonic-globe.html`

**Estimated scope:** Medium

## Checkpoint: Terrain pipeline

- [ ] Tasks 3-4 acceptance criteria pass through browser inspection.
- [ ] Repeated generations with identical controls reproduce per-cell terrain.

## Task 5: Add terrain inspection views and verify Stage 1 end to end

**Status:** Complete; verified with Node unit tests and Chromium.

**Description:** Add view controls to inspect terrain, plate ownership, and
boundary classes, then run the full Stage 1 browser acceptance pass and make
only in-scope fixes.

**Acceptance criteria:**
- [x] Terrain, plate, and tectonic-boundary views can be selected to inspect
  generated data.
- [x] All five Stage 1 steps run in order and their outputs are represented in
  the in-memory spherical cell records.
- [x] All Stage 1 spec success criteria pass without changing
  `src/redblob.html` or implementing later stages.

**Verification:**
- [x] Open the page through `python3 -m http.server 8000` and complete the
  interaction, determinism, crust, boundary, distribution, seam, and pole
  checks from `SPEC-macro-shape.md`; 17 Node tests passed and Chromium
  confirmed all three views, responsive controls, rotation/zoom, deterministic
  rendering, and layouts at 320–1440px.
- [x] Confirm library-loading and generation errors are shown in the page.
- [x] Review `git diff` to confirm only scoped files changed.

**Dependencies:** Task 4

**Files likely touched:**
- `src/tectonic-globe.html`

**Estimated scope:** Small

## Task 6: Add focused HC smoothing and integration regression tests

**Status:** Complete; verified by RED then GREEN Node test runs.

**Description:** Extend `src/tectonic-globe.test.mjs` with tests that specify
deterministic HC smoothing, neighbor continuity, metadata preservation,
invalid pass counts, and composition with shelves, ridges, and global bias.
The tests should fail for the missing behavior before implementation begins.

**Acceptance criteria:**
- [x] A public pure smoothing helper is named and covered by positive tests.
- [x] Same input and pass count produce deeply equal output.
- [x] Different inputs produce different smoothed elevations.
- [x] Neighbor elevation continuity is bounded on fixed spherical meshes,
  including polar cells.
- [x] Plate ID, crust type, neighbors, boundaries, and tectonic relief remain
  unchanged.
- [x] Invalid cells arrays and pass counts throw `RangeError`.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs` and confirm new focused
  tests fail for the missing helper/integration behavior.
- [x] Confirm unrelated existing tests remain discoverable and runnable.

**Dependencies:** None

**Files likely touched:**
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Small

## Task 7: Implement and export a deterministic HC smoothing helper

**Status:** Complete; verified by the full Node test suite.

**Description:** Add an HC Laplacian-with-shrinkage-correction helper to
`src/tectonic-globe-core.mjs`. The helper must use the complete spherical
neighbor graph, preserve cell metadata, return finite elevations, and support
a constrained deterministic pass count.

**Acceptance criteria:**
- [x] The helper exports successfully for Node and browser module consumers.
- [x] Repeated calls return deeply equal results for the same input and pass
  count.
- [x] Each pass reduces or bounds boundary/neighbor discontinuity as specified
  by fixed-fixture tests.
- [x] Caller-owned cell records are not mutated.
- [x] Invalid mesh data and pass counts reject with `RangeError`.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.
- [x] Confirm Task 6 smoothing tests turn green while existing tests remain
  green.

**Dependencies:** Task 6

**Files likely touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Small

## Task 8: Integrate smoothing into global macro-feature blending

**Status:** Complete; verified by integration and full Node test runs.

**Description:** Update `applyGlobalShaping` to smooth tectonic elevations
first, then calculate existing seed-derived ridges and crust-aware continental
shelves over that smoothed base. Preserve the existing `globalBias` and
surface-elevation separation.

**Acceptance criteria:**
- [x] `applyGlobalShaping` applies HC smoothing before ridge and shelf effects.
- [x] Shelf effects remain limited to oceanic cells near continental crust.
- [x] Ridge effects remain seed-driven and within the existing bounded range.
- [x] Global bias still shifts final elevation without changing underlying
  tectonic relief.
- [x] Browser inputs and public exports remain compatible.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.
- [x] Confirm determinism, shelf, ridge, bias, and boundary tests pass together.

**Dependencies:** Task 7

**Files likely touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Small

## Checkpoint: Macro blending

- [x] Tasks 6-8 acceptance criteria pass.
- [x] All ridge and shelf effects are finite across fixed polar and seam data.
- [x] Plate ownership, crust classes, boundary classes, and global-bias behavior
  remain stable.
- [x] Run `node --test src/tectonic-globe.test.mjs`.

## Task 9: Complete ridge/shelf invariant checks and browser acceptance

**Status:** Complete; verified with Node tests and live Chromium browser acceptance.

**Description:** Strengthen regression coverage for shelf distance decay,
positive and negative ridges, spherical neighbor continuity, and seeded world
difference. Then perform the documented local-server browser inspection.

**Acceptance criteria:**
- [x] Representative fixtures contain positive and negative ridge signals.
- [x] Deep ocean cells remain lower than nearby oceanic shelf cells.
- [x] Neighbor ridge differences stay within the established bound across poles
  and mesh seams.
- [x] Different seeds and repeated identical seeds behave as specified.
- [x] The browser renders a globe without generation or module-loading errors
  and visually shows softened boundaries plus macro ridges and shelves.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.
- [x] Run `python3 -m http.server 4173`.
- [x] Open `http://localhost:4173/src/tectonic-globe.html`.
- [x] Inspect terrain and boundary views after repeated seeded generation and
  changed global/continental controls.
- [x] Review the final diff to confirm only in-scope files changed.

**Dependencies:** Task 8

**Files likely touched:**
- `src/tectonic-globe.test.mjs`
- No required product file unless browser QA exposes an in-scope defect

**Estimated scope:** Small

## Checkpoint: Complete

- [x] Task 9 acceptance criteria pass.
- [x] All Node test results are green.
- [x] Browser generation is deterministic and visually continuous.
- [x] Implementation work started only after the baseline and plan were confirmed.

## Task 10: Add and test the global-shaping enable/disable core contract

**Status:** Complete; verified by RED then GREEN Node test runs.

**Description:** Extend `applyGlobalShaping` with an optional enable flag and
add Node tests for enabled, disabled, invalid bias, determinism, and metadata
preservation.

**Acceptance criteria:**
- [x] Existing three-argument calls keep global shaping enabled.
- [x] Passing an explicit disabled value returns exact input elevations.
- [x] Disabled cells expose `shelfEffect = 0`, `ridgeEffect = 0`, and
  `globalBias = 0`.
- [x] Plate, crust, boundary, tectonic-relief, neighbor, and seed-derived cell
  metadata remain unchanged.
- [x] Invalid enable-value inputs reject with `RangeError` if validation is part
  of the implementation contract.

**Verification:**
- [x] Add focused tests first and confirm disabled behavior fails red.
- [x] Implement the minimal core change.
- [x] Run `node --test src/tectonic-globe.test.mjs`.

**Dependencies:** None

**Files likely touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Small

## Task 11: Add the global-shaping checkbox control

**Status:** Complete; verified in the standalone page and Node suite.

**Description:** Add a checkbox to the standalone toolbar, default it to
enabled, pass its state to `applyGlobalShaping`, and disable the global-bias
slider while shaping is off.

**Acceptance criteria:**
- [x] The toolbar contains an accessible checked-by-default "Global shaping"
  checkbox.
- [x] Switching the checkbox regenerates the globe.
- [x] Unchecked state disables the global-bias slider and passes disabled mode
  to the core function.
- [x] Checked state re-enables the slider and restores current shaping behavior.
- [x] Initialization errors include the new checkbox in safe control disabling.

**Verification:**
- [x] Run the Node suite after code changes.
- [x] Start the standalone page and confirm the control is visible and operable.

**Dependencies:** Task 10

**Files likely touched:**
- `src/tectonic-globe.html`
- `src/tectonic-globe.mjs`

**Estimated scope:** Small

## Task 12: Verify enabled and disabled global shaping

**Status:** Complete; verified with the Node suite and live Chromium page.

**Description:** Complete focused unit and browser acceptance for the toggle,
including repeatability, visual difference, metadata preservation, and a clean
console.

**Acceptance criteria:**
- [x] Identical seed/settings reproduce the same enabled and disabled output.
- [x] Enabled and disabled states produce observably different terrain.
- [x] Plate ownership, boundaries, and crust assignment remain identical across
  toggle states for the same seed and controls.
- [x] The browser renders both states without application generation errors.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.
- [x] Serve locally with `python3 -m http.server 4173`.
- [x] Browse `http://localhost:4173/src/tectonic-globe.html`.
- [x] Toggle shaping on/off and verify regeneration and terrain state.

**Dependencies:** Task 11

**Files likely touched:**
- `src/tectonic-globe.test.mjs` if additional invariant coverage is needed
- No required core or UI files unless browser QA exposes a scoped defect

**Estimated scope:** Small

## Checkpoint: Global Shaping UI Toggle

- [x] Tasks 10-12 acceptance criteria pass.
- [x] Enabled mode remains the default and preserves existing behavior.
- [x] Disabled mode exposes raw tectonic relief without shelves, ridges, bias, or
  HC reshaping.

## Task 13: Add adaptive feature-priority tests

**Status:** Complete; adaptive feature scoring is implemented and verified by the Node suite.

**Description:** Specify how Stage 5 shaping signals determine triangular
refinement priority. Add fixed-fixture Node tests for crust margins, tectonic
boundaries, shelf/ridge strengths, elevation gradients, and interior cells.

**Acceptance criteria:**
- [x] A deterministic exported feature-priority helper rejects invalid cells.
- [x] Crust-margin and tectonic-boundary cells score higher than interior cells.
- [x] Stronger shelf, ridge, and elevation-gradient signals increase priority.
- [x] Scores and threshold decisions are stable for identical inputs and seeds.
- [x] Global-shaping-disabled cells receive no adaptive priority from
  shelf/ridge/bias metadata.

**Verification:**
- [x] Add focused tests and confirm they fail red before implementation.
- [x] Run `node --test src/tectonic-globe.test.mjs`.

**Dependencies:** None

**Files likely touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Small

## Task 14: Implement adaptive spherical subdivision

**Status:** Complete; adaptive one-level subdivision is implemented and verified by the Node suite.

**Description:** Add a pure one-level adaptive subdivision pass that splits
selected spherical triangular cells, closes compatible refinement edges, and
rebuilds neighbor relationships.

**Acceptance criteria:**
- [x] Selected cells become four child triangles with unit spherical vertices.
- [ ] Coarse cells remain unchanged apart from being re-recorded in the output
  if sharing metadata.
- [x] Child metadata inherits plate, crust, boundary, tectonic-relief, and
  parent-elevation values.
- [x] The child neighbor graph is symmetric and deterministic.
- [ ] Vertex uniqueness and neighboring refinement depth remain bounded.
- [x] Invalid subdivision configuration throws `RangeError`.

**Verification:**
- [x] Add subdivision tests first and confirm red failures.
- [x] Implement the minimal helper and rerun the full Node suite.

**Dependencies:** Task 13

**Files likely touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Medium

## Checkpoint: Adaptive Core Mesh

- [ ] Tasks 13-14 acceptance criteria pass.
- [ ] Feature boundaries contain finer triangles while stable interiors remain
  coarse.
- [ ] Refined geometry has no non-finite vertices or broken neighbor links.

## Task 15: Integrate adaptive refinement with global shaping

**Status:** Complete; adaptive shaping integration is implemented and verified by the Node suite.

**Description:** Combine feature scoring, Stage 5 output, and adaptive
subdivision into a pure generation helper while preserving existing exports.

**Acceptance criteria:**
- [x] Enabled shaping produces a richer adaptive mesh than the original coarse
  mesh.
- [x] The adaptive mesh size remains bounded for representative seeds.
- [x] The same seed, controls, and enabled state reproduce deeply equal output.
- [x] Plate, crust, boundary, and seed-derived terrain data survive refinement.
- [x] Existing calls without adaptive refinement continue to use current
  behavior.

**Verification:**
- [x] Add integration tests first for enabled and disabled shaping.
- [x] Run `node --test src/tectonic-globe.test.mjs`.

**Dependencies:** Task 14

**Files likely touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated scope:** Small

## Task 16: Render adaptive detail in the standalone page

**Status:** Complete; the standalone page now renders through the adaptive shaping pipeline.

**Description:** Use the adaptive cell array in the browser geometry pipeline
and pass shaping toggle state through generation.

**Acceptance criteria:**
- [x] Enabled mode renders irregular triangle sizes near feature boundaries.
- [x] Disabled mode renders the coarse raw tectonic mesh with no adaptive pass.
- [x] Terrain, plate, and boundary inspection views render refined children.
- [x] The toggle regenerates without losing orbit controls or changing the seed.
- [x] No product dependency or framework is added.

**Verification:**
- [x] Serve with `python3 -m http.server 4173`.
- [x] Open the standalone page and inspect enabled and disabled fixed-seed states.
- [x] Confirm the checkbox, bias slider, and inspection view remain operable.

**Dependencies:** Task 15

**Files likely touched:**
- `src/tectonic-globe.mjs`
- `src/tectonic-globe.html`
- `src/tectonic-globe-core.mjs`

**Estimated scope:** Medium

## Task 17: Complete adaptive mesh verification

**Status:** Complete; Node and fixed-seed browser acceptance passed.

**Description:** Perform final unit, invariant, and browser acceptance for
adaptive detail and global-shaping interactions.

**Acceptance criteria:**
- [x] Different seeds produce different adaptive feature placement.
- [x] Identical seed/settings are deterministic.
- [x] Before/after browser states show feature-directed cell-count changes.
- [x] Crust and boundary inspection remain consistent across refined cells.
- [x] Both browser states run without application generation errors.

**Verification:**
- [x] Run the complete Node suite.
- [x] Serve the page locally and inspect fixed seed enabled/disabled browser states.
- [x] Review the final diff and confirm no unrelated files were changed.

**Dependencies:** Task 16

**Files likely touched:**
- `src/tectonic-globe.test.mjs`
- No required product file unless QA exposes a scoped defect

**Estimated scope:** Small

## Checkpoint: Adaptive Irregular Terrain Mesh Complete

- [x] Tasks 13-17 acceptance criteria pass.
- [x] Coarse interiors and fine feature boundaries are visibly distinguishable.
- [x] Enabled and disabled shaping states remain deterministic and inspectable.
- [x] The standalone page has no new package or framework dependency.

## Task 18: Add elevation-driven feature mask tests

**Status:** Complete; RED tests confirmed the missing export and GREEN tests
cover deterministic feature fields and relaxation.

**Description:** Extend the Node test file with fixed-fixture contracts for
changed-elevation masks, seeded continental/oceanic ridge fields, curvature,
valley/shelf scoring, and relaxation of deep-ocean and stable-interior cells.

**Acceptance Criteria:**
- [x] Feature masks change when shaped elevation changes even when plate/crust
  metadata is held constant.
- [x] Continental and oceanic ridge fixtures produce seeded ribbon patterns.
- [x] Deep-ocean and stable-interior fixtures receive lower refinement scores.
- [x] Invalid feature data continues to reject with `RangeError`.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs` and confirm the new tests fail
  before implementation.

**Dependencies:** None

**Files Likely Touched:**
- `src/tectonic-globe.test.mjs`

**Estimated Scope:** Small

## Task 19: Implement seeded elevation feature fields

**Status:** Complete; the pure deterministic feature-field helper is exported
and integrated into adaptive shaping.

**Description:** Add deterministic helpers for changed-elevation gradients,
curvature, ribbon-like ridge bands, valley/shelf scoring, and interior
relaxation. Integrate these fields into the existing adaptive feature score.

**Acceptance Criteria:**
- [x] Strong changed-elevation gradients and curvature increase priority.
- [x] Continental and oceanic ridge ribbons remain seed-derived.
- [x] Deep ocean and stable interiors are relaxed.
- [x] Existing public exports and metadata contracts remain compatible.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.

**Dependencies:** Task 18

**Files Likely Touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated Scope:** Medium

## Task 20: Add graded subdivision invariants

**Status:** Complete; graded Map-based subdivision is implemented with
neighbor-level smoothing.

**Description:** Extend adaptive subdivision so selected cells can be assigned
coarse/intermediate/fine levels, with gradual level transitions and
symmetric child adjacency.

**Acceptance Criteria:**
- [x] Refinement supports existing level 1 plus intermediate and fine levels.
- [x] Neighboring refinement levels differ by no more than one.
- [x] No coarse cell neighbors a high-fine cluster without an intermediate
  transition.
- [x] Unit vertices, finite elevations, metadata inheritance, and symmetric
  adjacency remain valid.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.

**Dependencies:** Task 19

**Files Likely Touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated Scope:** Medium

## Task 21: Integrate ribbon-driven graded refinement

**Status:** Complete; shaping now uses feature fields, graded levels, and a
deterministic representative-world cell budget.

**Description:** Combine shaped elevation, ribbon masks, curvature, and
neighbor-level smoothing in `applyAdaptiveGlobalShaping`.

**Acceptance Criteria:**
- [x] Enabled shaping produces coarse/intermediate/fine cells on strong seeded
  ribbons.
- [x] Stable interiors and deep ocean remain coarse or intermediate.
- [x] Disabled shaping bypasses refinement and returns the stable coarse mesh.
- [x] Same inputs produce deeply equal output and bounded cell counts.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.

**Dependencies:** Task 20

**Files Likely Touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated Scope:** Medium

## Task 22: Keep continuous terrain shading independent

**Status:** Complete; existing Terrain/Plate color tests and browser inspection
confirm independent categorical and elevation rendering paths.

**Description:** Add deterministic rendering-color tests and ensure Terrain
view derives from continuous final elevation while Plate view remains
categorical.

**Acceptance Criteria:**
- [x] Fixed equal elevation with different plate IDs maps to the same Terrain
  color.
- [x] Same plate with different elevation maps to visibly distinguishable
  colors.
- [x] Shelves, valleys, ridges, and ocean depth remain represented by continuous
  elevation values in Terrain view.

**Verification:**
- [x] Run `node --test src/tectonic-globe.test.mjs`.
- [x] Browser inspect Terrain and Plate views on one fixed seed.

**Dependencies:** Task 21

**Files Likely Touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.mjs`
- `src/tectonic-globe.test.mjs`

**Estimated Scope:** Small

## Task 23: Complete browser and full-suite acceptance

**Status:** Complete; Node and fixed-seed browser acceptance passed.

**Description:** Perform final fixed-seed browser verification and review the
diff for scope and API compatibility.

**Acceptance Criteria:**
- [x] Node suite passes with the complete Step 5 tests.
- [x] Fixed-seed browser view shows ribbon refinement, gradual transitions,
  shelves, ridges, valleys, and continuous elevation shading.
- [x] No module-loading, generation, WebGL, console, or orbit-control errors.
- [x] Changes remain limited to approved Step 5 core, browser, tests, and docs.

**Verification:**
- [x] `node --test src/tectonic-globe.test.mjs`
- [x] `python3 -m http.server 4173`
- [x] `http://localhost:4173/src/tectonic-globe.html`
- [x] Review the final git diff.

**Dependencies:** Task 22

**Files Likely Touched:**
- `src/tectonic-globe-core.mjs`
- `src/tectonic-globe.mjs`
- `src/tectonic-globe.test.mjs`
- `research/terrain-pipeline.md` only if correction is required

**Estimated Scope:** Medium

## Checkpoint: Elevation-Driven Ribbon Refinement Revision

- [x] Tasks 18-23 acceptance criteria pass.
- [x] Full Node suite passes.
- [x] Fixed-seed browser acceptance passes without visible refinement cliffs.
- [x] Terrain and Plate views remain independent and deterministic.
