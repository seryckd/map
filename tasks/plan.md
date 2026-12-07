# Implementation Plan: Spherical Terrain Macro-Shape

## Overview

Implement the approved `macro-shape` capability as a new standalone page at
`src/tectonic-globe.html`. A deterministic spherical mesh provides terrain
cells and their adjacency. Seeded plate properties and motion produce baseline
elevation and tectonic boundary effects; global shaping and margin features
refine that elevation before rendering it on an interactive Three.js globe.
The existing `src/redblob.html` remains untouched, and later pipeline stages
are out of scope.

## Architecture Decisions

- **Use an icosphere triangle mesh as terrain cells.** Each triangular face
  represents one cell at its normalized spherical centroid. Shared mesh edges
  define neighboring cells and avoid implementing a separate spherical
  polygon/Voronoi library. Plate membership is assigned by nearest plate seed
  under spherical angular distance, yielding an approximate spherical Voronoi
  partition.
- **Keep the browser app standalone while isolating pure generation logic.**
  Put the page, browser interaction, and pure terrain core in plain HTML and
  native ES modules. Use a version-pinned Three.js module and matching
  `OrbitControls` addon from the same CDN/version. Node's built-in test runner
  verifies pure logic without adding a package or build system.
- **Represent plate movement with spherical rotation vectors.** Relative
  tangential velocity across each inter-plate boundary determines convergent,
  divergent, or transform classification. Apply bounded, simplified
  elevation modifiers rather than claiming geophysical accuracy.
- **Make all procedural choices deterministic.** Use a seeded PRNG for plate
  placement, crust type, rotation vectors, and feature parameters. Use
  spherical-coordinate sampling for coherent ridge noise to avoid longitude
  seams and polar singularities.
- **Expose the land/sea distribution as user controls.** Provide a continental
  plate proportion control and a global elevation/sea-level bias. Apply global
  shaping uniformly on the sphere; do not use a center-based radial mask.
- **Keep spherical cell records in memory.** Each cell retains its unit
  position, elevation, plate identifier, crust type, and boundary metadata
  needed by future region-selection work. No export or region-selection UI is
  included.
- **Use visual layers for inspection.** Provide terrain, plate, and boundary
  views to make the required simulation stages observable without adding
  separate wizard screens.

## Task List

### Phase 1: Interactive spherical foundation

- [x] Task 1: Create a standalone interactive globe and seeded cell mesh
- [x] Task 2: Generate spherical plates and baseline crust elevation

### Checkpoint: Foundation

- [x] The standalone page loads from a local HTTP server.
- [x] The globe rotates and zooms; the cell mesh is visible across poles and
  the longitude seam.
- [x] Plate and crust generation is repeatable for a fixed seed and renders
  both continental and oceanic regions.
- [x] Review the in-memory cell and adjacency representation before proceeding.

### Phase 2: Tectonic macro relief

- [x] Task 3: Classify moving plate boundaries and apply tectonic relief
- [x] Task 4: Add spherical global shaping, shelves, and ridges

### Checkpoint: Terrain pipeline

- [x] Convergent, divergent, and transform boundaries are classified and
  visible; elevation responds to those classes.
- [ ] Global land/sea controls, shelves, and ridges work without a radial
  center mask or spherical-coordinate discontinuities.
- [ ] Same seed and settings reproduce the same terrain data.

### Phase 3: Inspection and acceptance

- [x] Task 5: Add terrain inspection views and verify Stage 1 end to end

### Checkpoint: Complete

- [ ] All spec success criteria are met in a browser.
- [ ] External-library and generation errors are visible to the user.
- [ ] Existing `src/redblob.html` and later pipeline stages remain untouched.
- [ ] Review the completed implementation before considering the capability
  ready.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| CDN or addon version mismatch / network unavailable | Globe fails to initialize | Pin matching module and addon versions; show a clear loading error; verify using the documented local HTTP server. |
