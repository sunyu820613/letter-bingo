export const canMark = (
  cell: string,
  current: string | undefined,
  paused: boolean,
): boolean =>
  !paused &&
  current !== undefined &&
  cell.toUpperCase() === current.toUpperCase();
export const nextBoardDraw = (
  board: readonly string[],
  marked: ReadonlySet<number>,
  current: string | undefined,
  random: () => number = Math.random,
): string | undefined => {
  const unmarked = board.filter((_, index) => !marked.has(index));
  const candidates = unmarked.filter((letter) => letter !== current);
  const choices = candidates.length ? candidates : unmarked;
  if (!choices.length) return undefined;
  return choices[
    Math.min(choices.length - 1, Math.floor(random() * choices.length))
  ];
};
