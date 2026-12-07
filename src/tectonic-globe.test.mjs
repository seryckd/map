import test from "node:test";
import assert from "node:assert/strict";

import {
  adaptiveSubdivideCells,
  applyTectonicRelief,
  applyGlobalShaping,
  applyAdaptiveGlobalShaping,
  calculateAdaptiveFeatureScore,
  calculateMacroFeatureFields,
  createRandomSeed,
  getCellInspectionColor,
  getSurfaceElevation,
  generateIcosphereCells,
  generatePlateTerrain,
  smoothMacroElevations
} from "./tectonic-globe-core.mjs";

test("creates a random world seed from a 32-bit random value", () => {
  assert.equal(createRandomSeed(() => 0.5), "world-80000000");
});

test("generates four triangular neighbors for each spherical cell", () => {
  const cells = generateIcosphereCells("test-world", 2);

  assert.equal(cells.length, 320);
  for (const cell of cells) {
    assert.equal(cell.neighbors.length, 3);
    const centerLength = Math.hypot(cell.center.x, cell.center.y, cell.center.z);
    assert.ok(Math.abs(centerLength - 1) < 1e-12);
    for (const neighborIndex of cell.neighbors) {
      assert.ok(cells[neighborIndex].neighbors.includes(cell.index));
    }
  }
});

test("produces identical cell positions for the same seed", () => {
  assert.deepEqual(
    generateIcosphereCells("stable-seed", 1),
    generateIcosphereCells("stable-seed", 1)
  );
});

test("keeps cell vertices on the unit sphere with outward-facing triangles", () => {
  const cells = generateIcosphereCells("surface-check", 1);
  for (const cell of cells) {
    const [a, b, c] = cell.vertices;
    for (const vertex of cell.vertices) {
      assert.ok(Math.abs(Math.hypot(vertex.x, vertex.y, vertex.z) - 1) < 1e-12);
    }

    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    const faceNormal = {
      x: ab.y * ac.z - ab.z * ac.y,
      y: ab.z * ac.x - ab.x * ac.z,
      z: ab.x * ac.y - ab.y * ac.x
    };
    assert.ok(faceNormal.x * cell.center.x
      + faceNormal.y * cell.center.y
      + faceNormal.z * cell.center.z > 0);
  }
});

test("changes the spherical cell orientation when the seed changes", () => {
  assert.notDeepEqual(
    generateIcosphereCells("world-a", 1),
    generateIcosphereCells("world-b", 1)
  );
});

test("rejects subdivision levels outside the supported range", () => {
  assert.throws(() => generateIcosphereCells("world", -1), RangeError);
  assert.throws(() => generateIcosphereCells("world", 8), RangeError);
});

test("assigns deterministic spherical plates and distinct crust elevations", () => {
  const cells = generateIcosphereCells("plate-world", 2);
  const result = generatePlateTerrain(cells, "plate-world", 0.4);
  const repeated = generatePlateTerrain(cells, "plate-world", 0.4);
  const continental = result.cells.filter(cell => cell.crustType === "continental");
  const oceanic = result.cells.filter(cell => cell.crustType === "oceanic");

  assert.deepEqual(result, repeated);
  assert.ok(result.plates.length >= 2);
  assert.ok(continental.length > 0);
  assert.ok(oceanic.length > 0);
  assert.ok(Math.min(...continental.map(cell => cell.elevation))
    > Math.max(...oceanic.map(cell => cell.elevation)));

  for (const cell of result.cells) {
    const plate = result.plates[cell.plateId];
    assert.equal(cell.crustType, plate.crustType);
    assert.equal(cell.baseElevation, cell.elevation);
    const nearestPlate = result.plates.reduce((nearest, candidate) => {
      const distance = cell.center.x * candidate.center.x
        + cell.center.y * candidate.center.y
        + cell.center.z * candidate.center.z;
      return distance > nearest.distance ? { plate: candidate, distance } : nearest;
    }, { plate: null, distance: -Infinity });
    assert.equal(cell.plateId, nearestPlate.plate.id);
  }

  assert.ok(result.cells.some(cell => cell.neighbors.some(neighborIndex =>
    result.cells[neighborIndex].plateId !== cell.plateId)));
});

test("rejects an invalid continental plate proportion", () => {
  const cells = generateIcosphereCells("plate-world", 0);
  assert.throws(() => generatePlateTerrain(cells, "plate-world", -0.1), RangeError);
  assert.throws(() => generatePlateTerrain(cells, "plate-world", 1.1), RangeError);
});

