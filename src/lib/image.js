/**
 * Réduit une photo avant envoi (≤ 1600 px, JPEG 85 %) : quelques centaines de Ko
 * au lieu de plusieurs Mo, tout en restant lisible pour la vérification.
 */
export async function compressImage(file, maxSize = 1600, quality = 0.85) {
  if (!file.type.startsWith('image/')) throw new Error('Choisissez une photo (JPEG ou PNG)');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('Impossible de lire cette photo, essayez-en une autre');
  return blob;
}
