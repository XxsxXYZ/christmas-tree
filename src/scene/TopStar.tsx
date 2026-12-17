import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Photo, SceneState } from '../types';
import { createRadialTexture, createRoundedRectGeometry } from './shapes';
import { usePhotoTexture } from './textures';

/**
 * 树顶发光五角星：保留原项目的金色五角星与 Float 悬浮，新增封面大图
 * （top.jpg）和可点击放大。星体始终朝向相机，保证封面永远正对观众。
 */
export function TopStar({
  state,
  cover,
  onSelect,
}: {
  state: SceneState;
  cover: Photo | null;
  onSelect: (photo: Photo) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { texture } = usePhotoTexture(cover);
  const { outerRadius, innerRadius, photoSize, frameSize } = CONFIG.star;

  const starShape = useMemo(() => {
    const shape = new THREE.Shape();
    const points = 5;
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const px = radius * Math.cos(angle);
      const py = radius * Math.sin(angle);
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    return shape;
  }, [outerRadius, innerRadius]);

  const starGeometry = useMemo(() => {
    const geometry = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.07,
      bevelSegments: 3,
      curveSegments: 4,
    });
    geometry.translate(0, 0, -0.17);
    return geometry;
  }, [starShape]);

  const photoGeometry = useMemo(
    () => createRoundedRectGeometry(photoSize, photoSize, 0.24),
    [photoSize],
  );
  const frameGeometry = useMemo(
    () => createRoundedRectGeometry(frameSize, frameSize, 0.3),
    [frameSize],
  );
  const glowTexture = useMemo(() => createRadialTexture(160), []);

  const goldMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: CONFIG.colors.star,
        emissive: CONFIG.colors.star,
        emissiveIntensity: 0.75,
        roughness: 0.3,
        metalness: 0.48,
      }),
    [],
  );

  const frameMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: CONFIG.colors.starHighlight,
        emissive: CONFIG.colors.star,
        emissiveIntensity: 0.5,
        roughness: 0.34,
        metalness: 0.42,
      }),
    [],
  );

  useFrame(({ camera }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const targetScale = state === 'FORMED' ? 1 : 0;
    const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 4, delta);
    group.scale.setScalar(nextScale);
    group.visible = nextScale > 0.01;
    group.quaternion.copy(camera.quaternion);
  });

  const isStarClickable = useCallback(() => {
    const group = groupRef.current;
    return Boolean(group && group.visible && group.scale.x > 0.2);
  }, []);

  const handleClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (!isStarClickable()) return;
      event.stopPropagation();
      if (event.delta > 6 || !cover) return;
      onSelect(cover);
    },
    [cover, isStarClickable, onSelect],
  );

  const handleHover = useCallback((hovered: boolean) => {
    document.body.classList.toggle('is-photo-hover', hovered);
  }, []);

  useEffect(() => {
    return () => {
      document.body.classList.remove('is-photo-hover');
    };
  }, []);

  return (
    <group
      position={[
        0,
        CONFIG.tree.height / 2 + CONFIG.tree.starHeightOffset,
        0,
      ]}
    >
      <Float
        speed={1.4}
        rotationIntensity={0}
        floatIntensity={0.55}
        floatingRange={[-0.12, 0.18]}
      >
        <group
          ref={groupRef}
          scale={0}
          onClick={cover ? handleClick : undefined}
          onPointerOver={
            cover
              ? (event) => {
                  if (!isStarClickable()) return;
                  event.stopPropagation();
                  handleHover(true);
                }
              : undefined
          }
          onPointerOut={cover ? () => handleHover(false) : undefined}
        >
          <sprite scale={[11.2, 11.2, 1]} position={[0, 0, -0.55]}>
            <spriteMaterial
              map={glowTexture}
              color={CONFIG.colors.goldBright}
              transparent
              opacity={0.5}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>

          <mesh geometry={starGeometry} material={goldMaterial} position={[0, 0, -0.38]} />

          <mesh
            geometry={frameGeometry}
            material={frameMaterial}
            position={[0, 0, -0.005]}
          />

          {texture ? (
            <mesh geometry={photoGeometry} position={[0, 0, 0.03]}>
              <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
          ) : (
            <mesh geometry={photoGeometry} position={[0, 0, 0.03]}>
              <meshStandardMaterial
                color="#F4E5C9"
                roughness={0.95}
                metalness={0}
                emissive="#6A5124"
                emissiveIntensity={0.28}
              />
            </mesh>
          )}

          <pointLight
            position={[0, 0, 2.8]}
            intensity={30}
            distance={20}
            decay={2}
            color="#FFD98F"
          />
        </group>
      </Float>
    </group>
  );
}
