import type { Area } from "react-easy-crop";

const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.setAttribute("crossOrigin", "anonymous");
    image.src = url;
  });

export async function getCroppedImg(
  imageSrc: string,
  area?: Area
): Promise<{ blob: Blob; url: string; file: File }> {
  const image = await createImage(imageSrc);
  const pixelCrop = area ?? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("No 2d canvas context");
  }

  // Preserve the exact aspect ratio of the user's cropped selection!
  // Cap max dimension at 2400px for crisp high-res output without distortion
  const maxDim = 2400;
  const currentMax = Math.max(pixelCrop.width, pixelCrop.height);
  const scale = currentMax > maxDim ? maxDim / currentMax : 1;

  const targetWidth = Math.max(1, Math.round(pixelCrop.width * scale));
  const targetHeight = Math.max(1, Math.round(pixelCrop.height * scale));

  canvas.width = targetWidth;
  canvas.height = targetHeight;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    targetWidth,
    targetHeight
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Canvas blob generation failed"));
          return;
        }
        // Browsers without WebP encoding return PNG. The server converts that fallback.
        const ext = blob.type === "image/webp" ? "webp" : "png";
        const file = new File([blob], `cropped_${Date.now()}.${ext}`, {
          type: blob.type,
        });
        const url = URL.createObjectURL(blob);
        resolve({ blob, url, file });
      },
      "image/webp",
      0.84
    );
  });
}

export async function preparePhoto(file: File): Promise<File> {
  if (!["image/jpeg", "image/png"].includes(file.type)) return file;
  const source = URL.createObjectURL(file);
  try {
    const result = await getCroppedImg(source);
    URL.revokeObjectURL(result.url);
    return result.file.type === "image/webp" && result.file.size < file.size ? result.file : file;
  } catch {
    // Let the server decode images unsupported by this browser.
    return file;
  } finally {
    URL.revokeObjectURL(source);
  }
}