| Mesh resolution causes slow generation or rendering | Poor interactive experience | Start with a moderate icosphere subdivision; measure browser responsiveness and adjust resolution without changing the cell-data contract. |
| Approximate plate dynamics may be mistaken for physical simulation | Misleading terrain behavior | Keep boundary rules intentionally simplified and deterministic; label the result as procedural rather than physically accurate. |
| Ridge noise or boundary calculations introduce seams or polar artifacts | Visible defects on the globe | Perform all sampling and boundary calculations in 3D spherical coordinates; manually inspect multiple longitudes and polar regions. |
| Several controls interact to produce all-land or all-ocean worlds | Terrain stages become hard to inspect | Constrain control ranges and verify both crust classes and coastline transitions across representative settings. |
| No automated test infrastructure exists | Regressions may escape manual review | Use explicit browser acceptance checks for determinism, boundary classes, globe controls, and spherical continuity; do not claim automated coverage. |

## Open Questions

- None. The spec leaves implementation parameters to planning; initial
  subdivision, plate count, and control defaults can be chosen conservatively
  and tuned during implementation.

## Addendum: Macro-Feature Blending Completion

### Overview

Complete Stage 1 Step 5 by adding a literal HC Laplacian-with-shrinkage-correction
smoothing pass for spherical cell elevations, then layering the existing
seeded ridge and shelf effects over the smoothed macro surface. The work
stays inside the pure core and its Node test file; browser orchestration and
existing public exports remain compatible.

### Architecture Decisions

- **Add one pure smoothing helper in the terrain core.** Accept the existing
  spherical cell array and an optional smoothing pass count, validate the
  configuration, and return new cell records without mutating caller data.
- **Run HC smoothing before feature blending.** In `applyGlobalShaping`,
  smooth the input tectonic elevation field first. Compute continental
  shelves and ridge signals afterward from the same seed-derived spherical
  positions and crust/plate metadata.
- **Keep metadata additive.** HC output may update elevation-related values
  only. Preserve plate IDs, crust type, boundaries, tectonic relief, and
  neighbor records.
- **Keep the sea-level bias outside the smoothed surface.** Retain the
  existing `globalBias` metadata contract so `getSurfaceElevation` continues
  to remove the bias when required by rendering and inspection.

### Task List

### Phase 1: Test the smoothing contract
- [ ] Task 6: Add focused HC smoothing and integration regression tests.

### Checkpoint: Smoothing contract
- [ ] The focused tests identify the missing behavior without weakening existing
  assertions.
- [ ] Existing smoothing-adjacent tests and invalid-input conventions are
  observable in the test runner.

### Phase 2: Implement smoothing
- [ ] Task 7: Implement and export a deterministic HC smoothing helper.
- [ ] Task 8: Integrate smoothing into global macro-feature blending.

### Checkpoint: Macro blending
- [ ] HC smoothing, shelves, ridges, global bias, and tectonic metadata compose
  correctly under the full Node test suite.

### Phase 3: Complete verification
- [ ] Task 9: Extend ridge/shelf invariants and perform browser acceptance.

### Checkpoint: Complete
- [ ] All spec success criteria pass.
- [ ] No product code changes beyond the approved core and test surfaces.
- [ ] A seeded globe shows smooth boundary transitions, visible margin ridges,
  and continental shelf effects without spherical discontinuities.

### Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| HC shrinkage parameters are ambiguous | Uneven smoothing or visually unstable output | Define one small parameter set in the pure helper and lock it with deterministic neighbor-delta assertions. |
| Smoothing all crust elevations erases sea-floor or coast structure | Weak geological hierarchy | Apply bounded smoothing once, then restore the existing bounded shelf and ridge contributions. |
| Repeated smoothing mutates or loses plate metadata | Incorrect inspection views and boundaries | Build non-mutating cell copies and assert plate, crust, neighbor, and boundary equality. |
| Existing shelf/ridge tests only cover coarse fixtures | Hidden polar or seam defects | Add fixed mesh, polar, finite-value, and neighbor-continuity assertions. |
| Browser libraries are unavailable in automation | Manual acceptance is inconclusive | Verify pure behavior with Node tests first; use the local page and a real browser check for final visual acceptance. |

