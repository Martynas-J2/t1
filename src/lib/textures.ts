import * as THREE from "three";
import { mulberry32 } from "@/lib/terrain";

/**
 * Procedūrinės tekstūros (piešiamos į canvas vieną kartą) – nereikia jokių
 * atsisiunčiamų failų, o išvaizda ryškiai gerėja palyginus su vienspalvėmis medžiagomis.
 */

type Painter = (ctx: CanvasRenderingContext2D, size: number, rand: () => number) => void;

function makeTexture(size: number, seed: number, paint: Painter, repeat: [number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  paint(ctx, size, mulberry32(seed));
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Triukšmo taškai, vyniojami per kraštus, kad siūlių nesimatytų */
function speckle(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  count: number,
  colors: string[],
  minR: number,
  maxR: number,
  alpha: number,
) {
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = minR + rand() * (maxR - minR);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function createGroundTexture() {
  return makeTexture(
    512,
    11,
    (ctx, size, rand) => {
      ctx.fillStyle = "#ffffff"; // spalvą duoda vertex colors, čia tik detalė
      ctx.fillRect(0, 0, size, size);
      speckle(ctx, size, rand, 2600, ["#d9d9d9", "#ececec", "#c4c4c4", "#f6f6f6"], 1, 4, 0.5);
      speckle(ctx, size, rand, 700, ["#b0b0b0", "#9c9c9c"], 0.6, 2, 0.5);
      // plonos „žolės“ brūkšnelės
      ctx.lineWidth = 1;
      for (let i = 0; i < 1400; i++) {
        const x = rand() * size;
        const y = rand() * size;
        ctx.strokeStyle = rand() > 0.5 ? "rgba(255,255,255,0.55)" : "rgba(120,120,120,0.35)";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 4, y - 3 - rand() * 5);
        ctx.stroke();
      }
    },
    [70, 70],
  );
}

export function createPavingTexture() {
  return makeTexture(
    512,
    23,
    (ctx, size, rand) => {
      const tiles = 8;
      const t = size / tiles;
      for (let row = 0; row < tiles; row++) {
        for (let col = 0; col < tiles; col++) {
          const shade = 150 + Math.floor(rand() * 38);
          ctx.fillStyle = `rgb(${shade + 8},${shade + 2},${shade - 8})`;
          const offset = row % 2 ? t / 2 : 0;
          ctx.fillRect(col * t + offset, row * t, t, t);
          if (offset) ctx.fillRect(col * t + offset - size, row * t, t, t);
        }
      }
      speckle(ctx, size, rand, 1800, ["#8e877b", "#b9b1a3", "#a39b8d"], 0.6, 2, 0.35);
      ctx.strokeStyle = "rgba(55,48,40,0.8)";
      ctx.lineWidth = 2;
      for (let row = 0; row <= tiles; row++) {
        ctx.beginPath();
        ctx.moveTo(0, row * t);
        ctx.lineTo(size, row * t);
        ctx.stroke();
        const offset = row % 2 ? t / 2 : 0;
        for (let col = 0; col <= tiles; col++) {
          ctx.beginPath();
          ctx.moveTo(col * t + offset, row * t);
          ctx.lineTo(col * t + offset, (row + 1) * t);
          ctx.stroke();
        }
      }
    },
    [9, 9],
  );
}

export function createWallTexture() {
  return makeTexture(
    256,
    37,
    (ctx, size, rand) => {
      ctx.fillStyle = "#a79d8b";
      ctx.fillRect(0, 0, size, size);
      const rows = 8;
      const h = size / rows;
      for (let r = 0; r < rows; r++) {
        const bricks = 4;
        const w = size / bricks;
        const off = r % 2 ? w / 2 : 0;
        for (let c = -1; c <= bricks; c++) {
          const s = 140 + Math.floor(rand() * 40);
          ctx.fillStyle = `rgb(${s + 14},${s + 6},${s - 8})`;
          ctx.fillRect(c * w + off + 1, r * h + 1, w - 2, h - 2);
        }
      }
      speckle(ctx, size, rand, 600, ["#6d665a", "#cfc6b4"], 0.5, 1.6, 0.35);
    },
    [1, 1],
  );
}

export function createPlasterTexture() {
  return makeTexture(
    128,
    41,
    (ctx, size, rand) => {
      ctx.fillStyle = "#e9dfc8";
      ctx.fillRect(0, 0, size, size);
      speckle(ctx, size, rand, 500, ["#d3c7aa", "#f4ecd9", "#c6b894"], 0.5, 2, 0.5);
    },
    [1, 1],
  );
}

export function createRoofTexture() {
  return makeTexture(
    128,
    53,
    (ctx, size) => {
      ctx.fillStyle = "#7a2f22";
      ctx.fillRect(0, 0, size, size);
      const rows = 8;
      const h = size / rows;
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = r % 2 ? "#8a3a2b" : "#6b281d";
        ctx.fillRect(0, r * h, size, h - 2);
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(0, r * h + h - 2, size, 2);
      }
    },
    [3, 2],
  );
}

/** Mīkšta radialinė dėmė (šešėliui, debesims, saulės švytėjimui) */
export function createSoftSpotTexture(
  inner: string,
  outer: string,
  size = 128,
) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#2f6fc4");
  g.addColorStop(0.35, "#5d9be0");
  g.addColorStop(0.62, "#a9cdee");
  g.addColorStop(0.78, "#d9e6e8");
  g.addColorStop(1, "#d9e6e8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
