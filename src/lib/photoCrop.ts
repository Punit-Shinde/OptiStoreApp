import { manipulateAsync, SaveFormat, type Action } from 'expo-image-manipulator';

export interface Photo {
  uri: string;
  width: number;
  height: number;
  /** A logo, so see-through parts must not turn black */
  isLogo?: boolean;
}

export interface Placement {
  /** 1 fills the frame, larger zooms in */
  zoom: number;
  /** How far the photo is moved from the middle of the frame */
  x: number;
  y: number;
}

export const MAX_ZOOM = 4;
const MAX_SIDE = 1280;
const PROFILE_SIDE = 320;

const limit = (value: number, max: number) => Math.min(max, Math.max(-max, value));

/** Size of the photo on screen when it covers a square frame */
export function shownSize(photo: Photo, frame: number, zoom: number) {
  const scale = (frame / Math.min(photo.width, photo.height)) * zoom;
  return { scale, width: photo.width * scale, height: photo.height * scale };
}

/** Keeps the zoom in range and the frame fully covered by the photo */
export function keepCovered(photo: Photo, frame: number, { zoom, x, y }: Placement): Placement {
  const safeZoom = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const { width, height } = shownSize(photo, frame, safeZoom);
  return { zoom: safeZoom, x: limit(x, (width - frame) / 2), y: limit(y, (height - frame) / 2) };
}

/** The square of the photo, in its own pixels, that the frame shows */
export function cropSquare(photo: Photo, frame: number, placement: Placement) {
  const { zoom, x, y } = keepCovered(photo, frame, placement);
  const { scale, width, height } = shownSize(photo, frame, zoom);
  const side = Math.max(1, Math.min(Math.floor(frame / scale), photo.width, photo.height));
  const start = (shown: number, moved: number, full: number) =>
    Math.min(full - side, Math.max(0, Math.round(((shown - frame) / 2 - moved) / scale)));
  return { originX: start(width, x, photo.width), originY: start(height, y, photo.height), width: side, height: side };
}

const edit = async (uri: string, actions: Action[], isLogo = false): Promise<Photo> => {
  const {
    uri: edited,
    width,
    height,
  } = await manipulateAsync(uri, actions, { compress: 0.95, format: isLogo ? SaveFormat.PNG : SaveFormat.JPEG });
  return { uri: edited, width, height, isLogo };
};

/** Reads the photo the right way up, and makes very large ones smaller */
export async function openPhoto(uri: string, isLogo = false): Promise<Photo> {
  const photo = await edit(uri, [], isLogo);
  if (Math.max(photo.width, photo.height) <= MAX_SIDE) return photo;
  return edit(photo.uri, [{ resize: photo.width > photo.height ? { width: MAX_SIDE } : { height: MAX_SIDE } }], isLogo);
}

export const rotatePhoto = (photo: Photo): Promise<Photo> => edit(photo.uri, [{ rotate: 90 }], photo.isLogo);

/** A small square picture as text, so it is saved together with the account or store */
export async function cropProfilePhoto(photo: Photo, frame: number, placement: Placement): Promise<string> {
  const { base64 } = await manipulateAsync(
    photo.uri,
    [{ crop: cropSquare(photo, frame, placement) }, { resize: { width: PROFILE_SIDE, height: PROFILE_SIDE } }],
    { compress: 0.8, format: photo.isLogo ? SaveFormat.WEBP : SaveFormat.JPEG, base64: true },
  );
  if (!base64) throw new Error('The photo could not be saved.');
  return base64.startsWith('data:') ? base64 : `data:image/${photo.isLogo ? 'webp' : 'jpeg'};base64,${base64}`;
}
