# Spec: Terrain Pipeline Stage 1, Step 5 - Macro-Feature Blending

## Objective

Complete Macro-Feature Blending for the standalone Tectonic Atlas spherical
globe. Map designers and game developers must be able to generate and inspect
seeded worlds with softened plate boundaries, recognizable seeded macro
terrain, continental shelves, oceanic ridges, natural cell-size transitions,
and continuous elevation shading.

The implementation must remain deterministic for identical mesh, seed, and
settings. It must expose geological macro structure while preserving plate
ownership and categorical tectonic data.

## Target Users

- Map designers evaluating procedural spherical worlds.
- Game developers using the globe as a source of macro terrain.
- Developers extending the terrain pipeline in later stages.

## Tech Stack

- Plain HTML and CSS.
- Browser-native ECMAScript modules.
- Existing Three.js and OrbitControls CDN dependencies, pinned to the current
  versions.
- Node.js built-in `node:test` and `node:assert/strict` for pure-generation
  tests.
- Existing standalone files under `src/` and research notes under `research/`.
- No framework, build system, package dependency, server component, or
  persistent storage.

## Functional Requirements

1. **HC smoothing**
   - Apply Humphrey's Classes / Laplacian smoothing with shrinkage correction
     across the complete spherical neighbor graph before macro feature effects
     are blended.
   - Preserve plate ownership, crust classification, boundary records, cell
     symmetry, and finite elevations.

2. **Elevation-derived feature refinement**
   - Generate ridge, shelf, valley, and curvature masks from the shaped
     elevation field after shaping changes have been applied.
   - Do not derive refinement or rendering masks only from raw crust or plate
     boundary fields.
   - Score every spherical cell using feature curvature, elevation gradient,
     ridge/shelf signals, and proximity to meaningful terrain changes.

3. **Seeded ribbon refinement**
   - Draw ribbon-like high-refinement bands along strong seeded ridge fields.
   - Include both continental and oceanic ridge fields.
   - Expand or relax ribbons according to feature strength rather than crust
     boundaries alone.
   - Relax refinement in deep-ocean regions and stable continental interiors.

4. **Graded adaptive mesh refinement**
   - Support two or three refinement levels while preserving the existing coarse
     mesh as the base level.
   - One level must still visibly densify feature cells by a factor of four
     from the coarse triangular cell, while no refined cell pattern is reduced
     to a regular-looking half-scale grid.
   - Use gradual one-to-two-to-four-cell transitions. A refined area must not
     place a coarse level directly beside a cluster of children separated by
     more than one permitted transition level.
   - Neighbor refinement levels must differ by at most one level along mesh
     boundaries.
   - Reducing or disabling refinement must leave cells and public metadata in a
     valid, deterministic state.

5. **Macro effects**
   - Blend low-frequency ridged multifractal features along strong elevation
     fields, not merely along crust margins.
   - Carve or elevate shallow continental shelves only in geographically
     ocean-side regions near continental landmasses.
   - Produce bounded ridge, shelf, and elevation values with finite results at
     poles and across longitude seams.
   - Preserve positive and negative local ridge signals where seeded fixtures
     exercise the feature.

6. **Continuous elevation rendering**
   - Render terrain shading from continuous final elevation, independently of
     categorical plate ownership.
   - Plate ownership remains available for categorical visualization and must
     not control the terrain shading in Terrain view.
   - Terrain view must reveal valleys, shelves, ridges, shallow water, deep
     ocean, and high continental terrain.

## Commands

- Run unit tests: `node --test src/tectonic-globe.test.mjs`
- Serve locally: `python3 -m http.server 4173`
- Open the demo: `http://localhost:4173/src/tectonic-globe.html`
- Build and lint: no corresponding commands are configured.

## Project Structure

- `research/terrain-pipeline.md` - Source Stage 1 requirements and Step 5 notes.
- `src/tectonic-globe-core.mjs` - Pure spherical mesh, shaping, scoring,
  smoothing, refinement, and elevation logic.
- `src/tectonic-globe.mjs` - Browser rendering, controls, inspection state, and
  category/terrain views.
- `src/tectonic-globe.html` - Standalone Tectonic Atlas page.
- `src/tectonic-globe.test.mjs` - Node.js unit and deterministic behavior tests.
- `CAPABILITY-MAP.md` - Approved macro-shape capability scope.
- `SPEC-macro-shape.md` - Existing Stage 1 macro-shape specification.
- `SPEC.md` - This approved Step 5 specification.

## Code Style

Follow the existing vanilla JavaScript style:

- Named exports for reusable pure functions.
- `camelCase` names and two-space indentation.
- Semicolons at statement ends.
- New objects returned instead of mutating caller-owned terrain structures.
- Explicit `RangeError` validation for public pure-function inputs.
- Small named helpers for mesh neighbors, elevation gradients, feature scoring,
  seeded fields, subdivision levels, and elevation shading.
