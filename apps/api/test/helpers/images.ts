import sharp, { type Sharp } from 'sharp';

interface ImageOptions {
  width?: number;
  height?: number;
}

function plain({ width = 1200, height = 1600 }: ImageOptions): Sharp {
  return sharp({ create: { width, height, channels: 3, background: '#722F37' } });
}

/** A JPEG like a phone makes: possibly stored sideways (orientation 6), with the place it was taken. */
export function jpeg(options: ImageOptions & { orientation?: number; withGps?: boolean; cmyk?: boolean } = {}): Promise<Buffer> {
  let image = plain(options);
  if (options.cmyk) image = image.toColourspace('cmyk');
  if (options.withGps) image = image.withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '36/1 52/1 0/1' } });
  if (options.orientation) image = image.withMetadata({ orientation: options.orientation });
  return image.jpeg().toBuffer();
}

export const png = (options: ImageOptions = {}): Promise<Buffer> => plain(options).png().toBuffer();
export const webp = (options: ImageOptions = {}): Promise<Buffer> => plain(options).webp().toBuffer();
export const gif = (options: ImageOptions = {}): Promise<Buffer> => plain(options).gif().toBuffer();

/** A JPEG with a harmless mistake in its header, as some phones make: every program opens it. */
export async function quirkyJpeg(): Promise<Buffer> {
  const image = await jpeg();
  const scan = image.indexOf(Buffer.from([0xff, 0xda]));
  const header = image.readUInt16BE(scan + 2);
  // "Se", the end of the spectral selection, should be 63 in an ordinary JPEG
  image[scan + 2 + header - 2] = 0;
  return image;
}

/** A JPEG whose second half never arrived. */
export async function brokenJpeg(): Promise<Buffer> {
  const noise = sharp({ create: { width: 1200, height: 1600, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 60 } } });
  const whole = await noise.jpeg().toBuffer();
  return whole.subarray(0, Math.floor(whole.length / 2));
}
