export const MAX_PRODUCT_IMAGE_SIZE = 10 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 20;

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);

export interface SelectedProductImage {
  file: File;
  previewUrl: string;
  uploadedUrl?: string;
}

export function validateProductImageFiles(files: readonly File[], existingImageCount: number) {
  const accepted: File[] = [];
  const errors: string[] = [];
  let totalImages = Math.max(0, existingImageCount);

  for (const file of files) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      errors.push(`${file.name}: unsupported file type. Choose a JPEG, PNG, WebP, AVIF, or GIF image.`);
      continue;
    }
    if (file.size > MAX_PRODUCT_IMAGE_SIZE) {
      errors.push(`${file.name}: files must be 10 MB or smaller.`);
      continue;
    }
    if (totalImages >= MAX_PRODUCT_IMAGES) {
      errors.push(`${file.name}: you can add up to ${MAX_PRODUCT_IMAGES} images per product.`);
      continue;
    }

    accepted.push(file);
    totalImages += 1;
  }

  return { accepted, errors };
}

export function validateAdvertisementImageFiles(files: readonly File[]) {
  if (files.length === 0) return { accepted: [] as File[], errors: [] as string[] };
  const result = validateProductImageFiles(files.slice(0, 1), 0);
  if (files.length > 1) result.errors.push('Choose one image for this advertisement.');
  return result;
}

export async function saveProductWithImages<T extends { images: string[] }>(
  product: T,
  selectedImages: SelectedProductImage[],
  uploadImages: (files: File[]) => Promise<string[]>,
  saveProduct: (product: T) => Promise<boolean>,
  onUploaded: (images: SelectedProductImage[]) => void,
) {
  const filesToUpload = selectedImages.filter((image) => !image.uploadedUrl);
  let readyImages = selectedImages;

  if (filesToUpload.length > 0) {
    const uploadedUrls = await uploadImages(filesToUpload.map((image) => image.file));
    if (uploadedUrls.length !== filesToUpload.length) {
      throw new Error('The image upload did not return a URL for every selected file.');
    }

    let uploadedIndex = 0;
    readyImages = selectedImages.map((image) => image.uploadedUrl
      ? image
      : { ...image, uploadedUrl: uploadedUrls[uploadedIndex++] });
  }

  onUploaded(readyImages);
  const images = [...product.images];
  for (const image of readyImages) {
    if (!image.uploadedUrl) throw new Error('An uploaded image is missing its URL.');
    images.push(image.uploadedUrl);
  }

  const success = await saveProduct({ ...product, images });
  return { success, selectedImages: readyImages };
}

export async function saveAdvertisementWithImage<T extends { imageUrl: string }>(
  advertisement: T,
  selectedImage: SelectedProductImage | null,
  uploadImages: (files: File[]) => Promise<string[]>,
  saveAdvertisement: (advertisement: T) => Promise<void>,
  onUploaded: (image: SelectedProductImage) => void,
) {
  let readyImage = selectedImage;
  if (readyImage && !readyImage.uploadedUrl) {
    const [uploadedUrl] = await uploadImages([readyImage.file]);
    if (!uploadedUrl) throw new Error('The image upload did not return a URL.');
    readyImage = { ...readyImage, uploadedUrl };
    onUploaded(readyImage);
  }

  await saveAdvertisement({
    ...advertisement,
    imageUrl: readyImage?.uploadedUrl || advertisement.imageUrl,
  });
  return readyImage;
}
