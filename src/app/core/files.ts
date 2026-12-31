import type { Ready } from './api';

const LONGEST = 2048;
const THUMB = 640;
/** The limit of the free plan of the store. */
export const HEAVIEST = 50 * 1024 * 1024;
/** People do not stop recording at the exact second. */
const GRACE = 5;

export type Trouble = 'too_heavy' | 'too_long' | 'unreadable';

export class BadFile extends Error {
  constructor(readonly trouble: Trouble) {
    super(trouble);
  }
}

/** Reduces a picture. Drawing it again also takes away where it was taken. */
export async function readPhoto(file: Blob): Promise<Ready> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new BadFile('unreadable');
  }
  const [full, thumb] = await Promise.all([
    shrink(image, image.width, image.height, LONGEST, 0.82),
    shrink(image, image.width, image.height, THUMB, 0.74),
  ]);
  image.close();
  return { id: crypto.randomUUID(), media: 'photo', ext: 'jpg', file: full, thumb };
}

/** Checks a video and takes a picture of it. The video itself is not touched: every phone here can play it. */
export async function readVideo(file: File, longest: number | null): Promise<Ready> {
  if (file.size > HEAVIEST) throw new BadFile('too_heavy');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const address = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new BadFile('unreadable'));
      video.src = address;
      video.load();
    });
    const seconds = Number.isFinite(video.duration) ? video.duration : 0;
    if (longest && seconds > longest + GRACE) throw new BadFile('too_long');
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = Math.min(1, seconds / 2);
    });
    const thumb = await shrink(video, video.videoWidth, video.videoHeight, THUMB, 0.74);
    const ext = /quicktime|\.mov$/i.test(`${file.type} ${file.name}`) ? 'mov' : 'mp4';
    return {
      id: crypto.randomUUID(),
      media: 'video',
      ext,
      file,
      thumb,
      seconds: Math.round(seconds),
    };
  } finally {
    URL.revokeObjectURL(address);
  }
}

async function shrink(
  source: CanvasImageSource,
  width: number,
  height: number,
  longest: number,
  quality: number,
): Promise<Blob> {
  const k = Math.min(1, longest / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );
  if (!blob) throw new BadFile('unreadable');
  return blob;
}
