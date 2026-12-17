/// <reference types="vite/client" />

declare module 'virtual:photos' {
  export interface ManifestPhoto {
    file: string;
    kind: 'cover' | 'body';
    index?: number;
    size: number;
    version: string;
  }

  interface Manifest {
    cover: ManifestPhoto | null;
    body: ManifestPhoto[];
    warnings: string[];
  }

  const manifest: Manifest;
  export default manifest;
}
