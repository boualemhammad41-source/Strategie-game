// Client-side painted isometric sprite loader with automatic chroma-key removal,
// magenta despill, tight auto-cropping, and seamless procedural terrain patterns.
// Never import this module from server.ts or shared Node entry points.

export type SpriteKey =
  | 'town_center'
  | 'keep'
  | 'barracks'
  | 'house'
  | 'archery_range'
  | 'stable'
  | 'siege_workshop'
  | 'blacksmith'
  | 'mill'
  | 'guard_tower'
  | 'watchtower'
  | 'market'
  | 'university'
  | 'generals_hall'
  | 'wonder'
  | 'lumber_mill'
  | 'mining_camp'
  | 'warehouse'
  | 'healing_center'
  | 'motivation_center'
  | 'oak_tree'
  | 'pine_tree'
  | 'gold_mine'
  | 'stone_deposit'
  | 'unit_worker'
  | 'unit_swordsman'
  | 'unit_archer'
  | 'unit_spearman'
  | 'unit_cavalry'
  | 'unit_catapult'
  | 'unit_crossbowman'
  | 'unit_shield_bearer'
  | 'unit_scout'
  | 'unit_medic'
  | 'unit_battering_ram'
  | 'unit_siege_tower'
  | 'unit_mamluk'
  | 'unit_cataphract'
  | 'unit_mangudai'
  | 'unit_templar'
  | 'unit_war_elephant'
  | 'unit_janissary'
  | 'unit_ghazi'
  | 'unit_camel_lancer'
  | 'unit_paladin'
  | 'unit_teutonic_knight'
  | 'unit_longbowman'
  | 'unit_trade_cart'
  | 'unit_almogavar'
  | 'unit_berserker'
  | 'unit_chukonu';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement | HTMLImageElement;
  width: number;
  height: number;
  aspect: number; // height / width
}

const BUNDLED_SPRITE_URLS = import.meta.glob<string>('../assets/images/*.webp', {
  eager: true,
  import: 'default',
});

function resolveSpriteUrl(filename: string): string {
  const globKey = `../assets/images/${filename}`;
  const bundled = BUNDLED_SPRITE_URLS[globKey];
  if (typeof bundled === 'string' && bundled.length > 0) {
    return bundled;
  }
  return `/src/assets/images/${filename}`;
}

