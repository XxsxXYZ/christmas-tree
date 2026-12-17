import manifest from 'virtual:photos';
import type { Photo } from './types';

const baseUrl = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function toPhoto(entry: NonNullable<typeof manifest.cover>): Photo {
  return {
    file: entry.file,
    kind: entry.kind,
    ...(entry.index === undefined ? {} : { index: entry.index }),
    size: entry.size,
    version: entry.version,
    url: `${baseUrl}photos/${encodeURIComponent(entry.file)}?v=${entry.version}`,
  };
}

/** top.jpg（也兼容 top.png/webp 等）只挂在树顶五角星上。 */
export const coverPhoto: Photo | null = manifest.cover
  ? toPhoto(manifest.cover)
  : null;

/** 1.jpg、2.jpg…按数字顺序排列，每张照片生成一张树身卡片。 */
export const bodyPhotos: Photo[] = manifest.body.map((entry) => toPhoto(entry));

/** 构建/开发时扫描出的提示（缺图、重复编号、体积过大等）。 */
export const photoWarnings: string[] = manifest.warnings;

export function photoCaption(photo: Photo): string {
  if (photo.kind === 'cover') return '树顶封面';
  const number = photo.index ?? 0;
  return `回忆 · No.${String(number).padStart(2, '0')}`;
}
