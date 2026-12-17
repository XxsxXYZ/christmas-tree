import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import GestureController from './components/GestureController';
import PhotoLightbox from './components/PhotoLightbox';
import { CONFIG, DPR_RANGE } from './config';
import {
  BLESSING_TEXT,
  HINT_GESTURES,
  HINT_MOUSE,
  HINT_TOUCH,
  SITE_EYEBROW,
  SITE_TITLE,
  STATS_LABEL,
  STATS_UNIT,
} from './content';
import { bodyPhotos, coverPhoto, photoWarnings } from './photos';
import { Experience } from './scene/Experience';
import type { AiStatus, Photo, SceneState } from './types';
import './App.css';

const INITIAL_STATUS: AiStatus = {
  text: '正在准备手势识别…',
  tone: 'info',
};

const FOLIAGE_LABEL = `${Math.round(CONFIG.counts.foliage / 1000)}K`;

export default function App() {
  const [sceneState, setSceneState] = useState<SceneState>('FORMED');
  const [debugMode, setDebugMode] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatus>(INITIAL_STATUS);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const rotationTargetRef = useRef(0);

  const handleGesture = useCallback((next: SceneState) => {
    setSceneState(next);
  }, []);

  const handleRotate = useCallback((speed: number) => {
    rotationTargetRef.current = speed;
  }, []);

  const handleStatus = useCallback((status: AiStatus) => {
    setAiStatus(status);
  }, []);

  const handleSelectPhoto = useCallback((photo: Photo) => {
    setSelectedPhoto(photo);
  }, []);

  const handleClosePhoto = useCallback(() => {
    setSelectedPhoto(null);
  }, []);

  const toggleScene = useCallback(() => {
    setSceneState((current) => (current === 'FORMED' ? 'CHAOS' : 'FORMED'));
  }, []);

  useEffect(() => {
    document.title = `${SITE_TITLE} · Photo Tree`;
  }, []);

  useEffect(() => {
    if (photoWarnings.length > 0) {
      console.warn(`[photos]\n${photoWarnings.join('\n')}`);
    }
  }, []);

  const isFormed = sceneState === 'FORMED';
  const showPhotoNotice = photoWarnings.length > 0 && !noticeDismissed;
  const noticeText = photoWarnings[0] ?? '';

  return (
    <main className="tree-app">
      <div className="scene-layer">
        <Canvas
          dpr={DPR_RANGE}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
        >
          <Experience
            sceneState={sceneState}
            rotationTargetRef={rotationTargetRef}
            cover={coverPhoto}
            bodyPhotos={bodyPhotos}
            onSelect={handleSelectPhoto}
          />
        </Canvas>
      </div>

      <div className="ui-shade" aria-hidden="true" />

      <div className="ui-layer">
        <header className="hero">
          <p className="hero__eyebrow">{SITE_EYEBROW}</p>
          <h1 className="hero__title">{SITE_TITLE}</h1>
          <p className="hero__blessing">{BLESSING_TEXT}</p>
        </header>

        <div
          className={`status-chip status-chip--${aiStatus.tone}`}
          role="status"
          aria-live="polite"
        >
          <span className="status-chip__dot" aria-hidden="true" />
          <span className="status-chip__text">{aiStatus.text}</span>
        </div>

        {showPhotoNotice && (
          <div className="photo-notice" role="status">
            <span className="photo-notice__icon" aria-hidden="true">
              ✦
            </span>
            <span className="photo-notice__text">
              {noticeText}
              {photoWarnings.length > 1
                ? `（另有 ${photoWarnings.length - 1} 条提示，详见构建日志）`
                : ''}
            </span>
            <button
              type="button"
              className="photo-notice__close"
              aria-label="关闭照片提示"
              onClick={() => setNoticeDismissed(true)}
            >
              ×
            </button>
          </div>
        )}

        <aside className="memories" aria-label="照片统计">
          <p className="memories__label">{STATS_LABEL}</p>
          <p className="memories__value">
            {bodyPhotos.length}
            <span>{STATS_UNIT}</span>
          </p>
          <p className="memories__meta">
            {FOLIAGE_LABEL} 粒金色星光 · 点击照片可放大
          </p>
        </aside>

        <div className="hint" aria-label="操作提示">
          <span className="hint__gestures">{HINT_GESTURES}</span>
          <span className="hint__pointer hint__pointer--mouse">
            {HINT_MOUSE}
          </span>
          <span className="hint__pointer hint__pointer--touch">
            {HINT_TOUCH}
          </span>
        </div>

        <div className="dock">
          <button
            type="button"
            className="action-button"
            onClick={toggleScene}
            aria-label={isFormed ? '把圣诞树散开成星河' : '把星河聚合成圣诞树'}
          >
            <span className="action-button__icon" aria-hidden="true">
              {isFormed ? '🖐' : '✊'}
            </span>
            <span className="action-button__text">
              <span className="action-button__zh">
                {isFormed ? '散成星河' : '聚合成树'}
              </span>
              <span className="action-button__en">
                {isFormed ? 'OPEN PALM' : 'CLOSED FIST'}
              </span>
            </span>
          </button>

          <button
            type="button"
            className={`debug-button${debugMode ? ' is-active' : ''}`}
            onClick={() => setDebugMode((current) => !current)}
            aria-pressed={debugMode}
            aria-label="切换摄像头识别预览"
          >
            <span className="debug-button__led" aria-hidden="true" />
            DEBUG
          </button>
        </div>
      </div>

      <GestureController
        debugMode={debugMode}
        status={aiStatus}
        onGesture={handleGesture}
        onRotate={handleRotate}
        onStatus={handleStatus}
      />

      {selectedPhoto && (
        <PhotoLightbox photo={selectedPhoto} onClose={handleClosePhoto} />
      )}
    </main>
  );
}
