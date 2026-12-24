import { DragShape } from './types';

export interface ShapeFormationResult {
  slots: { x: number; y: number }[];
  outline: { x: number; y: number }[];
  closed: boolean;
  center: { x: number; y: number };
  faceAng: number;
}

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sampleClosedPolygon(
  verts: { x: number; y: number }[],
  count: number,
  mapSize: number
): { x: number; y: number }[] {
  if (count <= 0 || verts.length === 0) return [];
  const edges: { a: { x: number; y: number }; b: { x: number; y: number }; len: number }[] = [];
  let total = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    edges.push({ a, b, len });
    total += len;
  }
  if (total < 0.001) {
    return Array.from({ length: count }, () => ({
      x: clampVal(verts[0].x, 1.2, mapSize - 1.2),
      y: clampVal(verts[0].y, 1.2, mapSize - 1.2),
    }));
  }

  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    let targetDist = (i / count) * total;
    let placed = false;
    for (const e of edges) {
      if (targetDist <= e.len + 1e-6) {
        const t = e.len > 1e-6 ? clampVal(targetDist / e.len, 0, 1) : 0;
        out.push({
          x: clampVal(e.a.x + (e.b.x - e.a.x) * t, 1.2, mapSize - 1.2),
          y: clampVal(e.a.y + (e.b.y - e.a.y) * t, 1.2, mapSize - 1.2),
        });
        placed = true;
        break;
      }
      targetDist -= e.len;
    }
    if (!placed) {
      const last = verts[verts.length - 1];
      out.push({
        x: clampVal(last.x, 1.2, mapSize - 1.2),
        y: clampVal(last.y, 1.2, mapSize - 1.2),
      });
    }
  }
  return out;
}

export function computeShapeFormationSlots(
  shape: DragShape,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  count: number,
  mapSize = 60
): ShapeFormationResult {
  const n = Math.max(1, count);
  const clampPt = (pt: { x: number; y: number }) => ({
    x: clampVal(pt.x, 1.2, mapSize - 1.2),
    y: clampVal(pt.y, 1.2, mapSize - 1.2),
  });

  if (shape === 'circle') {
    const cx = clampVal(x0, 1.8, mapSize - 1.8);
    const cy = clampVal(y0, 1.8, mapSize - 1.8);
    const r = Math.max(1.25, Math.min(12, Math.hypot(x1 - x0, y1 - y0)));
    const baseAng = Math.atan2(y1 - y0, x1 - x0);

    const outline: { x: number; y: number }[] = [];
    const segs = 28;
    for (let i = 0; i < segs; i++) {
      const a = baseAng + (i / segs) * Math.PI * 2;
      outline.push(clampPt({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }));
    }

    const slots: { x: number; y: number }[] = [];
    if (n === 1) {
      slots.push({ x: cx, y: cy });
    } else if (n <= 18) {
      for (let i = 0; i < n; i++) {
        const a = baseAng + (i / n) * Math.PI * 2;
        slots.push(clampPt({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }));
      }
    } else {
      const outerCount = Math.ceil(n * 0.64);
      const innerCount = n - outerCount;
      const innerR = Math.max(0.75, r * 0.54);
      for (let i = 0; i < outerCount; i++) {
        const a = baseAng + (i / outerCount) * Math.PI * 2;
        slots.push(clampPt({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }));
      }
      for (let i = 0; i < innerCount; i++) {
        const a = baseAng + (i / Math.max(1, innerCount)) * Math.PI * 2 + 0.25;
        slots.push(clampPt({ x: cx + Math.cos(a) * innerR, y: cy + Math.sin(a) * innerR }));
      }
    }

    return {
      slots,
      outline,
      closed: true,
      center: { x: cx, y: cy },
      faceAng: baseAng,
    };
  }

  if (shape === 'triangle') {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const rawLen = Math.hypot(dx, dy);
    const dir = rawLen > 0.08 ? Math.atan2(dy, dx) : -Math.PI / 2;
    const len = Math.max(2.0, Math.min(18, rawLen));
    const ux = Math.cos(dir);
    const uy = Math.sin(dir);
    const px = -uy;
    const py = ux;

    const apex = clampPt({ x: x0 + ux * len, y: y0 + uy * len });
    const left = clampPt({ x: x0 + px * (len * 0.62), y: y0 + py * (len * 0.62) });
    const right = clampPt({ x: x0 - px * (len * 0.62), y: y0 - py * (len * 0.62) });
    const verts = [apex, left, right];
    const slots = sampleClosedPolygon(verts, n, mapSize);
    return {
      slots,
      outline: verts,
      closed: true,
      center: {
        x: (apex.x + left.x + right.x) / 3,
        y: (apex.y + left.y + right.y) / 3,
      },
      faceAng: dir,
    };
  }

  if (shape === 'square') {
    const sx = x1 >= x0 ? 1 : -1;
    const sy = y1 >= y0 ? 1 : -1;
    const side = Math.max(1.8, Math.min(16, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const verts = [
      clampPt({ x: x0, y: y0 }),
      clampPt({ x: x0 + sx * side, y: y0 }),
      clampPt({ x: x0 + sx * side, y: y0 + sy * side }),
      clampPt({ x: x0, y: y0 + sy * side }),
    ];
    const slots = sampleClosedPolygon(verts, n, mapSize);
    return {
      slots,
      outline: verts,
      closed: true,
      center: clampPt({ x: x0 + sx * side * 0.5, y: y0 + sy * side * 0.5 }),
      faceAng: Math.atan2(sy, sx),
    };
  }

  if (shape === 'rectangle') {
    const cx = clampVal((x0 + x1) * 0.5, 2, mapSize - 2);
    const cy = clampVal((y0 + y1) * 0.5, 2, mapSize - 2);
    const rawW = Math.abs(x1 - x0);
    const rawH = Math.abs(y1 - y0);
    const halfW = Math.max(rawW >= rawH ? 1.5 : 0.95, Math.min(10, rawW * 0.5));
    const halfH = Math.max(rawH > rawW ? 1.5 : 0.95, Math.min(10, rawH * 0.5));
    const verts = [
      clampPt({ x: cx - halfW, y: cy - halfH }),
      clampPt({ x: cx + halfW, y: cy - halfH }),
      clampPt({ x: cx + halfW, y: cy + halfH }),
      clampPt({ x: cx - halfW, y: cy + halfH }),
    ];
    const slots = sampleClosedPolygon(verts, n, mapSize);
    const dir = Math.hypot(x1 - x0, y1 - y0) > 0.1 ? Math.atan2(y1 - y0, x1 - x0) : -Math.PI / 2;
    return {
      slots,
      outline: verts,
      closed: true,
      center: { x: cx, y: cy },
      faceAng: dir,
    };
  }

  // Default: 'line'
  const sx = clampVal(x0, 1.2, mapSize - 1.2);
  const sy = clampVal(y0, 1.2, mapSize - 1.2);
  const ex = clampVal(x1, 1.2, mapSize - 1.2);
  const ey = clampVal(y1, 1.2, mapSize - 1.2);
  const slots: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    slots.push({
      x: clampVal(sx + (ex - sx) * t, 1.2, mapSize - 1.2),
      y: clampVal(sy + (ey - sy) * t, 1.2, mapSize - 1.2),
    });
  }
  const lineAng = Math.atan2(ey - sy, ex - sx);
  return {
    slots,
    outline: [
      { x: sx, y: sy },
      { x: ex, y: ey },
    ],
    closed: false,
    center: { x: (sx + ex) * 0.5, y: (sy + ey) * 0.5 },
    faceAng: lineAng - Math.PI / 2,
  };
}
