import { useEffect, useMemo, useRef, type ComponentRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  OrbitControls,
  PerspectiveCamera,
  Sparkles,
  Stars,
} from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { CONFIG, IS_MOBILE } from '../config';
import type { Photo, SceneState } from '../types';
import { ChristmasElements } from './ChristmasElements';
import { FairyLights } from './FairyLights';
import { Foliage } from './Foliage';
import { PhotoOrnaments } from './PhotoOrnaments';
import { Snowfall } from './Snowfall';
import { TopStar } from './TopStar';

const skyVertexShader = `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragmentShader = `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uGlow;
  varying vec3 vDirection;

  void main() {
    vec3 direction = normalize(vDirection);
    float height = direction.y * 0.5 + 0.5;
    vec3 color = mix(uBottom, uTop, smoothstep(0.0, 1.0, height));

    // 树后方的暖色地平线微光，让星空有纵深。
    float glow = pow(max(dot(direction, normalize(vec3(0.0, -0.22, -1.0))), 0.0), 7.0);
    color += uGlow * glow * 0.22;

    float horizon = pow(1.0 - abs(direction.y), 6.0);
    color += vec3(0.026, 0.018, 0.046) * horizon;

    gl_FragColor = vec4(color, 1.0);
  }
`;

function NightSky() {
  const uniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color('#060a1b') },
      uBottom: { value: new THREE.Color('#100a17') },
      uGlow: { value: new THREE.Color('#5a2f3a') },
    }),
    [],
  );

  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[200, 32, 20]} />
      <shaderMaterial
        vertexShader={skyVertexShader}
        fragmentShader={skyFragmentShader}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

type LayoutKind = 'portrait' | 'square' | 'landscape';

interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  minDistance: number;
  maxDistance: number;
}

const CAMERA_PRESETS: Record<LayoutKind, CameraPreset> = {
  portrait: {
    position: [0, 4.8, 68],
    target: [0, -2.7, 0],
    minDistance: 38,
    maxDistance: 145,
  },
  square: {
    position: [0, 5.2, 62],
    target: [0, -3, 0],
    minDistance: 32,
    maxDistance: 135,
  },
  landscape: {
    position: [0, 5.8, 56],
    target: [0, -3.2, 0],
    minDistance: 30,
    maxDistance: 130,
  },
};

type OrbitControlsRef = ComponentRef<typeof OrbitControls>;

export interface ExperienceProps {
  sceneState: SceneState;
  rotationTargetRef: MutableRefObject<number>;
  cover: Photo | null;
  bodyPhotos: Photo[];
  onSelect: (photo: Photo) => void;
}

export function Experience({
  sceneState,
  rotationTargetRef,
  cover,
  bodyPhotos,
  onSelect,
}: ExperienceProps) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const controlsRef = useRef<OrbitControlsRef>(null);
  const displayRotationRef = useRef(0);
  const layoutRef = useRef<LayoutKind | null>(null);
  const { size } = useThree();

  // 根据横屏/竖屏切换相机距离；同一类布局内的小幅缩放不会打断用户视角。
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const layout: LayoutKind =
      aspect < 0.72 ? 'portrait' : aspect < 1.15 ? 'square' : 'landscape';

    if (layoutRef.current === layout) return;
    layoutRef.current = layout;

    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const preset = CAMERA_PRESETS[layout];
    camera.position.set(...preset.position);
    controls.target.set(...preset.target);
    controls.minDistance = preset.minDistance;
    controls.maxDistance = preset.maxDistance;
    controls.update();
  }, [size.width, size.height]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const safeDelta = Math.min(delta, 0.05);
    const targetSpeed = rotationTargetRef.current;

    displayRotationRef.current = THREE.MathUtils.damp(
      displayRotationRef.current,
      targetSpeed,
      5,
      safeDelta,
    );

    const handIsRotating = Math.abs(displayRotationRef.current) > 0.0009;
    controls.autoRotate = !handIsRotating;
    controls.autoRotateSpeed = sceneState === 'FORMED' ? 0.32 : 0.58;

    if (handIsRotating) {
      controls.setAzimuthalAngle(
        controls.getAzimuthalAngle() +
          displayRotationRef.current * safeDelta * 60,
      );
    }

    // enableDamping + autoRotate 需要每帧 update。
    controls.update();
  });

  const starsCount = IS_MOBILE ? 2600 : 5600;
  const depth = CONFIG.tree.worldOffsetY;

  return (
    <>
      <NightSky />
      <Stars
        radius={120}
        depth={60}
        count={starsCount}
        factor={4}
        saturation={0}
        fade
        speed={0.65}
      />

      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        fov={CONFIG.camera.fov}
        near={CONFIG.camera.near}
        far={CONFIG.camera.far}
        position={CAMERA_PRESETS.landscape.position}
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={CAMERA_PRESETS.landscape.target}
        enablePan={false}
        enableZoom
        enableDamping
        dampingFactor={0.07}
        rotateSpeed={0.65}
        zoomSpeed={0.85}
        minPolarAngle={0.55}
        maxPolarAngle={Math.PI / 2.04}
        minDistance={CAMERA_PRESETS.landscape.minDistance}
        maxDistance={CAMERA_PRESETS.landscape.maxDistance}
      />

      <ambientLight intensity={0.62} color="#ffe6bb" />
      <hemisphereLight args={['#ffe4b5', '#1a102a', 0.36]} />
      <pointLight
        position={[26, 26, 28]}
        intensity={180}
        distance={115}
        decay={2}
        color="#ffd28a"
      />
      <pointLight
        position={[-28, 12, -22]}
        intensity={95}
        distance={100}
        decay={2}
        color="#ffb866"
      />
      <pointLight
        position={[0, -22, 18]}
        intensity={60}
        distance={85}
        decay={2}
        color="#ffe9c9"
      />

      <group position={[0, depth, 0]}>
        <Foliage state={sceneState} />
        <PhotoOrnaments
          state={sceneState}
          photos={bodyPhotos}
          onSelect={onSelect}
        />
        <ChristmasElements state={sceneState} />
        <FairyLights state={sceneState} />
        <TopStar state={sceneState} cover={cover} onSelect={onSelect} />
        <Sparkles
          count={IS_MOBILE ? 130 : 280}
          scale={[26, 30, 26]}
          size={IS_MOBILE ? 3.5 : 4.5}
          speed={0.32}
          opacity={0.34}
          color={CONFIG.colors.champagne}
        />
      </group>

      <Snowfall />

      <EffectComposer multisampling={IS_MOBILE ? 0 : 4}>
        <Bloom
          luminanceThreshold={0.82}
          luminanceSmoothing={0.18}
          intensity={1.1}
          radius={0.58}
          mipmapBlur
        />
        <Vignette eskil={false} offset={0.12} darkness={0.82} />
      </EffectComposer>
    </>
  );
}
