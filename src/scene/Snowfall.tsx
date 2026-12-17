import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { createRadialTexture } from './shapes';

interface SnowSeed {
  speed: number;
  phase: number;
  sway: number;
}

/** 轻盈飘雪：世界坐标里缓慢下落并左右微摆，超出底部后从顶部重新出现。 */
export function Snowfall() {
  const count = CONFIG.counts.snow;
  const pointsRef = useRef<THREE.Points>(null);
  const snowTexture = useMemo(() => createRadialTexture(64), []);

  const { positions, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const seeds: SnowSeed[] = [];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 52 - 24;
      positions[i * 3 + 2] = Math.random() * 60 - 38;
      seeds.push({
        speed: 0.65 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        sway: 0.12 + Math.random() * 0.28,
      });
    }

    return { positions, seeds };
  }, [count]);

  useFrame((rootState, delta) => {
    const points = pointsRef.current;
    if (!points) return;

    const positionAttribute = points.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const array = positionAttribute.array as Float32Array;
    const safeDelta = Math.min(delta, 0.05);
    const time = rootState.clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      const seed = seeds[i];
      if (!seed) continue;
      const indexY = i * 3 + 1;
      array[indexY] -= seed.speed * safeDelta;
      array[i * 3] +=
        Math.sin(time * 0.55 + seed.phase) * seed.sway * safeDelta;
      array[i * 3 + 2] +=
        Math.cos(time * 0.35 + seed.phase) * seed.sway * 0.45 * safeDelta;

      if (array[indexY] < -24) {
        array[indexY] = 28 + Math.random() * 4;
        array[i * 3] = (Math.random() - 0.5) * 90;
        array[i * 3 + 2] = Math.random() * 60 - 38;
      }
    }

    positionAttribute.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={snowTexture}
        color={CONFIG.colors.snow}
        size={0.5}
        sizeAttenuation
        transparent
        opacity={0.78}
        alphaTest={0.01}
        depthWrite={false}
        blending={THREE.NormalBlending}
      />
    </points>
  );
}