## Addendum: Global Shaping UI Toggle

### Overview

Add a checkbox to the Tectonic Atlas toolbar that enables or disables all
global macro shaping. Enabled mode preserves the current shelves, ridged
features, HC-smoothed base, and global bias behavior. Disabled mode shows the
pre-shaping tectonic relief directly, with neutral shelf/ridge/bias metadata.

### Architecture Decisions

- **Keep the toggle browser-facing and small.** Add one checkbox plus the
  existing global-bias control to the standalone page.
- **Disable the bias slider when shaping is off.** The slider remains visible,
  resets its output visually only when no user value changed? No value reset is
  planned; the control is disabled but retains its last selected value.
- **Make shaping itself optional in the core.** Extend `applyGlobalShaping`
  with an optional boolean parameter while preserving the existing default.
  Existing callers retain enabled behavior unless the toggle passes false.
- **Disabled means no shaping effects.** Return the input tectonic cells with
  `shelfEffect: 0`, `ridgeEffect: 0`, `globalBias: 0`, and the original
  `elevation`.
- **Preserve seeded determinism.** Repeated generation with identical seed,
  controls, and toggle state must produce identical cell data.

### Task List

### Phase 1: Core behavior
- [ ] Task 10: Add and test the global-shaping enable/disable core contract.

### Checkpoint: Core toggle behavior
- [ ] Disabled global shaping returns exact pre-shaping elevations and neutral
  macro metadata.
- [ ] Existing enabled behavior and invalid bias validation remain unchanged.

### Phase 2: Browser control
- [ ] Task 11: Add the checkbox control and connect it to regeneration.

### Checkpoint: Browser toggle
- [ ] The checkbox visibly enables or disables shaping.
- [ ] Enabling/disabling regeneration changes terrain without changing plate,
  crust, boundary, or seed data.

### Phase 3: Verification
- [ ] Task 12: Verify focused tests and browser interaction.

### Checkpoint: Complete
- [ ] All shaping toggle acceptance criteria pass.
- [ ] The full Node suite passes.
- [ ] Chromium renders enabled and disabled states without console errors.

### Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Disabled mode accidentally retains hidden ridge or shelf effects | Toggle appears ineffective | Return neutral macro-effect fields and assert exact elevation equality against input cells. |
| Bias slider remains interactive while shaping is off | Confusing UI state | Disable and visually dim the slider whenever the checkbox is unchecked. |
| Default behavior changes | Existing users lose the current generated view | Default the checkbox to enabled and keep the core function's default enabled. |
| Optional core parameter changes existing calls | Browser or tests regress | Keep parameter additive and preserve the current three-argument call behavior. |

## Addendum: Adaptive Irregular Terrain Mesh

### Problem Statement

How might we make Stage 5 global shaping visibly alter the rendered terrain by
adding finer, irregular triangles around geological boundaries while retaining
coarse areas and the standalone spherical workflow?

### Recommended Direction

Use feature-guided adaptive subdivision on top of the existing icosphere cell
mesh. Keep a coarse terrain partition for plates and crust, then subdivide
selected triangular cells where global shaping produces strong transitions:
crust margins, tectonic boundaries, continental shelves, elevation gradients,
and ridge signals.

Do not replace the mesh generator or add an external dependency for the first
implementation. Preserve the existing seeded icosphere and its public behavior.
The adaptive pass should produce a deterministic refinement mask derived from
seeded terrain values, not a random second mesh.

### Refinement Rules

- Base generation remains the current three-subdivision icosphere mesh.
- Start with a one-level adaptive pass that can split selected parent triangles
  into four child triangles.
- Prefer splitting cells with:
  1. a neighboring cell of different crust type;
  2. a tectonic boundary record;
  3. a shelf or ridge effect above the feature threshold;
  4. a non-zero elevation gradient across an edge.
