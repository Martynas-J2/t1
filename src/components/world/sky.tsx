"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mulberry32 } from "@/lib/terrain";
import { createSkyTexture, createSoftSpotTexture } from "@/lib/textures";

export const HORIZON_COLOR = "#d9e6e8";
export const SUN_DIRECTION = new THREE.Vector3(0.55, 0.62, 0.42).normalize();

export function Sky() {
  const skyTexture = useMemo(() => createSkyTexture(), []);
  const sunTexture = useMemo(
    () => createSoftSpotTexture("rgba(255,252,230,1)", "rgba(255,230,170,0)", 256),
    [],
  );
  const cloudTexture = useMemo(
    () => createSoftSpotTexture("rgba(255,255,255,0.85)", "rgba(255,255,255,0)", 128),
    [],
  );

  const clouds = useMemo(() => {
    const rand = mulberry32(99);
    return Array.from({ length: 9 }, () => {
      const angle = rand() * Math.PI * 2;
      const radius = 240 + rand() * 120;
      return {
        position: [Math.cos(angle) * radius, 85 + rand() * 70, Math.sin(angle) * radius] as [
          number,
          number,
          number,
        ],
        scale: [70 + rand() * 70, 16 + rand() * 12, 1] as [number, number, number],
        opacity: 0.55 + rand() * 0.35,
      };
    });
  }, []);

  useEffect(
    () => () => {
      skyTexture.dispose();
      sunTexture.dispose();
      cloudTexture.dispose();
    },
    [skyTexture, sunTexture, cloudTexture],
  );

  const sunPos = SUN_DIRECTION.clone().multiplyScalar(380).toArray() as [number, number, number];

  return (
    <group>
      <mesh renderOrder={-10}>
        <sphereGeometry args={[450, 16, 10]} />
        <meshBasicMaterial map={skyTexture} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>

      <sprite position={sunPos} scale={[150, 150, 1]} renderOrder={-9}>
        <spriteMaterial map={sunTexture} fog={false} depthWrite={false} transparent toneMapped={false} />
      </sprite>

      {clouds.map((cloud, i) => (
        <sprite key={i} position={cloud.position} scale={cloud.scale} renderOrder={-8}>
          <spriteMaterial
            map={cloudTexture}
            fog={false}
            depthWrite={false}
            transparent
            opacity={cloud.opacity}
            toneMapped={false}
          />
        </sprite>
      ))}
    </group>
  );
}
