export const MAX_PHOTO_UPLOAD_BYTES = 100 * 1024;
export const MAX_PHOTO_UPLOAD_LABEL = "100KB";

export function assertPhotoUploadSize(file: File) {
  if (file.size > MAX_PHOTO_UPLOAD_BYTES) {
    throw new Error(`Photo size must be ${MAX_PHOTO_UPLOAD_LABEL} or less.`);
  }
}

export function getDataUrlByteSize(dataUrl: string) {
  const base64 = dataUrl.split(",")[1] || "";
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

export async function uploadToCloudinary(file: File): Promise<string> {
  assertPhotoUploadSize(file);

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'ddugq9q1y';
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || 'unsigned_preset';
  
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    await res.json().catch(() => ({}));
    throw new Error('Photo upload failed');
  }

  const result = await res.json();
  return optimizeCloudinaryImageUrl(result.secure_url);
}

export function optimizeCloudinaryImageUrl(url: string, width = 1600): string {
  if (!url.includes('/image/upload/') || url.includes('/f_auto,')) {
    return url;
  }

  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);
}
