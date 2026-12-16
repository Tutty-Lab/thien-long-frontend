import sizes from 'virtual:photo-sizes';
import {copies, copyPath} from './photo-copies';

export const srcSet = (src: string) => {
  const own = sizes[src]?.[0];
  return own ? copies(own).map(width => `${copyPath(src, width)} ${Math.min(width, own)}w`).join(', ') : undefined;
};

/** Attributes for an <img>. `shown` is how wide the photo appears on the page (the `sizes` attribute). */
export const photoProps = (src: string, shown: string) => ({sizes: shown, srcSet: srcSet(src), src, width: sizes[src]?.[0], height: sizes[src]?.[1]});

/** Photos written into a blog post get the same small copies. */
export const withCopies = (html: string) => html.replace(/<img src="([^"]+)"/g, (tag, src: string) => sizes[src]
  ? `<img loading="lazy" sizes="(max-width: 860px) 100vw, 700px" srcset="${srcSet(src)}" width="${sizes[src][0]}" height="${sizes[src][1]}" src="${src}"` : tag);
