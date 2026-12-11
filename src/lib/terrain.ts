/**
 * Pasaulio reljefas. Grynai deterministinės funkcijos (be three.js), todėl jas
 * galima naudoti ir terenui, ir veikėjų aukščiui, ir augmenijos išdėstymui.
 * Serveris žaidimo logikoje naudoja plokščią 2D plokštumą – reljefas tik vizualus.
 */

/** Miesto (saugios zonos) spindulys – turi sutapti su server/index.mjs */
export const TOWN_RADIUS = 22;
/** Iki šio atstumo žemė visiškai plokščia */
const TOWN_FLAT_RADIUS = 26;
const TOWN_BLEND = 16;

export const WORLD_PLAY_HALF_SIZE = 60;
export const TERRAIN_SIZE = 260;

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Deterministinis atsitiktinių skaičių generatorius (mulberry32) */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function terrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);

  // Švelnios kalvos
  const hills =
    Math.sin(x * 0.075 + 1.3) * Math.cos(z * 0.062) * 1.9 +
    Math.sin(x * 0.19 + z * 0.13) * 0.55 +
    Math.cos(z * 0.16 - x * 0.07) * 0.45;

  // Kalnai už žaidimo ribų (kraštai)
  const edge = Math.max(Math.abs(x), Math.abs(z));
  const mountains =
    smoothstep(58, 105, edge) *
    (16 + Math.sin(x * 0.11) * 6 + Math.cos(z * 0.09) * 6 + Math.sin((x + z) * 0.2) * 2);

  const townBlend = smoothstep(TOWN_FLAT_RADIUS, TOWN_FLAT_RADIUS + TOWN_BLEND, dist);
  return (hills + mountains) * townBlend;
}

export function isInTown(x: number, z: number) {
  return Math.hypot(x, z) <= TOWN_RADIUS;
}

/** Ar taškas ant kelio, vedančio iš miesto vartų (visos keturios kryptys) */
export function distanceToRoad(x: number, z: number) {
  return Math.min(Math.abs(x), Math.abs(z));
}
