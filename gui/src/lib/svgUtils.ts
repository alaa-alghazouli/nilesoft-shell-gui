const dataUrlCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 600;

/**
 * Recolors a monochrome SVG string and returns a cached `data:image/svg+xml` URL
 * so icon grids and menu previews don't re-encode SVGs on every render.
 */
export function getRecoloredSvgDataUrl(svg: string, color: string): string {
  const key = `${color}\0${svg}`;
  const hit = dataUrlCache.get(key);
  if (hit) return hit;
  const colored = svg
    .replace(/currentColor/gi, color)
    .replace(/fill="(?!none")[^"]*"/gi, `fill="${color}"`)
    .replace(/stroke="(?!none")[^"]*"/gi, `stroke="${color}"`);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(colored)}`;
  if (dataUrlCache.size >= MAX_CACHE_ENTRIES) {
    const first = dataUrlCache.keys().next().value;
    if (first !== undefined) dataUrlCache.delete(first);
  }
  dataUrlCache.set(key, url);
  return url;
}
