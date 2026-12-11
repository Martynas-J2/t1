"use client";

import { useEffect, useState } from "react";
import { useGameStore } from "@/lib/game-store";

type SlotDef = {
  slot: number;
  key: string;
  icon: string;
  name: string;
  hint: string;
};

const SLOTS: SlotDef[] = [
  { slot: 1, key: "1", icon: "⚔️", name: "Ataka", hint: "Automatinė ataka (Space)" },
  { slot: 2, key: "2", icon: "💥", name: "Galingas smūgis", hint: "15 MP · ×1.8 žalos" },
  { slot: 3, key: "3", icon: "🧪", name: "Gydomasis eliksyras", hint: "+60 HP, +40 MP" },
];
const EMPTY_SLOTS = 5;

export function Hotbar({ onUse }: { onUse: (slot: number) => void }) {
  const cooldowns = useGameStore((s) => s.cooldowns);
  const potions = useGameStore((s) => (s.selfId ? (s.players[s.selfId]?.potions ?? 0) : 0));
  const mp = useGameStore((s) => (s.selfId ? (s.players[s.selfId]?.mp ?? 0) : 0));
  const [now, setNow] = useState(() => Date.now());

  const anyActive = Object.values(cooldowns).some((c) => c.end > now);
  useEffect(() => {
    if (!anyActive) return;
    const timer = window.setInterval(() => setNow(Date.now()), 80);
    return () => window.clearInterval(timer);
  }, [anyActive]);

  return (
    <div className="sr-panel pointer-events-auto flex gap-1 p-1.5">
      {SLOTS.map((def) => {
        const cd = cooldowns[def.slot];
        const remaining = cd ? Math.max(0, cd.end - now) : 0;
        const fraction = cd && remaining > 0 ? remaining / cd.duration : 0;
        const noMana = def.slot === 2 && mp < 15;
        const noPotion = def.slot === 3 && potions <= 0;
        return (
          <button
            key={def.slot}
            type="button"
            className="sr-slot"
            title={`${def.name} — ${def.hint}`}
            onClick={() => onUse(def.slot)}
            style={{ opacity: noMana || noPotion ? 0.55 : 1 }}
          >
            <span className="sr-key">{def.key}</span>
            {def.icon}
            {def.slot === 3 && <span className="sr-count">{potions}</span>}
            {fraction > 0 && (
              <span
                className="sr-cd"
                style={{ ["--cd-top" as string]: `${(1 - fraction) * 100}%` }}
              >
                {(remaining / 1000).toFixed(1)}
              </span>
            )}
          </button>
        );
      })}
      {Array.from({ length: EMPTY_SLOTS }, (_, i) => (
        <div key={i} className="sr-slot" data-empty="true">
          <span className="sr-key">{4 + i}</span>
        </div>
      ))}
    </div>
  );
}
