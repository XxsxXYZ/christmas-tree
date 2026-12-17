import { useEffect, useRef, useState } from 'react';
import {
  DrawingUtils,
  FilesetResolver,
  GestureRecognizer,
  type GestureRecognizerResult,
} from '@mediapipe/tasks-vision';
import type { AiStatus, SceneState, StatusTone } from '../types';

interface GestureControllerProps {
  debugMode: boolean;
  status: AiStatus;
  onGesture: (state: SceneState) => void;
  onRotate: (speed: number) => void;
  onStatus: (status: AiStatus) => void;
}

interface GestureInfo {
  label: string;
  next?: SceneState;
}

const GESTURES: Record<string, GestureInfo> = {
  Closed_Fist: { label: '✊ 握拳', next: 'FORMED' },
  Open_Palm: { label: '🖐 张开手掌', next: 'CHAOS' },
  Pointing_Up: { label: '☝️ 指向上方' },
  Thumb_Down: { label: '👎 拇指向下' },
  Thumb_Up: { label: '👍 拇指向上' },
  Victory: { label: '✌️ 胜利手势' },
  ILoveYou: { label: '🤟 我爱你' },
};

const GESTURE_THRESHOLD = 0.4;

// 版本必须与 package.json 中安装的 @mediapipe/tasks-vision 一致。
const MEDIAPIPE_VERSION = '0.10.22-rc.20250304';
const WASM_CDN_BASE = `https://unpkg.com/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_CDN_URL =
  'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const WASM_CDN_TIMEOUT_MS = 20_000;
const LOCAL_MODEL_HEAD_START_MS = 1_500;
const MIN_MODEL_BYTES = 1024 * 1024;

type CameraState = 'connecting' | 'live' | 'blocked';

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  if (timeoutMs <= 0) return promise;
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(
      () => reject(new Error(`${label} timed out`)),
      timeoutMs,
    );
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function fetchModelBuffer(
  url: string,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const response = await fetch(url, {
    signal,
    mode: 'cors',
    credentials: 'omit',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while fetching model`);
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < MIN_MODEL_BYTES) {
    throw new Error('Downloaded model file is unexpectedly small');
  }
  return buffer;
}

function waitFor(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * 模型加载并发竞速：
 * - 官方 Google Storage 立即开始；
 * - 本站 public/models/ 晚 1.5 秒开始；
 * - 谁先下载完整就使用谁，并中止另一条连接。
 *
 * 局域网/本地预览时本站副本很快；在公网（尤其海外）Google CDN 通常更快；
 * Google 不可用时，本站副本会自然胜出。本地开发只用本站副本。
 */
async function loadModelBuffer(
  localUrl: string,
  preferLocal: boolean,
): Promise<ArrayBuffer> {
  if (preferLocal) return fetchModelBuffer(localUrl);

  const controller = new AbortController();
  const cdnAttempt = fetchModelBuffer(MODEL_CDN_URL, controller.signal);
  const localAttempt = (async () => {
    await waitFor(LOCAL_MODEL_HEAD_START_MS, controller.signal);
    return fetchModelBuffer(localUrl, controller.signal);
  })();

  try {
    const buffer = await Promise.any([cdnAttempt, localAttempt]);
    controller.abort();
    return buffer;
  } catch (error) {
    controller.abort();
    console.warn(
      '[gesture] both CDN and local model downloads failed',
      error,
    );
    throw error;
  }
}

/**
 * WASM 优先从 unpkg（版本锁定）读取，超时/失败后回退本站 public/mediapipe/。
 * 本地开发同样优先本站文件。
 */
async function loadVisionFileset(
  localWasmBase: string,
  preferLocal: boolean,
) {
  const candidates = preferLocal
    ? [
        { url: localWasmBase, timeoutMs: 0 },
        { url: WASM_CDN_BASE, timeoutMs: WASM_CDN_TIMEOUT_MS },
      ]
    : [
        { url: WASM_CDN_BASE, timeoutMs: WASM_CDN_TIMEOUT_MS },
        { url: localWasmBase, timeoutMs: 0 },
      ];

  let lastError: unknown;
  for (const candidate of candidates) {
    try {
      return await withTimeout(
        FilesetResolver.forVisionTasks(candidate.url),
        candidate.timeoutMs,
        'MediaPipe WASM',
      );
    } catch (error) {
      lastError = error;
      console.warn(
        `[gesture] WASM unavailable from ${candidate.url}`,
        error,
      );
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('MediaPipe WASM failed to load');
}

function gestureStatus(info: GestureInfo): AiStatus {
  if (info.next === 'FORMED') {
    return { text: '识别到 ✊ 握拳 · 聚合成树', tone: 'ok' };
  }
  if (info.next === 'CHAOS') {
    return { text: '识别到 🖐 张开手掌 · 散成星河', tone: 'ok' };
  }
  return {
    text: `识别到 ${info.label} · 请握拳或张开手掌`,
    tone: 'info',
  };
}

function cameraErrorMessage(error: unknown): AiStatus {
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name?: string }).name)
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return { text: '摄像头未授权 · 可用鼠标/触屏操控', tone: 'warn' };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return { text: '未检测到摄像头 · 可用鼠标/触屏操控', tone: 'warn' };
  }
  return { text: '摄像头不可用 · 可用鼠标/触屏操控', tone: 'warn' };
}

