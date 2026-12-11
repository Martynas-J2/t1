"use client";

import { useShallow } from "zustand/react/shallow";
import { useGameStore } from "@/lib/game-store";
import { CLASS_ICON, CLASS_LABEL, conColor, percent } from "./class-info";

export function CharacterFrame() {
  const self = useGameStore(useShallow((s) => {
    const me = s.selfId ? s.players[s.selfId] : null;
    return me
      ? {
          name: me.name,
          charClass: me.charClass,
          level: me.level,
          hp: me.hp,
          maxHp: me.maxHp,
          mp: me.mp,
          maxMp: me.maxMp,
        }
      : null;
  }));
  const target = useGameStore((s) =>
    s.selectedMonsterId ? s.monsters[s.selectedMonsterId] : null,
  );
  if (!self) return null;

  return (
    <div className="pointer-events-none absolute left-3 top-3 z-10 flex w-[270px] flex-col gap-2">
      <div className="sr-panel flex gap-2.5 p-2">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-[#b8903d] bg-[radial-gradient(circle,#4a3a26,#17110a)] text-2xl shadow-[inset_0_0_8px_#000]">
          {CLASS_ICON[self.charClass]}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="sr-title truncate text-sm font-bold">{self.name}</span>
            <span className="shrink-0 text-[10px] text-[#c9b88f]">
              Lv.{self.level} {CLASS_LABEL[self.charClass]}
            </span>
          </div>
          <div className="mt-1 flex flex-col gap-1">
            <div className="sr-bar sr-hp">
              <i style={{ width: `${percent(self.hp, self.maxHp)}%` }} />
              <span>
                {Math.max(0, Math.floor(self.hp))} / {self.maxHp}
              </span>
            </div>
            <div className="sr-bar sr-mp">
              <i style={{ width: `${percent(self.mp, self.maxMp)}%` }} />
              <span>
                {Math.floor(self.mp)} / {self.maxMp}
              </span>
            </div>
          </div>
        </div>
      </div>

      {target && !target.isDead && (
        <div className="sr-panel p-2">
          <div className="flex items-baseline justify-between">
            <span
              className="truncate text-xs font-bold"
              style={{ color: conColor(target.level, self.level) }}
            >
              {target.name}
            </span>
            <span className="text-[10px] text-[#c9b88f]">Lv.{target.level}</span>
          </div>
          <div className="sr-bar sr-hp mt-1">
            <i style={{ width: `${percent(target.hp, target.maxHp)}%` }} />
            <span>{Math.round(percent(target.hp, target.maxHp))}%</span>
          </div>
        </div>
      )}
    </div>
  );
}
