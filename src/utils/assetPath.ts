/**
 * Resolves a path relative to the Vite base path (`/` locally, `/letter-bingo/` on GitHub Pages).
 */
export const assetPath = (path: string): string => {
  const base = import.meta.env.BASE_URL;
  const normalized = path.startsWith('/') ? path.slice(1) : path;
  return `${base}${normalized}`;
};