- Avoid further refinement in interior continental/oceanic cells and reduce
  splitting across plate interiors to preserve coarse readable regions.
- Preserve one spherical level of detail at shared edges where practical so
  neighboring triangles cannot differ by an unbounded refinement amount.
- With global shaping disabled, render the coarse tectonic mesh without the
  adaptive shaping detail pass.
- With global shaping enabled, adaptive refinement is available by default and
  remains derived only from the shaped cell data.

### Architecture Decisions

- **Keep refinement pure and deterministic.** Add exported core helpers for
  feature-score classification and adaptive spherical-cell subdivision.
- **Reuse the existing cell record contract.** Refined children inherit index,
  plate, crust, boundary, tectonic-relief, and source-relative elevation data.
- **Do not mutate caller cells.** Every refinement pass creates new records,
  rebuilds child adjacency, and leaves the source mesh unchanged.
- **Keep rendering compatible.** Browser code may pass the adaptive cell array
  into the existing Three.js geometry, inspection-color, and boundary render
  paths without a renderer rewrite.
- **Keep global shaping optional.** Disabled mode bypasses adaptive refinement
  and returns a stable coarse cell view.

### Task List

### Phase 1: Adaptive refinement contract
- [x] Task 13: Add deterministic feature-scoring tests for adaptive mesh priority.
- [x] Task 14: Implement adaptive spherical triangular subdivision and metadata inheritance.

### Checkpoint: Adaptive core mesh
- [x] Tests prove fine detail is concentrated near shaping features and coarse
  interior triangles remain.
- [x] Refined cells stay unit spherical, finite, deterministic, and neighbor-linked.

### Phase 2: Shaping integration
- [x] Task 15: Integrate adaptive refinement after Stage 5 shaping.
- [x] Task 16: Update browser generation/rendering and the disabled-shaping path.

### Checkpoint: End-to-end adaptive rendering
- [x] Enabled shaping produces irregular triangle sizes driven by macro features.
- [x] Disabled shaping suppresses adaptive detail and preserves raw tectonic cells.

### Phase 3: Acceptance
- [x] Task 17: Add invariant and browser verification for seed repeatability,
  visual difference, and clean console output.

### Checkpoint: Complete
- [x] Coarse interiors and finer feature boundaries are visibly distinguishable.
- [x] Same seed/settings produce the same adaptive mesh and terrain.
- [x] Full Node suite passes and the standalone browser renders both toggle states.

### Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Refinement creates visible cracks or T-junctions | Broken sphere and seams | Use compatible edge midpoint vertices and neighbor closure before geometry reaches Three.js. |
| Feature thresholds produce mostly coarse or mostly fine output | Toggle remains visually weak | Score several independent signals and lock thresholds with fixed-fixture tests and browser screenshots. |
| Adaptive child count grows too quickly | Slow generation and rendering | Cap each pass at one level and a fixed maximum child count; stop at feature scores below threshold. |
| New child metadata loses plate or boundary identity | Inspection views become incorrect | Test inheritance field-by-field and rebuild child neighbors only after metadata validation. |
| Stage 5 sharpening and adaptive detail become coupled | Disabled mode accidentally retains shaping geometry | Make the browser refinement decision conditional on the enabled shaping flag. |
| Browser screenshots are subjective | Acceptance cannot be reproduced | Add deterministic mesh invariants plus before/after screen checks on a fixed seed. |

### Open Questions

- None for the MVP. Maximum refinement stays at one level, with no package
  dependency, Delaunay replacement, Stage 2 noise, or erosion behavior.

## Addendum: Elevation-Driven Ribbon Refinement Revision

### Overview

Extend completed Stage 1 Step 5 work beyond the one-level adaptive MVP. The
revision derives masks and priority from the changed elevation field, adds
seeded continental and oceanic ridge ribbons, relaxes stable interiors, and
implements gradual two-level/three-level refinement with continuous
neighbor-level transitions. Terrain shading remains separate from plate
ownership and derives from continuous final elevation.