const SPRITE_URLS: Record<SpriteKey, string> = {
  town_center: resolveSpriteUrl('town_center_sprite_1797961999669.webp'),
  keep: resolveSpriteUrl('keep_castle_sprite_1797962000164.webp'),
  barracks: resolveSpriteUrl('barracks_sprite_1797962002104.webp'),
  house: resolveSpriteUrl('house_sprite_1797962001357.webp'),
  archery_range: resolveSpriteUrl('archery_range_sprite_1797962341237.webp'),
  stable: resolveSpriteUrl('stable_sprite_1797962340281.webp'),
  siege_workshop: resolveSpriteUrl('siege_workshop_sprite_1797962341192.webp'),
  blacksmith: resolveSpriteUrl('blacksmith_sprite_1797962340058.webp'),
  mill: resolveSpriteUrl('mill_tower_sprite_1797962342356.webp'),
  guard_tower: resolveSpriteUrl('guard_tower_sprite_1797967785757.webp'),
  watchtower: resolveSpriteUrl('watchtower_sprite_1797967784539.webp'),
  market: resolveSpriteUrl('market_sprite_1797967785633.webp'),
  university: resolveSpriteUrl('university_sprite_1797967784392.webp'),
  generals_hall: resolveSpriteUrl('generals_hall_sprite_1797967786868.webp'),
  wonder: resolveSpriteUrl('wonder_sprite_1797967786607.webp'),
  lumber_mill: resolveSpriteUrl('lumber_mill_sprite_1797968030117.webp'),
  mining_camp: resolveSpriteUrl('mining_camp_sprite_1797968030061.webp'),
  warehouse: resolveSpriteUrl('warehouse_sprite_1797968031032.webp'),
  healing_center: resolveSpriteUrl('healing_center_sprite_1797968032363.webp'),
  motivation_center: resolveSpriteUrl('motivation_center_sprite_1797968032926.webp'),
  oak_tree: resolveSpriteUrl('oak_tree_sprite_1797962001394.webp'),
  pine_tree: resolveSpriteUrl('pine_tree_sprite_1797968031132.webp'),
  gold_mine: resolveSpriteUrl('gold_mine_sprite_1797962002288.webp'),
  stone_deposit: resolveSpriteUrl('stone_deposit_sprite_1797962342900.webp'),
  unit_worker: resolveSpriteUrl('worker_unit_sprite_1797969693102.webp'),
  unit_swordsman: resolveSpriteUrl('swordsman_unit_sprite_1797969694210.webp'),
  unit_archer: resolveSpriteUrl('archer_unit_sprite_1797969695204.webp'),
  unit_spearman: resolveSpriteUrl('spearman_unit_sprite_1797969694437.webp'),
  unit_cavalry: resolveSpriteUrl('cavalry_unit_sprite_1797969694872.webp'),
  unit_catapult: resolveSpriteUrl('catapult_unit_sprite_1797969695627.webp'),
  unit_crossbowman: resolveSpriteUrl('crossbowman_unit_sprite_1797969967886.webp'),
  unit_shield_bearer: resolveSpriteUrl('shield_bearer_unit_sprite_1797969968393.webp'),
  unit_scout: resolveSpriteUrl('scout_unit_sprite_1797969969073.webp'),
  unit_medic: resolveSpriteUrl('monk_unit_sprite_1797969970500.webp'),
  unit_battering_ram: resolveSpriteUrl('battering_ram_unit_sprite_1797969970463.webp'),
  unit_siege_tower: resolveSpriteUrl('siege_tower_unit_sprite_1797969970321.webp'),
  unit_mamluk: resolveSpriteUrl('mamluk_unit_sprite_1797970599150.webp'),
  unit_cataphract: resolveSpriteUrl('cataphract_unit_sprite_1797970599949.webp'),
  unit_mangudai: resolveSpriteUrl('mangudai_unit_sprite_1797970601040.webp'),
  unit_templar: resolveSpriteUrl('templar_unit_sprite_1797970601592.webp'),
  unit_war_elephant: resolveSpriteUrl('war_elephant_unit_sprite_1797970601346.webp'),
  unit_janissary: resolveSpriteUrl('janissary_unit_sprite_1797970603214.webp'),
  unit_ghazi: resolveSpriteUrl('ghazi_unit_sprite_1797970854124.webp'),
  unit_camel_lancer: resolveSpriteUrl('camel_lancer_unit_sprite_1797970854114.webp'),
  unit_paladin: resolveSpriteUrl('paladin_unit_sprite_1797970853748.webp'),
  unit_teutonic_knight: resolveSpriteUrl('teutonic_knight_unit_sprite_1797970855108.webp'),
  unit_longbowman: resolveSpriteUrl('longbowman_unit_sprite_1797970855313.webp'),
  unit_trade_cart: resolveSpriteUrl('trade_cart_unit_sprite_1797970858250.webp'),
  unit_almogavar: resolveSpriteUrl('almogavar_unit_sprite_1797971072362.webp'),
  unit_berserker: resolveSpriteUrl('berserker_unit_sprite_1797971073769.webp'),
  unit_chukonu: resolveSpriteUrl('chukonu_unit_sprite_1797971071922.webp'),
};

