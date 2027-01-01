const dataUrlCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 600;

/**
 * Caches a `data:image/svg+xml` URL for an SVG string.
 * When `color` is omitted, preserves the SVG's own multi-color fills/strokes
 * (e.g. output from `recolorSvg`). When a valid CSS color is passed, recolors
 * `currentColor` and non-`none` fills/strokes to that color.
 */
export function getRecoloredSvgDataUrl(svg: string, color?: string): string {
  const key = `${color ?? ''}\0${svg}`;
  const hit = dataUrlCache.get(key);
  if (hit) return hit;
  const output = color
    ? svg
        .replace(/currentColor/gi, color)
        .replace(/fill="(?!none")[^"]*"/gi, `fill="${color}"`)
        .replace(/stroke="(?!none")[^"]*"/gi, `stroke="${color}"`)
    : svg;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(output)}`;
  if (dataUrlCache.size >= MAX_CACHE_ENTRIES) {
    const first = dataUrlCache.keys().next().value;
    if (first !== undefined) dataUrlCache.delete(first);
  }
  dataUrlCache.set(key, url);
  return url;
}
