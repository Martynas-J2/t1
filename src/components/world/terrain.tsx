"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import {
  TERRAIN_SIZE,
  TOWN_RADIUS,
  distanceToRoad,
  mulberry32,
  terrainHeight,
} from "@/lib/terrain";
import { createGroundTexture } from "@/lib/textures";

const GRASS_LUSH = new THREE.Color("#4d7a2a");
const GRASS_DRY = new THREE.Color("#8a9448");
const DIRT = new THREE.Color("#8b7550");
const ROCK = new THREE.Color("#7b766d");
const SNOW = new THREE.Color("#e8ecef");

const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();

/** Spindulio ir reljefo susikirtimas: kelis kartus tikslinam plokštumos aukštį */
function pickGround(ray: THREE.Ray) {
  let y = 0;
  for (let i = 0; i < 5; i++) {
    _plane.constant = -y;
    if (!ray.intersectPlane(_plane, _hit)) return null;
    y = terrainHeight(_hit.x, _hit.z);
  }
  return _hit;
}

function buildTerrainGeometry() {
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 128, 128);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rand = mulberry32(5);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);

    // žolės atspalvių „dėmės“
    const patch = Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.5 + 0.5;
    c.copy(GRASS_LUSH).lerp(GRASS_DRY, patch * 0.55 + rand() * 0.12);

    // kalnai: uola, viršūnėse sniegas
    const rockMix = THREE.MathUtils.smoothstep(h, 4, 11);
    c.lerp(ROCK, rockMix);
    c.lerp(SNOW, THREE.MathUtils.smoothstep(h, 17, 23));

    // keliai nuo vartų ir miesto žemė
    const dist = Math.hypot(x, z);
    const road = 1 - THREE.MathUtils.smoothstep(distanceToRoad(x, z), 1.6, 3.2);
    const roadMask = dist > TOWN_RADIUS - 2 ? road * (1 - THREE.MathUtils.smoothstep(dist, 95, 120)) : 0;
    const townMask = 1 - THREE.MathUtils.smoothstep(dist, TOWN_RADIUS + 1, TOWN_RADIUS + 5);
    c.lerp(DIRT, Math.max(roadMask * 0.85, townMask));

    const shade = 0.93 + rand() * 0.14;
    colors[i * 3] = c.r * shade;
    colors[i * 3 + 1] = c.g * shade;
    colors[i * 3 + 2] = c.b * shade;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function Terrain({
  onGroundClick,
  onGroundDoubleClick,
}: {
  onGroundClick: (x: number, z: number, clientX: number, clientY: number) => void;
  onGroundDoubleClick?: (clientX: number, clientY: number) => void;
}) {
  const geometry = useMemo(() => buildTerrainGeometry(), []);
  const map = useMemo(() => createGroundTexture(), []);

  useEffect(
    () => () => {
      geometry.dispose();
      map.dispose();
    },
    [geometry, map],
  );

  // Pelės spustelėjimus priima atskira plokščia plokštuma (2 trikampiai), o ne
  // visas reljefas – kitaip kiekvienas pelės judesys kainuotų ~5 ms raycast'ui.
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const hit = pickGround(e.ray);
    if (hit) onGroundClick(hit.x, hit.z, e.nativeEvent.clientX, e.nativeEvent.clientY);
  };

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onGroundDoubleClick?.(e.nativeEvent.clientX, e.nativeEvent.clientY);
  };

  return (
    <>
      <mesh geometry={geometry} raycast={() => null}>
        <meshLambertMaterial map={map} vertexColors />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={handleClick} onDoubleClick={handleDoubleClick}>
        <planeGeometry args={[TERRAIN_SIZE, TERRAIN_SIZE]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </>
  );
}
