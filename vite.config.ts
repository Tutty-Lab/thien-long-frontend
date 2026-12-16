import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,URL} from 'node:url';
import {parsePost} from './scripts/blog-markdown';
import {photos} from './scripts/photos';
/** src/blog/*.md -> blog post (see src/blog.ts) */
const blogPosts={name:'blog-posts',enforce:'pre' as const,async load(id:string){const file=id.split('?')[0];if(!file.endsWith('.md'))return;return `export default ${JSON.stringify(parsePost(file,await readFile(file,'utf8')))}`}};
export default defineConfig(({mode})=>{const env=loadEnv(mode,process.cwd(),'API_');return {plugins:[blogPosts,photos(),react(),tailwindcss()],resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},server:{host:'127.0.0.1',port:5174,strictPort:true,proxy:{'/api':{target:process.env.API_PROXY_TARGET||env.API_PROXY_TARGET||'http://127.0.0.1:3001',changeOrigin:false}}}};});
