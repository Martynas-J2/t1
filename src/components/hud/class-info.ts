import type { CharClass } from "@/lib/game-store";

export const CLASS_ICON: Record<CharClass, string> = {
  Warrior: "⚔️",
  Rogue: "🗡️",
  Wizard: "🔮",
  Cleric: "✨",
  Bard: "🎵",
};

export const CLASS_LABEL: Record<CharClass, string> = {
  Warrior: "Karys",
  Rogue: "Plėšikas",
  Wizard: "Burtininkas",
  Cleric: "Dvasininkas",
  Bard: "Bardas",
};

/** Monstro vardo spalva pagal lygių skirtumą (kaip Silkroad) */
export function conColor(monsterLevel: number, playerLevel: number) {
  const diff = monsterLevel - playerLevel;
  if (diff <= -5) return "#9ca3af";
  if (diff <= -2) return "#86efac";
  if (diff <= 1) return "#f5f5f4";
  if (diff <= 3) return "#fde047";
  if (diff <= 5) return "#fb923c";
  return "#f87171";
}

export function percent(value: number, max: number) {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}