/**
 * 手势识别控制器。
 *
 * 识别核心与原项目一致：
 * - Open_Palm  → CHAOS（散开成星河）
 * - Closed_Fist → FORMED（聚合成树）
 * - 手腕在画面中左右移动 → 相机方位角旋转（0.5 - x 映射速度）
 *
 * 相对原项目的必要改动：
 * - WASM 和模型都在本站自带一份；构建后优先用公共 CDN 加速，失败或超时
 *   时自动回退到本地副本，本地开发则直接使用本地副本；
 * - 摄像头/模型只初始化一次，开关 DEBUG 不会重新申请权限；
 * - 识别循环使用 video.currentTime 去重，组件卸载时释放摄像头；
 * - 没有摄像头或拒绝权限时安静降级，OrbitControls 继续负责旋转/缩放。
 */
export default function GestureController({
  debugMode,
  status,
  onGesture,
  onRotate,
  onStatus,
}: GestureControllerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const debugModeRef = useRef(debugMode);
  const callbacksRef = useRef({ onGesture, onRotate, onStatus });
  const [cameraState, setCameraState] = useState<CameraState>('connecting');

  useEffect(() => {
    debugModeRef.current = debugMode;
  }, [debugMode]);

  useEffect(() => {
    callbacksRef.current = { onGesture, onRotate, onStatus };
  }, [onGesture, onRotate, onStatus]);

  useEffect(() => {
    let disposed = false;
    let recognizer: GestureRecognizer | null = null;
    let stream: MediaStream | null = null;
    let animationFrame = 0;
    let lastVideoTime = -1;
    let wasDrawing = false;
    let lastReportKey = '';
    const stableGesture = { name: '', count: 0 };

    const report = (text: string, tone: StatusTone) => {
      if (disposed) return;
      const key = `${tone}:${text}`;
      if (key === lastReportKey) return;
      lastReportKey = key;
      callbacksRef.current.onStatus({ text, tone });
    };

    const stopCamera = () => {
      if (stream) {
        for (const track of stream.getTracks()) track.stop();
        stream = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    const handleResults = (
      results: GestureRecognizerResult,
      video: HTMLVideoElement,
      canvas: HTMLCanvasElement,
    ) => {
      const context = canvas.getContext('2d');
      const showDebug = debugModeRef.current;

      if (context) {
        if (
          canvas.width !== video.videoWidth ||
          canvas.height !== video.videoHeight
        ) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        if (showDebug) {
          context.clearRect(0, 0, canvas.width, canvas.height);
          const drawingUtils = new DrawingUtils(context);
          for (const landmarks of results.landmarks) {
            drawingUtils.drawConnectors(
              landmarks,
              GestureRecognizer.HAND_CONNECTIONS,
              { color: '#FFD166', lineWidth: 2.2 },
            );
            drawingUtils.drawLandmarks(landmarks, {
              color: '#FFF3D6',
              fillColor: '#FFB347',
              lineWidth: 1.2,
              radius: 3.4,
            });
          }
          wasDrawing = true;
        } else if (wasDrawing) {
          context.clearRect(0, 0, canvas.width, canvas.height);
          wasDrawing = false;
        }
      }

      const landmarks = results.landmarks[0];
      const wrist = landmarks?.[0];

      if (wrist) {
        // 手腕 x 偏离画面中心时持续旋转，居中即停。
        // 视频/DEBUG 预览是镜像显示，而 MediaPipe 读的是未镜像的原始帧：
        // 手向画面左侧移动时 wrist.x 变大，此时增大相机方位角，
        // 画面里的树就跟着向左转；向右移动则相反。
        const speed = (wrist.x - 0.5) * 0.15;
        callbacksRef.current.onRotate(Math.abs(speed) > 0.01 ? speed : 0);
      } else {
        callbacksRef.current.onRotate(0);
      }

      if (!landmarks) {
        stableGesture.name = '';
        stableGesture.count = 0;
        report('未检测到手 · 可继续用鼠标/触屏操控', 'info');
        return;
      }

      const topGesture = results.gestures[0]?.[0];
      const name = topGesture?.categoryName ?? '';
      const score = topGesture?.score ?? 0;
      const info = name ? GESTURES[name] : undefined;

      if (info && score > GESTURE_THRESHOLD) {
        if (stableGesture.name === name) {
          stableGesture.count += 1;
        } else {
          stableGesture.name = name;
          stableGesture.count = 1;
        }

        // 连续两帧识别到同一手势再切换，避免单帧误识别让树来回跳。
        if (stableGesture.count >= 2 && info.next) {
          callbacksRef.current.onGesture(info.next);
        }
        report(gestureStatus(info).text, gestureStatus(info).tone);
        return;
      }

      stableGesture.name = '';
      stableGesture.count = 0;

      if (!name || name === 'None' || score <= GESTURE_THRESHOLD) {
        report('识别中 · 请握拳或张开手掌', 'info');
      } else if (info) {
        report(`识别到 ${info.label} · 请握拳或张开手掌`, 'info');
      } else {
        report(`识别到手势 ${name} · 请握拳或张开手掌`, 'info');
      }
    };

    const predictWebcam = () => {
      if (disposed) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (recognizer && video && canvas && video.readyState >= 2) {
        if (video.videoWidth > 0 && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          try {
            const results = recognizer.recognizeForVideo(
              video,
              performance.now(),
            );
            handleResults(results, video, canvas);
          } catch (error) {
            console.warn('[gesture] recognition frame failed', error);
          }
        }
      }

      animationFrame = requestAnimationFrame(predictWebcam);
    };

    const setup = async () => {
      // 先申请摄像头，再加载约 18MB 的 WASM + 模型。这样拒绝权限或没有
      // 摄像头时不必白白下载模型，鼠标/触屏看照片完全不受影响。
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!disposed) setCameraState('blocked');
        report(
          '当前环境无法使用摄像头（需 HTTPS 或 localhost）· 可用鼠标/触屏操控',
          'warn',
        );
        return;
      }

      report('请允许使用摄像头…', 'info');

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
        });

        if (disposed) {
          stopCamera();
          return;
        }

        const video = videoRef.current;
        if (!video) {
          stopCamera();
          return;
        }

        video.srcObject = stream;
        await video.play();

        if (disposed) {
          stopCamera();
          return;
        }
        setCameraState('live');
      } catch (error) {
        console.warn('[gesture] camera unavailable', error);
        stopCamera();
        if (!disposed) setCameraState('blocked');
        const message = cameraErrorMessage(error);
        report(message.text, message.tone);
        return;
      }

      report('正在加载手势识别模型…', 'info');

      const pageBase = new URL(
        import.meta.env.BASE_URL || './',
        document.baseURI,
      );
      const localWasmBase = new URL('mediapipe/wasm', pageBase).href;
      const localModelUrl = new URL(
        'models/gesture_recognizer.task',
        pageBase,
      ).href;
      // 开发服务器直接用仓库内的本地资源；构建部署后优先尝试公共 CDN
      // 加速，任何一步失败都会自动回退到同一份本地资源。
      const preferLocal = import.meta.env.DEV;

      try {
        const [vision, modelBuffer] = await Promise.all([
          loadVisionFileset(localWasmBase, preferLocal),
          loadModelBuffer(localModelUrl, preferLocal),
        ]);

        if (disposed) return;

        const createRecognizer = (delegate: 'GPU' | 'CPU') =>
          GestureRecognizer.createFromOptions(vision, {
            baseOptions: {
              // 每次尝试传入独立副本，避免 GPU 尝试失败后缓冲区被占用。
              modelAssetBuffer: new Uint8Array(modelBuffer.slice(0)),
              delegate,
            },
            runningMode: 'VIDEO',
            numHands: 1,
          });

        try {
          recognizer = await createRecognizer('GPU');
        } catch (gpuError) {
          console.warn('[gesture] GPU delegate unavailable, using CPU', gpuError);
          recognizer = await createRecognizer('CPU');
        }
      } catch (error) {
        console.warn('[gesture] model failed to load', error);
        stopCamera();
        if (!disposed) setCameraState('blocked');
        report('手势识别模型加载失败 · 可用鼠标/触屏操控', 'warn');
        return;
      }

      if (disposed) {
        recognizer?.close();
        return;
      }

      report('手势识别就绪 · 举起一只手试试', 'ok');
      animationFrame = requestAnimationFrame(predictWebcam);
    };

    void setup();

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      stopCamera();
      callbacksRef.current.onRotate(0);
      if (recognizer) {
        try {
          recognizer.close();
        } catch (error) {
          console.warn('[gesture] recognizer close failed', error);
        }
        recognizer = null;
      }
    };
    // 只初始化一次；回调与 debug 状态都通过 ref 读取最新值。
  }, []);

  return (
    <aside
      className={`debug-panel${debugMode ? ' is-open' : ''}`}
      aria-hidden={!debugMode}
      aria-label="手势识别摄像头预览"
    >
      <header className="debug-panel__head">
        <span className="debug-panel__title">
          <span
            className={`debug-led${cameraState === 'live' ? ' is-live' : ''}`}
          />
          LIVE TRACKING
        </span>
        <span className="debug-panel__badge">本地识别 · 不上传</span>
      </header>

      <div className="debug-stage">
        <video
          ref={videoRef}
          className="debug-stage__video"
          playsInline
          muted
          autoPlay
        />
        <canvas ref={canvasRef} className="debug-stage__canvas" />

        {cameraState !== 'live' && (
          <div className="debug-stage__overlay">
            {cameraState === 'connecting' && (
              <span className="debug-stage__spinner" aria-hidden="true" />
            )}
            <span>{status.text}</span>
          </div>
        )}
      </div>

      <p className="debug-panel__foot">{status.text}</p>
    </aside>
  );
}
