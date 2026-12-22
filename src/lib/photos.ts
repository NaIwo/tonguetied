// Photos from a phone are several megabytes, more than there is to see in them for reading. They
// are made smaller before they are sent, which also turns HEIC into JPEG and drops the place.

/** Enough for the small print on a page. */
const SIDE_MAX = 2400;
const SMALL = 1024 * 1024;

export async function shrinkPhoto(file: File): Promise<File> {
	const isPhoto = file.type.startsWith('image/') || /\.hei[cf]$/i.test(file.name);
	if (!isPhoto || file.type === 'image/gif') return file;
	try {
		const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
		const scale = Math.min(1, SIDE_MAX / Math.max(picture.width, picture.height));
		if (scale === 1 && file.size < SMALL && /jpeg|png|webp/.test(file.type)) return file;
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(picture.width * scale);
		canvas.height = Math.round(picture.height * scale);
		canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
		picture.close();
		const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
		return blob ? new File([blob], file.name, { type: blob.type }) : file;
	} catch {
		// This browser cannot open it. The server says what is wrong, if anything is.
		return file;
	}
}