test("changes plate terrain with a different seed and supports proportion endpoints", () => {
  const cells = generateIcosphereCells("fixed-mesh", 2);
  const firstWorld = generatePlateTerrain(cells, "first-world", 0.4);
  const secondWorld = generatePlateTerrain(cells, "second-world", 0.4);
  assert.notDeepEqual(firstWorld, secondWorld);

  const allOceanic = generatePlateTerrain(cells, "fixed-mesh", 0);
  const allContinental = generatePlateTerrain(cells, "fixed-mesh", 1);
  assert.ok(allOceanic.plates.every(plate => plate.crustType === "oceanic"));
  assert.ok(allContinental.plates.every(plate => plate.crustType === "continental"));
});

test("classifies moving plate boundaries and applies deterministic bounded relief", () => {
  const cells = generateIcosphereCells("tectonic-mesh", 2);
  const terrain = generatePlateTerrain(cells, "tectonic-world", 0.4);
  const result = applyTectonicRelief(terrain.cells, terrain.plates, "tectonic-world");
  const repeated = applyTectonicRelief(terrain.cells, terrain.plates, "tectonic-world");
  const types = new Set(result.boundaries.map(boundary => boundary.type));
  const requiredTypes = new Set(["convergent", "divergent", "transform"]);

  assert.deepEqual(result, repeated);
  assert.ok(result.boundaries.length > 0);
  assert.deepEqual(types, requiredTypes);

  for (const boundary of result.boundaries) {
    const cellA = result.cells[boundary.cellA];
    const cellB = result.cells[boundary.cellB];
    assert.equal(
      boundary.type,
      boundary.motionRate > 0.08
        ? "divergent"
        : boundary.motionRate < -0.08
          ? "convergent"
          : "transform"
    );
    assert.notEqual(cellA.plateId, cellB.plateId);
    assert.ok(cellA.boundaries.some(edge =>
      edge.neighborId === cellB.index && edge.type === boundary.type));
    assert.ok(cellB.boundaries.some(edge =>
      edge.neighborId === cellA.index && edge.type === boundary.type));
    assert.ok(Math.abs(boundary.reliefA) <= 0.1);
    assert.ok(Math.abs(boundary.reliefB) <= 0.1);
  }

  for (const cell of result.cells) {
    assert.ok(Math.abs(cell.tectonicRelief) <= 0.18);
    assert.equal(cell.elevation, cell.baseElevation + cell.tectonicRelief);
  }

  const convergent = result.boundaries.filter(boundary => boundary.type === "convergent");
  const divergent = result.boundaries.filter(boundary => boundary.type === "divergent");
  const transform = result.boundaries.filter(boundary => boundary.type === "transform");
  assert.ok(convergent.some(boundary => boundary.reliefA > 0 || boundary.reliefB > 0));
  assert.ok(convergent.some(boundary => boundary.reliefA < 0 || boundary.reliefB < 0));
  assert.ok(divergent.every(boundary => boundary.reliefA < 0 && boundary.reliefB < 0));
  assert.ok(transform.every(boundary => boundary.reliefA * boundary.reliefB < 0));
});

test("produces all boundary classes across representative seeded worlds", () => {
  const requiredTypes = new Set(["convergent", "divergent", "transform"]);
  const observedTypes = new Set();
  for (const seed of ["motion-a", "motion-b", "motion-c", "motion-d"]) {
    const cells = generateIcosphereCells(seed, 2);
    const terrain = generatePlateTerrain(cells, seed, 0.4);
    const result = applyTectonicRelief(terrain.cells, terrain.plates, seed);
    result.boundaries.forEach(boundary => observedTypes.add(boundary.type));
  }
  assert.deepEqual(observedTypes, requiredTypes);
});

test("global elevation bias changes land-sea balance without altering plate data", () => {
  const cells = generateIcosphereCells("global-world", 3);
  const terrain = generatePlateTerrain(cells, "global-world", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "global-world");
  const lowBias = applyGlobalShaping(tectonic.cells, "global-world", -0.2);
  const highBias = applyGlobalShaping(tectonic.cells, "global-world", 0.2);
  const lowLand = lowBias.cells.filter(cell => cell.elevation > 0).length;
  const highLand = highBias.cells.filter(cell => cell.elevation > 0).length;

  assert.ok(highBias.cells.reduce((sum, cell) => sum + cell.elevation, 0)
    > lowBias.cells.reduce((sum, cell) => sum + cell.elevation, 0));
  assert.ok(highLand > lowLand);
  for (const cell of highBias.cells) {
    assert.equal(cell.plateId, tectonic.cells[cell.index].plateId);
    assert.equal(cell.tectonicRelief, tectonic.cells[cell.index].tectonicRelief);
  }
});

