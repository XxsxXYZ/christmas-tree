import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useFrame,
  useThree,
  type ThreeEvent,
} from '@react-three/fiber';
import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Photo, SceneState } from '../types';
import {
  loadPhotoTexture,
  maxAnisotropy,
} from './textures';

interface OrnamentData {
  photo: Photo;
  theta: number;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  scale: number;
  weight: number;
  borderColor: string;
  rotationSpeed: THREE.Vector3;
  chaosRotation: THREE.Euler;
  wobbleOffset: number;
  wobbleSpeed: number;
  /** 当前是否朝向镜头且未被淡出；不可见的卡片不响应点击/悬停。 */
  active: boolean;
}

const GOLDEN_ANGLE = 2.399963229728653;

function scaleForCount(count: number): number {
  if (count <= 6) return 1.62;
  if (count <= 12) return 1.48;
  if (count <= 24) return 1.34;
  if (count <= 48) return 1.24;
  return Math.max(0.84, 1.24 - (count - 48) * 0.006);
}

/**
 * 返回一个固定的“高度槽位”乱序排列：每个高度槽位恰好分到一张照片，
 * 但照片序号与高度不按规律对应，任何视角下都不会挤成一条水平带。
 */
function seededHeightSlots(count: number): number[] {
  const slots = Array.from({ length: count }, (_, index) => index);
  let state = 0x20261225;
  const nextRandom = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(nextRandom() * (i + 1));
    const temp = slots[i];
    slots[i] = slots[j];
    slots[j] = temp;
  }
  return slots;
}

/**
 * 照片挂饰核心沿用原项目：每张卡片在“星河位置”和“树身位置”之间 lerp，
 * 聚合时向外看树心，散开时自由翻转。照片数量完全来自自动扫描结果，
 * 每张照片只生成一张卡片。
 */
