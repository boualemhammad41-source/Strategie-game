export interface MinHeapNode {
  x: number;
  y: number;
  f: number;
  g: number;
}

export class MinHeap {
  private data: MinHeapNode[] = [];

  public get size(): number {
    return this.data.length;
  }

  public push(node: MinHeapNode): void {
    const data = this.data;
    data.push(node);
    let idx = data.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (data[parent].f <= data[idx].f) break;
      const tmp = data[parent];
      data[parent] = data[idx];
      data[idx] = tmp;
      idx = parent;
    }
  }

  public pop(): MinHeapNode {
    const data = this.data;
    const top = data[0];
    const last = data.pop()!;
    if (data.length > 0) {
      data[0] = last;
      let idx = 0;
      const len = data.length;
      while (true) {
        const left = idx * 2 + 1;
        const right = left + 1;
        let smallest = idx;
        if (left < len && data[left].f < data[smallest].f) smallest = left;
        if (right < len && data[right].f < data[smallest].f) smallest = right;
        if (smallest === idx) break;
        const tmp = data[idx];
        data[idx] = data[smallest];
        data[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  }
}

export function findGridPathAStar(params: {
  mapSize: number;
  startX: number;
  startY: number;
  goalX: number;
  goalY: number;
  maxExpansions: number;
  isWalkable: (tx: number, ty: number) => boolean;
}): { x: number; y: number }[] {
  const { mapSize, startX, startY, goalX, goalY, maxExpansions, isWalkable } = params;
  if (startX === goalX && startY === goalY) return [];

  const key = (x: number, y: number) => y * mapSize + x;
  const heap = new MinHeap();
  heap.push({ x: startX, y: startY, g: 0, f: Math.hypot(goalX - startX, goalY - startY) });

  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>();
  const closed = new Set<number>();
  gScore.set(key(startX, startY), 0);

  const dirs: readonly [number, number, number][] = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  let bestNode = key(startX, startY);
  let bestH = Math.hypot(goalX - startX, goalY - startY);
  let expansions = 0;

  while (heap.size > 0 && expansions < maxExpansions) {
    const cur = heap.pop();
    const ck = key(cur.x, cur.y);
    if (closed.has(ck)) continue;
    closed.add(ck);
    expansions++;

    if (cur.x === goalX && cur.y === goalY) {
      bestNode = ck;
      break;
    }

    const hCur = Math.hypot(goalX - cur.x, goalY - cur.y);
    if (hCur < bestH) {
      bestH = hCur;
      bestNode = ck;
    }

    for (const [dx, dy, cost] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (!isWalkable(nx, ny)) continue;
      if (dx !== 0 && dy !== 0) {
        if (!isWalkable(cur.x + dx, cur.y) || !isWalkable(cur.x, cur.y + dy)) {
          continue;
        }
      }
      const ng = cur.g + cost;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, ck);
        gScore.set(nk, ng);
        heap.push({ x: nx, y: ny, g: ng, f: ng + Math.hypot(goalX - nx, goalY - ny) });
      }
    }
  }

  const out: { x: number; y: number }[] = [];
  let k: number | undefined = bestNode;
  const sk = key(startX, startY);
  while (k !== undefined && k !== sk) {
    const py = Math.floor(k / mapSize);
    const px = k - py * mapSize;
    out.push({ x: px + 0.5, y: py + 0.5 });
    k = cameFrom.get(k);
  }
  out.reverse();
  return out;
}
