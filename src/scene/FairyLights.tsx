import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CONFIG } from '../config';
import type { SceneState } from '../types';

interface LightData {
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  color: string;
  speed: number;
  timeOffset: number;
}

/** 树身上的暖色小彩灯，保留原项目的闪烁逻辑。 */
export function FairyLights({ state }: { state: SceneState }) {
  const count = CONFIG.counts.lights;
  const groupRef = useRef<THREE.Group>(null);
  const geometry = useMemo(() => new THREE.SphereGeometry(0.8, 8, 8), []);
  const materialRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const data = useMemo<LightData[]>(() => {
    const { height, radius } = CONFIG.tree;
    return Array.from({ length: count }, () => {
      const chaosPos = new THREE.Vector3(
        (Math.random() - 0.5) * 50,
        (Math.random() - 0.5) * 44,
        (Math.random() - 0.5) * 44,
      );
      const y = Math.random() * height - height / 2;
      const normalizedY = (y + height / 2) / height;
      const currentRadius = radius * (1 - normalizedY) + 0.3;
      const theta = Math.random() * Math.PI * 2;
      const targetPos = new THREE.Vector3(
        currentRadius * Math.cos(theta),
        y,
        currentRadius * Math.sin(theta),
      );

      return {
        chaosPos,
        targetPos,
        currentPos: chaosPos.clone(),
        color:
          CONFIG.colors.lights[
            Math.floor(Math.random() * CONFIG.colors.lights.length)
          ],
        speed: 2 + Math.random() * 3,
        timeOffset: Math.random() * 100,
      };
    });
  }, [count]);

  useFrame((rootState, delta) => {
    if (!groupRef.current) return;
    const isFormed = state === 'FORMED';
    const safeDelta = Math.min(delta, 0.05);
    const time = rootState.clock.elapsedTime;

    groupRef.current.children.forEach((child, index) => {
      const item = data[index];
      if (!item) return;
      const target = isFormed ? item.targetPos : item.chaosPos;
      item.currentPos.lerp(
        target,
        1 - Math.exp(-(isFormed ? 2.8 : 1.8) * safeDelta),
      );
      child.position.copy(item.currentPos);

      const material = materialRefs.current[index];
      if (material) {
        const intensity = (Math.sin(time * item.speed + item.timeOffset) + 1) / 2;
        material.emissiveIntensity = isFormed ? 2.2 + intensity * 3.4 : 0;
      }
    });
  });

  return (
    <group ref={groupRef}>
      {data.map((item, index) => (
        <mesh key={index} scale={[0.15, 0.15, 0.15]} geometry={geometry}>
          <meshStandardMaterial
            ref={(material) => {
              materialRefs.current[index] = material;
            }}
            color={item.color}
            emissive={item.color}
            emissiveIntensity={0}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
