// Which smaller copies exist of a photo. Used by the build (scripts/photos.ts) and by the pages (photo-sizes.ts).
const widths = [320, 480, 750, 1080, 1400, 2000];

/** Every width below the photo's own, and one that holds it whole. */
export const copies = (own: number) => widths.slice(0, widths.findIndex(width => width >= own) + 1 || widths.length);

/** "/restaurant/blog/suppen.jpg", 480 -> "/restaurant/w480/blog/suppen.webp" */
export const copyPath = (src: string, width: number) => src.replace(/^\/restaurant\//, `/restaurant/w${width}/`).replace(/\.\w+$/, '.webp');
