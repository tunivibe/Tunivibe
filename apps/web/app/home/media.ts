import type { CameraPoint } from '~/utils/scene'

/**
 * The brand's own photos and film for the home page (features/home.md, "Data"). The files go
 * in `public/home/`, and only once the owner gives them: the preview's stand-ins are never
 * committed. A part without its media isn't shown, or uses its fallback.
 */

export interface Picture {
  /** Its address, for example `/home/street.jpg` */
  src: string
  width: number
  height: number
  alt: { fr: string; en: string }
}

export interface Clip {
  src: string
  /** The film's first image */
  poster: string
}

export interface HomeMedia {
  /** The first screen with a photo: the street, and the same person cut out in front of the disk */
  top?: { street: Picture; person: Picture }
  /** Homme and Femme, in place of the hoodies' photos */
  sides?: { men: Picture; women: Picture }
  film?: {
    /** 16:9, and 9:16 for screens taller than wide; MP4 (H.264), about 5 MB each */
    wide: Clip
    upright: Clip
    /** Adds the "Son" button */
    sound: boolean
    subtitle: { fr: string; en: string }
    speaker: { fr: string; en: string }
  }
  /** Customers' photos, with their agreement: shown from four, at most eight */
  street?: Picture[]
  /** One hoodie up close: its address on the store, a photo at least 2,200px tall, and where the camera goes */
  near?: {
    slug: string
    photo: Picture
    /** The whole hoodie; the preview's framing when left out */
    whole?: CameraPoint
    hood: CameraPoint
    fabric: CameraPoint
    texts: { hood: { fr: string; en: string }; fabric: { fr: string; en: string } }
  }
  story?: Picture
}

export const homeMedia: HomeMedia = {}
