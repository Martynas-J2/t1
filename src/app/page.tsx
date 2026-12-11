"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import GameWorld3D from "@/components/game-world-3d";
import {
  NpcShopModal,
  type ShopBuyResult,
  type ShopItemWithDetails,
} from "@/components/NpcShopModal";
import type { NpcShopData } from "@/components/NpcShopMesh";
import { CharacterFrame } from "@/components/hud/character-frame";
import { Minimap } from "@/components/hud/minimap";
import { Hotbar } from "@/components/hud/hotbar";
import { XpBar } from "@/components/hud/xp-bar";
import { ChatBox } from "@/components/hud/chat-box";
import { CharacterWindow, InventoryWindow } from "@/components/hud/windows";
import { CLASS_ICON } from "@/components/hud/class-info";
import { useGameStore, type CharClass } from "@/lib/game-store";
import { isInTown } from "@/lib/terrain";
import { SHOP_INTERACT_RANGE } from "@/lib/world-config";

const GAME_SERVER_URL =
  process.env.NEXT_PUBLIC_GAME_SERVER_URL || "http://localhost:3001";
const SHOP_BUY_TIMEOUT_MS = 4000;
const COMBAT_LOG_TTL_MS = 4000;

const CLASSES: { name: CharClass; desc: string }[] = [
  { name: "Warrior", desc: "Aukštas HP, dvirankis kalavijas / skydas" },
  { name: "Rogue", desc: "Greiti kritiniai smūgiai, durklai / arbaletas" },
  { name: "Wizard", desc: "Galinga magija iš toli, lazda" },
  { name: "Cleric", desc: "Gydymas ir apsauginiai burtai" },
  { name: "Bard", desc: "Grupės dainos ir greičio buff'ai" },
];

