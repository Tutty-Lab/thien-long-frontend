import {useEffect,useState} from 'react';
import {copy,paths,restaurant,type Language} from './landing-content';
import {Hours} from './site-parts';
import {mediaUrl,type Localized} from './domain/media-contract';
import type {SitePage} from './domain/pages-contract';
import './public-blocks.css';
export function translate(x:Localized|undefined,lang:Language){return x?.[lang]||x?.de||x?.vi||x?.en||''}
export function seo(title:string,description:string){
 if(title)document.title=title;
 if(description){
 let el=document.querySelector<HTMLMetaElement>('meta[name="description"]');
 if(!el){el=document.createElement('meta');el.name='description';document.head.append(el)}
 el.content=description;
 }
}
export function usePublic<T>(action:string,initial?:T){
 const [data,set]=useState(initial);
 useEffect(()=>{
 if(!action)return;
 const controller=new AbortController();
 fetch('/api/index?action='+action,{signal:controller.signal}).then(r=>{if(r.status===404)return undefined;if(!r.ok)throw Error();return r.json()}).then(x=>{if(!controller.signal.aborted)set(x)}).catch(()=>{});
 return ()=>controller.abort();
 },[action]);
 return data;
}
export const pageSlugs:Record<string,string>={home:'home',menu:'speisekarte',contact:'kontakt',imprint:'impressum',privacy:'datenschutz'};
export function PublicBlocks({page,language,url=mediaUrl}:{page:SitePage;language:Language;url?:(id:string)=>string}){
 const c=copy[language],t=(v?:Localized)=>translate(v,language);
 return <div className="public-blocks">
 {t(page.title)&&<h1>{t(page.title)}</h1>}
 {page.blocks.filter(b=>b.visible).map(({id,type,data:d})=>{
 const title=t(d.heading),body=t(d.body);
 if(type==='spacer')return <div key={id} style={{height:d.size}}/>;
 return <section className={'block-'+type} key={id}>
 {d.images.length>0&&<div className="block-images">{d.images.map(image=><img key={image} loading="lazy" src={url(image)} alt={title}/>)}</div>}
 <div>{title&&<h2>{title}</h2>}
 {type==='cards'?<div className="block-cards">{body.split('\n').filter(Boolean).map((v,i)=><p key={i}>{v}</p>)}</div>:body&&<p>{body}</p>}
 {type==='hours'&&<Hours title={c.hours} days={c.days}/>}
 {type==='map'&&<a href={restaurant.route}>{restaurant.street}, {restaurant.city} · {c.directions}</a>}
 {type==='menu_preview'&&<a href={paths.menu}>{c.nav.menu}</a>}
 {d.href&&<a href={d.href}>{t(d.label)||d.href}</a>}</div></section>
 })}
 </div>
}
