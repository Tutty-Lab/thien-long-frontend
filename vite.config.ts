import {defineConfig,loadEnv,type ProxyOptions} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,URL} from 'node:url';
import {parsePost} from './scripts/blog-markdown';
import {photos} from './scripts/photos';
/** src/blog/*.md -> blog post (see src/blog.ts) */
const blogPosts={name:'blog-posts',enforce:'pre' as const,async load(id:string){const file=id.split('?')[0];if(!file.endsWith('.md'))return;return `export default ${JSON.stringify(parsePost(file,await readFile(file,'utf8')))}`}};
const productionApi = 'https://thien-long.pages.dev';
function apiProxy(target:string):ProxyOptions {
  if (target !== productionApi) return {target, changeOrigin:false};
  return {
    target, changeOrigin:true, secure:true,
    bypass(req) {
      const {host,origin,cookie} = req.headers;
      if (host !== '127.0.0.1:5174' && host !== 'localhost:5174') return false;
      if (origin && origin !== 'http://' + host) return false;
      if (!origin && !['GET','HEAD'].includes(req.method || '')) return false;
      if (origin) req.headers.origin = target;
      // Keep the production session separate from the local API session.
      const session = cookie?.split(/;\s*/).find(pair=>pair.startsWith('tl_cf_admin='));
      delete req.headers.cookie;
      delete req.headers.authorization;
      delete req.headers.referer;
      if (session) req.headers.cookie = session.replace(/^tl_cf_admin=/,'tl_admin=');
    },
    configure(proxy) {
      proxy.on('proxyRes',response=>{
        const cookies=response.headers['set-cookie'];
        if (cookies) response.headers['set-cookie']=cookies.filter(c=>c.startsWith('tl_admin='))
          .map(c=>c.replace(/^tl_admin=/,'tl_cf_admin=').replace(/; Path=\/(?=;|$)/i,'; Path=/api/index'));
      });
    },
  };
}
export default defineConfig(({mode,command})=>{
  const env=loadEnv(mode,process.cwd(),'API_');
  const target=process.env.API_PROXY_TARGET||env.API_PROXY_TARGET||'http://127.0.0.1:3001';
  if(command==='serve' && target===productionApi)console.warn('Production API enabled. Changes affect live restaurant data.');
  return {
    plugins:[blogPosts, photos(), react(), tailwindcss()],
    resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
    server:{host:'127.0.0.1',port:5174,strictPort:true,proxy:{'/api':apiProxy(target)}},
  };
});
