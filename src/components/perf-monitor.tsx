"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/** Rezoliucijos laipteliai: 1 = pilna, mažiau = greičiau silpnesnėje vaizdo plokštėje */
const DPR_STEPS = [1, 0.85, 0.7, 0.55, 0.45];
const SAMPLE_SECONDS = 1;
const LOW_FPS = 45;
const HIGH_FPS = 58;

/**
 * 1) Automatiškai mažina vaizdo rezoliuciją, jei FPS žemas (ir didina atgal, jei viskas gerai).
 * 2) F3 parodo skydelį su FPS, draw call'ais, trikampiais ir kt. – kad matytume realius skaičius.
 */
export function PerfMonitor() {
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);

  const stepRef = useRef(0);
  const framesRef = useRef(0);
  const timeRef = useRef(0);
  const goodSecondsRef = useRef(0);
  const fpsRef = useRef(0);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const visibleRef = useRef(false);

  useEffect(() => {
    const panel = document.createElement("div");
    panel.style.cssText =
      "position:fixed;left:8px;bottom:8px;z-index:9999;padding:6px 8px;border-radius:6px;" +
      "background:rgba(0,0,0,0.7);color:#9fffa8;font:12px/1.35 monospace;white-space:pre;" +
      "pointer-events:none;display:none";
    document.body.appendChild(panel);
    panelRef.current = panel;

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F3") return;
      e.preventDefault();
      visibleRef.current = !visibleRef.current;
      panel.style.display = visibleRef.current ? "block" : "none";
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      panel.remove();
      panelRef.current = null;
    };
  }, []);

  useFrame((_, delta) => {
    framesRef.current += 1;
    timeRef.current += delta;
    if (timeRef.current < SAMPLE_SECONDS) return;

    const fps = framesRef.current / timeRef.current;
    fpsRef.current = fps;
    framesRef.current = 0;
    timeRef.current = 0;

    if (fps < LOW_FPS && stepRef.current < DPR_STEPS.length - 1) {
      stepRef.current += 1;
      goodSecondsRef.current = 0;
      setDpr(DPR_STEPS[stepRef.current]);
    } else if (fps > HIGH_FPS) {
      goodSecondsRef.current += 1;
      if (goodSecondsRef.current >= 6 && stepRef.current > 0) {
        stepRef.current -= 1;
        goodSecondsRef.current = 0;
        setDpr(DPR_STEPS[stepRef.current]);
      }
    } else {
      goodSecondsRef.current = 0;
    }

    const panel = panelRef.current;
    if (panel && visibleRef.current) {
      const info = gl.info;
      panel.textContent =
        `FPS: ${fps.toFixed(0)}   rezoliucija: ${(DPR_STEPS[stepRef.current] * 100).toFixed(0)}%\n` +
        `draw call'ai: ${info.render.calls}\n` +
        `trikampiai: ${info.render.triangles}\n` +
        `geometrijos: ${info.memory.geometries}  tekstūros: ${info.memory.textures}\n` +
        `shaderių programos: ${info.programs?.length ?? 0}\n` +
        `ekranas: ${gl.domElement.width}x${gl.domElement.height}`;
    }
  });

  return null;
}
