import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CONFIG } from '../config';
import type { SceneState } from '../types';

interface ElementData {
  type: number;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  color: string;
  scale: number;
  chaosRotation: THREE.Euler;
  rotationSpeed: THREE.Vector3;
}

/**
 * 原项目的礼物盒、彩球和“糖果杖”挂饰（保留其几何与动画逻辑），
 * 配色换成与金色树更协调的暖红、金色和深绿。
 */
export function ChristmasElements({ state }: { state: SceneState }) {
  const count = CONFIG.counts.elements;
  const groupRef = useRef<THREE.Group>(null);

  const boxGeometry = useMemo(() => new THREE.BoxGeometry(0.8, 0.8, 0.8), []);
  const sphereGeometry = useMemo(
    () => new THREE.SphereGeometry(0.5, 16, 16),
    [],
  );
  const caneGeometry = useMemo(
    () => new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8),
    [],
  );
  const geometries = useMemo(
    () => [boxGeometry, sphereGeometry, caneGeometry],
    [boxGeometry, sphereGeometry, caneGeometry],
  );

  const data = useMemo<ElementData[]>(() => {
    const { height, radius } = CONFIG.tree;
    return Array.from({ length: count }, () => {
      const chaosPos = new THREE.Vector3(
        (Math.random() - 0.5) * 48,
        (Math.random() - 0.5) * 44,
        (Math.random() - 0.5) * 44,
      );
      const y = Math.random() * height - height / 2;
      const normalizedY = (y + height / 2) / height;
      const currentRadius = radius * (1 - normalizedY) * 0.94;
      const theta = Math.random() * Math.PI * 2;
      const targetPos = new THREE.Vector3(
        currentRadius * Math.cos(theta),
        y,
        currentRadius * Math.sin(theta),
      );

      const type = Math.floor(Math.random() * 3);
      const color =
        CONFIG.colors.giftColors[
          Math.floor(Math.random() * CONFIG.colors.giftColors.length)
        ];
      const scale =
        type === 0
          ? 0.65 + Math.random() * 0.35
          : type === 1
            ? 0.48 + Math.random() * 0.32
            : 0.55 + Math.random() * 0.25;

      return {
        type,
        chaosPos,
        targetPos,
        currentPos: chaosPos.clone(),
        color,
        scale,
        chaosRotation: new THREE.Euler(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI,
        ),
        rotationSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 1.8,
          (Math.random() - 0.5) * 1.8,
          (Math.random() - 0.5) * 1.8,
        ),
      };
    });
  }, [count]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const isFormed = state === 'FORMED';
    const safeDelta = Math.min(delta, 0.05);

    groupRef.current.children.forEach((child, index) => {
      const item = data[index];
      if (!item) return;
      const target = isFormed ? item.targetPos : item.chaosPos;
      item.currentPos.lerp(
        target,
        1 - Math.exp(-(isFormed ? 2.2 : 1.5) * safeDelta),
      );
      child.position.copy(item.currentPos);
      child.rotation.x += safeDelta * item.rotationSpeed.x;
      child.rotation.y += safeDelta * item.rotationSpeed.y;
      child.rotation.z += safeDelta * item.rotationSpeed.z;
    });
  });

  return (
    <group ref={groupRef}>
      {data.map((item, index) => (
        <mesh
          key={index}
          scale={item.scale}
          geometry={geometries[item.type]}
          rotation={item.chaosRotation}
        >
          <meshStandardMaterial
            color={item.color}
            roughness={0.36}
            metalness={0.35}
            emissive={item.color}
            emissiveIntensity={0.16}
          />
        </mesh>
      ))}
    </group>
  );
}
