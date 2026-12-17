/**
 * 视觉参数。除非想调整画面风格，否则不需要改这个文件。
 * 换照片只需要动 public/photos/，照片数量会自动扫描，没有数量常量。
 */
const coarsePointer =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: coarse)').matches;
const narrowScreen = typeof window !== 'undefined' && window.innerWidth < 760;

/** 手机/窄屏自动降低粒子数、雪量和像素比，保证竖屏流畅。 */
export const IS_MOBILE = Boolean(coarsePointer || narrowScreen);

export const DPR_RANGE: [number, number] = IS_MOBILE ? [1, 1.5] : [1, 2];

export const CONFIG = {
  colors: {
    gold: '#FFD166',
    goldBright: '#FFE08A',
    amber: '#F4A93C',
    warmWhite: '#FFF3D6',
    champagne: '#F7DFAE',
    red: '#D6453D',
    deepGreen: '#0B3D2E',
    snow: '#EEF1FF',
    star: '#FFD45E',
    starHighlight: '#FFE7A3',
    // 拍立得边框色池（暖奶油色系）
    borders: [
      '#FFF8EA',
      '#F6E7C8',
      '#F4E4CF',
      '#EFE2D2',
      '#F8EBD8',
      '#F1E7D9',
    ],
    // 礼物/挂饰颜色池
    giftColors: ['#D6453D', '#E9B44C', '#0F5A3D', '#9E2A2B', '#F2E3C6'],
    // 彩灯颜色池（暖色为主，少量节日红绿）
    lights: [
      '#FFE3A1',
      '#FFD166',
      '#FFB74D',
      '#FFF5DE',
      '#FF8A65',
      '#F26B5B',
      '#8FD3A8',
    ],
  },
  counts: {
    foliage: IS_MOBILE ? 8500 : 15000,
    elements: IS_MOBILE ? 80 : 160,
    lights: IS_MOBILE ? 180 : 360,
    snow: IS_MOBILE ? 400 : 900,
  },
  tree: {
    height: 22,
    radius: 9,
    worldOffsetY: -6,
    /** 树顶五角星中心相对树体坐标系的高度偏移。 */
    starHeightOffset: 3.05,
  },
  star: {
    outerRadius: 3.0,
    innerRadius: 1.34,
    photoSize: 2.7,
    frameSize: 2.96,
  },
  camera: {
    fov: 45,
    near: 0.1,
    far: 420,
  },
  photos: {
    /** 超过这个体积会在构建终端和页面提示中给出压缩建议。 */
    maxRecommendedBytes: 500 * 1024,
  },
} as const;

export const MAX_RECOMMENDED_PHOTO_BYTES = CONFIG.photos.maxRecommendedBytes;
