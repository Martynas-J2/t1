"use client";

import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { MONSTER_SPAWN_POINTS } from "@/lib/world-config";
import { TOWN_RADIUS, distanceToRoad, mulberry32, terrainHeight } from "@/lib/terrain";

type Item = { m: THREE.Matrix4; c: THREE.Color };

type Spot = { x: number; z: number; y: number; s: number; r: number; v: number };

const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function matrix(x: number, y: number, z: number, rotY: number, sx: number, sy: number, sz: number) {
  _q.setFromAxisAngle(_up, rotY);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

function Layer({ items, children }: { items: Item[]; children: ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m);
      mesh.setColorAt(i, it.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, items.length]}
      frustumCulled={false}
      raycast={() => null}
    >
      {children}
    </instancedMesh>
  );
}

function awayFromSpawns(x: number, z: number, minDist: number) {
  return MONSTER_SPAWN_POINTS.every(([sx, sz]) => Math.hypot(x - sx, z - sz) > minDist);
}

function scatter(
  seed: number,
  attempts: number,
  extent: number,
  accept: (x: number, z: number, y: number) => boolean,
): Spot[] {
  const rand = mulberry32(seed);
  const out: Spot[] = [];
  for (let i = 0; i < attempts; i++) {
    const x = (rand() * 2 - 1) * extent;
    const z = (rand() * 2 - 1) * extent;
    const y = terrainHeight(x, z);
    if (!accept(x, z, y)) continue;
    out.push({ x, z, y, s: 0.75 + rand() * 0.8, r: rand() * Math.PI * 2, v: rand() });
  }
  return out;
}

function hsl(h: number, s: number, l: number) {
  return new THREE.Color().setHSL(h, s, l);
}

