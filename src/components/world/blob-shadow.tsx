"use client";

import { useEffect, useMemo } from "react";
import { createSoftSpotTexture } from "@/lib/textures";

/** Pigus „netikras“ šešėlis po veikėju (tikri šešėliai per daug lėtina žaidimą) */
export function BlobShadow({ radius = 0.6, opacity = 0.5 }: { radius?: number; opacity?: number }) {
  const map = useMemo(
    () => createSoftSpotTexture("rgba(0,0,0,0.9)", "rgba(0,0,0,0)", 64),
    [],
  );
  useEffect(() => () => map.dispose(), [map]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.07, 0]}
      renderOrder={1}
      raycast={() => null}
    >
      <circleGeometry args={[radius, 20]} />
      <meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
