"use client";

import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { useGameStore } from "@/lib/game-store";
import { CENTRAL_MARKET } from "@/lib/world-config";
import { terrainHeight } from "@/lib/terrain";
import { entityRegistry, monsterScreenTargets } from "@/lib/entity-registry";
import { CLASS_LABEL, conColor } from "@/components/hud/class-info";

const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';
const MAX_DISTANCE: Record<string, number> = { monster: 70, player: 80, shop: 60 };
const DAMAGE_MS = 950;

const _v = new THREE.Vector3();

type Projected = { x: number; y: number; visible: boolean; dist: number };

function project(
  camera: THREE.Camera,
  wx: number,
  wy: number,
  wz: number,
  w: number,
  h: number,
): Projected {
  _v.set(wx, wy, wz);
  const dist = camera.position.distanceTo(_v);
  _v.project(camera);
  return {
    x: (_v.x * 0.5 + 0.5) * w,
    y: (-_v.y * 0.5 + 0.5) * h,
    visible: _v.z > -1 && _v.z < 1 && Math.abs(_v.x) < 1.15 && Math.abs(_v.y) < 1.15,
    dist,
  };
}

function setFont(ctx: CanvasRenderingContext2D, size: number, weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
}

/** Tekstas su tamsiu kontūru (kaip Silkroad) – lieka ryškus ant bet kokio fono */
function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  size: number,
  weight = 700,
) {
  setFont(ctx, size, weight);
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size * 0.28);
  ctx.strokeStyle = "rgba(0,0,0,0.92)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Silkroad stiliaus gyvybių juosta: auksinė/tamsi apvadas, raudonas gradientas */
function hpBar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  top: number,
  width: number,
  height: number,
  pct: number,
  light: string,
  dark: string,
) {
  const x = cx - width / 2;
  roundRectPath(ctx, x - 1.5, top - 1.5, width + 3, height + 3, 3);
  ctx.fillStyle = "rgba(0,0,0,0.9)";
  ctx.fill();
  ctx.strokeStyle = "#8a6a2a";
  ctx.lineWidth = 1;
  ctx.stroke();

  roundRectPath(ctx, x, top, width, height, 2);
  ctx.fillStyle = "#1c1410";
  ctx.fill();

  const fill = (width * Math.max(0, Math.min(100, pct))) / 100;
  if (fill > 0.5) {
    ctx.save();
    roundRectPath(ctx, x, top, width, height, 2);
    ctx.clip();
    const g = ctx.createLinearGradient(0, top, 0, top + height);
    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.fillRect(x, top, fill, height);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(x, top, fill, Math.max(1, height * 0.3));
    ctx.restore();
  }
}

function hashId(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h;
}

/**
 * Visus užrašus (vardai, gyvybių juostos, žalos skaičiai) piešia į vieną 2D kanvą virš 3D scenos.
 * Tekstas visada ryškus ir vienodo dydžio, nėra DOM elementų kiekvienam objektui.
 */
