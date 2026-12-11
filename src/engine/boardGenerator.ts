import type { Edge, HarborDock, HexTile, PortType, TerrainType, Vertex } from '../types/game.ts';

// Exact pixel geometry of /assets/aistudio/image_a3dcf4ff_6a61d9be.jpg (1344 x 756)
export const MAP_WIDTH = 1344;
export const MAP_HEIGHT = 756;
export const MAP_CENTER_X = 671.5;
export const MAP_CENTER_Y = 379.0;
export const HEX_WIDTH = 149.0;
export const HEX_ROW_DY = 120.5;
export const HEX_RX = HEX_WIDTH / Math.sqrt(3); // ~86.025
export const HEX_RY = HEX_ROW_DY / 1.5; // ~80.333

const AXIAL_COORDS: Array<{ q: number; r: number }> = [
  // Row r = -2
  { q: 0, r: -2 },
  { q: 1, r: -2 },
  { q: 2, r: -2 },
  // Row r = -1
  { q: -1, r: -1 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: 2, r: -1 },
  // Row r = 0
  { q: -2, r: 0 },
  { q: -1, r: 0 },
  { q: 0, r: 0 }, // Center Wasteland / Desert
  { q: 1, r: 0 },
  { q: 2, r: 0 },
  // Row r = 1
  { q: -2, r: 1 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
  { q: 1, r: 1 },
  // Row r = 2
  { q: -2, r: 2 },
  { q: -1, r: 2 },
  { q: 0, r: 2 },
];

// Exact 1:1 terrain & number layout from /assets/aistudio/image_a3dcf4ff_6a61d9be.jpg
const CLASSIC_HEX_SPECS: Array<{ terrain: TerrainType; numberToken: number | null }> = [
  // r = -2
  { terrain: 'forest', numberToken: 11 },
  { terrain: 'pasture', numberToken: 3 },
  { terrain: 'fields', numberToken: 4 },
  // r = -1
  { terrain: 'pasture', numberToken: 12 },
  { terrain: 'forest', numberToken: 4 },
  { terrain: 'mountains', numberToken: 10 },
  { terrain: 'hills', numberToken: 11 },
  // r = 0
  { terrain: 'fields', numberToken: 8 },
  { terrain: 'hills', numberToken: 8 },
  { terrain: 'wasteland', numberToken: null },
  { terrain: 'pasture', numberToken: 3 },
  { terrain: 'mountains', numberToken: 12 },
  // r = 1
  { terrain: 'pasture', numberToken: 5 },
  { terrain: 'fields', numberToken: 6 },
  { terrain: 'pasture', numberToken: 6 },
  { terrain: 'fields', numberToken: 11 },
  // r = 2
  { terrain: 'forest', numberToken: 2 },
  { terrain: 'mountains', numberToken: 5 },
  { terrain: 'hills', numberToken: 9 },
];

// Exact perimeter harbor slots aligned with the painted piers on the Terra Nova map
const CLASSIC_HARBOR_SLOTS: Array<{ perimIdx: number; portType: PortType }> = [
  { perimIdx: 2, portType: 'generic_3_1' }, // Top-left coast
  { perimIdx: 7, portType: 'wool' },        // Top sheep pier
  { perimIdx: 10, portType: 'iron' },       // Upper-right iron pier
  { perimIdx: 14, portType: 'timber' },     // Far-right timber pier
  { perimIdx: 17, portType: 'generic_3_1' },// Lower-right pier
  { perimIdx: 21, portType: 'generic_3_1' },// Bottom-center pier
  { perimIdx: 25, portType: 'brick' },      // Bottom-left clay pier
  { perimIdx: 29, portType: 'grain' },      // Far-left wheat pier
  { perimIdx: 4, portType: 'generic_3_1' }, // North-west cove
];

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateBoard(fogOfTheRealm: boolean): {
  hexes: HexTile[];
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  harbors: HarborDock[];
  baronHexId: number;
} {
  const hexes: HexTile[] = AXIAL_COORDS.map((c, id) => {
    const cx = MAP_CENTER_X + HEX_WIDTH * (c.q + c.r / 2);
    const cy = MAP_CENTER_Y + HEX_ROW_DY * c.r;
    const spec = CLASSIC_HEX_SPECS[id];
    const isCenter = c.q === 0 && c.r === 0;

    return {
      id,
      q: c.q,
      r: c.r,
      cx,
      cy,
      terrain: spec.terrain,
      numberToken: spec.numberToken,
      revealed: isCenter ? true : !fogOfTheRealm,
    };
  });

  const baronHex = hexes.find((h) => h.terrain === 'wasteland') ?? hexes[9];

  const vertices: Record<string, Vertex> = {};
  const edges: Record<string, Edge> = {};

  const getVertexId = (x: number, y: number): string => {
    const kx = Math.round(x);
    const ky = Math.round(y);
    return `v_${kx}_${ky}`;
  };

  const getEdgeId = (idA: string, idB: string): string => {
    return idA < idB ? `e_${idA}__${idB}` : `e_${idB}__${idA}`;
  };

  hexes.forEach((hex) => {
    const cornerIds: string[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = ((60 * i - 30) * Math.PI) / 180;
      const vx = hex.cx + HEX_RX * Math.cos(angle);
      const vy = hex.cy + HEX_RY * Math.sin(angle);
      const vid = getVertexId(vx, vy);

      if (!vertices[vid]) {
        vertices[vid] = {
          id: vid,
          x: vx,
          y: vy,
          hexIds: [],
          adjacentVertexIds: [],
          adjacentEdgeIds: [],
          building: null,
          port: null,
        };
      }
      if (!vertices[vid].hexIds.includes(hex.id)) {
        vertices[vid].hexIds.push(hex.id);
      }
      cornerIds.push(vid);
    }

    for (let i = 0; i < 6; i++) {
      const v1 = cornerIds[i];
      const v2 = cornerIds[(i + 1) % 6];
      const eid = getEdgeId(v1, v2);

      if (!edges[eid]) {
        edges[eid] = {
          id: eid,
          v1: v1 < v2 ? v1 : v2,
          v2: v1 < v2 ? v2 : v1,
          x1: vertices[v1 < v2 ? v1 : v2].x,
          y1: vertices[v1 < v2 ? v1 : v2].y,
          x2: vertices[v1 < v2 ? v2 : v1].x,
          y2: vertices[v1 < v2 ? v2 : v1].y,
          ownerId: null,
        };
      }

      if (!vertices[v1].adjacentVertexIds.includes(v2)) {
        vertices[v1].adjacentVertexIds.push(v2);
      }
      if (!vertices[v2].adjacentVertexIds.includes(v1)) {
        vertices[v2].adjacentVertexIds.push(v1);
      }
      if (!vertices[v1].adjacentEdgeIds.includes(eid)) {
        vertices[v1].adjacentEdgeIds.push(eid);
      }
      if (!vertices[v2].adjacentEdgeIds.includes(eid)) {
        vertices[v2].adjacentEdgeIds.push(eid);
      }
    }
  });

  // Sort the 30 perimeter coastline edges clockwise around MAP_CENTER
  const perimeterEdges = Object.values(edges)
    .filter((edge) => {
      const va = vertices[edge.v1];
      const vb = vertices[edge.v2];
      const sharedHexes = va.hexIds.filter((hid) => vb.hexIds.includes(hid));
      return sharedHexes.length === 1;
    })
    .map((edge) => {
      const midX = (edge.x1 + edge.x2) / 2;
      const midY = (edge.y1 + edge.y2) / 2;
      const angle = Math.atan2(midY - MAP_CENTER_Y, midX - MAP_CENTER_X);
      return { edge, midX, midY, angle };
    })
    .sort((a, b) => a.angle - b.angle);

  const harbors: HarborDock[] = [];
  CLASSIC_HARBOR_SLOTS.forEach(({ perimIdx, portType }, idx) => {
    const target = perimeterEdges[perimIdx % perimeterEdges.length];
    if (!target) return;
    const { edge, midX, midY } = target;

    const dx = midX - MAP_CENTER_X;
    const dy = midY - MAP_CENTER_Y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dx / len;
    const ny = dy / len;

    vertices[edge.v1].port = portType;
    vertices[edge.v2].port = portType;

    harbors.push({
      id: idx,
      edgeId: edge.id,
      v1: edge.v1,
      v2: edge.v2,
      portType,
      x: midX + nx * 28,
      y: midY + ny * 28,
      angleDeg: (Math.atan2(ny, nx) * 180) / Math.PI,
      edgeMidX: midX,
      edgeMidY: midY,
    });
  });

  return {
    hexes,
    vertices,
    edges,
    harbors,
    baronHexId: baronHex.id,
  };
}