const SPRITE_MAX_DIM: Record<SpriteKey, number> = {
  town_center: 320,
  keep: 340,
  barracks: 300,
  house: 240,
  archery_range: 300,
  stable: 300,
  siege_workshop: 300,
  blacksmith: 260,
  mill: 260,
  guard_tower: 280,
  watchtower: 260,
  market: 320,
  university: 320,
  generals_hall: 320,
  wonder: 380,
  lumber_mill: 260,
  mining_camp: 260,
  warehouse: 280,
  healing_center: 300,
  motivation_center: 300,
  oak_tree: 220,
  pine_tree: 220,
  gold_mine: 220,
  stone_deposit: 220,
  unit_worker: 160,
  unit_swordsman: 160,
  unit_archer: 160,
  unit_spearman: 170,
  unit_cavalry: 190,
  unit_catapult: 200,
  unit_crossbowman: 160,
  unit_shield_bearer: 170,
  unit_scout: 185,
  unit_medic: 160,
  unit_battering_ram: 210,
  unit_siege_tower: 220,
  unit_mamluk: 190,
  unit_cataphract: 200,
  unit_mangudai: 190,
  unit_templar: 175,
  unit_war_elephant: 230,
  unit_janissary: 170,
  unit_ghazi: 190,
  unit_camel_lancer: 195,
  unit_paladin: 205,
  unit_teutonic_knight: 185,
  unit_longbowman: 165,
  unit_trade_cart: 210,
  unit_almogavar: 170,
  unit_berserker: 175,
  unit_chukonu: 165,
};

const PRIORITY_SPRITES: SpriteKey[] = [
  'town_center',
  'oak_tree',
  'pine_tree',
  'gold_mine',
  'stone_deposit',
  'house',
  'barracks',
  'mill',
  'lumber_mill',
  'mining_camp',
  'keep',
  'unit_worker',
  'unit_swordsman',
  'unit_archer',
  'unit_spearman',
  'unit_cavalry',
  'unit_scout',
];

const MAX_CONCURRENT_LOADS = 6;
const MAX_RETRY_ATTEMPTS = 4;

const spriteCache = new Map<SpriteKey, ProcessedSprite>();
const loadingKeys = new Set<SpriteKey>();
const failedAttempts = new Map<SpriteKey, number>();
const retryAfter = new Map<SpriteKey, number>();
const pendingQueue: SpriteKey[] = [];
const queuedKeys = new Set<SpriteKey>();
let activeLoads = 0;
let initialized = false;

/**
 * Strips solid magenta (#FF00FF) background cleanly with soft alpha feathering
 * and color despill so zero pink halo remains around outlines or inside foliage.
 * Also auto-crops the sprite to its tight non-transparent bounding box.
 */
function processChromaSprite(img: HTMLImageElement, maxDim: number): ProcessedSprite | null {
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  if (!nw || !nh) return null;

  const scale = Math.min(1, maxDim / Math.max(nw, nh));
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let foundAny = false;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x++) {
      const idx = rowOff + x * 4;
      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];

      const minRB = Math.min(r, b);
      const magStrength = minRB - g;

      let alpha = 255;
      // Strong magenta background (also catches gaps between tree branches)
      if (magStrength > 64 && minRB > 105) {
        alpha = 0;
      } else if (magStrength > 18 && minRB > 65) {
        // Soft feathered edge alpha proportional to non-magenta purity
        const t = (magStrength - 18) / (64 - 18); // 0..1
        alpha = Math.max(0, Math.min(255, Math.round((1 - t * t) * 255)));
        // Despill magenta tint cleanly from edge/smoke pixels
        const cap = Math.round(g + 10);
        if (r > cap) r = Math.round(r * (1 - t * 0.85) + cap * (t * 0.85));
        if (b > cap) b = Math.round(b * (1 - t * 0.85) + cap * (t * 0.85));
      } else if (r > 130 && b > 130 && g < 110 && magStrength > 10) {
        // Mild spill guard on dark outlines next to magenta
        const cap = g + 16;
        if (r > cap) r = cap;
        if (b > cap) b = cap;
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = alpha;

      // Ignore ultra-faint pixels (e.g. clipped chimney smoke wisps) for tight grounding
      if (alpha > 48) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        foundAny = true;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  if (!foundAny) return null;

  const pad = 2;
  const cx0 = Math.max(0, minX - pad);
  const cy0 = Math.max(0, minY - pad);
  const cw = Math.min(w - cx0, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy0, maxY - minY + 1 + pad * 2);

  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  const cctx = cropped.getContext('2d');
  if (!cctx) return null;
  cctx.drawImage(work, cx0, cy0, cw, ch, 0, 0, cw, ch);

  return {
    canvas: cropped,
    width: cw,
    height: ch,
    aspect: ch / cw,
  };
}

