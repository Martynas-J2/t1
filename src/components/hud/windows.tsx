"use client";

import type { ReactNode } from "react";
import { useGameStore } from "@/lib/game-store";
import { CLASS_ICON, CLASS_LABEL } from "./class-info";

function Window({
  title,
  hotkey,
  onClose,
  className,
  children,
}: {
  title: string;
  hotkey: string;
  onClose: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={`sr-panel pointer-events-auto absolute z-20 w-[300px] ${className}`}>
      <div className="flex items-center justify-between border-b border-[#6b5226] bg-black/30 px-3 py-1.5">
        <span className="sr-title text-sm font-bold">
          {title} <span className="text-[10px] text-[#a89870]">({hotkey})</span>
        </span>
        <button type="button" onClick={onClose} className="text-[#c9b88f] hover:text-white" aria-label="Uždaryti">
          ✕
        </button>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

export function InventoryWindow({
  onClose,
  onUsePotion,
}: {
  onClose: () => void;
  onUsePotion: () => void;
}) {
  const potions = useGameStore((s) => (s.selfId ? (s.players[s.selfId]?.potions ?? 0) : 0));
  const gold = useGameStore((s) => (s.selfId ? (s.players[s.selfId]?.gold ?? 0) : 0));
  const SLOT_COUNT = 30;

  return (
    <Window title="Inventorius" hotkey="I" onClose={onClose} className="right-3 top-[250px]">
      <div className="grid grid-cols-6 gap-1">
        {Array.from({ length: SLOT_COUNT }, (_, i) => {
          const isPotion = i === 0 && potions > 0;
          return (
            <div
              key={i}
              className="sr-slot !h-10 !w-10 !text-xl"
              data-empty={!isPotion}
              title={isPotion ? "Gydomasis eliksyras (dukart spustelėk)" : undefined}
              onDoubleClick={isPotion ? onUsePotion : undefined}
            >
              {isPotion && (
                <>
                  🧪
                  <span className="sr-count">{potions}</span>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between rounded-sm border border-[#6b5226] bg-black/40 px-2 py-1 text-xs">
        <span className="text-[#c9b88f]">Auksas</span>
        <span className="font-bold tabular-nums text-[#f0c25a]">🪙 {gold.toLocaleString("lt-LT")}</span>
      </div>
    </Window>
  );
}

export function CharacterWindow({ onClose }: { onClose: () => void }) {
  const self = useGameStore((s) => (s.selfId ? s.players[s.selfId] : null));
  if (!self) return null;

  const rows: [string, string | number][] = [
    ["Lygis", self.level],
    ["Patirtis", `${self.xp ?? 0} / ${self.maxXp ?? 100}`],
    ["Gyvybės (HP)", `${Math.floor(self.hp)} / ${self.maxHp}`],
    ["Mana (MP)", `${Math.floor(self.mp)} / ${self.maxMp}`],
    ["Fizinė ataka", self.attack ?? "—"],
    ["Galingas smūgis", self.attack ? Math.round(self.attack * 1.8) : "—"],
    ["Auksas", self.gold ?? 0],
    ["Eliksyrai", self.potions ?? 0],
  ];

  return (
    <Window title="Veikėjas" hotkey="C" onClose={onClose} className="left-3 top-[170px]">
      <div className="mb-2 flex items-center gap-2">
        <div className="grid h-12 w-12 place-items-center rounded-full border-2 border-[#b8903d] bg-[#1c150d] text-2xl">
          {CLASS_ICON[self.charClass]}
        </div>
        <div>
          <div className="sr-title text-sm font-bold">{self.name}</div>
          <div className="text-[11px] text-[#c9b88f]">{CLASS_LABEL[self.charClass]}</div>
        </div>
      </div>
      <dl className="space-y-1 text-xs">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between border-b border-[#6b5226]/40 pb-0.5">
            <dt className="text-[#b6a67f]">{label}</dt>
            <dd className="font-semibold tabular-nums text-[#f3ead2]">{value}</dd>
          </div>
        ))}
      </dl>
    </Window>
  );
}
