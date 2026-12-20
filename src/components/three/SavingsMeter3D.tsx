"use client";

import { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { formatUsd } from "@/lib/report/viewModel";
import { useThreeGuard } from "@/components/three/useThreeGuard";

/**
 * Logarithmic coin-stack count (1..16) so both $50 and $50,000 look balanced.
 */
function coinCountFromSavings(monthlySavingsDollars: number): number {
  if (monthlySavingsDollars <= 0) return 1;
  const logVal = Math.log10(Math.max(10, monthlySavingsDollars)); // 1..5+
  return Math.max(2, Math.min(16, Math.round(logVal * 3.2)));
}

function CoinStack({ count, active }: { count: number; active: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);
  const { invalidate } = useThree();

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => invalidate(), 60);
    return () => window.clearInterval(id);
  }, [active, invalidate]);

  useFrame((_, delta) => {
    if (!active || !groupRef.current) return;
    groupRef.current.rotation.y += Math.min(delta, 0.1) * 0.4;
  });

  const coins = Array.from({ length: count }, (_, i) => i);

  return (
    <group ref={groupRef} position={[0, -0.9, 0]}>
      {coins.map((idx) => (
        <mesh key={idx} position={[0, idx * 0.12, 0]}>
          <cylinderGeometry args={[0.75, 0.75, 0.08, 16]} />
          <meshStandardMaterial
            color={idx === count - 1 ? "#009E73" : "#E69F00"}
            roughness={0.35}
            metalness={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

export function SavingsMeter3D({
  monthlySavingsDollars,
}: {
  monthlySavingsDollars: number;
}) {
  const { containerRef, isVisible, prefersReducedMotion, webglSupported } =
    useThreeGuard();
  const count = coinCountFromSavings(monthlySavingsDollars);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="flex h-64 w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/60"
    >
      {prefersReducedMotion || !webglSupported ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-slate-600 dark:text-slate-400">
          <div className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
            {formatUsd(monthlySavingsDollars)} / mo
          </div>
          <span>Savings meter (static fallback)</span>
        </div>
      ) : (
        <Canvas
          dpr={[1, 1.5]}
          frameloop="demand"
          camera={{ position: [0, 1.1, 3.6], fov: 40 }}
        >
          <ambientLight intensity={0.9} />
          <directionalLight position={[3, 5, 4]} intensity={0.9} />
          <CoinStack count={count} active={isVisible} />
        </Canvas>
      )}
    </div>
  );
}