function enqueueSprite(key: SpriteKey, highPriority = false): void {
  if (spriteCache.has(key) || loadingKeys.has(key)) return;
  const attempts = failedAttempts.get(key) ?? 0;
  if (attempts >= MAX_RETRY_ATTEMPTS) return;
  if (queuedKeys.has(key)) {
    if (highPriority) {
      const idx = pendingQueue.indexOf(key);
      if (idx > 0) {
        pendingQueue.splice(idx, 1);
        pendingQueue.unshift(key);
      }
    }
    return;
  }
  queuedKeys.add(key);
  if (highPriority) {
    pendingQueue.unshift(key);
  } else {
    pendingQueue.push(key);
  }
}

function scheduleRetry(key: SpriteKey): void {
  const attempts = (failedAttempts.get(key) ?? 0) + 1;
  failedAttempts.set(key, attempts);
  if (attempts >= MAX_RETRY_ATTEMPTS) return;
  const delayMs = 1500 * Math.pow(2, attempts - 1);
  retryAfter.set(key, Date.now() + delayMs);
  window.setTimeout(() => {
    if (spriteCache.has(key) || loadingKeys.has(key)) return;
    enqueueSprite(key, false);
    pumpSpriteQueue();
  }, delayMs);
}

function pumpSpriteQueue(): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  while (activeLoads < MAX_CONCURRENT_LOADS && pendingQueue.length > 0) {
    const key = pendingQueue.shift()!;
    queuedKeys.delete(key);
    if (spriteCache.has(key) || loadingKeys.has(key)) continue;
    const waitUntil = retryAfter.get(key) ?? 0;
    if (Date.now() < waitUntil) continue;

    loadingKeys.add(key);
    activeLoads++;
    const img = new Image();
    img.decoding = 'async';

    const finish = () => {
      loadingKeys.delete(key);
      activeLoads = Math.max(0, activeLoads - 1);
      pumpSpriteQueue();
    };

    img.onload = () => {
      try {
        const nw = img.naturalWidth || img.width;
        const nh = img.naturalHeight || img.height;
        const srcUrl = SPRITE_URLS[key];
        const isPreprocessedWebp =
          srcUrl.endsWith('.webp') ||
          srcUrl.startsWith('data:image/webp') ||
          srcUrl.includes('.webp?');
        let processed: ProcessedSprite | null = null;
        if (isPreprocessedWebp && nw > 0 && nh > 0) {
          processed = {
            canvas: img,
            width: nw,
            height: nh,
            aspect: nh / nw,
          };
        } else {
          processed = processChromaSprite(img, SPRITE_MAX_DIM[key]);
        }
        if (processed) {
          spriteCache.set(key, processed);
          failedAttempts.delete(key);
          retryAfter.delete(key);
        } else {
          scheduleRetry(key);
        }
      } catch {
        scheduleRetry(key);
      } finally {
        finish();
      }
    };

    img.onerror = () => {
      scheduleRetry(key);
      finish();
    };

    img.src = SPRITE_URLS[key];
  }
}

export function initGameSprites(): void {
  if (initialized || typeof window === 'undefined' || typeof Image === 'undefined') return;
  initialized = true;

  for (const key of PRIORITY_SPRITES) {
    enqueueSprite(key, false);
  }
  (Object.keys(SPRITE_URLS) as SpriteKey[]).forEach((key) => {
    enqueueSprite(key, false);
  });
  pumpSpriteQueue();

  window.addEventListener('online', () => {
    (Object.keys(SPRITE_URLS) as SpriteKey[]).forEach((key) => {
      if (!spriteCache.has(key) && !loadingKeys.has(key)) {
        failedAttempts.delete(key);
        retryAfter.delete(key);
        enqueueSprite(key, false);
      }
    });
    pumpSpriteQueue();
  });
}

