export const canMark = (cell: string, current: string | undefined, paused: boolean): boolean => !paused && current !== undefined && cell.toUpperCase() === current.toUpperCase();
export const nextDraw = (pool: readonly string[], drawn: readonly string[]): string | undefined => pool.find((letter) => !drawn.includes(letter));
export const remainingDraws = (pool: readonly string[], history: readonly string[], current: string | undefined): number => pool.length - history.length - (current ? 1 : 0);
