"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { TOWN_RADIUS } from "@/lib/terrain";
import {
  createPavingTexture,
  createPlasterTexture,
  createRoofTexture,
  createWallTexture,
} from "@/lib/textures";

const WALL_SEGMENTS = 44;
const WALL_HEIGHT = 5;
const GATE_ANGLES = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
const GATE_HALF_GAP = (9 * Math.PI) / 180;
const HOUSE_ANGLES_DEG = [28, 62, 118, 152, 208, 242, 298, 332];
const LANTERN_ANGLES_DEG = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => a + 22.5);

const RED = "#9c2a1f";
const DARK_WOOD = "#3b2616";
const GOLD = "#d9a93a";

function angularDistance(a: number, b: number) {
  const d = Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return Math.PI - d;
}

/** Y sukimas, kad vietinė X ašis eitų apskritimo liestine taške su kampu θ */
function tangentRotation(theta: number) {
  return Math.atan2(-Math.cos(theta), -Math.sin(theta));
}

function Walls({ wallMap }: { wallMap: THREE.Texture }) {
  const wallRef = useRef<THREE.InstancedMesh>(null);
  const crenelRef = useRef<THREE.InstancedMesh>(null);

  const { walls, crenels } = useMemo(() => {
    const walls: THREE.Matrix4[] = [];
    const crenels: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < WALL_SEGMENTS; i++) {
      const theta = (i / WALL_SEGMENTS) * Math.PI * 2;
      if (GATE_ANGLES.some((g) => angularDistance(theta, g) < GATE_HALF_GAP)) continue;
      const rot = tangentRotation(theta);
      q.setFromAxisAngle(up, rot);
      const px = Math.cos(theta) * TOWN_RADIUS;
      const pz = Math.sin(theta) * TOWN_RADIUS;
      walls.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(px, WALL_HEIGHT / 2, pz),
          q,
          new THREE.Vector3(1, 1, 1),
        ),
      );
      const tx = -Math.sin(theta);
      const tz = Math.cos(theta);
      for (const o of [-0.95, 0.95]) {
        crenels.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(px + tx * o, WALL_HEIGHT + 0.4, pz + tz * o),
            q,
            new THREE.Vector3(1, 1, 1),
          ),
        );
      }
    }
    return { walls, crenels };
  }, []);

  useLayoutEffect(() => {
    walls.forEach((m, i) => wallRef.current?.setMatrixAt(i, m));
    crenels.forEach((m, i) => crenelRef.current?.setMatrixAt(i, m));
    if (wallRef.current) wallRef.current.instanceMatrix.needsUpdate = true;
    if (crenelRef.current) crenelRef.current.instanceMatrix.needsUpdate = true;
  }, [walls, crenels]);

  return (
    <>
      <instancedMesh ref={wallRef} args={[undefined, undefined, walls.length]} frustumCulled={false} raycast={() => null}>
        <boxGeometry args={[3.7, WALL_HEIGHT, 1.5]} />
        <meshLambertMaterial map={wallMap} />
      </instancedMesh>
      <instancedMesh ref={crenelRef} args={[undefined, undefined, crenels.length]} frustumCulled={false} raycast={() => null}>
        <boxGeometry args={[1.1, 0.8, 1.6]} />
        <meshLambertMaterial map={wallMap} />
      </instancedMesh>
    </>
  );
}

function Gate({ angle, wallMap, roofMap }: { angle: number; wallMap: THREE.Texture; roofMap: THREE.Texture }) {
  const px = Math.cos(angle) * TOWN_RADIUS;
  const pz = Math.sin(angle) * TOWN_RADIUS;
  const rot = tangentRotation(angle);
  const towerOffset = 5.1;

  return (
    <group position={[px, 0, pz]} rotation={[0, rot, 0]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * towerOffset, 0, 0]}>
          <mesh position={[0, 4, 0]} raycast={() => null}>
            <cylinderGeometry args={[2, 2.25, 8, 12]} />
            <meshLambertMaterial map={wallMap} />
          </mesh>
          <mesh position={[0, 8.15, 0]} raycast={() => null}>
            <cylinderGeometry args={[2.5, 2.2, 0.4, 12]} />
            <meshLambertMaterial color={DARK_WOOD} />
          </mesh>
          <mesh position={[0, 9.9, 0]} rotation={[0, Math.PI / 8, 0]} raycast={() => null}>
            <coneGeometry args={[3.1, 3.4, 8]} />
            <meshLambertMaterial map={roofMap} />
          </mesh>
          <mesh position={[0, 11.8, 0]} raycast={() => null}>
            <sphereGeometry args={[0.28, 10, 8]} />
            <meshLambertMaterial color={GOLD} />
          </mesh>
        </group>
      ))}

      {/* Vartų skersinis su stogeliu */}
      <mesh position={[0, 6.4, 0]} raycast={() => null}>
        <boxGeometry args={[8.6, 1.4, 2.2]} />
        <meshLambertMaterial color={RED} />
      </mesh>
      <mesh position={[0, 7.0, 0]} raycast={() => null}>
        <boxGeometry args={[8.8, 0.18, 2.3]} />
        <meshLambertMaterial color={GOLD} />
      </mesh>
      <mesh position={[0, 8.0, 0]} scale={[1.0, 1, 0.34]} rotation={[0, Math.PI / 4, 0]} raycast={() => null}>
        <coneGeometry args={[5.8, 2.0, 4]} />
        <meshLambertMaterial map={roofMap} />
      </mesh>

      {/* Raudoni stulpai */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 3.2, 3, 0]} raycast={() => null}>
          <boxGeometry args={[0.8, 6, 0.9]} />
          <meshLambertMaterial color={RED} />
        </mesh>
      ))}
    </group>
  );
}

