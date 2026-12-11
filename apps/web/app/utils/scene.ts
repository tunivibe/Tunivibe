/**
 * The arithmetic of the home page's motion, from the preview's own code
 * (docs/plans/2026-12-11-home-preview.html). Pure functions: the components apply them.
 */

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

/** Eases in and out: t² (3 − 2t). */
export const smooth = (t: number) => t * t * (3 - 2 * t)

export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** How far a pinned section has gone, from 0 when its top reaches the top of the screen to 1 when its stage leaves. */
export const pinnedProgress = (top: number, height: number, stage: number) => clamp(-top / (height - stage))

/**
 * Moves a value toward its target a little behind, like a camera on a rail. The pace is in
 * real time, so it feels the same on a 60 and a 120 Hz screen.
 */
export function follow(value: number, target: number, rate: number, stepMs: number): number {
  const next = value + (target - value) * (1 - Math.exp((-rate * stepMs) / 1000))
  return Math.abs(target - next) < 0.0004 ? target : next
}

/** Where the camera looks on a photo (x and y from 0 to 1) and how close it is. */
export interface CameraPoint {
  x: number
  y: number
  zoom: number
}

/** The camera along its path, t from 0 to 1. It holds still near each point, and zooms on a log scale. */
export function cameraAt(path: CameraPoint[], t: number): CameraPoint {
  const along = clamp(t) * (path.length - 1)
  const index = Math.min(path.length - 2, Math.floor(along))
  const from = path[index]!
  const to = path[index + 1]!
  const k = smooth(clamp((along - index - 0.12) / 0.76))
  if (k === 0) return from
  if (k === 1) return to
  return { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), zoom: Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom), k)) }
}