test("adds deterministic continental shelves and margin ridged features", () => {
  const cells = generateIcosphereCells("margin-world", 3);
  const terrain = generatePlateTerrain(cells, "margin-world", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "margin-world");
  const shaped = applyGlobalShaping(tectonic.cells, "margin-world");
  const repeated = applyGlobalShaping(tectonic.cells, "margin-world");
  const shelfCells = shaped.cells.filter(cell =>
    cell.crustType === "oceanic" && cell.shelfEffect > 0);
  const deepOcean = shaped.cells.filter(cell =>
    cell.crustType === "oceanic" && cell.shelfEffect === 0);
  const ridgedCells = shaped.cells.filter(cell => cell.ridgeEffect !== 0);

  assert.deepEqual(shaped, repeated);
  assert.ok(shelfCells.length > 0);
  assert.ok(deepOcean.length > 0);
  assert.ok(Math.min(...shelfCells.map(cell => cell.elevation))
    > Math.min(...deepOcean.map(cell => cell.elevation)));
  assert.ok(ridgedCells.some(cell => cell.ridgeEffect > 0));
  assert.ok(ridgedCells.some(cell => cell.ridgeEffect < 0));
  assert.ok(shaped.cells.every(cell => Math.abs(cell.ridgeEffect) <= 0.04));
});

test("samples macro ridges smoothly across spherical neighbors and polar cells", () => {
  const cells = generateIcosphereCells("spherical-features", 3);
  const terrain = generatePlateTerrain(cells, "spherical-features", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "spherical-features");
  const { cells: shaped } = applyGlobalShaping(tectonic.cells, "spherical-features");
  const polarCells = shaped.filter(cell => Math.abs(cell.center.y) > 0.9);

  assert.ok(polarCells.length > 0);
  assert.ok(shaped.every(cell => Number.isFinite(cell.ridgeEffect)));
  for (const cell of shaped) {
    for (const neighborIndex of cell.neighbors) {
      assert.ok(Math.abs(cell.ridgeEffect - shaped[neighborIndex].ridgeEffect) < 0.04);
    }
  }
});

test("rejects an invalid global elevation bias", () => {
  const cells = generateIcosphereCells("global-world", 1);
  const terrain = generatePlateTerrain(cells, "global-world", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "global-world");
  assert.throws(() => applyGlobalShaping(tectonic.cells, "global-world", -1), RangeError);
  assert.throws(() => applyGlobalShaping(tectonic.cells, "global-world", 1), RangeError);
  assert.throws(() => applyGlobalShaping(tectonic.cells, "global-world", 0, "false"), RangeError);
});

test("scores adaptive detail from deterministic geological feature signals", () => {
  const cells = [
    {
      index: 0,
      center: { x: 1, y: 0, z: 0 },
      vertices: [],
      neighbors: [1, 2],
      crustType: "continental",
      elevation: 0.3,
      boundaries: [{ type: "convergent" }],
      shelfEffect: 0,
      ridgeEffect: 0.035,
      globalBias: 0.2
    },
    {
      index: 1,
      center: { x: 0.8, y: 0.6, z: 0 },
      vertices: [],
      neighbors: [0],
      crustType: "oceanic",
      elevation: 0.05,
      boundaries: [],
      shelfEffect: 0.07,
      ridgeEffect: 0,
      globalBias: 0.2
    },
    {
      index: 2,
      center: { x: 0.8, y: -0.6, z: 0 },
      vertices: [],
      neighbors: [0],
      crustType: "continental",
      elevation: 0.2,
      boundaries: [],
      shelfEffect: 0,
      ridgeEffect: 0,
      globalBias: 0.2
    }
  ];

  const feature = calculateAdaptiveFeatureScore(cells, 0);
  const strongerShelf = calculateAdaptiveFeatureScore([
    ...cells.slice(0, 1),
    { ...cells[1], shelfEffect: 0.07 },
    ...cells.slice(2)
  ], 1);
  const strongerRidge = calculateAdaptiveFeatureScore([
    { ...cells[0], ridgeEffect: 0.035 },
    ...cells.slice(1)
  ], 0);
  const interior = calculateAdaptiveFeatureScore([
    { ...cells[0], crustType: "continental", neighbors: [], boundaries: [], ridgeEffect: 0, shelfEffect: 0, elevation: 0 }
  ], 0);

  assert.ok(feature > 0);
  assert.ok(strongerShelf > calculateAdaptiveFeatureScore([
    ...cells.slice(0, 1),
    { ...cells[1], shelfEffect: 0 },
    ...cells.slice(2)
  ], 1));
  assert.ok(strongerRidge > calculateAdaptiveFeatureScore([
    { ...cells[0], ridgeEffect: 0 },
    ...cells.slice(1)
  ], 0));
  assert.ok(feature > interior);
});