export function PhotoOrnaments({
  state,
  photos,
  onSelect,
}: {
  state: SceneState;
  photos: Photo[];
  onSelect: (photo: Photo) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const previousStateRef = useRef<SceneState | null>(null);
  const requestedRef = useRef<Set<string>>(new Set());
  const [textures, setTextures] = useState<Record<string, THREE.Texture>>({});
  const gl = useThree((root) => root.gl);
  const anisotropy = useMemo(() => maxAnisotropy(gl), [gl]);

  const borderGeometry = useMemo(() => new THREE.PlaneGeometry(1.2, 1.5), []);
  const photoGeometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);

  const data = useMemo<OrnamentData[]>(() => {
    const count = photos.length;
    const { height, radius } = CONFIG.tree;
    const scaleBase = scaleForCount(count);
    const usableHeight = height - 4.4;
    const heightSlots = seededHeightSlots(count);

    return photos.map((photo, index) => {
      const isSolo = count === 1;
      const heightSlot = heightSlots[index] ?? index;
      const y = isSolo
        ? 0.2
        : height / 2 - 2.2 - ((heightSlot + 0.5) / count) * usableHeight;
      const normalizedY = (y + height / 2) / height;
      const theta = isSolo ? 0 : index * GOLDEN_ANGLE + 0.2;
      const targetRadius = radius * (1 - normalizedY) + 0.95;

      // theta 以 +Z（初始镜头方向）为 0，与下方按镜头方位角裁切朝向镜头的一侧一致。
      const targetPos = new THREE.Vector3(
        Math.sin(theta) * targetRadius,
        y,
        Math.cos(theta) * targetRadius,
      );

      // 散开状态：盘状螺旋云，像一片缓慢旋转的星河。
      const chaosAngle = index * GOLDEN_ANGLE + Math.random() * 0.7;
      const chaosRadius = 9 + Math.sqrt(Math.random()) * 18;
      const chaosPos = new THREE.Vector3(
        Math.cos(chaosAngle) * chaosRadius,
        (Math.random() - 0.5) * 17 + Math.sin(chaosAngle * 2) * 2.5,
        Math.sin(chaosAngle) * chaosRadius * 0.86,
      );

      return {
        photo,
        theta,
        chaosPos,
        targetPos,
        currentPos: chaosPos.clone(),
        scale: scaleBase * (0.92 + Math.random() * 0.16),
        weight: 0.82 + Math.random() * 0.9,
        borderColor:
          CONFIG.colors.borders[
            Math.floor(Math.random() * CONFIG.colors.borders.length)
          ],
        rotationSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 1.1,
          (Math.random() - 0.5) * 1.1,
          (Math.random() - 0.5) * 1.1,
        ),
        chaosRotation: new THREE.Euler(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI,
        ),
        wobbleOffset: Math.random() * 10,
        wobbleSpeed: 0.5 + Math.random() * 0.5,
        active: true,
      };
    });
  }, [photos]);

  const requestTexture = useCallback(
    (photo: Photo) => {
      const key = photo.version;
      if (requestedRef.current.has(key)) return;
      requestedRef.current.add(key);

      loadPhotoTexture(photo, anisotropy)
        .then((texture) => {
          setTextures((previous) =>
            previous[key] ? previous : { ...previous, [key]: texture },
          );
        })
        .catch(() => {
          // 保留奶油色占位卡片；控制台已由 loader 输出警告。
        });
    },
    [anisotropy],
  );

  // 相机绕树旋转时，只加载面对镜头一侧的照片；散开后加载全部。
  useFrame((rootState, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const isFormed = state === 'FORMED';
    const safeDelta = Math.min(delta, 0.05);
    const cameraAzimuth = Math.atan2(
      rootState.camera.position.x,
      rootState.camera.position.z,
    );

    if (data.length > 0) {
      if (!isFormed) {
        for (const item of data) requestTexture(item.photo);
      } else {
        for (const item of data) {
          if (requestedRef.current.has(item.photo.version)) continue;
          const difference = Math.atan2(
            Math.sin(item.theta - cameraAzimuth),
            Math.cos(item.theta - cameraAzimuth),
          );
          // 只预载朝向镜头这一侧的照片；转到背面时再按需加载。
          if (Math.abs(difference) < 1.75) requestTexture(item.photo);
        }
      }
    }

    const stateChanged = previousStateRef.current !== state;
    const followSpeed = isFormed ? 2.4 : 1.7;
    const time = rootState.clock.elapsedTime;

    group.children.forEach((child, index) => {
      const item = data[index];
      if (!item) return;

      const target = isFormed ? item.targetPos : item.chaosPos;
      item.currentPos.lerp(
        target,
        1 - Math.exp(-followSpeed * item.weight * safeDelta),
      );
      child.position.copy(item.currentPos);

      if (isFormed) {
        // 聚合状态：卡片始终面向镜头，只显示树身朝向镜头的一半。
        // 这样每张拍立得都清晰可读，不会在树轮廓上留下侧立的白色薄片。
        const difference = item.theta - cameraAzimuth;
        const frontness = Math.cos(difference);
        const fade = THREE.MathUtils.smoothstep(frontness, 0.02, 0.34);

        item.active = fade > 0.002;
        child.visible = item.active;
        child.scale.setScalar(item.scale * fade);

        if (item.active) {
          child.quaternion.copy(rootState.camera.quaternion);
          child.rotateX(
            Math.sin(time * item.wobbleSpeed + item.wobbleOffset) * 0.028,
          );
          child.rotateZ(
            Math.cos(time * item.wobbleSpeed * 0.8 + item.wobbleOffset) * 0.028,
          );
        }
      } else {
        item.active = true;
        child.visible = true;
        child.scale.setScalar(item.scale);

        if (stateChanged) {
          child.rotation.set(
            item.chaosRotation.x,
            item.chaosRotation.y,
            item.chaosRotation.z,
          );
        }
        child.rotation.x += safeDelta * item.rotationSpeed.x;
        child.rotation.y += safeDelta * item.rotationSpeed.y;
        child.rotation.z += safeDelta * item.rotationSpeed.z;
      }
    });

    previousStateRef.current = state;
  });

  const handleSelect = useCallback(
    (event: ThreeEvent<MouseEvent>, item: OrnamentData) => {
      // 背面淡出的卡片不响应点击；不拦截事件，让后面的可见卡片仍可点击。
      if (!item.active) return;
      event.stopPropagation();
      // 拖拽旋转视角时不误触放大。
      if (event.delta > 6) return;
      onSelect(item.photo);
    },
    [onSelect],
  );

  const handleHover = useCallback((hovered: boolean) => {
    document.body.classList.toggle('is-photo-hover', hovered);
  }, []);

  useEffect(() => {
    return () => {
      document.body.classList.remove('is-photo-hover');
    };
  }, []);

  if (photos.length === 0) return null;

  return (
    <group ref={groupRef}>
      {data.map((item) => {
        const texture = textures[item.photo.version] ?? null;
        const select = (event: ThreeEvent<MouseEvent>) =>
          handleSelect(event, item);

        return (
          <group
            key={`${item.photo.file}:${item.photo.version}`}
            onClick={select}
            onPointerOver={(event) => {
              if (!item.active) return;
              event.stopPropagation();
              handleHover(true);
            }}
            onPointerOut={() => {
              if (item.active) handleHover(false);
            }}
          >
            {/* 正面 */}
            <group position={[0, 0, 0.015]}>
              {texture ? (
                <mesh geometry={photoGeometry}>
                  <meshBasicMaterial
                    map={texture}
                    side={THREE.FrontSide}
                    toneMapped={false}
                  />
                </mesh>
              ) : (
                <mesh geometry={photoGeometry} position={[0, 0, -0.004]}>
                  <meshStandardMaterial
                    color="#F4E5C9"
                    roughness={0.95}
                    metalness={0}
                    emissive="#6A5124"
                    emissiveIntensity={0.28}
                    side={THREE.FrontSide}
                  />
                </mesh>
              )}
              <mesh geometry={borderGeometry} position={[0, -0.15, -0.01]}>
                <meshStandardMaterial
                  color={item.borderColor}
                  roughness={0.86}
                  metalness={0}
                  emissive={item.borderColor}
                  emissiveIntensity={0.14}
                  side={THREE.FrontSide}
                />
              </mesh>
            </group>

            {/* 背面 */}
            <group position={[0, 0, -0.015]} rotation={[0, Math.PI, 0]}>
              {texture ? (
                <mesh geometry={photoGeometry}>
                  <meshBasicMaterial
                    map={texture}
                    side={THREE.FrontSide}
                    toneMapped={false}
                  />
                </mesh>
              ) : (
                <mesh geometry={photoGeometry} position={[0, 0, -0.004]}>
                  <meshStandardMaterial
                    color="#F4E5C9"
                    roughness={0.95}
                    metalness={0}
                    emissive="#6A5124"
                    emissiveIntensity={0.28}
                    side={THREE.FrontSide}
                  />
                </mesh>
              )}
              <mesh geometry={borderGeometry} position={[0, -0.15, -0.01]}>
                <meshStandardMaterial
                  color={item.borderColor}
                  roughness={0.86}
                  metalness={0}
                  emissive={item.borderColor}
                  emissiveIntensity={0.14}
                  side={THREE.FrontSide}
                />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}
