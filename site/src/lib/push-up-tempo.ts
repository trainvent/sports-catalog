import { STANDARD_TEMPO } from '../../../lib/model/planning-time.ts';

export type PushUpTempo = typeof STANDARD_TEMPO;

// The pinned clip starts in a high plank and reaches its lowest pose at frame 23 of 46.
const BOTTOM = 0.5;

export function pushUpTempo(concentric: number, eccentric: number): PushUpTempo {
  const seconds = (value: number, fallback: number) => Number.isFinite(value) && value > 0 ? value : fallback;
  return {
    concentric: seconds(concentric, STANDARD_TEMPO.concentric),
    eccentric: seconds(eccentric, STANDARD_TEMPO.eccentric),
  };
}

export function advancePushUp(position: number, deltaSeconds: number, { eccentric, concentric }: PushUpTempo) {
  // Keep the pose as the playback cursor so tempo changes never reposition the body.
  const elapsed = position < BOTTOM
    ? position / BOTTOM * eccentric
    : eccentric + (position - BOTTOM) / (1 - BOTTOM) * concentric;
  const next = (elapsed + deltaSeconds) % (eccentric + concentric);
  return next < eccentric
    ? next / eccentric * BOTTOM
    : BOTTOM + (next - eccentric) / concentric * (1 - BOTTOM);
}
