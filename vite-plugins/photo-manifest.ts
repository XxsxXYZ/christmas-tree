import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

export const PHOTO_MANIFEST_ID = 'virtual:photos';
const RESOLVED_ID = `\0${PHOTO_MANIFEST_ID}`;
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'] as const;
const MAX_PHOTO_BYTES = 500 * 1024;

type PhotoKind = 'cover' | 'body';

interface Candidate {
  file: string;
  kind: PhotoKind;
  index?: number;
  size: number;
  version: string;
  extensionRank: number;
}

export interface PhotoManifestEntry {
  file: string;
  kind: PhotoKind;
  index?: number;
  size: number;
  version: string;
}

export interface PhotoManifest {
  cover: PhotoManifestEntry | null;
  body: PhotoManifestEntry[];
  warnings: string[];
}

function extensionRank(file: string): number {
  const extension = path.extname(file).toLowerCase();
  const rank = (IMAGE_EXTENSIONS as readonly string[]).indexOf(extension);
  return rank === -1 ? Number.MAX_SAFE_INTEGER : rank;
}

function isImage(file: string): boolean {
  return (IMAGE_EXTENSIONS as readonly string[]).includes(path.extname(file).toLowerCase());
}

function toEntry(candidate: Candidate): PhotoManifestEntry {
  return {
    file: candidate.file,
    kind: candidate.kind,
    ...(candidate.index === undefined ? {} : { index: candidate.index }),
    size: candidate.size,
    version: candidate.version,
  };
}

/**
 * Scans public/photos at dev-server start, on photo changes, and on every
 * production build. Nothing is hard-coded: top.jpg (or top.png/webp/...) is the
 * star cover, numbered files become body photos sorted by their number.
 */
export function scanPhotoFolder(photoDir: string): PhotoManifest {
  const warnings: string[] = [];
  let names: string[];

  try {
    names = fs.readdirSync(photoDir);
  } catch {
    return {
      cover: null,
      body: [],
      warnings: [
        '未找到 public/photos 文件夹，请创建它并放入 top.jpg 以及 1.jpg、2.jpg…',
      ],
    };
  }

  const covers: Candidate[] = [];
  const numbered = new Map<number, Candidate[]>();
  const ignored: string[] = [];

  for (const file of names.sort((a, b) => a.localeCompare(b, 'en'))) {
    if (!isImage(file)) continue;

    const fullPath = path.join(photoDir, file);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;

    const baseName = file.slice(0, file.length - path.extname(file).length);
    const lowerBase = baseName.toLowerCase();
    let kind: PhotoKind | null = null;
    let index: number | undefined;

    if (lowerBase === 'top') {
      kind = 'cover';
    } else if (/^\d+$/.test(baseName)) {
      const parsed = Number(baseName);
      if (Number.isSafeInteger(parsed)) {
        kind = 'body';
        index = parsed;
      }
    }

    if (!kind) {
      ignored.push(file);
      continue;
    }

    let bytes: Buffer;
    try {
      bytes = fs.readFileSync(fullPath);
    } catch {
      warnings.push(`无法读取照片 ${file}，已跳过。`);
      continue;
    }

    const candidate: Candidate = {
      file,
      kind,
      index,
      size: stat.size,
      version: crypto.createHash('sha1').update(bytes).digest('hex').slice(0, 10),
      extensionRank: extensionRank(file),
    };

    if (kind === 'cover') {
      covers.push(candidate);
    } else if (index !== undefined) {
      const group = numbered.get(index) ?? [];
      group.push(candidate);
      numbered.set(index, group);
    }
  }

  covers.sort(
    (a, b) =>
      a.extensionRank - b.extensionRank || a.file.localeCompare(b.file, 'en'),
  );
  const coverCandidate = covers[0] ?? null;
  if (covers.length > 1) {
    warnings.push(
      `树顶封面存在多份同名图片（${covers
        .map((item) => item.file)
        .join('、')}），已使用 ${coverCandidate?.file}，其余已忽略。`,
    );
  }

  const body: Candidate[] = [];
  const bodyIndexes = [...numbered.keys()].sort((a, b) => a - b);
  for (const index of bodyIndexes) {
    const group = (numbered.get(index) ?? []).sort(
      (a, b) =>
        a.extensionRank - b.extensionRank || a.file.localeCompare(b.file, 'en'),
    );
    const chosen = group[0];
    if (!chosen) continue;
    body.push(chosen);
    if (group.length > 1) {
      warnings.push(
        `编号 ${index} 存在重复图片（${group
          .map((item) => item.file)
          .join('、')}），已使用 ${chosen.file}，其余已忽略。`,
      );
    }
  }

  if (!coverCandidate) {
    warnings.push('未找到 public/photos/top.jpg，树顶将只显示金色五角星。');
  }
  if (body.length === 0) {
    warnings.push(
      '未找到编号照片（public/photos/1.jpg、2.jpg…），树身将不显示照片卡片。',
    );
  }

  for (const candidate of [
    ...(coverCandidate ? [coverCandidate] : []),
    ...body,
  ]) {
    if (candidate.size > MAX_PHOTO_BYTES) {
      warnings.push(
        `${candidate.file} 为 ${Math.round(
          candidate.size / 1024,
        )}KB，超过建议的 500KB；建议压缩后再部署，以免手机上加载缓慢。`,
      );
    }
  }

  if (ignored.length > 0) {
    const shown = ignored.slice(0, 6).join('、');
    warnings.push(
      `已忽略未按规则命名的图片：${shown}${
        ignored.length > 6 ? ` 等 ${ignored.length} 个文件` : ''
      }。请命名为 top.jpg 或 1.jpg、2.jpg…`,
    );
  }

  return {
    cover: coverCandidate ? toEntry(coverCandidate) : null,
    body: body.map(toEntry),
    warnings,
  };
}

/**
 * Vite plugin that exposes the freshly scanned photo folder as `virtual:photos`.
 * The dev server reloads the page whenever photos are added, removed or edited,
 * so there is no photo-count constant to update anywhere in the app.
 */
export function photoManifestPlugin(): Plugin {
  let root = process.cwd();
  let isBuild = false;

  return {
    name: 'christmas-photo-manifest',

    configResolved(config) {
      root = config.root;
      isBuild = config.command === 'build';
    },

    resolveId(id) {
      if (id === PHOTO_MANIFEST_ID) return RESOLVED_ID;
      return null;
    },

    load(id) {
      if (id !== RESOLVED_ID) return null;

      const manifest = scanPhotoFolder(path.join(root, 'public', 'photos'));
      if (isBuild) {
        for (const warning of manifest.warnings) this.warn(warning);
      }

      return `export default ${JSON.stringify(manifest)};\n`;
    },

    configureServer(server) {
      const photoDir = path.join(server.config.root, 'public', 'photos');
      fs.mkdirSync(photoDir, { recursive: true });
      server.watcher.add(photoDir);

      const refreshForPhotoChange = (file: string) => {
        const relative = path.relative(photoDir, file);
        if (relative.startsWith('..') || path.isAbsolute(relative)) return;
        if (!isImage(file)) return;

        const module = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      };

      server.watcher
        .on('add', refreshForPhotoChange)
        .on('unlink', refreshForPhotoChange)
        .on('change', refreshForPhotoChange);
    },
  };
}