export function getSprite(key: SpriteKey): ProcessedSprite | null {
  if (!initialized) initGameSprites();
  const cached = spriteCache.get(key);
  if (cached) return cached;
  if (!loadingKeys.has(key) && (failedAttempts.get(key) ?? 0) < MAX_RETRY_ATTEMPTS) {
    const waitUntil = retryAfter.get(key) ?? 0;
    if (Date.now() >= waitUntil) {
      enqueueSprite(key, true);
      pumpSpriteQueue();
    }
  }
  return null;
}

// === Seamless Procedural Painted Terrain Textures ===
export type GrainKind = 'grass' | 'sand' | 'rock' | 'moss';
const grainPatterns = new Map<GrainKind, CanvasPattern | null>();

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildGrainCanvas(kind: GrainKind): HTMLCanvasElement {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const rnd = seededRand(
    kind === 'grass' ? 101 : kind === 'sand' ? 202 : kind === 'rock' ? 303 : 404
  );

  if (kind === 'grass') {
    for (let i = 0; i < 240; i++) {
      const px = rnd() * size;
      const py = rnd() * size;
      const light = rnd() > 0.45;
      ctx.fillStyle = light ? 'rgba(220, 245, 165, 0.11)' : 'rgba(24, 48, 18, 0.12)';
      ctx.fillRect(px, py, 1.5 + rnd() * 1.5, 2.2 + rnd() * 2.5);
    }
    for (let i = 0; i < 65; i++) {
      const px = rnd() * size;
      const py = rnd() * size;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(195, 228, 120, 0.13)' : 'rgba(30, 56, 20, 0.11)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(px, py + 3);
      ctx.lineTo(px + (rnd() - 0.5) * 2.5, py);
      ctx.stroke();
    }
  } else if (kind === 'sand') {
    // Wind-swept dune ripples & warm speckles
    for (let y = 4; y < size; y += 9) {
      ctx.strokeStyle = 'rgba(255, 236, 179, 0.14)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 12) {
        ctx.lineTo(x, y + Math.sin(x * 0.14 + y * 0.2) * 1.6);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255, 245, 200, 0.12)' : 'rgba(120, 74, 24, 0.12)';
      ctx.fillRect(rnd() * size, rnd() * size, 1.5, 1.5);
    }
  } else if (kind === 'rock') {
    for (let i = 0; i < 190; i++) {
      const rad = 1 + rnd() * 2.6;
      ctx.fillStyle = rnd() > 0.45 ? 'rgba(255,255,255,0.09)' : 'rgba(20,20,24,0.14)';
      ctx.fillRect(rnd() * size, rnd() * size, rad, rad * 0.7);
    }
    for (let i = 0; i < 18; i++) {
      const px = rnd() * size;
      const py = rnd() * size;
      ctx.strokeStyle = 'rgba(24, 22, 20, 0.15)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + (rnd() - 0.5) * 14, py + (rnd() - 0.5) * 8);
      ctx.stroke();
    }
  } else {
    // Deep forest moss
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rnd() > 0.45 ? 'rgba(120, 175, 85, 0.11)' : 'rgba(16, 30, 14, 0.16)';
      ctx.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 2, 1.5 + rnd() * 1.5);
    }
  }
  return c;
}

export function getTerrainPattern(ctx: CanvasRenderingContext2D, kind: GrainKind): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  if (grainPatterns.has(kind)) return grainPatterns.get(kind) || null;
  try {
    const pat = ctx.createPattern(buildGrainCanvas(kind), 'repeat');
    grainPatterns.set(kind, pat);
    return pat;
  } catch {
    grainPatterns.set(kind, null);
    return null;
  }
}