export function Vegetation() {
  const data = useMemo(() => {
    const treeSpots = scatter(1337, 900, 100, (x, z, y) => {
      const dist = Math.hypot(x, z);
      return (
        dist > TOWN_RADIUS + 7 &&
        distanceToRoad(x, z) > 5 &&
        y < 9 &&
        awayFromSpawns(x, z, 7)
      );
    }).slice(0, 260);

    const pines = treeSpots.filter((t) => t.v < 0.62);
    const broad = treeSpots.filter((t) => t.v >= 0.62);

    const pineTrunk: Item[] = [];
    const pineCone: Item[][] = [[], [], []];
    const pineLayers = [
      { base: 1.2, r: 1.9, h: 2.8 },
      { base: 2.9, r: 1.5, h: 2.5 },
      { base: 4.4, r: 1.05, h: 2.2 },
    ];
    for (const t of pines) {
      const trunkColor = hsl(0.07, 0.4, 0.2 + t.v * 0.06);
      pineTrunk.push({
        m: matrix(t.x, t.y + t.s, t.z, t.r, 0.24 * t.s, 2.1 * t.s, 0.24 * t.s),
        c: trunkColor,
      });
      const green = hsl(0.33 + t.v * 0.04, 0.45, 0.17 + t.v * 0.07);
      pineLayers.forEach((l, i) =>
        pineCone[i].push({
          m: matrix(t.x, t.y + (l.base + l.h / 2) * t.s, t.z, t.r, l.r * t.s, l.h * t.s, l.r * t.s),
          c: green,
        }),
      );
    }

    const broadTrunk: Item[] = [];
    const broadBlobA: Item[] = [];
    const broadBlobB: Item[] = [];
    for (const t of broad) {
      broadTrunk.push({
        m: matrix(t.x, t.y + 1.2 * t.s, t.z, t.r, 0.3 * t.s, 2.4 * t.s, 0.3 * t.s),
        c: hsl(0.07, 0.35, 0.22),
      });
      const green = hsl(0.25 + t.v * 0.08, 0.5, 0.26 + (t.v - 0.62) * 0.3);
      broadBlobA.push({
        m: matrix(t.x, t.y + 3.5 * t.s, t.z, t.r, 2.2 * t.s, 1.7 * t.s, 2.2 * t.s),
        c: green,
      });
      broadBlobB.push({
        m: matrix(t.x + 0.5 * t.s, t.y + 4.7 * t.s, t.z - 0.3 * t.s, t.r, 1.5 * t.s, 1.2 * t.s, 1.5 * t.s),
        c: green.clone().offsetHSL(0, 0, 0.04),
      });
    }

    const rockSpots = scatter(77, 400, 105, (x, z) => {
      const dist = Math.hypot(x, z);
      return dist > TOWN_RADIUS + 4 && distanceToRoad(x, z) > 3 && awayFromSpawns(x, z, 4);
    }).slice(0, 90);
    const rocks: Item[] = rockSpots.map((t) => ({
      m: matrix(t.x, t.y + 0.15 * t.s, t.z, t.r, (0.5 + t.v) * t.s, (0.35 + t.v * 0.5) * t.s, (0.5 + t.v * 0.8) * t.s),
      c: hsl(0.1, 0.05, 0.35 + t.v * 0.2),
    }));

    const grassSpots = scatter(4242, 2200, 70, (x, z, y) => {
      const dist = Math.hypot(x, z);
      return dist > TOWN_RADIUS + 2 && distanceToRoad(x, z) > 2.6 && y < 6;
    });
    const grass: Item[] = [];
    for (const t of grassSpots) {
      const green = hsl(0.22 + t.v * 0.1, 0.5, 0.28 + t.v * 0.12);
      for (let k = 0; k < 3; k++) {
        const ox = (k - 1) * 0.12 * t.s;
        grass.push({
          m: matrix(t.x + ox, t.y + 0.25 * t.s, t.z + ox * 0.6, t.r + k, 0.9 * t.s, (0.7 + t.v * 0.7) * t.s, 0.9 * t.s),
          c: green,
        });
      }
    }

    const flowerSpots = scatter(9001, 700, 70, (x, z, y) => {
      const dist = Math.hypot(x, z);
      return dist > TOWN_RADIUS + 3 && distanceToRoad(x, z) > 3 && y < 4;
    }).slice(0, 200);
    const flowerPalette = ["#f8e45c", "#ffffff", "#c58af0", "#ff8aa5"];
    const flowers: Item[] = flowerSpots.map((t) => ({
      m: matrix(t.x, t.y + 0.28, t.z, 0, 0.07, 0.07, 0.07),
      c: new THREE.Color(flowerPalette[Math.floor(t.v * flowerPalette.length) % flowerPalette.length]),
    }));

    return { pineTrunk, pineCone, pineLayers, broadTrunk, broadBlobA, broadBlobB, rocks, grass, flowers };
  }, []);

  return (
    <group>
      <Layer items={data.pineTrunk}>
        <cylinderGeometry args={[1, 1.3, 1, 6]} />
        <meshLambertMaterial />
      </Layer>
      {data.pineCone.map((items, i) => (
        <Layer key={i} items={items}>
          <coneGeometry args={[1, 1, 7]} />
          <meshLambertMaterial flatShading />
        </Layer>
      ))}

      <Layer items={data.broadTrunk}>
        <cylinderGeometry args={[0.8, 1.2, 1, 6]} />
        <meshLambertMaterial />
      </Layer>
      <Layer items={data.broadBlobA}>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial flatShading />
      </Layer>
      <Layer items={data.broadBlobB}>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial flatShading />
      </Layer>

      <Layer items={data.rocks}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshLambertMaterial flatShading />
      </Layer>

      <Layer items={data.grass}>
        <coneGeometry args={[0.1, 0.55, 3]} />
        <meshLambertMaterial />
      </Layer>

      <Layer items={data.flowers}>
        <icosahedronGeometry args={[1, 0]} />
        <meshLambertMaterial />
      </Layer>
    </group>
  );
}
