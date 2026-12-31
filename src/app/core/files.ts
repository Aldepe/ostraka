import type { Ready } from './api';

const LONGEST = 2048;
const THUMB = 640;
/** The limit of the free plan of the store. */
export const HEAVIEST = 50 * 1024 * 1024;
/** People do not stop recording at the exact second. */
const GRACE = 5;
/** What each thing of a video is waited for. */
const PATIENCE = 3_000;
/** The side of the small copy that says whether there is something painted. */
const SAMPLE = 12;

export type Trouble = 'too_heavy' | 'too_long' | 'unreadable';

export class BadFile extends Error {
  constructor(readonly trouble: Trouble) {
    super(trouble);
  }
}

/** Reduces a picture. Drawing it again also takes away where it was taken. */
export async function readPhoto(file: Blob): Promise<Ready> {
  const address = URL.createObjectURL(file);
  try {
    // As the image of a page: every iPhone opens those, and leaves upright what was taken upright.
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new BadFile('unreadable'));
      image.src = address;
    });
    const [full, thumb] = await Promise.all([
      shrink(image, image.naturalWidth, image.naturalHeight, LONGEST, 0.82),
      shrink(image, image.naturalWidth, image.naturalHeight, THUMB, 0.74),
    ]);
    return { id: crypto.randomUUID(), media: 'photo', ext: 'jpg', file: full, thumb };
  } finally {
    URL.revokeObjectURL(address);
  }
}

/**
 * Checks a video and takes a picture of it. The video itself is not touched: every phone here can play it. A
 * phone that saves battery may not paint it: then its picture is black, and the video goes anyway.
 */
export async function readVideo(file: File, longest: number | null): Promise<Ready> {
  if (file.size > HEAVIEST) throw new BadFile('too_heavy');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  // An iPhone only paints the videos that are in the page, even if nobody can see them.
  video.style.cssText = 'position: fixed; top: 0; width: 2px; height: 2px; opacity: 0';
  document.body.append(video);
  const address = URL.createObjectURL(file);
  try {
    await soon(
      new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new BadFile('unreadable'));
        video.src = address;
        video.load();
      }),
    );
    const seconds = Number.isFinite(video.duration) ? video.duration : 0;
    if (longest && seconds > longest + GRACE) throw new BadFile('too_long');
    await soon(
      new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        video.currentTime = Math.min(1, seconds / 2);
      }),
    );
    // Some paint nothing until it plays, and the ones that save battery do not let it play.
    void video.play().catch(() => undefined);
    await untilPainted(video);
    video.pause();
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
    video.remove();
    URL.revokeObjectURL(address);
  }
}

const soon = (what: Promise<void>) =>
  Promise.race([what, new Promise<void>((resolve) => setTimeout(resolve, PATIENCE))]);

/** A frame may take longer than what the phone says, and until it comes everything is black. */
async function untilPainted(video: HTMLVideoElement): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SAMPLE;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  for (let waited = 0; g && waited < PATIENCE; waited += 50) {
    g.drawImage(video, 0, 0, SAMPLE, SAMPLE);
    const { data } = g.getImageData(0, 0, SAMPLE, SAMPLE);
    if (data.some((part, i) => i % 4 < 3 && part > 0)) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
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