test("rejects invalid adaptive feature inputs and ignores disabled shaping signals", () => {
  assert.throws(() => calculateAdaptiveFeatureScore([], 0), RangeError);
  assert.throws(() => calculateAdaptiveFeatureScore([{ index: 0 }], 0), RangeError);
  assert.throws(() => calculateAdaptiveFeatureScore([{ index: 0, neighbors: [], elevation: 0 }], 1), RangeError);
  assert.throws(() => calculateAdaptiveFeatureScore([{ index: 0, neighbors: [], elevation: 0 }], 0, "true"), RangeError);

  const disabled = calculateAdaptiveFeatureScore([{
    index: 0,
    neighbors: [],
    boundaries: [],
    crustType: "oceanic",
    elevation: 0,
    shelfEffect: 0,
    ridgeEffect: 0,
    globalBias: 0
  }], 0, false);
  assert.equal(disabled, 0);
});

test("places adaptive detail differently across fixed seeds", () => {
  const firstCells = generateIcosphereCells("adaptive-seed-a", 3);
  const firstTerrain = generatePlateTerrain(firstCells, "adaptive-seed-a", 0.4);
  const firstTectonic = applyTectonicRelief(
    firstTerrain.cells,
    firstTerrain.plates,
    "adaptive-seed-a"
  );
  const firstAdaptive = applyAdaptiveGlobalShaping(
    firstTectonic.cells,
    "adaptive-seed-a",
    0,
    true,
    0.65
  );

  const secondCells = generateIcosphereCells("adaptive-seed-b", 3);
  const secondTerrain = generatePlateTerrain(secondCells, "adaptive-seed-b", 0.4);
  const secondTectonic = applyTectonicRelief(
    secondTerrain.cells,
    secondTerrain.plates,
    "adaptive-seed-b"
  );
  const secondAdaptive = applyAdaptiveGlobalShaping(
    secondTectonic.cells,
    "adaptive-seed-b",
    0,
    true,
    0.65
  );

  assert.notDeepEqual(firstAdaptive, secondAdaptive);
  assert.ok(firstAdaptive.cells.every(cell =>
    Number.isInteger(cell.index)
    && Number.isFinite(cell.elevation)
    && Number.isInteger(cell.plateId)
  ));
});

test("integrates adaptive refinement after global shaping", () => {
  const cells = generateIcosphereCells("adaptive-integration", 3);
  const terrain = generatePlateTerrain(cells, "adaptive-integration", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "adaptive-integration");
  const enabled = applyAdaptiveGlobalShaping(tectonic.cells, "adaptive-integration", 0.1, true, 0.35);
  const repeated = applyAdaptiveGlobalShaping(tectonic.cells, "adaptive-integration", 0.1, true, 0.35);
  const disabled = applyAdaptiveGlobalShaping(tectonic.cells, "adaptive-integration", 0.1, false, 0.35);

  assert.deepEqual(enabled, repeated);
  assert.equal(disabled.cells.length, tectonic.cells.length);
  assert.ok(enabled.cells.length >= tectonic.cells.length);
  assert.ok(enabled.cells.length <= tectonic.cells.length * 4);
  assert.ok(enabled.cells.some(cell => cell.sourceIndex !== undefined));
  for (const cell of enabled.cells) {
    assert.ok(Number.isFinite(cell.elevation));
    assert.ok(Number.isInteger(cell.plateId));
    assert.ok(["continental", "oceanic"].includes(cell.crustType));
    assert.ok(Array.isArray(cell.boundaries));
  }
});

