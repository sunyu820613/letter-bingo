import { assetPath } from "../utils/assetPath";

export type Voice = 'female' | 'male';
export const LETTERS = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index));
export const audioManifest: Record<string, Record<Voice, string>> = Object.fromEntries(
  LETTERS.map((letter) => [letter, {
    female: assetPath(`/audio/letters/female/letter_${letter.toLowerCase()}_female.ogg`),
    male: assetPath(`/audio/letters/male/letter_${letter.toLowerCase()}_male.ogg`),
  }]),
);