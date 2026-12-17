import * as THREE from 'three';

/** 圆角矩形平面，UV 归一化到 0..1，可直接贴照片。 */
export function createRoundedRectGeometry(
  width: number,
  height: number,
  radius: number,
  curveSegments = 6,
): THREE.ShapeGeometry {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new THREE.Shape();

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  shape.closePath();

  const geometry = new THREE.ShapeGeometry(shape, curveSegments);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');

  for (let i = 0; i < position.count; i++) {
    uv.setXY(
      i,
      (position.getX(i) - x) / width,
      (position.getY(i) - y) / height,
    );
  }
  uv.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** 程序生成的柔和径向光斑，用于树顶光晕和雪花，不依赖任何外部图片。 */
export function createRadialTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');

  if (context) {
    const half = size / 2;
    const gradient = context.createRadialGradient(
      half,
      half,
      0,
      half,
      half,
      half,
    );
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.28, 'rgba(255,255,255,0.82)');
    gradient.addColorStop(0.62, 'rgba(255,255,255,0.24)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
