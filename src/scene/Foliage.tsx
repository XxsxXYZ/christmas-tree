import { useMemo, useRef } from 'react';
import { extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { MathUtils } from 'three';
import * as random from 'maath/random';
import { CONFIG } from '../config';
import type { SceneState } from '../types';

/**
 * 原项目的粒子形态核心保持不变：position 为散开位置，aTargetPos 为树形目标，
 * uProgress 在 0（星河）与 1（圣诞树）之间缓动。这里只把配色改为金色/暖白，
 * 并加入柔和的点光晕。
 */
const FoliageMaterial = shaderMaterial(
  {
    uTime: 0,
    uProgress: 0,
    uPixelRatio: 1,
    uGold: new THREE.Color(CONFIG.colors.gold),
    uWarm: new THREE.Color(CONFIG.colors.warmWhite),
    uAmber: new THREE.Color(CONFIG.colors.amber),
  },
  `
  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;
  attribute vec3 aTargetPos;
  attribute float aRandom;
  varying float vMix;
  varying float vRandom;
  varying float vTwinkle;

  float cubicInOut(float t) {
    return t < 0.5 ? 4.0 * t * t * t : 0.5 * pow(2.0 * t - 2.0, 3.0) + 1.0;
  }

  void main() {
    vRandom = aRandom;
    vec3 noise = vec3(
      sin(uTime * 1.5 + position.x),
      cos(uTime + position.y),
      sin(uTime * 1.5 + position.z)
    ) * 0.15;
    float t = cubicInOut(uProgress);
    vec3 finalPos = mix(position, aTargetPos + noise, t);
    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);

    float twinkle = 0.82 + 0.28 * sin(uTime * (1.2 + aRandom * 2.4) + aRandom * 40.0);
    float size = (78.0 * (0.55 + aRandom * 0.95) * twinkle * uPixelRatio) / -mvPosition.z;
    gl_PointSize = clamp(size, 1.0, 18.0);
    gl_Position = projectionMatrix * mvPosition;

    vMix = t;
    vTwinkle = twinkle;
  }
  `,
  `
  uniform vec3 uGold;
  uniform vec3 uWarm;
  uniform vec3 uAmber;
  varying float vMix;
  varying float vRandom;
  varying float vTwinkle;

  void main() {
    float r = distance(gl_PointCoord, vec2(0.5));
    if (r > 0.5) discard;

    // 金色、琥珀与暖白混合；越靠近“树”的状态越亮。
    vec3 tone = mix(uGold, uWarm, smoothstep(0.46, 0.96, vRandom));
    tone = mix(tone, uAmber, smoothstep(0.22, 0.0, vRandom) * 0.7);
    vec3 finalColor = mix(tone * 0.34, tone * 1.42, vMix);
    finalColor *= 0.86 + 0.3 * vTwinkle;

    float halo = smoothstep(0.5, 0.08, r);
    gl_FragColor = vec4(finalColor, halo * mix(0.5, 1.0, vMix));
  }
  `,
);

extend({ FoliageMaterial });

function getTreePosition(): [number, number, number] {
  const { height, radius } = CONFIG.tree;
  const y = Math.random() * height - height / 2;
  const normalizedY = (y + height / 2) / height;
  const currentRadius = radius * (1 - normalizedY);
  const theta = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * currentRadius;
  return [r * Math.cos(theta), y, r * Math.sin(theta)];
}

type FoliageShaderMaterial = THREE.ShaderMaterial & {
  uTime: number;
  uProgress: number;
  uPixelRatio: number;
};

export function Foliage({ state }: { state: SceneState }) {
  const materialRef = useRef<FoliageShaderMaterial>(null);

  const { positions, targetPositions, randoms } = useMemo(() => {
    const count = CONFIG.counts.foliage;
    const positions = new Float32Array(count * 3);
    const targetPositions = new Float32Array(count * 3);
    const randoms = new Float32Array(count);
    const spherePoints = random.inSphere(new Float32Array(count * 3), {
      radius: 25,
    }) as Float32Array;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = spherePoints[i * 3];
      positions[i * 3 + 1] = spherePoints[i * 3 + 1];
      positions[i * 3 + 2] = spherePoints[i * 3 + 2];
      const [tx, ty, tz] = getTreePosition();
      targetPositions[i * 3] = tx;
      targetPositions[i * 3 + 1] = ty;
      targetPositions[i * 3 + 2] = tz;
      randoms[i] = Math.random();
    }

    return { positions, targetPositions, randoms };
  }, []);

  useFrame((rootState, delta) => {
    if (!materialRef.current) return;
    materialRef.current.uTime = rootState.clock.elapsedTime;
    materialRef.current.uPixelRatio = rootState.gl.getPixelRatio();
    const targetProgress = state === 'FORMED' ? 1 : 0;
    materialRef.current.uProgress = MathUtils.damp(
      materialRef.current.uProgress,
      targetProgress,
      1.5,
      delta,
    );
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute
          attach="attributes-aTargetPos"
          args={[targetPositions, 3]}
        />
        <bufferAttribute attach="attributes-aRandom" args={[randoms, 1]} />
      </bufferGeometry>
      {/* @ts-expect-error - custom shader material registered through extend() */}
      <foliageMaterial
        ref={materialRef}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
