// Photos for phones and desktops. Put one large photo (WebP, JPG or PNG) into public/restaurant/landing/ or /blog/;
// the build writes smaller copies to dist/restaurant/w480/…, and src/photo-sizes.ts offers them to the browser.
import {mkdir, readdir, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import sharp from 'sharp';
import type {Plugin} from 'vite';
import {copies, copyPath} from '../src/photo-copies';

const folders = ['landing', 'blog'];
const isPhoto = /\.(webp|jpe?g|png)$/i;

/** {"/restaurant/landing/hero.webp": [2000, 910], …} */
async function readSizes(publicDir: string) {
  const files = (await Promise.all(folders.map(async folder => (await readdir(join(publicDir, 'restaurant', folder))).filter(name => isPhoto.test(name)).map(name => `/restaurant/${folder}/${name}`)))).flat();
  return Object.fromEntries(await Promise.all(files.map(async src => {
    const {autoOrient} = await sharp(join(publicDir, src)).metadata();
    return [src, [autoOrient.width, autoOrient.height]] as const;
  })));
}

// The photos have film grain. Shrinking removes it; the copy in full size gets a light blur instead, otherwise the grain alone takes half the file.
async function shrink(file: string, width: number) {
  const image = sharp(file).rotate().resize({width, withoutEnlargement: true});
  const {autoOrient} = await sharp(file).metadata();
  if (width >= autoOrient.width) image.blur(0.6);
  return image.webp({quality: 64, effort: 6, smartSubsample: true}).toBuffer();
}

export function photos(): Plugin {
  const id = 'virtual:photo-sizes';
  let publicDir = '', outDir = '', writes = false;
  return {
    name: 'photos',
    configResolved(config) {
      publicDir = config.publicDir;
      outDir = resolve(config.root, config.build.outDir);
      writes = config.command === 'build' && !config.build.ssr;
    },
    resolveId: source => source === id ? `\0${id}` : undefined,
    async load(loaded) { if (loaded === `\0${id}`) return `export default ${JSON.stringify(await readSizes(publicDir))}`; },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const [, width, path] = request.url?.match(/^\/restaurant\/w(\d+)\/([\w./-]+)\.webp$/) ?? [];
        if (!path || path.includes('..')) return next();
        try {
          const src = Object.keys(await readSizes(publicDir)).find(entry => copyPath(entry, Number(width)) === request.url);
          if (!src) return next();
          response.setHeader('Content-Type', 'image/webp');
          response.end(await shrink(join(publicDir, src), Number(width)));
        } catch (error) { next(error); }
      });
    },
    async closeBundle() {
      if (!writes) return;
      const sizes = await readSizes(publicDir);
      let before = 0, after = 0;
      for (const [src, [width]] of Object.entries(sizes)) await Promise.all(copies(width).map(async copy => {
        const file = join(outDir, copyPath(src, copy)), data = await shrink(join(publicDir, src), copy);
        await mkdir(dirname(file), {recursive: true});
        await writeFile(file, data);
        after += data.length; before++;
      }));
      console.log(`Photos: ${before} copies of ${Object.keys(sizes).length} photos, ${Math.round(after / 1024)} KB`);
    },
  };
}
