/**
 * Moods: the light the PC is shown in. Each one is a small lighting plan (backdrop, lamps around the PC, two lamps
 * inside the case, light-strip colours) used by the live view (stage.ts) and by photo mode. No three.js in here.
 */
export type MoodId = "aurora" | "dusk" | "ember" | "studio";
type Lamp = readonly [color: number, power: number];

export interface Mood {
  id: MoodId;
  name: string;
  /** Backdrop from its brightest spot outwards, and where that spot is (0..1 across, 0..1 down). */
  wall: readonly [number, number, number, number];
  at: readonly [number, number];
  key: Lamp; fill: Lamp; rim: Lamp; rim2: Lamp;
  /** Inside the case: up by the front, and low at the back. */
  lamp: Lamp; glow: Lamp;
  /** The light strips run between these two. */
  leds: readonly [number, number];
  floor: number;
  env: number;
}

export const MOODS: readonly Mood[] = [
  { id: "dusk", name: "Dusk", wall: [0xe28a5a, 0x8a4560, 0x2a1d3d, 0x0d0b18], at: [0.6, 0.4], key: [0xffe0c2, 1.9], fill: [0x6f8cff, 0.5], rim: [0xffa66b, 3], rim2: [0xff7f6b, 2.4], lamp: [0x2fc4ff, 140], glow: [0x6a4dff, 100], leds: [0xff9a5a, 0xff5f9a], floor: 0x100b16, env: 0.15 },
  { id: "aurora", name: "Aurora", wall: [0x2c7f8c, 0x1f4a70, 0x161c3c, 0x080a17], at: [0.62, 0.36], key: [0xf3f0ff, 1.8], fill: [0x5b7cff, 0.5], rim: [0x5ff0dc, 2.8], rim2: [0x9a7bff, 3], lamp: [0x8a4dff, 150], glow: [0x18d8c8, 110], leds: [0x2ff0d0, 0x8a5bff], floor: 0x080b15, env: 0.15 },
  { id: "ember", name: "Ember", wall: [0x54505e, 0x2d2b38, 0x15151e, 0x09090d], at: [0.6, 0.38], key: [0xe8edff, 1.6], fill: [0x89a8ff, 0.35], rim: [0xc8d8ff, 2.4], rim2: [0xffc890, 2], lamp: [0xff8a2e, 160], glow: [0xff3f55, 90], leds: [0xffb060, 0xff5a3c], floor: 0x0b0a0d, env: 0.14 },
  { id: "studio", name: "Studio", wall: [0x3d434f, 0x2d323c, 0x181b22, 0x0b0d11], at: [0.7, 0.33], key: [0xfff3e6, 2.7], fill: [0xdbe6ff, 0.55], rim: [0xe4eeff, 1.3], rim2: [0xffffff, 1], lamp: [0xfff1e0, 85], glow: [0xfff1e0, 0], leds: [0x8a949f, 0x8a949f], floor: 0x12151b, env: 0.26 },
];
export const DEFAULT_MOOD: MoodId = "dusk";
export const moodOf = (id: string | null | undefined): Mood => MOODS.find((m) => m.id === id) ?? MOODS.find((m) => m.id === DEFAULT_MOOD)!;
