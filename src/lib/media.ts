import { ImageFormat } from "appwrite";
import { appwriteConfig, storage } from "./appwrite/config";

/**
 * IMAGE HELPERS
 *
 * Appwrite image transformations (getFilePreview) are NOT available on the Free
 * plan and are billed per "origin image" on Pro, so they are opt-in:
 *
 *   VITE_IMAGE_TRANSFORMS=on   -> feed images are served as resized WebP
 *   (unset / anything else)    -> original file URL is used (current behaviour)
 *
 * Independent of that switch, new uploads are compressed in the browser
 * (compressImageForUpload) which works on every plan and shrinks everything
 * served from now on.
 */
export const TRANSFORMS_ENABLED =
  String(import.meta.env.VITE_IMAGE_TRANSFORMS ?? "").toLowerCase() === "on";

/** Widths used across the app. Keep the list short so the CDN cache stays hot. */
export const IMAGE_WIDTHS = {
  avatar: 96,
  thumb: 360,
  feed: 720,
  full: 1080,
} as const;

type ImageSource = {
  imageUrl?: string | null;
  imageId?: string | null;
};

/** Returns a URL sized for `width` css pixels (it serves 2x for sharp phone screens). */
export function getResponsiveImageSrc(source: ImageSource, width: number): string {
  if (!TRANSFORMS_ENABLED || !source.imageId) return source.imageUrl ?? "";

  return storage.getFilePreview(
    appwriteConfig.storageId,
    source.imageId,
    Math.round(width),
    undefined,
    undefined,
    80,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    ImageFormat.Webp
  );
}

/** srcset string for <img srcSet=...>. Returns undefined when transforms are off. */
export function getResponsiveSrcSet(
  source: ImageSource,
  widths: number[] = [IMAGE_WIDTHS.thumb, IMAGE_WIDTHS.feed, IMAGE_WIDTHS.full]
): string | undefined {
  if (!TRANSFORMS_ENABLED || !source.imageId) return undefined;
  return widths.map((w) => `${getResponsiveImageSrc(source, w)} ${w}w`).join(", ");
}

/** Kept for backwards compatibility with the previous (unused) helper. */
export function getImageUrl(imageId: string) {
  return getResponsiveImageSrc({ imageId }, IMAGE_WIDTHS.full);
}

/* ------------------------------------------------------------------ */
/* Upload compression (browser canvas, no extra dependency)            */
/* ------------------------------------------------------------------ */

const MAX_UPLOAD_EDGE = 1600;
const SKIP_BELOW_BYTES = 250 * 1024;

/**
 * Downscales big photos and re-encodes them as WebP before they reach Appwrite
 * Storage. GIFs / animated formats and already-small files are returned untouched.
 * Never throws: on any failure the original file is uploaded.
 */
export async function compressImageForUpload(file: File): Promise<File> {
  try {
    if (!file.type.startsWith("image/")) return file;
    if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
    if (file.size <= SKIP_BELOW_BYTES) return file;

    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_UPLOAD_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82)
    );

    // Only use the result if it is actually smaller.
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], name, { type: "image/webp", lastModified: Date.now() });
  } catch {
    return file;
  }
}
