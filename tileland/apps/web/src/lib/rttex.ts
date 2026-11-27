const RTPACK_HEADER_SIZE = 32;
const RTTXTR_HEADER_SIZE = 124;
const RTPACK_MAGIC = 'RTPACK';
const RTTXTR_MAGIC = 'RTTXTR';

export interface RttexImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

function readAscii(buffer: ArrayBuffer, offset: number, length: number): string {
  return String.fromCharCode(...new Uint8Array(buffer, offset, length));
}

async function inflateZlib(data: Uint8Array): Promise<ArrayBuffer> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Response(stream).arrayBuffer();
}

export async function decodeRttex(buffer: ArrayBuffer): Promise<RttexImage> {
  if (buffer.byteLength < RTPACK_HEADER_SIZE) {
    throw new Error('Invalid rttex: buffer too small');
  }
  if (readAscii(buffer, 0, 6) !== RTPACK_MAGIC) {
    throw new Error('Invalid rttex: missing RTPACK header');
  }
  const payload = new Uint8Array(buffer, RTPACK_HEADER_SIZE);
  const decompressed = await inflateZlib(payload);
  if (decompressed.byteLength < RTTXTR_HEADER_SIZE) {
    throw new Error('Invalid rttex: decompressed payload too small');
  }
  if (readAscii(decompressed, 0, 6) !== RTTXTR_MAGIC) {
    throw new Error('Invalid rttex: missing RTTXTR header');
  }
  const header = new DataView(decompressed);
  const height = header.getUint32(8, true);
  const width = header.getUint32(12, true);
  const pixelBytes = width * height * 4;
  const expectedSize = RTTXTR_HEADER_SIZE + pixelBytes;
  if (decompressed.byteLength < expectedSize) {
    throw new Error('Invalid rttex: pixel data truncated');
  }
  const pixels = new Uint8ClampedArray(decompressed, RTTXTR_HEADER_SIZE, pixelBytes);
  const data = new Uint8ClampedArray(pixelBytes);
  const rowBytes = width * 4;
  for (let row = 0; row < height; row++) {
    const sourceOffset = (height - row - 1) * rowBytes;
    data.set(pixels.subarray(sourceOffset, sourceOffset + rowBytes), row * rowBytes);
  }
  return { width, height, data };
}

export async function rttexToImageBitmap(buffer: ArrayBuffer): Promise<ImageBitmap> {
  const image = await decodeRttex(buffer);
  const imageData = new ImageData(new Uint8ClampedArray(image.data), image.width, image.height);
  return createImageBitmap(imageData);
}

export async function rttexToObjectUrl(buffer: ArrayBuffer, trim = false): Promise<string> {
  const bitmap = await rttexToImageBitmap(buffer);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('Failed to create canvas context');
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  if (trim) {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    let left = canvas.width;
    let top = canvas.height;
    let right = 0;
    let bottom = 0;
    for (let row = 0; row < pixels.height; row++) {
      for (let column = 0; column < pixels.width; column++) {
        if ((pixels.data[(row * pixels.width + column) * 4 + 3] ?? 0) === 0) continue;
        left = Math.min(left, column);
        top = Math.min(top, row);
        right = Math.max(right, column + 1);
        bottom = Math.max(bottom, row + 1);
      }
    }
    if (right > left && bottom > top) {
      canvas.width = right - left;
      canvas.height = bottom - top;
      context.putImageData(pixels, -left, -top);
    }
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => {
      if (result) resolve(result);
      else reject(new Error('Failed to encode rttex canvas'));
    }, 'image/png');
  });
  return URL.createObjectURL(blob);
}

const objectUrlCache = new Map<string, Promise<string>>();

export function loadRttexObjectUrl(url: string, trim = false): Promise<string> {
  const cacheKey = `${url}:${trim}`;
  const cached = objectUrlCache.get(cacheKey);
  if (cached) return cached;
  const promise = fetch(url)
    .then(response => {
      if (!response.ok) throw new Error(`Failed to load rttex: ${response.status} ${url}`);
      return response.arrayBuffer();
    })
    .then(buffer => rttexToObjectUrl(buffer, trim))
    .catch(error => {
      objectUrlCache.delete(cacheKey);
      throw error;
    });
  objectUrlCache.set(cacheKey, promise);
  return promise;
}

const imageBitmapCache = new Map<string, Promise<ImageBitmap>>();

export function loadRttexImageBitmap(url: string): Promise<ImageBitmap> {
  const cached = imageBitmapCache.get(url);
  if (cached) return cached;
  const promise = fetch(url)
    .then(response => {
      if (!response.ok) throw new Error(`Failed to load rttex: ${response.status} ${url}`);
      return response.arrayBuffer();
    })
    .then(buffer => rttexToImageBitmap(buffer))
    .catch(error => {
      imageBitmapCache.delete(url);
      throw error;
    });
  imageBitmapCache.set(url, promise);
  return promise;
}