- Browser rendering uses existing Three.js data structures without adding a
  framework.

```js
export function calculateAdaptiveFeatureScore(cells, index, enabled = true) {
  if (!Array.isArray(cells) || cells.length === 0) {
    throw new RangeError("Spherical cells are required for feature scoring.");
  }
  if (!Number.isInteger(index) || index < 0 || index >= cells.length) {
    throw new RangeError("Feature score index must reference a spherical cell.");
  }

  return enabled ? scoreChangedElevation(cells, index) : 0;
}
```

The snippet demonstrates boundaries and data flow; implementation details are
chosen in the later approved plan.

## Testing Strategy

Extend `src/tectonic-globe.test.mjs` with focused deterministic fixtures.
Tests must cover:

- Deep equality for repeated generation with the same seed, mesh, and settings.
- Different seeded ridge fields on the same mesh.
- Finite elevations, ridge effects, shelf effects, gradients, and curvature at
  poles and normal cells.
- HC smoothing continuity, neighbor symmetry, bounded values, and preservation
  of plate/crust/boundary metadata.
- Feature masks and scores sourced from changed/shaped elevation rather than
  crust margins alone.
- Continental and oceanic ridge ribbons with stable seeded behavior.
- Relief relaxation in deep-ocean and stable-interior fixtures.
- Two or three refinement levels, gradual level transitions, and no neighboring
  refinement level difference greater than one.
- Smooth/subdivided boundary adjacency without direct coarse-to-four-child
  visibility cliffs.
- Shelf elevation only on oceanic cells geographically near continental cells.
- Plate categories unchanged while Terrain rendering color is derived from
  continuous elevation.
- Existing invalid-input `RangeError` behavior and public export compatibility.
- Existing tectonic, plate, boundary, global-bias, rendering, and macro tests.

Verification:

1. Run `node --test src/tectonic-globe.test.mjs`.
2. Serve with `python3 -m http.server 4173`.
3. Manually inspect the page for terrain/ridge/shelf visibility in Terrain view,
   categorical plate behavior in Plate view, seeded repeatability, globe
   rotation/zoom, pole continuity, and no visibly abrupt refinement cliff.

## Boundaries

- **Always:**
  - Keep the standalone spherical Tectonic Atlas workflow.
  - Preserve deterministic output for identical inputs.
  - Keep per-cell spherical data available for later pipeline stages.
  - Use changed elevation and feature gradients for Step 5 masks and scores.
  - Preserve existing public exports and browser controls unless a later
    approved spec changes them.
  - Add or update tests before implementation is considered complete.
  - Update documentation that becomes inaccurate.

- **Ask first:**
  - Add a dependency, framework, build step, test runner, or CDN service.
  - Replace the spherical mesh representation.
  - Change public function names or browser control behavior.
  - Change standalone-page architecture.
  - Extend the implementation into Stage 2 or later.
  - Change deterministic seed semantics or materially change default generation
    quality settings.

- **Never:**
  - Commit secrets, environment files, or local configuration.
  - Introduce unseeded randomness into generation or refinement.
  - Mutate caller-owned cell, plate, or boundary structures unintentionally.
  - Remove failing tests or weaken assertions to obtain a passing result.
  - Derive all refinement and shading from plate/crust boundaries alone.
  - Implement region extraction, export, persistence, or later pipeline stages.

## Success Criteria

- Same seed, mesh, and settings repeatedly generate deeply equal terrain.
- Changing the seed changes seeded macro features on the same mesh.
- HC smoothing retains finite, bounded elevations and all tectonic metadata.
- Elevation gradient, ridge, shelf, valley, and curvature scores visibly and
  mechanically affect refinement or feature blending.
- Both continental and oceanic ridge ribbons exist and remain seed-driven.
- Deep-ocean and stable-interior regions receive relaxed refinement.
- Two or three refinement levels create gradual transitions with no direct
  coarse-to-fine cluster visibility cliff.
- Terrain view displays continuous elevation structure independently of plate
  ownership.
- Shelf regions remain shallow-ocean transitions and ridges remain distinguishable
  from plate-category borders.
- Complete unit verification passes, and manual browser verification shows no
  longitude-seam, polar, rendering, or control regressions.

## Assumptions

- This is a refinement of the existing root Step 5 spec, not a new capability.
- The implementation belongs in the existing spherical core and standalone
  viewer rather than `src/redblob.html`.
- Existing global bias, plate distribution, shelf, ridge, and seed controls
  remain the source settings for this feature.
- "One level" means densifying a coarse triangular cell into four child cells;
  "two or three levels" means additional intermediate or fine subdivisions.
- Existing default constants may be adjusted only through an approved spec or
  later implementation threshold decision.

## Open Questions

- None blocking this specification. Exact refinement thresholds, ridge ribbon
  widths, and feature-strength constants should be resolved in planning and
  validated with tests and manual visual review.