test("rejects invalid adaptive global shaping integration inputs", () => {
  const cells = generateIcosphereCells("adaptive-integration-invalid", 1);
  assert.throws(() =>
    applyAdaptiveGlobalShaping(cells, "adaptive-integration-invalid", 0, true, 1.1),
  RangeError);
});

test("adaptively splits selected spherical triangles with inherited metadata", () => {
  const cells = generateIcosphereCells("adaptive-subdivision", 1);
  const terrain = generatePlateTerrain(cells, "adaptive-subdivision", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "adaptive-subdivision");
  const refined = adaptiveSubdivideCells(tectonic.cells, new Set([0]));
  const repeated = adaptiveSubdivideCells(tectonic.cells, new Set([0]));

  assert.deepEqual(refined, repeated);
  assert.equal(refined.cells.length, tectonic.cells.length + 3);
  const children = refined.cells.filter(cell => cell.sourceIndex === 0);
  assert.equal(children.length, 4);
  for (const child of children) {
    assert.equal(child.plateId, tectonic.cells[0].plateId);
    assert.equal(child.crustType, tectonic.cells[0].crustType);
    assert.equal(child.tectonicRelief, tectonic.cells[0].tectonicRelief);
    assert.equal(child.elevation, tectonic.cells[0].elevation);
    assert.deepEqual(child.boundaries, tectonic.cells[0].boundaries);
    for (const vertex of child.vertices) {
      assert.ok(Math.abs(Math.hypot(vertex.x, vertex.y, vertex.z) - 1) < 1e-12);
    }
  }

  for (const cell of refined.cells) {
    for (const neighborIndex of cell.neighbors) {
      assert.ok(refined.cells[neighborIndex].neighbors.includes(cell.index));
    }
  }
});

test("supports graded refinement levels with bounded neighbor transitions", () => {
  const cells = generateIcosphereCells("graded-subdivision", 1);
  const terrain = generatePlateTerrain(cells, "graded-subdivision", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "graded-subdivision");
  const levels = new Map([[0, 3], [1, 2]]);

  const refined = adaptiveSubdivideCells(tectonic.cells, levels);
  assert.ok(refined.cells.length > tectonic.cells.length + 3);
  assert.ok(refined.cells.some(cell => cell.refinementLevel === 3));
  assert.ok(refined.cells.some(cell => cell.refinementLevel === 2));

  for (const cell of refined.cells) {
    for (const neighborIndex of cell.neighbors) {
      const neighbor = refined.cells[neighborIndex];
      const level = cell.refinementLevel ?? 0;
      const neighborLevel = neighbor.refinementLevel ?? 0;
      assert.ok(Math.abs(level - neighborLevel) <= 1);
    }
  }
});

test("rejects invalid adaptive subdivision configuration", () => {
  const cells = generateIcosphereCells("adaptive-invalid", 1);
  assert.throws(() => adaptiveSubdivideCells([], new Set([0])), RangeError);
  assert.throws(() => adaptiveSubdivideCells(cells, []), RangeError);
  assert.throws(() => adaptiveSubdivideCells(cells, new Set([-1])), RangeError);
  assert.throws(() => adaptiveSubdivideCells(cells, new Set([cells.length])), RangeError);
  assert.throws(() => adaptiveSubdivideCells(cells, new Set([0]), "true"), RangeError);
});

test("can disable global shaping while preserving raw tectonic elevations", () => {
  const cells = generateIcosphereCells("shaping-toggle", 2);
  const terrain = generatePlateTerrain(cells, "shaping-toggle", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "shaping-toggle");
  const disabled = applyGlobalShaping(tectonic.cells, "shaping-toggle", 0, false);
  const repeated = applyGlobalShaping(tectonic.cells, "shaping-toggle", 0, false);

  assert.deepEqual(disabled, repeated);
  for (const cell of disabled.cells) {
    const original = tectonic.cells[cell.index];
    assert.equal(cell.elevation, original.elevation);
    assert.equal(cell.shelfEffect, 0);
    assert.equal(cell.ridgeEffect, 0);
    assert.equal(cell.globalBias, 0);
    assert.equal(cell.plateId, original.plateId);
    assert.equal(cell.crustType, original.crustType);
    assert.equal(cell.tectonicRelief, original.tectonicRelief);
    assert.deepEqual(cell.neighbors, original.neighbors);
    assert.deepEqual(cell.boundaries, original.boundaries);
  }
});

