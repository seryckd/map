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
