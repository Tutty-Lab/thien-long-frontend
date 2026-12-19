// Order app: /online-bestellen/ and /checkout. Loaded only there, so the public pages stay small.
import {track} from './consent';
import {translateMenuText} from './lib/menu-translations';
import {QuantityControl} from './QuantityControl';
import {Select,SelectContent,SelectItem,SelectTrigger} from '@/components/ui/select';

import { ArrowLeft, Plus, Store, Trash2 } from 'lucide-react';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/plus-jakarta-sans';


import {parseOrderReceipt,type OrderReceipt} from './lib/order-receipt';
import {OrderSuccess} from './OrderSuccess';
import {parsePublicMenu} from './lib/menu';
import {pickAutoPromotion,isWithinWindow,berlinParts,type Promotion} from './domain/promotions';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShoppingBag, X, Soup, Tag, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import './menu-market.css';
import './pickup-checkout.css';
import {paths} from './landing-content';
type Item={id:string;name:string;category:string;price:number;image:string;description:string};
const defaultCategories=['Ưu đãi','Khai vị','Món chính','Mì & cơm','Đồ uống','Tráng miệng'];

const money=(v:number)=>v.toLocaleString('de-DE',{style:'currency',currency:'EUR'});

const legacyBunChaPhoto = 'https://lh3.googleusercontent.com/aida-public/AB6AXuAmokGNT9dkPess-4dSlQej0nOknAkaF13hr9iALpUT98CrgwbaF7_ef8m5sc4rr3dcuySZTnnK6BbTLNadP9ettsuqAFm6Hq4wLFiLxrXZmEYgmSTnJ8eU-LBzttrR6ODS69lfFEYtxJ-VPqL5O180mq5Rx-UPKkYdFmWKtkWVBiY-CYtQnK-l_ruqtNzN0IVYbUkhrxMKzgroX5JjRILSDvcwVKxb8BHCcEdF-_d1';
const offers:Record<string,number>={};
const hasPhoto=(item:Item)=>item.image && !item.image.includes('logo_thien_long');
const price=(x:Item)=>offers[x.id]??x.price;
function LanguagePicker(){
 const {i18n,t}=useTranslation();
 const language=i18n.resolvedLanguage??'vi';
 return <div className="language-picker"><Select value={language} onValueChange={code=>{void i18n.changeLanguage(code);document.documentElement.lang=code}}><SelectTrigger className="language-trigger" aria-label={t('language')}><span>{language.toUpperCase()}</span></SelectTrigger><SelectContent position="popper" align="end" className="language-menu">{[['vi','Tiếng Việt'],['de','Deutsch'],['en','English']].map(([code,label])=><SelectItem key={code} value={code}>{label}</SelectItem>)}</SelectContent></Select></div>
}
export function Storefront(){
 const [restaurant,setRestaurant]=useState({name:'Thiên Long',address:'Olgastraße 5, 89518 Heidenheim'});
 useEffect(()=>{fetch('/api/index?action=restaurant').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setRestaurant).catch(()=>{})},[]);
 const [liveItems,setLiveItems]=useState<Item[]>([]),[menuError,setMenuError]=useState(''),[ready,setReady]=useState(false),[sending,setSending]=useState(false),[message,setMessage]=useState('');
 const [promos,setPromos]=useState<Promotion[]>([]);
 useEffect(()=>{fetch('/api/index?action=promotions').then(r=>r.ok?r.json():[]).then(d=>setPromos(Array.isArray(d)?d as Promotion[]:[])).catch(()=>{})},[]);
 const menuCategories=useMemo(()=>['Ưu đãi',...new Set(liveItems.map(x=>x.category))],[liveItems]);
 const categories=menuCategories;
 const [receipt,setReceipt]=useState<OrderReceipt|null>(null);
 const [customer,setCustomer]=useState({name:'',phone:'',address:'',note:''});
 const requestKey=useRef(crypto.randomUUID());
 useEffect(()=>{fetch('/api/index?action=menu').then(r=>{if(!r.ok)throw Error();return r.json()}).then(raw=>{const data=parsePublicMenu(raw);setLiveItems(data.map(item => item.image === legacyBunChaPhoto ? {...item, image: '/restaurant/bun-cha.jpg'} : item));Object.keys(offers).forEach(k=>delete offers[k]);data.forEach((x:Item&{sale:number|null})=>{if(x.sale!==null)offers[x.id]=x.sale});setReady(true)}).catch(()=>{setReady(false);setMenuError('menuError')})},[]);
 const submit=async()=>{if(sending||receipt)return;setSending(true);setMessage('');try{const response=await fetch('/api/index?action=orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...customer,key:requestKey.current,items:Object.entries(cart).filter(([,q])=>q>0).map(([id,quantity])=>({id,quantity}))})});const data=await response.json();if(!response.ok)throw Error(data.error);const paid=parseOrderReceipt(data);track('order',{value:paid.total,currency:'EUR',transaction_id:paid.id});setReceipt({...paid,items:liveItems.filter(x=>cart[x.id]>0).map(x=>({id:x.id,name:x.name,quantity:cart[x.id]})),customer:{...customer}});setCart({});requestKey.current=crypto.randomUUID()}catch{setMessage('sendError')}finally{setSending(false)}};

 const {t,i18n}=useTranslation();
 useEffect(()=>{document.title=t('pageTitle')},[t]);
 const menuText=(value:string)=>translateMenuText(value,i18n.resolvedLanguage||'vi');
 const reduced=useReducedMotion();
 const [cat,setCat]=useState('Ưu đãi'),[query,setQuery]=useState(''),[cart,setCart]=useState<Record<string,number>>(() => {
   try {
     const saved = JSON.parse(sessionStorage.getItem('pickup-cart') ?? '{}');
     return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isSafeInteger(entry[1]) && entry[1] > 0));
   } catch { return {}; }
 });
 useEffect(() => { sessionStorage.setItem('pickup-cart', JSON.stringify(cart)); }, [cart]);
 const sections=useMemo(()=>categories.map((name,index)=>({name,index,foods:liveItems.filter(x=>(name==='Ưu đãi'?offers[x.id]!==undefined:x.category===name)&&(x.name+' '+menuText(x.name)).toLocaleLowerCase().includes(query.toLocaleLowerCase()))})),[query,liveItems,categories,i18n.resolvedLanguage]);
 const rail=useRef<HTMLElement>(null);
 const behavior=reduced?'instant':'smooth';
 const categoryLabel=(name:string)=>defaultCategories.includes(name)?t('category'+defaultCategories.indexOf(name)):name;
 const visibleSections=sections.filter(section=>section.foods.length);
 useEffect(()=>{
   const nodes=Array.from(document.querySelectorAll<HTMLElement>('[data-category]'));
   if(!nodes.length) return;
   const sync=()=>{
     const threshold=window.innerWidth<=800?125:91;
     let current=nodes[0];
     for(const node of nodes){
       if(node.getBoundingClientRect().top>threshold) break;
       current=node;
     }
     setCat(current.dataset.category!);
   };
   sync();
   window.addEventListener('scroll',sync,{passive:true});
   return ()=>window.removeEventListener('scroll',sync);
 },[sections]);
 useEffect(()=>{
   const nav=rail.current;
   const active=nav?.querySelector<HTMLElement>('[aria-current=true]');
   if(nav && active) nav.scrollTo({left:active.offsetLeft-(nav.clientWidth-active.offsetWidth)/2,behavior});
 },[cat,behavior,query]);
 const slide=(direction:number)=>{
   const nav=rail.current;
   if(nav) nav.scrollBy({left:direction*nav.clientWidth*.75,behavior});
 };
 const count=Object.values(cart).reduce((a,b)=>a+b,0),total=liveItems.reduce((sum,x)=>sum+price(x)*(cart[x.id]??0),0);
 const now=berlinParts();
 const promoPick=promos.length?pickAutoPromotion(promos,{day:now.day,time:now.time,subtotalCents:Math.round(total*100),orderMode:'pickup'}):null;
 const promoDiscount=promoPick?promoPick.discountCents/100:0;
 const payable=total-promoDiscount;
 const featuredPromo=promos.find(p=>isWithinWindow(p,now));
 const qty=(id:string,d:number)=>setCart(c=>({...c,[id]:Math.max(0,(c[id]??0)+d)}));
 const lines=liveItems.filter(x=>cart[x.id]>0);
 const validContact = customer.name.trim().length >= 2 && customer.phone.trim().length >= 7 && customer.address.trim().length >= 3;
 if (location.pathname.replace(/\/$/, '') === '/checkout') {
   const subtotal = lines.reduce((sum, item) => sum + item.price * cart[item.id], 0);
   const fields = [
     {key:'name', label:t('name'), autoComplete:'name'},
     {key:'phone', label:t('phone'), autoComplete:'tel'},
     {key:'address', label:t('address'), autoComplete:'street-address'},
     {key:'note', label:t('note'), autoComplete:'off'},
   ] as const;
   if (receipt) return <main className="pickup-checkout">
     <OrderSuccess receipt={receipt} address={restaurant.address} onClose={()=>location.assign(paths.order)}/>
   </main>;

   return <main className="pickup-checkout">
     <div className="pc-shell">
       <header className="pc-heading">
         <button type="button" disabled={sending} aria-label={t('backToMenu')} onClick={()=>location.assign(paths.order)}><ArrowLeft/></button>
         <h1>{t('checkoutPage')}</h1>
       </header>
       {menuError || !ready || !lines.length ? (
         <section className="pc-empty">
           <Soup size={62} strokeWidth={1.4} aria-hidden/>
           <h2 role="status">{t(menuError || (!ready?'menuLoading':'emptyCart'))}</h2>
           {(ready || menuError) && <a className="pc-primary" href={paths.order}>{t('backToMenu')}</a>}
         </section>
       ) : (
         <form className="pc-grid" onSubmit={event=>{
           event.preventDefault();
           if (validContact && !sending) void submit();
         }}>
           <fieldset disabled={sending}>
             <div className="pc-section-title">
               <h2>{t('cart')} <span>({count})</span></h2>
               {!sending && <a href={paths.order}><Plus size={16}/>{t('addDish')}</a>}
             </div>
             {lines.map(item=>{
               const name=menuText(item.name);
               return <article className="pc-dish" key={item.id}>
                 <div className="pc-photo">
                   <Soup aria-hidden/>
                   {hasPhoto(item) && <img src={item.image} alt="" onError={event=>{event.currentTarget.hidden=true}}/>}
                 </div>
                 <h3>{name}</h3>
                 <strong>{money(price(item)*cart[item.id])}</strong>
                 <QuantityControl name={name} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta)}/>
                 <button type="button" aria-label={t('remove')+' '+name} onClick={()=>qty(item.id,-cart[item.id])}><Trash2 size={17}/></button>
               </article>
             })}
             <h2 className="pc-recipient">{t('recipient')}</h2>
             <div className="pc-fields">
               {fields.map(({key,label,autoComplete})=><label key={key}>
                 <span>{label}{key!=='note' && <em> *</em>}</span>
                 {key==='note'
                   ? <textarea rows={2} value={customer.note} onChange={e=>setCustomer({...customer,note:e.target.value})}/>
                   : <input type={key==='phone'?'tel':'text'} autoComplete={autoComplete} required value={customer[key]} onChange={e=>setCustomer({...customer,[key]:e.target.value})}/>}
               </label>)}
             </div>
           </fieldset>
           <aside className="pc-summary">
             <h2>{t('pickupAt')}</h2>
             <div className="pc-location"><Store aria-hidden/><div><strong>{restaurant.name}</strong><p>{restaurant.address}</p></div></div>
             <dl>
               <div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>
               {subtotal>total && <div className="pc-saving"><dt>{t('discount')}</dt><dd>−{money(subtotal-total)}</dd></div>}
               {promoDiscount>0 && <div className="pc-saving"><dt>{promoPick?.promo.name}</dt><dd>−{money(promoDiscount)}</dd></div>}
             </dl>
             <div className="pc-pay">
               <div aria-live="polite"><span>{t('total')}</span><strong>{money(payable)}</strong></div>
               {message && <p role="alert">{t(message)}</p>}
               <button className="pc-primary" type="submit" disabled={sending || !validContact}>{t(sending?'sending':'placeOrder')}</button>
             </div>
           </aside>
         </form>
       )}
     </div>
   </main>;
 }
 const checkout=()=>location.assign('/checkout');
 return <div className="order-menu">
   <header className="om-cover">
     <div className="om-wrap">
       <div className="om-tools">
         <a href="/" aria-label={restaurant.name}><ArrowLeft/></a>
         <LanguagePicker/>
       </div>
       <h1>{restaurant.name}</h1>
       <p><MapPin size={17}/>{t('pickupAt')} {restaurant.address}</p>
     </div>
   </header>
   {featuredPromo && <div className="om-promo"><Tag size={16}/><strong>{featuredPromo.name}</strong>
     {featuredPromo.type==='cart_percent'?' −'+featuredPromo.percent+'%':featuredPromo.type==='cart_amount'?' −'+money(featuredPromo.amount_cents/100):''}
     {!!featuredPromo.min_order_cents && ' · '+t('minimumOrder')+' '+money(featuredPromo.min_order_cents/100)}
     {featuredPromo.display==='limited' && ' · '+featuredPromo.fromTime+'–'+featuredPromo.toTime}
   </div>}
   <div className="om-toolbar">
     <div className="om-wrap">
       <label className="om-search"><Search size={18}/><input type="search" value={query} onChange={e=>{setQuery(e.target.value);if(e.target.getBoundingClientRect().top<50) window.scrollTo(0,document.querySelector(".om-cover")?.clientHeight??0)}} placeholder={t('search')} aria-label={t('search')}/></label>
       {visibleSections.length>0 && <div className="om-navigation">
         <button onClick={()=>slide(-1)} aria-label={t('previousCategories')}><ChevronLeft size={19}/></button>
         <nav ref={rail} aria-label={t('categories')} className="om-tabs">
           {visibleSections.map(({name,index})=><button key={name} aria-current={cat===name?'true':undefined}
             onClick={()=>document.getElementById('category-'+index)?.scrollIntoView({behavior})}>
             {index===0 && <Tag size={15}/>}{categoryLabel(name)}
           </button>)}
         </nav>
         <button onClick={()=>slide(1)} aria-label={t('nextCategories')}><ChevronRight size={19}/></button>
       </div>}
     </div>
   </div>
   <div className="om-wrap om-layout">
     <main className="om-catalog">
       {menuError ? <p role="alert">{t(menuError)}</p> : !ready || !visibleSections.length ?
         <p role="status">{t(!ready?'menuLoading':liveItems.length?'empty':'menuUnavailable')}</p> :
         visibleSections.map(section=><section id={'category-'+section.index} data-category={section.name} key={section.name}>
           <h2>{categoryLabel(section.name)}</h2>
           {section.foods.map(item=>{
             const name=menuText(item.name);
             const photo=hasPhoto(item);
             return <article key={item.id} className="om-dish">
               {photo && <img src={item.image} alt="" loading={section.index===0?'eager':'lazy'} onError={event=>{event.currentTarget.hidden=true}}/>}
               <div className="om-copy">
                 <h3>{name}</h3>
                 {item.description && <p>{menuText(item.description)}</p>}
               </div>
               <div className="om-price"><strong>{money(price(item))}</strong>
                 {price(item)<item.price && <del>{money(item.price)}</del>}
               </div>
               <QuantityControl quantity={cart[item.id]??0} name={name} onChange={delta=>qty(item.id,delta)}/>
             </article>
           })}
         </section>)}
     </main>
     <aside className="om-basket">
       <h2><ShoppingBag size={22}/>{t('cart')}</h2>
       {!lines.length ? <div className="om-empty"><Soup size={52} strokeWidth={1.3}/><p>{t('emptyCart')}</p></div> :
         <div className="om-lines">{lines.map(item=><div className="om-line" key={item.id}>
           <strong>{menuText(item.name)}</strong><b>{money(price(item)*cart[item.id])}</b>
           <QuantityControl name={menuText(item.name)} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta)}/>
           <button aria-label={t('remove')+' '+menuText(item.name)} onClick={()=>qty(item.id,-cart[item.id])}><X size={16}/></button>
         </div>)}</div>}
       {promoDiscount>0 && <p className="om-saving">{promoPick?.promo.name}<b>−{money(promoDiscount)}</b></p>}
       <div className="om-total" aria-live="polite"><b>{t('total')}</b><strong>{money(payable)}</strong></div>
       <button className="om-pay" disabled={!lines.length} onClick={checkout}>{t('checkoutPage')}</button>
     </aside>
   </div>
   {lines.length>0 && <footer className="om-mobile">
     <button className="om-pay" onClick={checkout}><ShoppingBag size={19}/>{count} · {t('checkoutPage')}<strong>{money(payable)}</strong></button>
   </footer>}
 </div>
}
