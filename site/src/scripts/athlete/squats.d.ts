export type SquatSettings = Record<string, string>;
export interface SquatClip {
  id: string;
  motion: string;
  settings: SquatSettings;
}
export const squats: { clips: SquatClip[] };
export function squatTime(settings: SquatSettings, phase: number): number;
