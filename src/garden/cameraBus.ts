export type CamCommand = 'intro' | 'walk' | 'aerial' | 'finale' | 'entrance';

export interface CamPose {
  pos: [number, number, number];
  target: [number, number, number];
  /** Extra vertical lift at the middle of the move, for a cinematic arc. */
  arc: number;
  /** Seconds. */
  dur: number;
}

/** Camera destinations. `finale` is filled in once the garden layout is built. */
export const CAMERA_POSES: Record<CamCommand, CamPose> = {
  intro: { pos: [0, 4.2, 52], target: [0, 1.5, 0], arc: 0, dur: 7.5 },
  walk: { pos: [0, 4.2, 52], target: [0, 1.5, 0], arc: 1.5, dur: 4 },
  aerial: { pos: [0, 74, 30], target: [0, 0, 0], arc: 8, dur: 6 },
  finale: { pos: [0, 9, -30], target: [0, 8, -60], arc: 3, dur: 5 },
  entrance: { pos: [0, 10, 100], target: [0, 2, 0], arc: 4, dur: 4 },
};

const bus = new EventTarget();

export function sendCam(cmd: CamCommand): void {
  bus.dispatchEvent(new CustomEvent<CamCommand>('cam', { detail: cmd }));
}

export function subscribeCamera(fn: (cmd: CamCommand) => void): () => void {
  const handler = (e: Event) => fn((e as CustomEvent<CamCommand>).detail);
  bus.addEventListener('cam', handler);
  return () => bus.removeEventListener('cam', handler);
}