test("global bias shifts sea level without changing rendered terrain relief", () => {
  const cells = generateIcosphereCells("bias-rendering", 3);
  const terrain = generatePlateTerrain(cells, "bias-rendering", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "bias-rendering");
  const lowBias = applyGlobalShaping(tectonic.cells, "bias-rendering", -0.26);
  const highBias = applyGlobalShaping(tectonic.cells, "bias-rendering", 0.21);

  assert.notEqual(lowBias.cells[0].elevation, highBias.cells[0].elevation);
  for (const cell of lowBias.cells) {
    assert.ok(Math.abs(
      getSurfaceElevation(cell)
        - getSurfaceElevation(highBias.cells[cell.index])
    ) < 1e-12);
  }
});

test("smooths macro elevations deterministically without changing spherical metadata", () => {
  const cells = generateIcosphereCells("hc-smoothing", 2);
  const terrain = generatePlateTerrain(cells, "hc-smoothing", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "hc-smoothing");
  const peakIndex = tectonic.cells.reduce((highest, cell) =>
    cell.elevation > tectonic.cells[highest].elevation ? cell.index : highest,
  0);
  const inputs = tectonic.cells.map(cell => ({
    ...cell,
    elevation: cell.index === peakIndex ? 1 : 0
  }));

  const result = smoothMacroElevations(inputs, 1);
  const repeated = smoothMacroElevations(inputs, 1);

  assert.deepEqual(result, repeated);
  assert.ok(result.cells[result.cells[peakIndex].index].elevation < 1);
  assert.ok(result.cells.every(cell => Number.isFinite(cell.elevation)));
  for (const cell of result.cells) {
    const original = inputs[cell.index];
    assert.equal(cell.index, original.index);
    assert.equal(cell.plateId, original.plateId);
    assert.equal(cell.crustType, original.crustType);
    assert.deepEqual(cell.neighbors, original.neighbors);
    assert.deepEqual(cell.boundaries, original.boundaries);
    assert.equal(cell.tectonicRelief, original.tectonicRelief);
  }
  assert.notDeepEqual(
    result.cells.map(cell => cell.elevation),
    inputs.map(cell => cell.elevation)
  );
});

test("rejects invalid HC smoothing inputs and pass counts", () => {
  assert.throws(() => smoothMacroElevations([], 1), RangeError);
  assert.throws(() => smoothMacroElevations([{ index: 0 }], -1), RangeError);
  assert.throws(() => smoothMacroElevations([{ index: 0 }], 3), RangeError);
  assert.throws(() => smoothMacroElevations([{ index: 0 }], 1), RangeError);
});

test("global shaping blends features over the HC-smoothed base elevation", () => {
  const cells = generateIcosphereCells("hc-integration", 3);
  const terrain = generatePlateTerrain(cells, "hc-integration", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "hc-integration");
  const smoothed = smoothMacroElevations(tectonic.cells, 1).cells;
  const shaped = applyGlobalShaping(tectonic.cells, "hc-integration", 0);

  for (const cell of shaped.cells) {
    const blendedBase = cell.elevation - cell.shelfEffect - cell.ridgeEffect;
    assert.ok(Math.abs(blendedBase - smoothed[cell.index].elevation) < 1e-12);
  }
});

test("builds deterministic elevation-derived macro feature fields and ridge ribbons", () => {
  const cells = generateIcosphereCells("macro-fields", 2);
  const terrain = generatePlateTerrain(cells, "macro-fields", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "macro-fields");
  const shaped = applyGlobalShaping(tectonic.cells, "macro-fields", 0);

  const first = calculateMacroFeatureFields(shaped.cells, "macro-fields");
  const repeated = calculateMacroFeatureFields(shaped.cells, "macro-fields");
  const changedSeed = calculateMacroFeatureFields(shaped.cells, "other-world");

  assert.deepEqual(first, repeated);
  assert.notDeepEqual(first, changedSeed);
  assert.equal(first.length, shaped.cells.length);
  for (const [index, field] of first.entries()) {
    assert.equal(field.index, shaped.cells[index].index);
    assert.ok(Number.isFinite(field.ridgeRibbon));
    assert.ok(Number.isFinite(field.shelfBand));
    assert.ok(Number.isFinite(field.valleyScore));
    assert.ok(Number.isFinite(field.curvature));
    assert.ok(field.ridgeRibbon >= 0 && field.ridgeRibbon <= 1);
    assert.ok(field.shelfBand >= 0 && field.shelfBand <= 1);
    assert.ok(field.valleyScore >= 0 && field.valleyScore <= 1);
    assert.ok(field.curvature >= 0 && field.curvature <= 1);
  }
});