function ZoneBanner() {
  const inTown = useGameStore((s) => {
    const me = s.selfId ? s.players[s.selfId] : null;
    return me ? isInTown(me.x, me.z) : true;
  });
  const online = useGameStore((s) => Object.keys(s.players).length);

  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2 text-center">
      <div className="sr-panel px-5 py-1">
        <div className="sr-title text-sm font-bold">
          {inTown ? "Konstantinopolis" : "Laukiniai kraštai"}
        </div>
        <div className="text-[10px]" style={{ color: inTown ? "#8fe28a" : "#f0a05a" }}>
          {inTown ? "Saugi zona" : "Pavojinga zona – monstrai puola!"} · Žaidėjų: {online}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const socketRef = useRef<Socket | null>(null);
  const [nameInput, setNameInput] = useState("Riteris");
  const [selectedClass, setSelectedClass] = useState<CharClass>("Warrior");
  const [activeShop, setActiveShop] = useState<NpcShopData | null>(null);
  const [showInventory, setShowInventory] = useState(false);
  const [showCharacter, setShowCharacter] = useState(false);

  const connected = useGameStore((s) => s.connected);
  const joined = useGameStore((s) => s.joined);
  const selfId = useGameStore((s) => s.selfId);
  const playerGold = useGameStore((s) => (s.selfId ? (s.players[s.selfId]?.gold ?? 0) : 0));
  const isDead = useGameStore((s) =>
    s.selfId && s.players[s.selfId] ? s.players[s.selfId].hp <= 0 : false,
  );
  const combatLog = useGameStore((s) => s.combatLog);

  const setConnected = useGameStore((s) => s.setConnected);
  const setSelf = useGameStore((s) => s.setSelf);
  const setWorldPlayers = useGameStore((s) => s.setWorldPlayers);
  const setWorldMonsters = useGameStore((s) => s.setWorldMonsters);
  const setCombatLog = useGameStore((s) => s.setCombatLog);
  const addDamageNumber = useGameStore((s) => s.addDamageNumber);
  const addChatMessage = useGameStore((s) => s.addChatMessage);
  const setMoveIndicator = useGameStore((s) => s.setMoveIndicator);
  const setCooldown = useGameStore((s) => s.setCooldown);
  const resetSession = useGameStore((s) => s.resetSession);

  useEffect(() => {
    const socket = io(GAME_SERVER_URL, { transports: ["websocket", "polling"] });
    socketRef.current = socket;

    const handleLostConnection = () => {
      resetSession();
      setActiveShop(null);
    };

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", handleLostConnection);
    socket.on("connect_error", handleLostConnection);
    socket.on("player:self", (player) => setSelf(player));
    socket.on("world:state", (state) => {
      if (Array.isArray(state?.players)) setWorldPlayers(state.players);
      if (Array.isArray(state?.monsters)) setWorldMonsters(state.monsters);
    });
    socket.on("chat:message", (msg) => addChatMessage(msg));
    socket.on("combat:log", (log) => setCombatLog(log));
    socket.on("combat:damage", (d) => addDamageNumber(d));
    // Mobas mus puola – iškart jį pažymime (jei dar nieko nepasirinkome)
    socket.on("combat:aggro", (a: { monsterId?: string }) => {
      const st = useGameStore.getState();
      const m = a?.monsterId ? st.monsters[a.monsterId] : undefined;
      if (!m || m.isDead || m.hp <= 0) return;
      const current = st.selectedMonsterId ? st.monsters[st.selectedMonsterId] : undefined;
      if (!current || current.isDead || current.hp <= 0) st.selectMonster(m.id);
    });
    socket.on("skill:cooldown", (c: { slot: number; durationMs: number }) =>
      setCooldown(c.slot, c.durationMs),
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [
    setConnected,
    resetSession,
    setSelf,
    setWorldPlayers,
    setWorldMonsters,
    setCombatLog,
    addDamageNumber,
    addChatMessage,
    setCooldown,
  ]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current || !connected) return;
    socketRef.current.emit("player:join", { name: nameInput, charClass: selectedClass });
  };

  const handleMoveClick = useCallback(
    (x: number, z: number) => {
      if (!socketRef.current || !joined) return;
      setMoveIndicator(x, z);
      socketRef.current.emit("player:move", { x, z });
    },
    [joined, setMoveIndicator],
  );

  const handleAttack = useCallback(
    (skillSlot: 1 | 2 = 1) => {
      const targetId = useGameStore.getState().selectedMonsterId;
      if (!socketRef.current || !joined) return;
      if (!targetId) {
        setCombatLog("Pirmiausia paspausk ant monstro, kad jį pažymėtum!");
        return;
      }
      socketRef.current.emit("combat:attack", { monsterId: targetId, skillSlot });
    },
    [joined, setCombatLog],
  );

  const handleMonsterAttack = useCallback(
    (monsterId: string) => {
      if (!socketRef.current || !joined) return;
      socketRef.current.emit("combat:attack", { monsterId, skillSlot: 1 });
    },
    [joined],
  );

  const handleUsePotion = useCallback(() => {
    if (!socketRef.current || !joined) return;
    socketRef.current.emit("player:usePotion");
  }, [joined]);

  const handleUseSlot = useCallback(
    (slot: number) => {
      if (slot === 1 || slot === 2) handleAttack(slot);
      else if (slot === 3) handleUsePotion();
    },
    [handleAttack, handleUsePotion],
  );

  const handleSendChat = useCallback(
    (text: string) => {
      if (!socketRef.current || !joined) return;
      socketRef.current.emit("chat:send", text);
    },
    [joined],
  );

  const handleShopBuy = useCallback(
    (item: ShopItemWithDetails, quantity: number) =>
      new Promise<ShopBuyResult>((resolve) => {
        const socket = socketRef.current;
        if (!socket || !joined || !activeShop) {
          resolve({ success: false, message: "Nėra ryšio su serveriu." });
          return;
        }
        socket
          .timeout(SHOP_BUY_TIMEOUT_MS)
          .emit(
            "shop:buy",
            { shopId: activeShop.id, itemId: item.id, quantity },
            (error: Error | null, response: ShopBuyResult | undefined) => {
              if (error || !response) {
                resolve({ success: false, message: "Serveris nepatvirtino pirkimo." });
                return;
              }
              resolve({ success: response.success === true, message: response.message });
            },
          );
      }),
    [joined, activeShop],
  );

  const handleCloseShop = useCallback(() => setActiveShop(null), []);

  const handleShopInteract = useCallback(
    (shop: NpcShopData) => {
      const player = selfId ? useGameStore.getState().players[selfId] : null;
      if (!player || Math.hypot(player.x - shop.x, player.z - shop.z) > SHOP_INTERACT_RANGE) {
        setCombatLog("Prieik arčiau prekybininko, kad galėtum apsipirkti.");
        return;
      }
      setActiveShop(shop);
    },
    [selfId, setCombatLog],
  );

  // Klaviatūra
  useEffect(() => {
    if (!joined || activeShop) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      switch (e.key.toLowerCase()) {
        case "1":
        case " ":
          e.preventDefault();
          handleAttack(1);
          break;
        case "2":
          handleAttack(2);
          break;
        case "3":
          handleUsePotion();
          break;
        case "i":
          setShowInventory((v) => !v);
          break;
        case "c":
          setShowCharacter((v) => !v);
          break;
        case "escape":
          setShowInventory(false);
          setShowCharacter(false);
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [joined, activeShop, handleAttack, handleUsePotion]);

  // Uždarome parduotuvę, jei žaidėjas nuėjo per toli
  useEffect(() => {
    if (!activeShop) return;
    return useGameStore.subscribe((state) => {
      const me = state.selfId ? state.players[state.selfId] : null;
      if (me && Math.hypot(me.x - activeShop.x, me.z - activeShop.z) > SHOP_INTERACT_RANGE + 1) {
        setActiveShop(null);
      }
    });
  }, [activeShop]);

  // Kovos žinutė dingsta savaime
  useEffect(() => {
    if (!combatLog) return;
    const timer = window.setTimeout(() => setCombatLog(null), COMBAT_LOG_TTL_MS);
    return () => window.clearTimeout(timer);
  }, [combatLog, setCombatLog]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-stone-950 text-stone-100">
      <GameWorld3D
        onMoveClick={handleMoveClick}
        onShopInteract={handleShopInteract}
        onMonsterAttack={handleMonsterAttack}
      />

      {joined && (
        <NpcShopModal
          key={activeShop?.id ?? "closed"}
          shop={activeShop}
          playerGold={playerGold}
          onClose={handleCloseShop}
          onBuy={handleShopBuy}
        />
      )}

      {/* Prisijungimo / veikėjo kūrimo langas */}
      {!joined && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[radial-gradient(ellipse_at_center,rgba(20,14,8,0.55),rgba(0,0,0,0.88))]">
          <form onSubmit={handleJoin} className="sr-panel w-full max-w-md p-6">
            <h1 className="sr-title text-center text-3xl font-bold">Chronicles of Constantinople</h1>
            <p className="mt-1 text-center text-xs text-[#b6a67f]">
              Naršyklinis 3D MMORPG ·{" "}
              {connected ? (
                <span className="text-emerald-400">Serveris prisijungtas</span>
              ) : (
                <span className="text-rose-400">Jungiamasi prie serverio (port 3001)...</span>
              )}
            </p>

            <div className="mt-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#c9b88f]">
                Veikėjo vardas
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={18}
                className="mt-1.5 w-full rounded border border-[#6b5226] bg-black/50 px-3 py-2 text-sm text-white outline-none focus:border-[#e7c46a]"
                placeholder="Įvesk vardą..."
              />
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#c9b88f]">
                Pasirink klasę
              </label>
              <div className="mt-2 grid grid-cols-1 gap-1.5">
                {CLASSES.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedClass(c.name)}
                    className="flex items-center justify-between rounded border px-3 py-2 text-left text-xs transition"
                    style={{
                      borderColor: selectedClass === c.name ? "#e7c46a" : "#4d3d22",
                      background: selectedClass === c.name ? "rgba(217,178,90,0.18)" : "rgba(0,0,0,0.35)",
                      color: selectedClass === c.name ? "#f6dc9a" : "#c9b88f",
                    }}
                  >
                    <span className="font-bold">
                      {CLASS_ICON[c.name]} {c.name}
                    </span>
                    <span className="text-[11px] opacity-80">{c.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!connected}
              className="mt-6 w-full rounded border border-[#e7c46a] bg-gradient-to-b from-[#c9962f] to-[#7d5a17] py-2.5 text-sm font-bold text-[#1b1206] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Įžengti į pasaulį
            </button>
          </form>
        </div>
      )}

      {/* HUD */}
      {joined && (
        <>
          <CharacterFrame />
          <ZoneBanner />
          <Minimap />
          <ChatBox onSend={handleSendChat} />
          <XpBar />

          <div className="pointer-events-none absolute bottom-7 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2">
            {combatLog && (
              <div className="sr-panel px-3 py-1 text-xs text-[#f3ead2]">{combatLog}</div>
            )}
            <div className="flex items-end gap-2">
              <Hotbar onUse={handleUseSlot} />
              <div className="pointer-events-auto hidden flex-col gap-1 lg:flex">
                <button type="button" className="sr-btn" onClick={() => setShowInventory((v) => !v)}>
                  Inventorius (I)
                </button>
                <button type="button" className="sr-btn" onClick={() => setShowCharacter((v) => !v)}>
                  Veikėjas (C)
                </button>
              </div>
            </div>
          </div>

          {showInventory && (
            <InventoryWindow onClose={() => setShowInventory(false)} onUsePotion={handleUsePotion} />
          )}
          {showCharacter && <CharacterWindow onClose={() => setShowCharacter(false)} />}

          {isDead && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-rose-950/55 backdrop-blur-[2px]">
              <div className="sr-title text-5xl font-black tracking-widest !text-rose-200">ŽUVAI</div>
              <div className="mt-2 text-sm text-rose-100/80">
                Netrukus būsi atgaivintas miesto aikštėje...
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
