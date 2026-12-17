export type SceneState = 'FORMED' | 'CHAOS';

export type StatusTone = 'info' | 'ok' | 'warn' | 'error';

export interface AiStatus {
  text: string;
  tone: StatusTone;
}

export interface Photo {
  /** Actual file name inside public/photos, for example "1.jpg" or "top.jpg". */
  file: string;
  /** Relative URL (with a content-hash query) that works under any base path. */
  url: string;
  /** File size in bytes, used for on-page compression hints. */
  size: number;
  /** Short content hash used to share textures and bust caches. */
  version: string;
  kind: 'cover' | 'body';
  index?: number;
}
