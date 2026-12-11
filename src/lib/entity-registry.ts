import type * as THREE from "three";

export type EntityKind = "player" | "monster" | "shop";

export type RegisteredEntity = {
  kind: EntityKind;
  object: THREE.Object3D;
  /** Galvos aukštis (be modelio mastelio) – virš jo piešiamas užrašas */
  headY: number;
};

/** Visi pasaulio objektai, kuriems reikia užrašų. Modeliai patys užsiregistruoja. */
export const entityRegistry = new Map<string, RegisteredEntity>();

/** Ekrano vieta (CSS px, kanvos koordinatėmis), kurią užrašų sluoksnis atnaujina kiekvieną kadrą. */
export type MonsterScreenTarget = {
  id: string;
  /** Kojų ir galvos taškai ekrane */
  feetX: number;
  feetY: number;
  headX: number;
  headY: number;
  /** Užrašo stačiakampis */
  labelX: number;
  labelY: number;
  labelW: number;
  labelH: number;
};

export const monsterScreenTargets = new Map<string, MonsterScreenTarget>();

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Randa mobą pagal paspaudimo vietą ekrane. Veikia ir paspaudus šalia modelio
 * arba ant jo užrašo, todėl nebereikia taikyti tiksliai į kūną.
 */
export function pickMonsterAtScreen(px: number, py: number): string | null {
  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const t of monsterScreenTargets.values()) {
    const pad = 8;
    const inLabel =
      px >= t.labelX - pad &&
      px <= t.labelX + t.labelW + pad &&
      py >= t.labelY - pad &&
      py <= t.labelY + t.labelH + pad;

    const bodyLen = Math.hypot(t.headX - t.feetX, t.headY - t.feetY);
    const threshold = Math.max(34, bodyLen * 0.45);
    const d = distToSegment(px, py, t.feetX, t.feetY, t.headX, t.headY);

    if (!inLabel && d > threshold) continue;
    const score = inLabel ? 0 : d;
    if (score < bestScore) {
      bestScore = score;
      bestId = t.id;
    }
  }
  return bestId;
}
