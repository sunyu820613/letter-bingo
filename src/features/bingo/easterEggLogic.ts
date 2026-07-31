export const EASTER_EGGS = ["rocket", "balloons", "mole"] as const;

export type EasterEgg = (typeof EASTER_EGGS)[number];

export const pickEasterEgg = (
  previous: EasterEgg | undefined,
  random: () => number = Math.random,
): EasterEgg => {
  const choices = EASTER_EGGS.filter((egg) => egg !== previous);
  const index = Math.min(
    choices.length - 1,
    Math.floor(random() * choices.length),
  );
  return choices[Math.max(0, index)];
};
