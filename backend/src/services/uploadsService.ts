import { v7 as uuidv7 } from "uuid";
import { NotFoundError, UnsupportedMediaTypeError } from "@/errors";
import { storage } from "@/lib/storage";
import { IMAGE_TYPES, type ImageExtension, UPLOADS_PATH, uploadKeyPattern } from "@/models/uploads";

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte);

const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

/** Detects the image format from its magic bytes; the client's declared type is not trusted. */
export const detectImageType = (bytes: Uint8Array): ImageExtension | null => {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, ascii("GIF87a")) || startsWith(bytes, ascii("GIF89a"))) return "gif";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "webp";
  if (startsWith(bytes, ascii("ftyp"), 4) && (startsWith(bytes, ascii("avif"), 8) || startsWith(bytes, ascii("avis"), 8))) {
    return "avif";
  }
  return null;
};

export const uploadsService = {
  /** Stores an image under a new, never-reused key and returns its public path. */
  async upload(file: File) {
    const body = await file.arrayBuffer();
    const extension = detectImageType(new Uint8Array(body, 0, Math.min(16, body.byteLength)));
    if (!extension) throw new UnsupportedMediaTypeError("Only JPEG, PNG, GIF, WebP and AVIF images are accepted");

    const key = `images/${uuidv7()}.${extension}`;
    const contentType = IMAGE_TYPES[extension];
    await storage.put(key, body, contentType);
    return { key, url: UPLOADS_PATH + key, contentType, size: body.byteLength };
  },

  async get(key: string) {
    if (!uploadKeyPattern.test(key)) throw new NotFoundError("File not found");
    const object = await storage.get(key);
    if (!object) throw new NotFoundError("File not found");
    return object;
  },
};
