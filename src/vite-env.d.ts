/// <reference types="vite/client" />

/** Width and height of every photo in public/restaurant/landing and /blog, see scripts/photos.ts. */
declare module 'virtual:photo-sizes' {
  const sizes: Record<string, [width: number, height: number] | undefined>;
  export default sizes;
}
