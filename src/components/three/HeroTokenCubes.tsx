"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useThreeGuard } from "@/components/three/useThreeGuard";

interface CubeData {
  start: [number, number, number];
  target: [number, number, number];
  color: string;
  phase: number;
}

function TokenCubeCluster({ active }: { active: boolean }) {
  const { invalidate } = useThree();
  const groupRef = useRef<THREE.Group | null>(null);
  const meshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const clockRef = useRef(0);

  const cubes = useMemo<CubeData[]>(() => {
    const palette = ["#0072B2", "#009E73", "#E69F00", "#CC79A7"];
    return Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2;
      const clusterIndex = i % 3;
      return {
        start: [Math.cos(angle) * 2.2, ((i % 4) - 1.5) * 0.65, Math.sin(angle) * 1.4],
        target: [(clusterIndex - 1) * 1.05, 0, 0],
        color: palette[i % palette.length]!,
        phase: i * 0.35,
      };
    });
  }, []);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => invalidate(), 50); // ~20fps demand-driven
    return () => window.clearInterval(id);
  }, [active, invalidate]);

  useFrame((_, delta) => {
    if (!active) return;
    clockRef.current += Math.min(delta, 0.1);
    const t = (Math.sin(clockRef.current * 0.85) + 1) * 0.5; // smooth 0..1..0

    cubes.forEach((cube, idx) => {
      const mesh = meshRefs.current[idx];
      if (!mesh) return;
      mesh.position.set(
        THREE.MathUtils.lerp(cube.start[0], cube.target[0], t),
        THREE.MathUtils.lerp(cube.start[1], cube.target[1], t) +
          Math.sin(clockRef.current + cube.phase) * 0.08,
        THREE.MathUtils.lerp(cube.start[2], cube.target[2], t),
      );
      const scale = THREE.MathUtils.lerp(0.42, 0.28, t);
      mesh.scale.setScalar(scale);
      mesh.rotation.y = clockRef.current * 0.3 + cube.phase;
    });

    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(clockRef.current * 0.25) * 0.2;
    }
  });

  return (
    <group ref={groupRef}>
      {cubes.map((cube, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          position={cube.start}
          scale={0.4}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={cube.color} roughness={0.45} metalness={0.1} />
        </mesh>
      ))}
    </group>
  );
}

export function HeroTokenCubes() {
  const { containerRef, isVisible, prefersReducedMotion, webglSupported } =
    useThreeGuard();

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="relative h-44 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/60"
    >
      {prefersReducedMotion || !webglSupported ? (
        <div className="flex h-full items-center justify-center gap-6 px-6 text-xs font-medium text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="h-4 w-4 rounded-xs bg-[#0072B2]" />
            <span className="h-4 w-4 rounded-xs bg-[#E69F00]" />
            <span className="h-4 w-4 rounded-xs bg-[#009E73]" />
            <span className="h-4 w-4 rounded-xs bg-[#CC79A7]" />
          </div>
          <span>→</span>
          <div className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-xs bg-[#0072B2]" />
            <span className="h-3 w-3 rounded-xs bg-[#009E73]" />
          </div>
          <span className="hidden sm:inline">Token consolidation preview</span>
        </div>
      ) : (
        <Canvas
          dpr={[1, 1.5]}
          frameloop="demand"
          camera={{ position: [0, 0.8, 5.2], fov: 38 }}
        >
          <ambientLight intensity={0.85} />
          <directionalLight position={[4, 5, 4]} intensity={0.9} />
          <TokenCubeCluster active={isVisible} />
        </Canvas>
      )}
    </div>
  );
}
