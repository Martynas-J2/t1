"use client";

import { memo, useRef, type ElementRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Preload } from "@react-three/drei";
import * as THREE from "three";

import { useGameStore } from "@/lib/game-store";
import { CENTRAL_MARKET } from "@/lib/world-config";
import { terrainHeight } from "@/lib/terrain";
import { NameplateLayer } from "@/components/nameplate-layer";
import { pickMonsterAtScreen } from "@/lib/entity-registry";
import { PlayerMesh } from "@/components/player-mesh";
import { MonsterMesh } from "@/components/monster-mesh";
import { NpcShopMesh, type NpcShopData } from "@/components/NpcShopMesh";
import { Terrain } from "@/components/world/terrain";
import { Sky, HORIZON_COLOR, SUN_DIRECTION } from "@/components/world/sky";
import { Town } from "@/components/world/town";
import { Vegetation } from "@/components/world/vegetation";
import { PerfMonitor } from "@/components/perf-monitor";

function MoveIndicator() {
  const moveIndicator = useGameStore((s) => s.moveIndicator);
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (!meshRef.current || !moveIndicator) return;
    const age = (Date.now() - moveIndicator.time) / 1000;
    if (age > 1.2) {
      meshRef.current.visible = false;
      return;
    }
    meshRef.current.visible = true;
    const scale = 1 + Math.sin(age * 8) * 0.15;
    meshRef.current.scale.set(scale, scale, 1);
  });

  if (!moveIndicator) return null;

  return (
    <mesh
      ref={meshRef}
      position={[
        moveIndicator.x,
        terrainHeight(moveIndicator.x, moveIndicator.z) + 0.08,
        moveIndicator.z,
      ]}
      rotation={[-Math.PI / 2, 0, 0]}
      raycast={() => null}
    >
      <ringGeometry args={[0.25, 0.42, 24]} />
      <meshBasicMaterial color="#ffd166" side={THREE.DoubleSide} depthTest={false} transparent />
    </mesh>
  );
}

function CameraRig() {
  const controlsRef = useRef<ElementRef<typeof OrbitControls>>(null);
  const selfId = useGameStore((s) => s.selfId);

  useFrame((_, delta) => {
    if (!controlsRef.current || !selfId) return;
    const self = useGameStore.getState().players[selfId];
    if (!self) return;
    const target = controlsRef.current.target;
    const lerpFactor = Math.min(1, delta * 8);
    target.x = THREE.MathUtils.lerp(target.x, self.x, lerpFactor);
    target.z = THREE.MathUtils.lerp(target.z, self.z, lerpFactor);
    target.y = THREE.MathUtils.lerp(target.y, terrainHeight(target.x, target.z) + 1.2, lerpFactor);
    controlsRef.current.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableDamping={false}
      rotateSpeed={0.9}
      minDistance={5}
      maxDistance={30}
      maxPolarAngle={Math.PI / 2.2}
      minPolarAngle={Math.PI / 8}
      mouseButtons={{
        LEFT: undefined as unknown as THREE.MOUSE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      }}
    />
  );
}

const SUN_POSITION = SUN_DIRECTION.clone().multiplyScalar(80).toArray() as [number, number, number];

const GameWorld3D = memo(function GameWorld3D({
  onMoveClick,
  onShopInteract,
  onMonsterAttack,
}: {
  onMoveClick: (x: number, z: number) => void;
  onShopInteract: (shop: NpcShopData) => void;
  onMonsterAttack: (monsterId: string) => void;
}) {
  // Prenumeruojame tik ID sąrašus – kintančius duomenis kiekvienas modelis
  // pats skaito iš „store“ animacijos kadre, todėl pasaulis nepersipiešia 20 kartų/s.
  const playerIds = useGameStore((s) => Object.keys(s.players).join(","));
  const monsterIds = useGameStore((s) => Object.keys(s.monsters).join(","));
  const selectedMonsterId = useGameStore((s) => s.selectedMonsterId);
  const selectMonster = useGameStore((s) => s.selectMonster);
  const selfId = useGameStore((s) => s.selfId);
  const ids = playerIds ? playerIds.split(",") : [];
  const mIds = monsterIds ? monsterIds.split(",") : [];

  const wrapperRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);

  // Paspaudimas ant žemės: jei šalia / ant užrašo yra mobas – pažymime jį, o ne bėgame
  const pickAt = (clientX: number, clientY: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return pickMonsterAtScreen(clientX - rect.left, clientY - rect.top);
  };
  const handleGroundClick = (x: number, z: number, clientX: number, clientY: number) => {
    const id = pickAt(clientX, clientY);
    if (id) {
      selectMonster(id);
      return;
    }
    onMoveClick(x, z);
  };
  const handleGroundDoubleClick = (clientX: number, clientY: number) => {
    const id = pickAt(clientX, clientY);
    if (!id) return;
    selectMonster(id);
    onMonsterAttack(id);
  };

  return (
    <div ref={wrapperRef} className="relative h-full w-full">
    <Canvas
      dpr={1}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      camera={{ position: [0, 11, 15], fov: 48, near: 0.5, far: 650 }}
      className="h-full w-full"
    >
      <color attach="background" args={[HORIZON_COLOR]} />
      <fog attach="fog" args={[HORIZON_COLOR, 50, 150]} />

      <hemisphereLight args={["#bcd6ff", "#5d4c33", 1.15]} />
      <directionalLight position={SUN_POSITION} intensity={2.3} color="#fff0d2" />
      <directionalLight position={[-30, 14, -24]} intensity={0.45} color="#9dbbff" />

      <Sky />
      <Terrain onGroundClick={handleGroundClick} onGroundDoubleClick={handleGroundDoubleClick} />
      <Town />
      <Vegetation />

      <NpcShopMesh shop={CENTRAL_MARKET} onInteract={onShopInteract} />
      <MoveIndicator />

      {ids.map((id) => (
        <PlayerMesh key={id} playerId={id} isSelf={id === selfId} />
      ))}

      {mIds.map((id) => (
        <MonsterMesh
          key={id}
          monsterId={id}
          isSelected={id === selectedMonsterId}
          onSelect={selectMonster}
          onAttack={onMonsterAttack}
        />
      ))}

      <CameraRig />
      <NameplateLayer overlay={overlayRef} />
      <PerfMonitor />
      <Preload all />
    </Canvas>
    <canvas
      ref={overlayRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
    </div>
  );
});

export default GameWorld3D;
