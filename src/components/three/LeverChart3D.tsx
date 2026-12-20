"use client";

import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import type { OptimizationResult } from "@/lib/engine";
import { buildLeverChartData, formatUsd } from "@/lib/report/viewModel";
import { useThreeGuard } from "@/components/three/useThreeGuard";

function LeverColumns({ output }: { output: OptimizationResult }) {
  const items = buildLeverChartData(output);
  const maxDollars = Math.max(1, ...items.map((i) => i.amountDollars));
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  return (
    <group position={[0, -1.0, 0]}>
      {items.map((item, idx) => {
        const height =
          item.amountDollars > 0
            ? Math.max(0.25, (item.amountDollars / maxDollars) * 2.2)
            : 0.08;
        const x = (idx - 1.5) * 1.45;
        const isHovered = hoveredKey === item.key;

        return (
          <group key={item.key} position={[x, 0, 0]}>
            <mesh
              position={[0, height / 2, 0]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredKey(item.key);
              }}
              onPointerOut={() => setHoveredKey(null)}
            >
              <boxGeometry args={[0.75, height, 0.75]} />
              <meshStandardMaterial
                color={item.color}
                roughness={0.4}
                metalness={0.1}
                emissive={isHovered ? item.color : "#000000"}
                emissiveIntensity={isHovered ? 0.25 : 0}
              />
            </mesh>
            <Html
              position={[0, height + 0.3, 0]}
              center
              distanceFactor={8}
              className="pointer-events-none select-none"
            >
              <div className="whitespace-nowrap rounded bg-slate-900/90 px-2 py-0.5 text-[10px] font-medium text-white shadow">
                {item.shortLabel}: {formatUsd(item.amountDollars)}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

export function LeverChart3D({ output }: { output: OptimizationResult }) {
  const { containerRef, prefersReducedMotion, webglSupported } = useThreeGuard();

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="h-64 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/60"
    >
      {prefersReducedMotion || !webglSupported ? (
        <div className="flex h-full items-center justify-center px-4 text-center text-xs text-slate-600 dark:text-slate-400">
          3D lever view paused (reduced motion or WebGL unavailable). Use the 2D chart and data table above.
        </div>
      ) : (
        <Canvas
          dpr={[1, 1.5]}
          frameloop="demand"
          camera={{ position: [0, 1.8, 5.4], fov: 40 }}
        >
          <ambientLight intensity={0.85} />
          <directionalLight position={[4, 6, 4]} intensity={0.9} />
          <LeverColumns output={output} />
          <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI / 2} />
        </Canvas>
      )}
    </div>
  );
}
