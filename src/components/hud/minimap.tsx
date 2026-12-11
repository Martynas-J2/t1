"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/lib/game-store";
import { TOWN_RADIUS } from "@/lib/terrain";
import { CENTRAL_MARKET } from "@/lib/world-config";

const SIZE = 168;
const RANGE = 38; // pasaulio vienetai nuo centro iki krašto

function draw(ctx: CanvasRenderingContext2D) {
  const { players, monsters, selfId } = useGameStore.getState();
  const self = selfId ? players[selfId] : null;
  if (!self) return;

  const r = SIZE / 2;
  const k = r / RANGE;
  const toX = (wx: number) => r + (wx - self.x) * k;
  const toY = (wz: number) => r + (wz - self.z) * k;

  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r - 2, 0, Math.PI * 2);
  ctx.clip();

  // žemė
  ctx.fillStyle = "#4b6b34";
  ctx.fillRect(0, 0, SIZE, SIZE);

  // keliai
  ctx.strokeStyle = "#9b8458";
  ctx.lineWidth = Math.max(2, 3.2 * k);
  ctx.beginPath();
  ctx.moveTo(toX(-200), toY(0));
  ctx.lineTo(toX(200), toY(0));
  ctx.moveTo(toX(0), toY(-200));
  ctx.lineTo(toX(0), toY(200));
  ctx.stroke();

  // miestas
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), TOWN_RADIUS * k, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(190,170,125,0.85)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#6f5a35";
  ctx.stroke();

  // prekybininkas
  ctx.fillStyle = "#fcd34d";
  ctx.beginPath();
  ctx.rect(toX(CENTRAL_MARKET.x) - 3, toY(CENTRAL_MARKET.z) - 3, 6, 6);
  ctx.fill();

  // monstrai
  for (const m of Object.values(monsters)) {
    if (m.isDead) continue;
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(toX(m.x), toY(m.z), 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // kiti žaidėjai
  for (const p of Object.values(players)) {
    if (p.id === selfId) continue;
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.arc(toX(p.x), toY(p.z), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // pats žaidėjas (rodyklė pagal kryptį)
  ctx.translate(r, r);
  ctx.rotate(Math.PI - self.rotationY);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const timer = window.setInterval(() => {
      draw(ctx);
      const { players, selfId } = useGameStore.getState();
      const self = selfId ? players[selfId] : null;
      if (self && coordRef.current) {
        coordRef.current.textContent = `X ${Math.round(self.x)}  Z ${Math.round(self.z)}`;
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="pointer-events-none absolute right-3 top-3 z-10 flex flex-col items-center gap-1">
      <div className="rounded-full border-[3px] border-[#b8903d] bg-black p-0.5 shadow-[0_4px_14px_rgba(0,0,0,0.6),inset_0_0_0_2px_#000]">
        <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block rounded-full" />
      </div>
      <div ref={coordRef} className="sr-panel px-2 py-0.5 text-[10px] tabular-nums text-[#e7c46a]" />
      <div className="absolute left-1/2 top-0 -translate-x-1/2 text-[10px] font-bold text-white [text-shadow:0_1px_2px_#000]">
        N
      </div>
    </div>
  );
}
