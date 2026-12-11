"use client";

import { useGameStore } from "@/lib/game-store";
import { percent } from "./class-info";

export function XpBar() {
  const level = useGameStore((s) => (s.selfId ? s.players[s.selfId]?.level : undefined));
  const xp = useGameStore((s) => (s.selfId ? (s.players[s.selfId]?.xp ?? 0) : 0));
  const maxXp = useGameStore((s) => (s.selfId ? (s.players[s.selfId]?.maxXp ?? 100) : 100));
  if (level === undefined) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-1 pb-1">
      <div className="sr-bar sr-xp !h-[14px]">
        <i style={{ width: `${percent(xp, maxXp)}%` }} />
        <span>
          Lv.{level} · {xp} / {maxXp} XP ({percent(xp, maxXp).toFixed(1)}%)
        </span>
      </div>
    </div>
  );
}