function House({ angleDeg, plaster, roofMap }: { angleDeg: number; plaster: THREE.Texture; roofMap: THREE.Texture }) {
  const theta = (angleDeg * Math.PI) / 180;
  const radius = 16.2;
  const x = Math.cos(theta) * radius;
  const z = Math.sin(theta) * radius;
  const rotY = Math.atan2(-x, -z);

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 1.6, 0]} raycast={() => null}>
        <boxGeometry args={[5.2, 3.2, 4.2]} />
        <meshLambertMaterial map={plaster} />
      </mesh>
      <mesh position={[0, 0.12, 0]} raycast={() => null}>
        <boxGeometry args={[5.5, 0.24, 4.5]} />
        <meshLambertMaterial color="#6c6558" />
      </mesh>
      {/* Stogas */}
      <mesh position={[0, 4.3, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.18, 1, 0.98]} raycast={() => null}>
        <coneGeometry args={[3.9, 2.4, 4]} />
        <meshLambertMaterial map={roofMap} />
      </mesh>
      {/* Durys ir langai */}
      <mesh position={[0, 0.95, 2.12]} raycast={() => null}>
        <boxGeometry args={[1, 1.7, 0.12]} />
        <meshLambertMaterial color={DARK_WOOD} />
      </mesh>
      {[-1.7, 1.7].map((wx) => (
        <mesh key={wx} position={[wx, 1.9, 2.12]} raycast={() => null}>
          <boxGeometry args={[0.8, 0.8, 0.1]} />
          <meshLambertMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={0.9} />
        </mesh>
      ))}
      {/* Rėmai */}
      {[-2.55, 2.55].map((px) => (
        <mesh key={px} position={[px, 1.6, 2.1]} raycast={() => null}>
          <boxGeometry args={[0.22, 3.2, 0.22]} />
          <meshLambertMaterial color={DARK_WOOD} />
        </mesh>
      ))}
    </group>
  );
}

function Lantern({ angleDeg }: { angleDeg: number }) {
  const theta = (angleDeg * Math.PI) / 180;
  const r = 12;
  return (
    <group position={[Math.cos(theta) * r, 0, Math.sin(theta) * r]}>
      <mesh position={[0, 1.4, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.07, 0.1, 2.8, 8]} />
        <meshLambertMaterial color="#2a1d12" />
      </mesh>
      <mesh position={[0, 3, 0]} raycast={() => null}>
        <sphereGeometry args={[0.28, 12, 10]} />
        <meshLambertMaterial color="#ffd98a" emissive="#ffae3d" emissiveIntensity={1.8} />
      </mesh>
    </group>
  );
}

function Fountain() {
  return (
    <group>
      <mesh position={[0, 0.35, 0]} raycast={() => null}>
        <cylinderGeometry args={[3.2, 3.5, 0.7, 24]} />
        <meshLambertMaterial color="#9a9384" />
      </mesh>
      <mesh position={[0, 0.72, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[2.85, 24]} />
        <meshLambertMaterial color="#4aa3c9" transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 1.3, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.35, 0.55, 1.2, 12]} />
        <meshLambertMaterial color="#a8a191" />
      </mesh>
      <mesh position={[0, 2.0, 0]} raycast={() => null}>
        <sphereGeometry args={[0.45, 14, 12]} />
        <meshLambertMaterial color={GOLD} />
      </mesh>
    </group>
  );
}

export function Town() {
  const { paving, wall, plaster, roof } = useMemo(
    () => ({
      paving: createPavingTexture(),
      wall: createWallTexture(),
      plaster: createPlasterTexture(),
      roof: createRoofTexture(),
    }),
    [],
  );

  useEffect(
    () => () => {
      paving.dispose();
      wall.dispose();
      plaster.dispose();
      roof.dispose();
    },
    [paving, wall, plaster, roof],
  );

  // Miestas nejuda – išjungiame matricų perskaičiavimą kiekviename kadre
  const groupRef = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.updateMatrixWorld(true);
    group.traverse((obj) => {
      obj.matrixAutoUpdate = false;
      obj.matrixWorldAutoUpdate = false;
    });
  }, []);

  return (
    <group ref={groupRef}>
      {/* Aikštės grindinys */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} raycast={() => null}>
        <circleGeometry args={[TOWN_RADIUS - 1.5, 64]} />
        <meshLambertMaterial map={paving} />
      </mesh>

      <Fountain />
      <Walls wallMap={wall} />
      {GATE_ANGLES.map((a) => (
        <Gate key={a} angle={a} wallMap={wall} roofMap={roof} />
      ))}
      {HOUSE_ANGLES_DEG.map((a) => (
        <House key={a} angleDeg={a} plaster={plaster} roofMap={roof} />
      ))}
      {LANTERN_ANGLES_DEG.map((a) => (
        <Lantern key={a} angleDeg={a} />
      ))}
    </group>
  );
}