export function NameplateLayer({ overlay }: { overlay: RefObject<HTMLCanvasElement | null> }) {
  const sizeRef = useRef({ w: 0, h: 0, dpr: 0 });

  useFrame(({ camera, size }) => {
    const canvas = overlay.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = sizeRef.current;
    if (s.w !== size.width || s.h !== size.height || s.dpr !== dpr) {
      canvas.width = Math.round(size.width * dpr);
      canvas.height = Math.round(size.height * dpr);
      s.w = size.width;
      s.h = size.height;
      s.dpr = dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    const state = useGameStore.getState();
    const self = state.selfId ? state.players[state.selfId] : undefined;
    const selfLevel = self?.level ?? 1;

    type Item = { dist: number; draw: () => void };
    const items: Item[] = [];
    monsterScreenTargets.clear();

    for (const [id, ent] of entityRegistry) {
      const obj = ent.object;
      if (!obj.visible) continue;
      const scale = obj.scale.y;
      const headWorldY = obj.position.y + ent.headY * scale;
      const top = project(camera, obj.position.x, headWorldY, obj.position.z, size.width, size.height);
      if (!top.visible || top.dist > (MAX_DISTANCE[ent.kind] ?? 70)) continue;

      const fade = Math.min(1, ((MAX_DISTANCE[ent.kind] ?? 70) - top.dist) / 12);
      const sizeK = Math.max(0.82, Math.min(1.12, 22 / (top.dist + 8) + 0.55));
      const x = Math.round(top.x);
      const baseY = Math.round(top.y) - 4;

      if (ent.kind === "monster") {
        const m = state.monsters[id];
        if (!m || m.isDead || m.hp <= 0) continue;
        const selected = state.selectedMonsterId === id;
        const damaged = m.hp < m.maxHp;
        const showBar = selected || damaged;
        const color = conColor(m.level, selfLevel);
        const fontSize = Math.round(14 * sizeK);
        const text = `Lv.${m.level}  ${m.name}`;

        const feet = project(camera, obj.position.x, obj.position.y, obj.position.z, size.width, size.height);
        setFont(ctx, fontSize, 700);
        const tw = ctx.measureText(text).width;
        const barH = Math.round(7 * sizeK);
        const barW = Math.round(Math.max(70, tw * 0.9));
        const totalH = fontSize + (showBar ? barH + 6 : 0);
        monsterScreenTargets.set(id, {
          id,
          feetX: feet.x,
          feetY: feet.y,
          headX: top.x,
          headY: top.y,
          labelX: x - Math.max(tw, barW) / 2,
          labelY: baseY - totalH,
          labelW: Math.max(tw, barW),
          labelH: totalH,
        });

        items.push({
          dist: top.dist,
          draw: () => {
            ctx.globalAlpha = fade;
            let y = baseY;
            if (showBar) {
              y -= barH + 4;
              hpBar(ctx, x, y, barW, barH, (m.hp / m.maxHp) * 100, "#ff5a5a", "#a01616");
              y -= 4;
            }
            outlinedText(ctx, text, x, y, selected ? "#ffe9a8" : color, fontSize, 700);
            if (selected) {
              setFont(ctx, fontSize, 700);
              ctx.fillStyle = "rgba(255,214,102,0.9)";
              ctx.fillRect(x - tw / 2, y + 3, tw, 1.5);
            }
            ctx.globalAlpha = 1;
          },
        });
      } else if (ent.kind === "player") {
        const p = state.players[id];
        if (!p) continue;
        const isSelf = id === state.selfId;
        const fontSize = Math.round(14 * sizeK);
        const classSize = Math.round(11 * sizeK);
        const damaged = p.hp < p.maxHp && p.hp > 0;
        items.push({
          dist: top.dist,
          draw: () => {
            ctx.globalAlpha = fade;
            let y = baseY;
            if (damaged && !isSelf) {
              const barH = Math.round(5 * sizeK);
              y -= barH + 3;
              hpBar(ctx, x, y, 64, barH, (p.hp / p.maxHp) * 100, "#5adf7a", "#17803a");
              y -= 4;
            }
            outlinedText(ctx, `‹ ${CLASS_LABEL[p.charClass]} ›`, x, y, "#e0c27a", classSize, 600);
            y -= classSize + 2;
            outlinedText(ctx, p.name, x, y, isSelf ? "#a8ffc4" : "#ffffff", fontSize, 700);
            ctx.globalAlpha = 1;
          },
        });
      } else {
        const fontSize = Math.round(14 * sizeK);
        const small = Math.round(11 * sizeK);
        items.push({
          dist: top.dist,
          draw: () => {
            ctx.globalAlpha = fade;
            let y = baseY;
            outlinedText(ctx, "Spausk, kad pirktum", x, y, "#8fe9b0", small, 600);
            y -= small + 3;
            outlinedText(ctx, CENTRAL_MARKET.title ?? "Prekybininkas", x, y, "#e0c27a", small, 600);
            y -= small + 3;
            outlinedText(ctx, CENTRAL_MARKET.name, x, y, "#ffd861", fontSize, 700);
            ctx.globalAlpha = 1;
          },
        });
      }
    }

    items.sort((a, b) => b.dist - a.dist);
    for (const it of items) it.draw();

    // Žalos skaičiai
    const now = Date.now();
    for (const d of state.damageNumbers) {
      const age = (now - d.createdAt) / 1000;
      if (age * 1000 > DAMAGE_MS) continue;

      const targetId = d.monsterId && !d.playerId ? d.monsterId : d.playerId;
      const ent = targetId ? entityRegistry.get(targetId) : undefined;
      const wx = ent ? ent.object.position.x : d.x;
      const wz = ent ? ent.object.position.z : d.z;
      const baseH = ent ? ent.headY * ent.object.scale.y : 2;
      const wy = terrainHeight(wx, wz) + baseH + 0.1 + Math.min(1.2, age * 1.5);
      const p = project(camera, wx, wy, wz, size.width, size.height);
      if (!p.visible || p.dist > 90) continue;

      const crit = Boolean(d.isCrit);
      const color = d.playerId ? "#ff9a9a" : crit ? "#ffb347" : d.isSkill ? "#ffe066" : "#ffffff";
      const pop = age < 0.18 ? 1 + (1 - age / 0.18) * (crit ? 0.7 : 0.35) : 1;
      const base = crit ? 26 : d.isSkill ? 21 : 17;
      const alpha = age < 0.6 ? 1 : Math.max(0, 1 - (age - 0.6) / 0.35);
      const jitter = ((Math.abs(hashId(d.id)) % 5) - 2) * 9;
      const prefix = d.isSkill ? "✦ " : crit ? "★ " : "";

      ctx.globalAlpha = alpha;
      outlinedText(
        ctx,
        `${prefix}${d.damage}${crit ? "!" : ""}`,
        Math.round(p.x + jitter),
        Math.round(p.y),
        color,
        Math.round(base * pop),
        900,
      );
      ctx.globalAlpha = 1;
    }
  });

  return null;
}