### Architecture Decisions

- **Treat shaped elevation as the refinement source of truth.** Compute
  gradients, curvature, ridge/shelf influence, and deep-ocean/interior
  relaxation after HC smoothing and macro-feature blending.
- **Represent refinement as coarse/intermediate/fine levels.** Preserve the
  existing public one-level behavior as level 1; add intermediate level 2 and
  fine level 3 only when feature scoring and neighbor smoothing require them.
- **Use deterministic ribbon fields.** Reuse seed-derived 3D sampling fields
  to produce ribbon-like refinement along strong ridge areas on both crust
  types; never use random per-generation values.
- **Keep rendering independent.** Plate, boundary, and crust data remain
  categorical. Terrain view uses final elevation continuously.
- **Verify behavior in the core first.** Add pure helpers and Node fixtures
  before changing browser rendering decisions.

### Task List

### Phase 1: Elevation feature contract
- [x] Task 18: Add Node tests for changed-elevation masks, feature scoring,
  and relaxed deep-ocean/stable-interior regions.
- [x] Task 19: Implement seeded ridge/shelf/valley/curvature fields and
  elevation-derived refinement scores.

### Checkpoint: Feature fields
- [x] Shaped elevation, not raw crust margins alone, drives score changes.
- [x] Continental and oceanic ridge ribbons are deterministic and relaxed in
  deep-ocean/stable-interior fixtures.
- [x] Existing smoothing, bias, and metadata tests remain green.

### Phase 2: Graded refinement
- [x] Task 20: Add deterministic three-level triangular subdivision invariants
  and a level-transition smoothing pass.
- [x] Task 21: Integrate ribbon masks and neighbor-level smoothing into
  `applyAdaptiveGlobalShaping`.

### Checkpoint: Graded mesh
- [x] Refinement levels cover coarse, intermediate, and fine cells.
- [x] Neighbor levels differ by at most one.
- [x] One-to-two-to-four transitions have no direct coarse-to-fine cluster cliff.
- [x] Child metadata, unit vertices, and symmetric adjacency remain valid.

### Phase 3: Rendering and acceptance
- [x] Task 22: Extend browser rendering/metadata checks for continuous terrain
  shading and categorical plate independence.
- [x] Task 23: Complete fixed-seed browser acceptance, screenshots, and full
  Node verification.

### Checkpoint: Complete
- [x] Same seed/settings produce deeply equal elevation and refinement output.
- [x] Ridge ribbons are visible over continental and oceanic terrain.
- [x] Deep ocean and stable interiors remain coarser than strong features.
- [x] Terrain view clearly shows continuous elevation; plate view stays categorical.
- [x] Full Node suite passes and the browser shows no console or geometry errors.

### Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Three-level refinement splits too many cells | Rendering slowdown and too-fine globes | Use fixed feature thresholds, maximum level caps, and fixture-based cell-count bounds. |
| Multi-level transition logic leaves T-junctions | Cracks and visibility cliffs | Smooth neighbor levels before subdivision and share compatible midpoint vertices on shared edges. |
| Ribbon masks become crust-boundary-based copies | Notes and acceptance remain unmet | Build masks from changed elevation fields and seeded ridges, with crust used only as a modifier where appropriate. |
| Interior relaxation ignores strong local curvature | Detail disappears on real features | Use independent curvature/ridge signals and exclude only deep-ocean/stable-interior classifications. |
| Browser elevation colors look categorical | Plate ownership appears to drive shading | Keep plate colors in Plate view and test Terrain color solely against elevations in fixed cells. |
| Visual acceptance varies between sessions | Subjective results escape reproducible checks | Combine screenshots on fixed seeds with deterministic mesh/color invariants and unit tests. |

### Open Questions

- None blocking implementation. Select fixed constants during the plan's
  implementation tasks and lock them with focused fixtures and manual review.
