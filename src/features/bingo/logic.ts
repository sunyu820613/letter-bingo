export type LetterMode = 'upper' | 'lower' | 'mixed';
export const makePool = (mode: LetterMode): string[] => {
  const upper = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index));
  if (mode === 'upper') return upper;
  if (mode === 'lower') return upper.map((letter) => letter.toLowerCase());
  return [...upper, ...upper.map((letter) => letter.toLowerCase())];
};
export const shuffle = <T,>(items: readonly T[]): T[] => {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) { const swap = Math.floor(Math.random() * (index + 1)); [copy[index], copy[swap]] = [copy[swap], copy[index]]; }
  return copy;
};
export const createBoard = (size: number, mode: LetterMode): string[] => shuffle(makePool(mode)).slice(0, size * size);
export const hasBingo = (marked: ReadonlySet<number>, size: number): boolean => {
  for (let line = 0; line < size; line += 1) {
    if (Array.from({ length: size }, (_, col) => line * size + col).every((cell) => marked.has(cell))) return true;
    if (Array.from({ length: size }, (_, row) => row * size + line).every((cell) => marked.has(cell))) return true;
  }
  return Array.from({ length: size }, (_, index) => index * size + index).every((cell) => marked.has(cell)) || Array.from({ length: size }, (_, index) => index * size + (size - 1 - index)).every((cell) => marked.has(cell));
};
