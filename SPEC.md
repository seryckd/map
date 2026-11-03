# Spec: Terrain Pipeline Stage 1, Step 5 - Macro-Feature Blending

## Objective

Complete Macro-Feature Blending for the tectonic globe so its macro terrain has softened plate boundaries, seed-driven ridged mountain features, and shallow continental shelves before the Stage 2 detail pass.

### Target User

Map designers and game developers who use the Tectonic Atlas demo to generate and inspect procedural spherical worlds.

### User Story

As a map designer, I want a generated globe to have geological-looking macro relief without jagged plate-boundary artifacts, so that I can use it as a credible foundation for later climate, hydrology, biome, and settlement generation.

## Tech Stack

- Plain HTML and CSS.
- Browser-native ECMAScript modules.
- Existing pinned CDN dependencies for Three.js and OrbitControls.
- Node.js built-in `node:test` and `node:assert/strict` test runner.
- Existing files in `src/tectonic-globe-core.mjs`, `src/tectonic-globe.mjs`, and `src/tectonic-globe.test.mjs`.
- No framework or additional package dependency.

## Commands

- Run tests: `node --test src/tectonic-globe.test.mjs`
- Serve locally: `python3 -m http.server 4173`
- Open demo: `http://localhost:4173/src/tectonic-globe.html`

## Project Structure

- `research/terrain-pipeline.md` - Source terrain pipeline requirements.
- `research/goal.md` - Overall product goal and downstream phases.
- `src/tectonic-globe-core.mjs` - Pure spherical mesh and terrain generation functions.
- `src/tectonic-globe.mjs` - Browser orchestration, controls, and Three.js rendering.
- `src/tectonic-globe.html` - Standalone Tectonic Atlas page.
- `src/tectonic-globe.test.mjs` - Unit and regression tests.
- `SPEC.md` - This approved implementation specification.

## Macro-Feature Blending Requirements

1. Apply HC (Humphrey's Classes / Laplacian with shrinkage correction) smoothing before macro ridge and shelf effects are blended.
2. Smooth cell elevations over the complete spherical neighbor graph while preserving neighbor symmetry and finite values.
3. Preserve strict crust classification: continental cells remain continental and oceanic cells remain oceanic.
4. Preserve deterministic output: identical cells, seed, and global bias values must produce identical output.
5. Limit ridge effects to the bounded values required by the existing spherical testing contract.
6. Apply shelf effects only where oceanic cells are geographically near continental cells.
7. Hand off the final elevation plus ridge, shelf, global-bias, and tectonic metadata to the existing rendering and inspection pipeline.
8. Preserve existing public exports and browser control behavior unless a later approved spec changes them.

## Success Criteria

- Repeated generation with the same seed, mesh, and global bias is deeply equal.
- Different seeds produce different macro features on the same mesh.
- Every neighbor delta in macro ridge effect remains numerically bounded and passes adjacent-cell smoothness tests.
- Oceanic shelf cells are elevated toward sea level relative to deep ocean cells.
- Ridged features produce both positive and negative local signals where the existing seeded fixtures exercise the feature.
- Polar and all other spherical cells contain finite elevation and ridge values.
- HC smoothing does not alter plate ownership, crust classification, or tectonic boundary records.
- Global land/sea bias changes average elevation without changing underlying tectonic relief.
- Invalid inputs continue to produce existing `RangeError` behavior.
- Existing tectonic, plate, boundary, rendering, and global-bias tests continue to pass.

## Code Style

Follow the existing vanilla JavaScript style:

- Named exports for reusable pure functions.
- Descriptive `camelCase` function and variable names.
- Explicit `RangeError` validation at public function boundaries.
- Data immutability where practical; return new terrain cell objects rather than mutating inputs.
- Small, independently testable helpers for mesh distance, smoothing, and feature sampling.
- Node built-in APIs only in tests.
- Two-space indentation and semicolons in JavaScript.

```js
export function smoothMacroElevations(cells, iterations = 1) {
  if (!Array.isArray(cells) || cells.length === 0) {
    throw new RangeError("Spherical cells are required for macro smoothing.");
  }

  return cells.map(cell => ({
    ...cell,
    elevation: cell.elevation
  }));
}
```

The example is illustrative only; implementation details are resolved in the later plan and tasks phases.

## Testing Strategy

- Extend `src/tectonic-globe.test.mjs` with focused Node.js tests for HC smoothing.
- Verify each smoothing test on a deterministic fixed icosphere fixture.
- Add assertions for:
  - determinism and repeatability;
  - neighbor value continuity;
  - preservation of mesh, plate, crust, and boundary data;
  - no elevation overflow or non-finite values;
  - finite positive and negative ridge output;
  - shelves only on oceanic cells close to continental margins;
  - global-bias independence from absolute sea-level shaping metadata;
  - invalid smoothing configuration and invalid existing inputs.
- Run the complete test file as the verification gate:
  `node --test src/tectonic-globe.test.mjs`
- Perform a manual browser check after implementation at:
  `python3 -m http.server 4173`
  then `http://localhost:4173/src/tectonic-globe.html`

## Boundaries

- Always:
  - Keep this change on the standalone spherical Tectonic Atlas page.
  - Preserve deterministic behavior for the same seed.
  - Preserve existing public core exports and browser controls.
  - Use no new package or CDN dependency.
  - Add or update tests before implementation is considered complete.
  - Stop after the specification and wait for explicit approval.
- Ask first:
  - Adding a dependency, build step, or framework.
  - Changing the standalone-page architecture.
  - Changing public API names used by existing browser or test code.
  - Replacing the spherical mesh representation.
  - Changing Stage 2 or later pipeline behavior.
- Never:
  - Commit secrets, generated environment files, or local configuration.
  - Remove failing tests or weaken assertions to make them pass.
  - Mutate caller-owned plate or boundary structures unintentionally.
  - Introduce random values that are not derived from the provided seed.
  - Start implementation, planning, or task breakdown from this spec without approval.

## Assumptions

- The complete Stage 1 Step 5 feature belongs in `applyGlobalShaping` or a directly adjacent pure helper.
- HC smoothing is intended to soften elevations across the mesh rather than alter plate ownership.
- Existing seed-derived ridge fields, shell-style shelf distances, and global bias controls remain compatible design constraints.
- The browser must remain usable without a package install or build step.
- Balanced visual and technical quality means maintainable code, deterministic output, bounded features, and visible geological structure.
