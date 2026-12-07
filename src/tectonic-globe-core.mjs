const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;
const MAX_SUBDIVISIONS = 5;
const MAX_PLATES = 18;

function normalize(vector) {
  const length = Math.hypot(vector.x, vector.y, vector.z);
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
}

function hashSeed(seed) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index++) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRandom(seed) {
  let state = hashSeed(seed);
  return () => {
    let value = state += 0x6D2B79F5;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function rotate(vector, angles) {
  const [xAngle, yAngle, zAngle] = angles;
  const cosX = Math.cos(xAngle), sinX = Math.sin(xAngle);
  const cosY = Math.cos(yAngle), sinY = Math.sin(yAngle);
  const cosZ = Math.cos(zAngle), sinZ = Math.sin(zAngle);

  const x1 = vector.x;
  const y1 = vector.y * cosX - vector.z * sinX;
  const z1 = vector.y * sinX + vector.z * cosX;
  const x2 = x1 * cosY + z1 * sinY;
  const y2 = y1;
  const z2 = -x1 * sinY + z1 * cosY;

  return {
    x: x2 * cosZ - y2 * sinZ,
    y: x2 * sinZ + y2 * cosZ,
    z: z2
  };
}

function createIcosahedron() {
  const vertices = [
    { x: -1, y: GOLDEN_RATIO, z: 0 },
    { x: 1, y: GOLDEN_RATIO, z: 0 },
    { x: -1, y: -GOLDEN_RATIO, z: 0 },
    { x: 1, y: -GOLDEN_RATIO, z: 0 },
    { x: 0, y: -1, z: GOLDEN_RATIO },
    { x: 0, y: 1, z: GOLDEN_RATIO },
    { x: 0, y: -1, z: -GOLDEN_RATIO },
    { x: 0, y: 1, z: -GOLDEN_RATIO },
    { x: GOLDEN_RATIO, y: 0, z: -1 },
    { x: GOLDEN_RATIO, y: 0, z: 1 },
    { x: -GOLDEN_RATIO, y: 0, z: -1 },
    { x: -GOLDEN_RATIO, y: 0, z: 1 }
  ].map(normalize);
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ];

  for (const face of faces) {
    const [a, b, c] = face.map(index => vertices[index]);
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    const normal = {
      x: ab.y * ac.z - ab.z * ac.y,
      y: ab.z * ac.x - ab.x * ac.z,
      z: ab.x * ac.y - ab.y * ac.x
    };
    if (normal.x * (a.x + b.x + c.x)
      + normal.y * (a.y + b.y + c.y)
      + normal.z * (a.z + b.z + c.z) < 0) {
      [face[1], face[2]] = [face[2], face[1]];
    }
  }
  return { vertices, faces };
}

function midpointIndex(a, b, vertices, midpoints) {
  const key = a < b ? `${a}:${b}` : `${b}:${a}`;
  if (midpoints.has(key)) return midpoints.get(key);

  const midpoint = normalize({
    x: (vertices[a].x + vertices[b].x) / 2,
    y: (vertices[a].y + vertices[b].y) / 2,
    z: (vertices[a].z + vertices[b].z) / 2
  });
  const index = vertices.push(midpoint) - 1;
  midpoints.set(key, index);
  return index;
}

function subdivide(vertices, faces) {
  const midpoints = new Map();
  const refined = [];
  for (const [a, b, c] of faces) {
    const ab = midpointIndex(a, b, vertices, midpoints);
    const bc = midpointIndex(b, c, vertices, midpoints);
    const ca = midpointIndex(c, a, vertices, midpoints);
    refined.push(
      [a, ab, ca],
      [b, bc, ab],
      [c, ca, bc],
      [ab, bc, ca]
    );
  }
  return refined;
}

function addNeighbor(neighbors, a, b) {
  neighbors[a].add(b);
  neighbors[b].add(a);
}

export function generateIcosphereCells(seed, subdivisions = 2) {
  if (!Number.isInteger(subdivisions) || subdivisions < 0 || subdivisions > MAX_SUBDIVISIONS) {
    throw new RangeError(`Subdivisions must be an integer from 0 to ${MAX_SUBDIVISIONS}.`);
  }

  const { vertices, faces: baseFaces } = createIcosahedron();
  let faces = baseFaces;
  for (let level = 0; level < subdivisions; level++) {
    faces = subdivide(vertices, faces);
  }

  const random = createRandom(String(seed));
  const angles = [random(), random(), random()].map(value => value * Math.PI * 2);
  const rotatedVertices = vertices.map(vertex => rotate(vertex, angles));
  const neighbors = faces.map(() => new Set());
  const edgeOwners = new Map();

  faces.forEach(([a, b, c], cellIndex) => {
    for (const [start, end] of [[a, b], [b, c], [c, a]]) {
      const key = start < end ? `${start}:${end}` : `${end}:${start}`;
      const owner = edgeOwners.get(key);
      if (owner === undefined) {
        edgeOwners.set(key, cellIndex);
      } else {
        addNeighbor(neighbors, cellIndex, owner);
      }
    }
  });

  return faces.map(([a, b, c], index) => {
    const center = normalize({
      x: rotatedVertices[a].x + rotatedVertices[b].x + rotatedVertices[c].x,
      y: rotatedVertices[a].y + rotatedVertices[b].y + rotatedVertices[c].y,
      z: rotatedVertices[a].z + rotatedVertices[b].z + rotatedVertices[c].z
    });
    return {
      index,
      center,
      vertices: [rotatedVertices[a], rotatedVertices[b], rotatedVertices[c]],
      neighbors: [...neighbors[index]].sort((left, right) => left - right)
    };
  });
}

export function generatePlateTerrain(cells, seed, continentalProportion = 0.4) {
  if (!Array.isArray(cells) || cells.length < 2) {
    throw new RangeError("At least two spherical cells are required to generate plates.");
  }
  if (!Number.isFinite(continentalProportion)
    || continentalProportion < 0
    || continentalProportion > 1) {
    throw new RangeError("Continental proportion must be a number from 0 to 1.");
  }

  const random = createRandom(`${seed}:plates`);
  const plateCount = Math.min(
    MAX_PLATES,
    Math.max(2, Math.round(Math.sqrt(cells.length / 4)))
  );
  const plates = Array.from({ length: plateCount }, (_, id) => {
    const z = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(1 - z * z);
    return {
      id,
      center: {
        x: radius * Math.cos(angle),
        y: z,
        z: radius * Math.sin(angle)
      }
    };
  });

  const continentalCount = continentalProportion === 0
    ? 0
    : continentalProportion === 1
      ? plateCount
      : Math.min(
        plateCount - 1,
        Math.max(1, Math.round(plateCount * continentalProportion))
      );
  const plateOrder = plates.map(plate => plate.id);
  for (let index = plateOrder.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [plateOrder[index], plateOrder[swapIndex]] = [plateOrder[swapIndex], plateOrder[index]];
  }

  for (let index = 0; index < plates.length; index++) {
    const crustType = index < continentalCount ? "continental" : "oceanic";
    const baseElevation = crustType === "continental" ? 0.18 : -0.2;
    plates[plateOrder[index]].crustType = crustType;
    plates[plateOrder[index]].baseElevation = baseElevation + (random() - 0.5) * 0.05;
  }

  const terrainCells = cells.map(cell => {
    let nearestPlate = plates[0];
    let nearestDistance = -Infinity;
    for (const plate of plates) {
      const distance = cell.center.x * plate.center.x
        + cell.center.y * plate.center.y
        + cell.center.z * plate.center.z;
      if (distance > nearestDistance) {
        nearestPlate = plate;
        nearestDistance = distance;
      }
    }

    const baseElevation = nearestPlate.baseElevation + (random() - 0.5) * 0.03;
    return {
      ...cell,
      plateId: nearestPlate.id,
      crustType: nearestPlate.crustType,
      baseElevation,
      elevation: baseElevation
    };
  });

  return { cells: terrainCells, plates };
}

function crossProduct(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function dotProduct(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function subtract(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function applyTectonicRelief(cells, plates, seed) {
  if (!Array.isArray(cells) || !Array.isArray(plates) || plates.length < 2) {
    throw new RangeError("Spherical cells and at least two plates are required.");
  }

  const random = createRandom(`${seed}:motion`);
  const movingPlates = plates.map(plate => {
    const z = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const speed = 0.25 + random() * 0.55;
    const radius = Math.sqrt(1 - z * z) * speed;
    return {
      ...plate,
      rotationVector: {
        x: radius * Math.cos(angle),
        y: z * speed,
        z: radius * Math.sin(angle)
      }
    };
  });
  const plateById = new Map(movingPlates.map(plate => [plate.id, plate]));
  const relief = cells.map(() => 0);
  const boundaries = [];
  const cellBoundaries = cells.map(() => []);
  const motionThreshold = 0.08;

  for (const cellA of cells) {
    for (const neighborId of cellA.neighbors) {
      if (neighborId <= cellA.index) continue;
      const cellB = cells[neighborId];
      if (!cellB || cellA.plateId === cellB.plateId) continue;

      const plateA = plateById.get(cellA.plateId);
      const plateB = plateById.get(cellB.plateId);
      if (!plateA || !plateB) {
        throw new RangeError("Every cell must reference a generated plate.");
      }

      const midpoint = normalize({
        x: cellA.center.x + cellB.center.x,
        y: cellA.center.y + cellB.center.y,
        z: cellA.center.z + cellB.center.z
      });
      const centerDifference = subtract(cellB.center, cellA.center);
      const tangentDirection = normalize({
        x: centerDifference.x - midpoint.x * dotProduct(centerDifference, midpoint),
        y: centerDifference.y - midpoint.y * dotProduct(centerDifference, midpoint),
        z: centerDifference.z - midpoint.z * dotProduct(centerDifference, midpoint)
      });
      const velocityA = crossProduct(plateA.rotationVector, midpoint);
      const velocityB = crossProduct(plateB.rotationVector, midpoint);
      const motionRate = dotProduct(subtract(velocityB, velocityA), tangentDirection);
      const type = motionRate > motionThreshold
        ? "divergent"
        : motionRate < -motionThreshold
          ? "convergent"
          : "transform";

      let reliefA;
      let reliefB;
      if (type === "convergent") {
        if (cellA.crustType === cellB.crustType) {
          reliefA = cellA.crustType === "continental" ? 0.09 : -0.09;
          reliefB = cellA.crustType === "continental" ? 0.09 : 0.065;
        } else {
          reliefA = cellA.crustType === "oceanic" ? -0.09 : 0.065;
          reliefB = cellB.crustType === "oceanic" ? -0.09 : 0.065;
        }
      } else if (type === "divergent") {
        reliefA = -0.045;
        reliefB = -0.045;
      } else {
        reliefA = cellA.plateId < cellB.plateId ? 0.035 : -0.035;
        reliefB = -reliefA;
      }

      relief[cellA.index] += reliefA;
      relief[cellB.index] += reliefB;
      const boundary = {
        cellA: cellA.index,
        cellB: cellB.index,
        plateA: cellA.plateId,
        plateB: cellB.plateId,
        type,
        motionRate,
        reliefA,
        reliefB
      };
      boundaries.push(boundary);
      cellBoundaries[cellA.index].push({
        neighborId: cellB.index,
        type,
        relief: reliefA
      });
      cellBoundaries[cellB.index].push({
        neighborId: cellA.index,
        type,
        relief: reliefB
      });
    }
  }

  const terrainCells = cells.map((cell, index) => {
    const baseElevation = cell.baseElevation ?? cell.elevation;
    const tectonicRelief = Math.max(-0.18, Math.min(0.18, relief[index]));
    return {
      ...cell,
      baseElevation,
      tectonicRelief,
      elevation: baseElevation + tectonicRelief,
      boundaries: cellBoundaries[index]
    };
  });

  return { cells: terrainCells, plates: movingPlates, boundaries };
}

function calculateCellDistances(cells, startIndices) {
  const distances = new Array(cells.length).fill(Infinity);
  const queue = [];
  for (const index of startIndices) {
    distances[index] = 0;
    queue.push(index);
  }

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor];
    for (const neighborIndex of cells[index].neighbors) {
      if (distances[neighborIndex] !== Infinity) continue;
      distances[neighborIndex] = distances[index] + 1;
      queue.push(neighborIndex);
    }
  }
  return distances;
}

export function smoothMacroElevations(cells, passes = 1) {
  if (!Array.isArray(cells) || cells.length === 0) {
    throw new RangeError("Spherical cells are required for macro smoothing.");
  }
  if (!Number.isInteger(passes) || passes < 1 || passes > 2) {
    throw new RangeError("Macro smoothing passes must be an integer from 1 to 2.");
  }

  const elevations = cells.map(cell => {
    if (!Number.isInteger(cell.index)
      || !Array.isArray(cell.neighbors)
      || !Number.isFinite(cell.elevation)) {
      throw new RangeError("Every cell must have an index, neighbors, and finite elevation.");
    }
    return cell.elevation;
  });
  let current = elevations.slice();

  for (let pass = 0; pass < passes; pass++) {
    const laplacian = current.map((elevation, index) => {
      const neighbors = cells[index].neighbors;
      if (neighbors.length === 0) {
        throw new RangeError("Every cell must have at least one spherical neighbor.");
      }
      let neighborTotal = 0;
      for (const neighborIndex of neighbors) {
        if (!Number.isInteger(neighborIndex)
          || neighborIndex < 0
          || neighborIndex >= cells.length
          || !Number.isFinite(current[neighborIndex])) {
          throw new RangeError("Every spherical neighbor must reference a valid finite cell.");
        }
        neighborTotal += current[neighborIndex];
      }
      return elevation * 0.5 + neighborTotal / neighbors.length * 0.5;
    });

    const shrinkageCorrections = current.map((elevation, index) => {
      const neighbors = cells[index].neighbors;
      let neighborTotal = 0;
      for (const neighborIndex of neighbors) {
        neighborTotal += current[neighborIndex];
      }
      return elevation - neighborTotal / neighbors.length;
    });
    const corrected = laplacian.map((elevation, index) => {
      const neighbors = cells[index].neighbors;
      let correctionTotal = 0;
      for (const neighborIndex of neighbors) {
        correctionTotal += shrinkageCorrections[neighborIndex];
      }
      const correctionAverage = correctionTotal / neighbors.length;
      return elevation + 0.25 * (shrinkageCorrections[index] - correctionAverage);
    });
    current = corrected;
  }

  return {
    cells: cells.map((cell, index) => ({
      ...cell,
      elevation: current[index]
    }))
  };
}

export function calculateMacroFeatureFields(cells, seed, enabled = true) {
  if (!Array.isArray(cells) || cells.length === 0) {
    throw new RangeError("Spherical cells are required for macro feature fields.");
  }
  if (typeof seed !== "string" || seed.length === 0) {
    throw new RangeError("Macro feature seed must be a non-empty string.");
  }
  if (typeof enabled !== "boolean") {
    throw new RangeError("Macro feature fields enabled state must be a boolean.");
  }

  for (const cell of cells) {
    if (!Number.isInteger(cell.index)
      || !Array.isArray(cell.neighbors)
      || !Number.isFinite(cell.elevation)
      || !cell.center
      || !Number.isFinite(cell.center.x)
      || !Number.isFinite(cell.center.y)
      || !Number.isFinite(cell.center.z)
      || !["continental", "oceanic"].includes(cell.crustType)) {
      throw new RangeError("Every macro feature cell must provide index, neighbors, elevation, center, and crust.");
    }
  }
  if (!enabled) {
    return cells.map(cell => ({
      index: cell.index,
      ridgeRibbon: 0,
      shelfBand: 0,
      valleyScore: 0,
      curvature: 0,
      interiorRelaxation: 1
    }));
  }

  const random = createRandom(`${seed}:macro-feature-fields`);
  const fields = Array.from({ length: 4 }, () => {
    const z = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(1 - z * z);
    return {
      direction: {
        x: radius * Math.cos(angle),
        y: z,
        z: radius * Math.sin(angle)
      },
      frequency: 2.5 + random() * 2.5,
      phase: random() * Math.PI * 2
    };
  });

  return cells.map((cell, index) => {
    const ridgeSignal = fields.reduce((total, field) => {
      const projection = cell.center.x * field.direction.x
        + cell.center.y * field.direction.y
        + cell.center.z * field.direction.z;
      const wave = Math.sin(
        projection * field.frequency * Math.PI + field.phase
      );
      return total + (1 - Math.abs(wave));
    }, 0) / fields.length;
    const ridgeRibbon = Math.max(0, Math.min(1, ridgeSignal));

    let elevationGradient = 0;
    let curvature = cell.elevation;
    let valleyScore = 0;
    let neighborCount = 0;
    for (const neighborIndex of cell.neighbors) {
      if (!Number.isInteger(neighborIndex)
        || neighborIndex < 0
        || neighborIndex >= cells.length
        || !Number.isFinite(cells[neighborIndex].elevation)) {
        throw new RangeError("Every macro feature neighbor must reference a finite cell elevation.");
      }
      const neighborElevation = cells[neighborIndex].elevation;
      elevationGradient = Math.max(
        elevationGradient,
        Math.abs(cell.elevation - neighborElevation)
      );
      curvature += -neighborElevation;
      neighborCount++;
      if (neighborElevation < cell.elevation) {
        valleyScore = Math.max(valleyScore, cell.elevation - neighborElevation);
      }
    }

    curvature = Math.max(0, Math.min(1, Math.abs(curvature / Math.max(1, neighborCount)) * 4));
    valleyScore = Math.max(0, Math.min(1, valleyScore * 3));

    const shelfBand = Number.isFinite(cell.shelfEffect)
      ? Math.max(0, Math.min(1, Math.abs(cell.shelfEffect) / 0.07))
      : 0;
    const deepOcean = cell.crustType === "oceanic" && cell.elevation < -0.05;
    const stableInterior = cell.boundaries?.length === 0
      && elevationGradient < 0.02
      && curvature < 0.15;
    const interiorRelaxation = Math.max(
      0,
      Math.min(1, (deepOcean ? 0.75 : 0) + (stableInterior ? 0.25 : 0))
    );

    return {
      index: cell.index ?? index,
      ridgeRibbon,
      shelfBand,
      valleyScore,
      curvature,
      interiorRelaxation
    };
  });
}

export function calculateAdaptiveFeatureScore(cells, index, enabled = true) {
  if (!Array.isArray(cells) || cells.length === 0) {
    throw new RangeError("Spherical cells are required for adaptive feature scoring.");
  }
  if (!Number.isInteger(index) || index < 0 || index >= cells.length) {
    throw new RangeError("Adaptive feature index must reference a valid spherical cell.");
  }
  if (typeof enabled !== "boolean") {
    throw new RangeError("Adaptive feature scoring enabled state must be a boolean.");
  }
  if (!enabled) return 0;

  const cell = cells[index];
  if (!Number.isInteger(cell.index)
    || !Array.isArray(cell.neighbors)
    || !Array.isArray(cell.boundaries || [])
    || !Number.isFinite(cell.elevation)
    || !["continental", "oceanic"].includes(cell.crustType)) {
    throw new RangeError("Every cell must provide index, neighbors, elevation, crust, and boundaries.");
  }

  let score = cell.boundaries.length > 0 ? 0.3 : 0;
  let hasCrustMargin = false;
  let elevationGradient = 0;

  for (const neighborIndex of cell.neighbors) {
    if (!Number.isInteger(neighborIndex)
      || neighborIndex < 0
      || neighborIndex >= cells.length) {
      throw new RangeError("Every adaptive feature neighbor must reference a valid cell.");
    }
    const neighbor = cells[neighborIndex];
    if (!["continental", "oceanic"].includes(neighbor.crustType)
      || !Number.isFinite(neighbor.elevation)) {
      throw new RangeError("Every adaptive feature neighbor must provide crust and elevation.");
    }
    if (neighbor.crustType !== cell.crustType) hasCrustMargin = true;
    elevationGradient = Math.max(
      elevationGradient,
      Math.abs(cell.elevation - neighbor.elevation)
    );
  }

  if (hasCrustMargin) score += 0.4;
  score += elevationGradient;
  if (Number.isFinite(cell.shelfEffect)) score += Math.abs(cell.shelfEffect) * 2;
  if (Number.isFinite(cell.ridgeEffect)) score += Math.abs(cell.ridgeEffect) * 4;

  return Math.max(0, Math.min(1, score));
}

export function adaptiveSubdivideCells(cells, refinementIndices, enabled = true) {
  if (!Array.isArray(cells) || cells.length === 0) {
    throw new RangeError("Spherical cells are required for adaptive subdivision.");
  }
  if (!(refinementIndices instanceof Set) && !(refinementIndices instanceof Map)) {
    throw new RangeError("Adaptive refinement indices must be provided as a Set or Map.");
  }
  if (typeof enabled !== "boolean") {
    throw new RangeError("Adaptive subdivision enabled state must be a boolean.");
  }

  const refinementLevels = new Map(
    refinementIndices instanceof Map
      ? [...refinementIndices.entries()]
      : [...refinementIndices].map(index => [index, 1])
  );
  const levelFor = index => refinementLevels.get(index) ?? 0;
  const indices = refinementIndices instanceof Map
    ? refinementIndices.keys()
    : refinementIndices;
  for (const index of indices) {
    if (!Number.isInteger(index) || index < 0 || index >= cells.length) {
      throw new RangeError("Adaptive refinement indices must reference valid spherical cells.");
    }
  }
  if (refinementIndices instanceof Map) {
    for (const level of refinementIndices.values()) {
      if (!Number.isInteger(level) || level < 0 || level > 3) {
        throw new RangeError("Adaptive refinement levels must be integers from 0 to 3.");
      }
    }
  }
  if (refinementIndices instanceof Map) {
    for (let pass = 0; pass < 3; pass++) {
      for (const [sourceIndex, cell] of cells.entries()) {
        const sourceLevel = refinementLevels.get(sourceIndex) ?? 0;
        for (const neighborIndex of cell.neighbors) {
          const neighborLevel = refinementLevels.get(neighborIndex) ?? 0;
          if (sourceLevel - neighborLevel > 1) {
            refinementLevels.set(neighborIndex, sourceLevel - 1);
          } else if (neighborLevel - sourceLevel > 1) {
            refinementLevels.set(sourceIndex, neighborLevel - 1);
          }
        }
      }
    }
  }
  if (!enabled) {
    return {
      cells: cells.map((cell, index) => ({
        ...cell,
        index,
        neighbors: [...cell.neighbors].sort((left, right) => left - right)
      }))
    };
  }

  const output = [];
  const splitTriangle = vertices => {
    const [a, b, c] = vertices;
    const ab = normalize({
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      z: (a.z + b.z) / 2
    });
    const bc = normalize({
      x: (b.x + c.x) / 2,
      y: (b.y + c.y) / 2,
      z: (b.z + c.z) / 2
    });
    const ca = normalize({
      x: (c.x + a.x) / 2,
      y: (c.y + a.y) / 2,
      z: (c.z + a.z) / 2
    });
    return [
      [a, ab, ca],
      [b, bc, ab],
      [c, ca, bc],
      [ab, bc, ca]
    ];
  };
  const splitToLevel = (vertices, level) => {
    let triangles = [vertices];
    for (let currentLevel = 0; currentLevel < level; currentLevel++) {
      triangles = triangles.flatMap(splitTriangle);
    }
    return triangles;
  };

  for (const [sourceIndex, cell] of cells.entries()) {
    if (!Number.isInteger(cell.index)
      || !Array.isArray(cell.vertices)
      || cell.vertices.length !== 3
      || !Array.isArray(cell.neighbors)
      || !Number.isFinite(cell.elevation)) {
      throw new RangeError("Every adaptive cell must provide index, vertices, neighbors, and elevation.");
    }
    const refinementLevel = levelFor(sourceIndex);
    if (refinementLevel === 0) {
      output.push({
        ...cell,
        sourceIndex,
        refinementLevel: 0
      });
      continue;
    }

    const childVertices = splitToLevel(cell.vertices, refinementLevel);
    for (const vertices of childVertices) {
      const center = normalize({
        x: vertices[0].x + vertices[1].x + vertices[2].x,
        y: vertices[0].y + vertices[1].y + vertices[2].y,
        z: vertices[0].z + vertices[1].z + vertices[2].z
      });
      output.push({
        ...cell,
        sourceIndex,
        parentIndex: sourceIndex,
        center,
        vertices,
        refinementLevel,
        neighbors: []
      });
    }
  }

  const neighbors = output.map(() => new Set());
  const vertexKey = vertex => [
    vertex.x.toFixed(12),
    vertex.y.toFixed(12),
    vertex.z.toFixed(12)
  ].join(":");
  const edgeOwners = new Map();

  output.forEach((cell, cellIndex) => {
    const [a, b, c] = cell.vertices;
    for (const [start, end] of [[a, b], [b, c], [c, a]]) {
      const startKey = vertexKey(start);
      const endKey = vertexKey(end);
      const key = startKey < endKey
        ? `${startKey}|${endKey}`
        : `${endKey}|${startKey}`;
      const owner = edgeOwners.get(key);
      if (owner === undefined) {
        edgeOwners.set(key, cellIndex);
      } else {
        neighbors[cellIndex].add(owner);
        neighbors[owner].add(cellIndex);
      }
    }
  });

  for (let left = 0; left < cells.length; left++) {
    for (const right of cells[left].neighbors) {
      if (right <= left) continue;
      const leftCells = output.map((cell, index) =>
        cell.sourceIndex === left ? index : -1).filter(index => index >= 0);
      const rightCells = output.map((cell, index) =>
        cell.sourceIndex === right ? index : -1).filter(index => index >= 0);
      for (const leftIndex of leftCells) {
        for (const rightIndex of rightCells) {
          neighbors[leftIndex].add(rightIndex);
          neighbors[rightIndex].add(leftIndex);
        }
      }
    }
  }

  const refined = output.map((cell, index) => ({
    ...cell,
    index,
    neighbors: [...neighbors[index]].sort((left, right) => left - right)
  }));
  return { cells: refined };
}

export function applyGlobalShaping(cells, seed, globalBias = 0, enabled = true) {
  if (!Array.isArray(cells) || cells.length === 0) {
    throw new RangeError("Spherical cells are required for global shaping.");
  }
  if (!Number.isFinite(globalBias) || globalBias < -0.5 || globalBias > 0.5) {
    throw new RangeError("Global elevation bias must be a number from -0.5 to 0.5.");
  }
  if (typeof enabled !== "boolean") {
    throw new RangeError("Global shaping enabled state must be a boolean.");
  }
  if (!enabled) {
    return {
      cells: cells.map(cell => ({
        ...cell,
        shelfEffect: 0,
        ridgeEffect: 0,
        globalBias: 0,
        elevation: cell.elevation
      }))
    };
  }

  const smoothed = smoothMacroElevations(cells, 1).cells;
  const random = createRandom(`${seed}:macro-features`);
  const ridgeFields = Array.from({ length: 4 }, () => {
    const z = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(1 - z * z);
    return {
      direction: {
        x: radius * Math.cos(angle),
        y: z,
        z: radius * Math.sin(angle)
      },
      frequency: 2 + random() * 2,
      phase: random() * Math.PI * 2
    };
  });
  const continentalIndices = cells
    .filter(cell => cell.crustType === "continental")
    .map(cell => cell.index);
  const marginIndices = cells
    .filter(cell => cell.neighbors.some(neighborIndex =>
      cells[neighborIndex].crustType !== cell.crustType))
    .map(cell => cell.index);
  const continentalDistances = calculateCellDistances(cells, continentalIndices);
  const marginDistances = calculateCellDistances(cells, marginIndices);
  const shelfStrength = [0.07, 0.05, 0.032, 0.015];

  const shapedCells = cells.map(cell => {
    const continentalDistance = continentalDistances[cell.index];
    const shelfEffect = cell.crustType === "oceanic" && continentalDistance < shelfStrength.length
      ? shelfStrength[continentalDistance]
      : 0;
    const ridgeWeight = Math.max(0, 1 - marginDistances[cell.index] / 5);
    const ridgeSignal = ridgeFields.reduce((total, field) => {
      const projection = cell.center.x * field.direction.x
        + cell.center.y * field.direction.y
        + cell.center.z * field.direction.z;
      return total + 2 * (1 - Math.abs(Math.sin(
        projection * field.frequency * Math.PI + field.phase
      ))) - 1;
    }, 0) / ridgeFields.length;
    const ridgeEffect = ridgeSignal * ridgeWeight * 0.035;
    const baseElevation = smoothed[cell.index].elevation;
    return {
      ...cell,
      shelfEffect,
      ridgeEffect,
      globalBias,
      elevation: baseElevation + globalBias + shelfEffect + ridgeEffect
    };
  });

  return { cells: shapedCells };
}

export function applyAdaptiveGlobalShaping(cells, seed, globalBias = 0, enabled = true, threshold = 0.65) {
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new RangeError("Adaptive feature threshold must be a number from 0 to 1.");
  }

  const shaped = applyGlobalShaping(cells, seed, globalBias, enabled);
  if (!enabled) {
    return adaptiveSubdivideCells(shaped.cells, new Set(), false);
  }

  const featureFields = calculateMacroFeatureFields(shaped.cells, seed, true);
  const refinementLevels = new Map();
  shaped.cells.forEach((cell, index) => {
    const featureScore = calculateAdaptiveFeatureScore(shaped.cells, index, true);
    const field = featureFields[index];
    const relaxation = field.interiorRelaxation;
    const ribbonScore = Math.max(
      field.ridgeRibbon,
      field.shelfBand,
      field.valleyScore,
      field.curvature
    );
    const combinedScore = Math.max(featureScore, ribbonScore) * (1 - relaxation * 0.65);
    if (combinedScore >= threshold) {
      let refinementLevel = 1;
      if (combinedScore >= 0.88) refinementLevel = 3;
      else if (combinedScore >= 0.76) refinementLevel = 2;
      refinementLevels.set(index, refinementLevel);
      for (const neighborIndex of cell.neighbors) {
        if (!refinementLevels.has(neighborIndex)
          || refinementLevels.get(neighborIndex) < 1) {
          refinementLevels.set(neighborIndex, 1);
        }
      }
    }
  });

  let estimatedCells = shaped.cells.reduce((total, cell, index) =>
    total + (refinementLevels.has(index) ? Math.pow(4, refinementLevels.get(index)) : 1),
  0);
  if (estimatedCells > shaped.cells.length * 4) {
    for (const [index, level] of refinementLevels.entries()) {
      if (level === 3) refinementLevels.set(index, 2);
    }
  }
  estimatedCells = shaped.cells.reduce((total, cell, index) =>
    total + (refinementLevels.has(index) ? Math.pow(4, refinementLevels.get(index)) : 1),
  0);
  if (estimatedCells > shaped.cells.length * 4) {
    for (const [index, level] of refinementLevels.entries()) {
      if (level === 2) refinementLevels.set(index, 1);
    }
  }

  return adaptiveSubdivideCells(shaped.cells, refinementLevels, true);
}

export function getSurfaceElevation(cell) {
  return cell.elevation - (cell.globalBias ?? 0);
}

export function createRandomSeed(random = Math.random) {
  const value = Math.floor(random() * 0x100000000);
  return `world-${value.toString(16).padStart(8, "0")}`;
}

const PLATE_COLORS = [
  [0.82, 0.39, 0.32], [0.34, 0.65, 0.81], [0.76, 0.67, 0.35],
  [0.47, 0.71, 0.48], [0.71, 0.48, 0.75], [0.32, 0.72, 0.67],
  [0.86, 0.56, 0.33], [0.42, 0.53, 0.78], [0.74, 0.49, 0.48],
  [0.55, 0.72, 0.34], [0.82, 0.61, 0.76], [0.37, 0.64, 0.57],
  [0.72, 0.57, 0.34], [0.39, 0.69, 0.82], [0.82, 0.72, 0.43],
  [0.52, 0.65, 0.43], [0.66, 0.48, 0.73], [0.34, 0.68, 0.65]
];
const BOUNDARY_COLORS = {
  convergent: [0.94, 0.35, 0.28],
  divergent: [0.36, 0.78, 0.91],
  transform: [0.98, 0.79, 0.34]
};

function mixColors(start, end, amount) {
  const clampedAmount = Math.max(0, Math.min(1, amount));
  return start.map((channel, index) =>
    channel + (end[index] - channel) * clampedAmount);
}

function getTerrainColor(elevation) {
  if (elevation < 0) {
    const depth = Math.pow(-elevation / 0.5, 0.8);
    return mixColors([0.3, 0.59, 0.68], [0.025, 0.07, 0.15], depth);
  }
  const height = Math.pow(elevation / 0.4, 0.8);
  return mixColors([0.74, 0.69, 0.48], [0.28, 0.17, 0.1], height);
}

function getDominantBoundary(cell) {
  const boundaryCounts = { convergent: 0, divergent: 0, transform: 0 };
  for (const boundary of cell.boundaries || []) {
    if (boundary.type in boundaryCounts) boundaryCounts[boundary.type]++;
  }

  return Object.keys(boundaryCounts).reduce((dominant, type) =>
    boundaryCounts[type] > boundaryCounts[dominant] ? type : dominant,
  "convergent");
}

export function getCellInspectionColor(cell, view) {
  if (view === "terrain") return getTerrainColor(cell.elevation);
  if (view === "plates") return PLATE_COLORS[cell.plateId % PLATE_COLORS.length];
  if (view === "boundaries") {
    if (!cell.boundaries?.length) return [0.17, 0.23, 0.27];
    return BOUNDARY_COLORS[getDominantBoundary(cell)];
  }
  throw new RangeError(`Unknown terrain inspection view: ${view}`);
}