test("feature fields relax deep ocean and stable interiors", () => {
  const cells = generateIcosphereCells("macro-relaxation", 2);
  const terrain = generatePlateTerrain(cells, "macro-relaxation", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "macro-relaxation");
  const shaped = applyGlobalShaping(tectonic.cells, "macro-relaxation", 0);
  const fields = calculateMacroFeatureFields(shaped.cells, "macro-relaxation");

  const deepOcean = shaped.cells
    .filter(cell => cell.crustType === "oceanic")
    .reduce((lowest, cell) =>
      cell.elevation < lowest.elevation ? cell : lowest, shaped.cells[0]);
  const stableInterior = shaped.cells
    .filter(cell => cell.boundaries.length === 0)
    .sort((left, right) => right.elevation - left.elevation)[0];

  assert.ok(fields[deepOcean.index].interiorRelaxation > 0);
  assert.ok(fields[stableInterior.index].interiorRelaxation >= 0);
  assert.ok(fields.every(field => Number.isFinite(field.interiorRelaxation)));
});

test("rejects invalid macro feature field inputs", () => {
  assert.throws(() => calculateMacroFeatureFields([], "seed"), RangeError);
  assert.throws(() => calculateMacroFeatureFields([{ index: 0 }], "seed"), RangeError);
  assert.throws(() => calculateMacroFeatureFields(generateIcosphereCells("invalid-fields", 1), ""), RangeError);
});

test("provides deterministic terrain, plate, and boundary inspection colors", () => {
  const cells = generateIcosphereCells("inspection-world", 2);
  const terrain = generatePlateTerrain(cells, "inspection-world", 0.4);
  const tectonic = applyTectonicRelief(terrain.cells, terrain.plates, "inspection-world");
  const { cells: shaped } = applyGlobalShaping(tectonic.cells, "inspection-world");
  const firstBoundaryCell = shaped.find(cell => cell.boundaries.length > 0);
  const interiorCell = shaped.find(cell => cell.boundaries.length === 0);

  assert.notDeepEqual(
    getCellInspectionColor(shaped[0], "terrain"),
    getCellInspectionColor(shaped.at(-1), "terrain")
  );
  assert.notDeepEqual(
    getCellInspectionColor(shaped[0], "plates"),
    getCellInspectionColor(shaped.find(cell => cell.plateId !== shaped[0].plateId), "plates")
  );
  assert.deepEqual(
    getCellInspectionColor(shaped[0], "plates"),
    getCellInspectionColor(shaped[0], "plates")
  );
  assert.notDeepEqual(
    getCellInspectionColor(firstBoundaryCell, "boundaries"),
    getCellInspectionColor(interiorCell, "boundaries")
  );
  for (const cell of shaped) {
    for (const view of ["terrain", "plates", "boundaries"]) {
      const color = getCellInspectionColor(cell, view);
      assert.equal(color.length, 3);
      assert.ok(color.every(channel => channel >= 0 && channel <= 1));
    }
    assert.ok(Number.isFinite(cell.elevation));
    assert.ok(Number.isFinite(cell.baseElevation));
    assert.ok(Number.isFinite(cell.tectonicRelief));
    assert.ok(Number.isFinite(cell.shelfEffect));
    assert.ok(Number.isFinite(cell.ridgeEffect));
    assert.ok(Number.isInteger(cell.plateId));
    assert.ok(["continental", "oceanic"].includes(cell.crustType));
    assert.ok(Array.isArray(cell.boundaries));
  }
});

test("darkens colors strongly as terrain rises or ocean depth increases", () => {
  const luminance = elevation => {
    const [red, green, blue] = getCellInspectionColor({ elevation }, "terrain");
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };

  assert.ok(luminance(0.1) - luminance(0.4) > 0.23);
  assert.ok(luminance(-0.1) - luminance(-0.4) > 0.23);
});

test("rejects unknown terrain inspection views", () => {
  assert.throws(
    () => getCellInspectionColor({ elevation: 0 }, "unknown"),
    RangeError
  );
});
