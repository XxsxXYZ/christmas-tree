import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Photo } from '../types';

const textureCache = new Map<string, THREE.Texture>();
const pendingLoads = new Map<string, Promise<THREE.Texture>>();
const failedLoads = new Set<string>();

export function getCachedPhotoTexture(version: string): THREE.Texture | null {
  return textureCache.get(version) ?? null;
}

export function maxAnisotropy(gl: THREE.WebGLRenderer): number {
  return Math.min(8, gl.capabilities.getMaxAnisotropy());
}

/**
 * 卡片窗口和树顶相框都是正方形；4:3 等非正方形照片自动居中裁切（cover），
 * 不会拉伸变形。点击放大时使用的是原始图片 URL，可以看到完整画面。
 */
function coverSquare(texture: THREE.Texture): void {
  const image = texture.image as
    | { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number }
    | undefined;
  const width = image?.naturalWidth ?? image?.width ?? 0;
  const height = image?.naturalHeight ?? image?.height ?? 0;
  if (!width || !height) return;

  const aspect = width / height;
  if (aspect > 1) {
    texture.repeat.set(1 / aspect, 1);
    texture.offset.set((1 - 1 / aspect) / 2, 0);
  } else if (aspect < 1) {
    texture.repeat.set(1, aspect);
    texture.offset.set(0, (1 - aspect) / 2);
  }
}

/**
 * 按内容哈希缓存并去重：内容相同的照片只下载/解码一次（仓库自带占位图
 * 全部相同，因此只会真正加载一张）。不阻塞首屏；卡片先显示奶油色占位，
 * 图片就绪后逐张替换为照片，只有转向镜头的一侧才会触发加载。
 */
export function loadPhotoTexture(
  photo: Photo,
  anisotropy = 4,
): Promise<THREE.Texture> {
  const cached = textureCache.get(photo.version);
  if (cached) return Promise.resolve(cached);
  if (failedLoads.has(photo.version)) {
    return Promise.reject(new Error(`Photo failed to load: ${photo.file}`));
  }

  const pending = pendingLoads.get(photo.version);
  if (pending) return pending;

  const promise = new Promise<THREE.Texture>((resolve, reject) => {
    new THREE.TextureLoader().load(
      photo.url,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = anisotropy;
        coverSquare(texture);
        texture.needsUpdate = true;
        textureCache.set(photo.version, texture);
        pendingLoads.delete(photo.version);
        resolve(texture);
      },
      undefined,
      () => {
        pendingLoads.delete(photo.version);
        failedLoads.add(photo.version);
        console.warn(`[photos] 无法加载照片 ${photo.file}，已保留占位卡片。`);
        reject(new Error(`Photo failed to load: ${photo.file}`));
      },
    );
  });

  pendingLoads.set(photo.version, promise);
  return promise;
}

/** 单张照片的 React hook（用于树顶五角星封面）。 */
export function usePhotoTexture(photo: Photo | null): {
  texture: THREE.Texture | null;
  failed: boolean;
} {
  const gl = useThree((root) => root.gl);
  const anisotropy = maxAnisotropy(gl);
  const version = photo?.version ?? null;
  const [state, setState] = useState<{
    version: string | null;
    texture: THREE.Texture | null;
    failed: boolean;
  }>(() => ({
    version,
    texture: version ? getCachedPhotoTexture(version) : null,
    failed: false,
  }));

  useEffect(() => {
    let cancelled = false;

    if (!photo) {
      setState({ version: null, texture: null, failed: false });
      return;
    }

    const cached = getCachedPhotoTexture(photo.version);
    if (cached) {
      setState({ version: photo.version, texture: cached, failed: false });
      return;
    }

    loadPhotoTexture(photo, anisotropy)
      .then((texture) => {
        if (cancelled) return;
        setState({ version: photo.version, texture, failed: false });
      })
      .catch(() => {
        if (cancelled) return;
        setState({ version: photo.version, texture: null, failed: true });
      });

    return () => {
      cancelled = true;
    };
  }, [photo, anisotropy]);

  // 切换封面时不要闪回上一张图。
  if (state.version !== version) {
    return {
      texture: photo ? getCachedPhotoTexture(photo.version) : null,
      failed: false,
    };
  }
  return { texture: state.texture, failed: state.failed };
}
