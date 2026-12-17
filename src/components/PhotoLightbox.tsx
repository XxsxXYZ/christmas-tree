import { useEffect } from 'react';
import { photoCaption } from '../photos';
import type { Photo } from '../types';

/** 点击 3D 照片卡片/树顶封面后打开的大图预览，点击任意位置或按 Esc 关闭。 */
export default function PhotoLightbox({
  photo,
  onClose,
}: {
  photo: Photo;
  onClose: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="照片大图预览"
      onClick={onClose}
    >
      <button
        type="button"
        className="lightbox__close"
        aria-label="关闭大图"
        autoFocus
        onClick={onClose}
      >
        ×
      </button>

      <figure className="lightbox__frame">
        <img
          key={photo.url}
          className="lightbox__image"
          src={photo.url}
          alt={photoCaption(photo)}
          draggable={false}
          decoding="async"
        />
        <figcaption className="lightbox__caption">
          <span>
            {photoCaption(photo)} · {photo.file}
          </span>
          <span className="lightbox__hint">点击任意位置关闭</span>
        </figcaption>
      </figure>
    </div>
  );
}
