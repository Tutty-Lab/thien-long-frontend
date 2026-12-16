import {translateMenuText} from './lib/menu-translations';
import {QuantityControl} from './QuantityControl';
import {Select,SelectContent,SelectItem,SelectTrigger} from '@/components/ui/select';
import {Button} from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, ArrowRight, Check, Store, ClipboardCheck, UserRound, ReceiptText, Trash2 } from 'lucide-react';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import './admin-theme.css';
import {parseOrderReceipt,type OrderReceipt} from './lib/order-receipt';
import {OrderSuccess} from './OrderSuccess';
import {parsePublicMenu} from './lib/menu';
import {pickAutoPromotion,isWithinWindow,berlinParts,type Promotion} from './domain/promotions';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { Search, ShoppingBag, UtensilsCrossed, X, Soup, Flame, Coffee, CakeSlice, Tag, Salad } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import i18n from './i18n';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import './styles.css';
import './menu-market.css';
import './pickup-checkout.css';
import {RestaurantSite} from './RestaurantSite';
import {paths} from './landing-content';
import {CookieConsent} from './CookieConsent';
import {pageAt} from './site-routes';
const AdminPortal=lazy(()=>import('./AdminPortal').then(module=>({default:module.AdminPortal})));
type Item={id:string;name:string;category:string;price:number;image:string;description:string};
const defaultCategories=['Ưu đãi','Khai vị','Món chính','Mì & cơm','Đồ uống','Tráng miệng'];
const icons=[Tag,Salad,Soup,Flame,Coffee,CakeSlice];
const money=(v:number)=>v.toLocaleString('de-DE',{style:'currency',currency:'EUR'});

const legacyBunChaPhoto = 'https://lh3.googleusercontent.com/aida-public/AB6AXuAmokGNT9dkPess-4dSlQej0nOknAkaF13hr9iALpUT98CrgwbaF7_ef8m5sc4rr3dcuySZTnnK6BbTLNadP9ettsuqAFm6Hq4wLFiLxrXZmEYgmSTnJ8eU-LBzttrR6ODS69lfFEYtxJ-VPqL5O180mq5Rx-UPKkYdFmWKtkWVBiY-CYtQnK-l_ruqtNzN0IVYbUkhrxMKzgroX5JjRILSDvcwVKxb8BHCcEdF-_d1';
const offers:Record<string,number>={};
const price=(x:Item)=>offers[x.id]??x.price;
function LanguagePicker(){
 const {i18n,t}=useTranslation();
 const language=i18n.resolvedLanguage??'vi';
 return <div className="language-picker"><Select value={language} onValueChange={code=>{void i18n.changeLanguage(code);document.documentElement.lang=code}}><SelectTrigger className="language-trigger" aria-label={t('language')}><span>{language.toUpperCase()}</span></SelectTrigger><SelectContent position="popper" align="end" className="language-menu">{[['vi','Tiếng Việt'],['de','Deutsch'],['en','English']].map(([code,label])=><SelectItem key={code} value={code}>{label}</SelectItem>)}</SelectContent></Select></div>
}
function MobileCartBar({count,total,onCheckout}:{count:number;total:number;onCheckout:()=>void}){
 const {t}=useTranslation();
 if (!count) return null;
 return <footer className="bottom mobile-cart"><div className="mobile-cart-info"><span>{t('cart')} · {count} {t('items')}</span><strong>{money(total)}</strong></div><Button className="mobile-pay" disabled={!count} onClick={onCheckout}>{t('payment')}</Button></footer>
}
function Storefront(){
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
 const submit=async()=>{if(sending||receipt)return;setSending(true);setMessage('');try{const response=await fetch('/api/index?action=orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...customer,key:requestKey.current,items:Object.entries(cart).filter(([,q])=>q>0).map(([id,quantity])=>({id,quantity}))})});const data=await response.json();if(!response.ok)throw Error(data.error);setReceipt({...parseOrderReceipt(data),items:liveItems.filter(x=>cart[x.id]>0).map(x=>({id:x.id,name:x.name,quantity:cart[x.id]})),customer:{...customer}});setCart({});requestKey.current=crypto.randomUUID()}catch{setMessage('sendError')}finally{setSending(false)}};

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
 useEffect(()=>{const nodes=Array.from(document.querySelectorAll<HTMLElement>('[data-category]'));const observer=new IntersectionObserver(entries=>{const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);if(visible[0])setCat((visible[0].target as HTMLElement).dataset.category!)},{rootMargin:'-140px 0px -55% 0px',threshold:0});nodes.forEach(n=>observer.observe(n));return()=>observer.disconnect()},[sections]);
 const jump=(name:string)=>{setCat(name);document.getElementById('category-'+categories.indexOf(name))?.animate(reduced?[]:[{opacity:.45,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:320,easing:'ease-out'});document.getElementById('category-'+categories.indexOf(name))?.scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'})};
 const count=Object.values(cart).reduce((a,b)=>a+b,0),total=liveItems.reduce((sum,x)=>sum+price(x)*(cart[x.id]??0),0);
 const now=berlinParts();
 const promoPick=promos.length?pickAutoPromotion(promos,{day:now.day,time:now.time,subtotalCents:Math.round(total*100),orderMode:'pickup'}):null;
 const promoDiscount=promoPick?promoPick.discountCents/100:0;
 const payable=total-promoDiscount;
 const featuredPromo=promos.find(p=>isWithinWindow(p,now));
 const qty=(id:string,d:number)=>setCart(c=>({...c,[id]:Math.max(0,(c[id]??0)+d)}));
 useEffect(()=>{const nav=document.querySelector<HTMLElement>('.mobile-navigation .categories');const selected=nav?.querySelector<HTMLElement>('[aria-current=true]');if(nav&&selected){const item=selected.getBoundingClientRect(),container=nav.getBoundingClientRect();nav.scrollTo({left:nav.scrollLeft+item.left-container.left-(container.width-item.width)/2,behavior:reduced?'instant':'smooth'})}},[cat,reduced]);
 const navigation=(mobile=false)=><nav className={mobile?'categories':'category-links'} aria-label={t('categories')}>{categories.map((c,index)=>{const Icon=icons[defaultCategories.indexOf(c)]??UtensilsCrossed;return <Button key={c} aria-current={cat===c?'true':undefined} className={cat===c?'active':''} onClick={()=>jump(c)}><>{mobile && sections[index]?.foods[0]?.image ? <img className="category-thumb" src={sections[index].foods[0].image} alt=""/> : <Icon size={17}/>}<span>{defaultCategories.includes(c)?t('category'+defaultCategories.indexOf(c)):c}</span>{mobile&&cat===c&&<motion.span className="category-indicator" layoutId="mobile-category-indicator" transition={reduced?{duration:0}:{type:"spring",stiffness:400,damping:35}}/>}</></Button>})}</nav>;
 const lines=liveItems.filter(x=>cart[x.id]>0);
 const summary=<>{lines.map(x=><div className="cart-item" key={x.id}><div><b>{menuText(x.name)}</b><span>{money(price(x)*cart[x.id])}</span></div><div className="line-actions"><QuantityControl quantity={cart[x.id]} name={menuText(x.name)} onChange={delta=>qty(x.id,delta)}/><Button variant="ghost" size="icon-sm" className="remove-line" aria-label={t('remove')+' '+menuText(x.name)} onClick={()=>setCart(c=>({...c,[x.id]:0}))}><X size={15}/></Button></div></div>)}</>;
 const [step, setStep] = useState(0);
 const steps = [t('cart'), t('recipient'), t('payment'), t('confirm')];
 const canContinue = ready && lines.length > 0 && !menuError;
 const validContact = customer.name.trim().length >= 2 && customer.phone.trim().length >= 7 && customer.address.trim().length >= 3;
 const nextLabel = ({vi:'Tiếp tục',de:'Weiter',en:'Continue'} as Record<string,string>)[i18n.resolvedLanguage ?? 'vi'] ?? 'Continue';
 const goToStep = (next:number) => {
   setStep(next);
   window.scrollTo(0, 0);
 };
 if (location.pathname.replace(/\/$/, '') === '/checkout') {
   const back = () => step ? goToStep(step - 1) : location.assign(paths.order);
   const subtotal = lines.reduce((sum, item) => sum + item.price * cart[item.id], 0);
   const fields = [
     {key:'name', label:t('name'), autoComplete:'name'},
     {key:'phone', label:t('phone'), autoComplete:'tel'},
     {key:'address', label:t('address'), autoComplete:'street-address'},
     {key:'note', label:t('note'), autoComplete:'off'},
   ] as const;
   return <main className="pickup-checkout">
     <header className="pc-brand"><a href="/"><img src="/restaurant/logo-thien-long-tile.svg" alt=""/>{restaurant.name}</a><Badge variant="outline"><Store size={14}/>{t('pickupAt')}</Badge></header>
     {receipt ? <OrderSuccess receipt={receipt} address={restaurant.address} onClose={()=>location.assign(paths.order)}/> :
       <div className="pc-shell">
         <div className="checkout-heading"><Button variant="ghost" size="icon" disabled={sending} aria-label={t('categories')} onClick={back}><ArrowLeft/></Button><div><span className="checkout-kicker">{t('payment')}</span><h1>{steps[step]}</h1></div><Badge variant="secondary">{step+1}/{steps.length}</Badge></div>
         <nav className="flow-nav" aria-label={t('checkoutTitle')}><ol>{steps.map((label,index)=><li key={index} aria-current={index===step?'step':undefined}><Button variant="ghost" disabled={index>=step || sending} aria-label={label} onClick={()=>goToStep(index)}>{index<step?<Check size={14}/>:index+1}</Button><span>{label}</span></li>)}</ol></nav>
         {menuError || !ready || !lines.length ? <Card><CardContent><p role="status">{t(menuError || (!ready?'menuLoading':'emptyCart'))}</p><Button asChild variant="outline"><a href={paths.order}>{t('categories')}</a></Button></CardContent></Card> :
           <div className="checkout-grid"><Card className="pc-paper"><CardHeader><CardTitle className="flow-card-title">{step===0 || step===3 ? <><ClipboardCheck/>{t('orderLines',{count})}</> : step===1 ? <><UserRound/>{t('recipient')}</> : <><ReceiptText/>{t('paymentTotal')}</>}</CardTitle><CardDescription>{step===0 ? t('emptyCart') : step===1 ? t('optional') : t('pickupAt')}</CardDescription></CardHeader><Separator/><CardContent className="pc-content">
             {(step===0 || step===3) && <section>
               <header className="pc-line">{step===3 && <Button variant="link" disabled={sending} onClick={()=>goToStep(0)}>{t('change')}</Button>}</header>
               {lines.map(item=><article key={item.id} className="pc-dish">
                 <img src={item.image} alt=""/><div><h3>{menuText(item.name)}</h3>
                 {step===0 ? <QuantityControl name={menuText(item.name)} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta)}/> : <small>× {cart[item.id]}</small>}</div>
                 <div className="pc-amount"><strong>{money(price(item)*cart[item.id])}</strong>{step===0 && <Button variant="ghost" size="icon" aria-label={t('remove')+' '+item.name} onClick={()=>qty(item.id,-cart[item.id])}><Trash2 size={15}/></Button>}</div>
               </article>)}
             </section>}
             {step===1 && <section className="pc-fields">{fields.map(({key,label,autoComplete})=><Label key={key}>{label}{key!=='note' && ' *'}
               {key==='note' ? <Textarea value={customer.note} onChange={e=>setCustomer({...customer,note:e.target.value})}/> : <Input type={key==='phone'?'tel':'text'} autoComplete={autoComplete} required value={customer[key]} onChange={e=>setCustomer({...customer,[key]:e.target.value})}/>}
             </Label>)}</section>}
             {step===2 && <section><dl className="pc-ledger">
               <div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>
               {subtotal>total && <div><dt>{t('discount')}</dt><dd>−{money(subtotal-total)}</dd></div>}
               {promoDiscount>0 && <div><dt>{promoPick?.promo.name}</dt><dd>−{money(promoDiscount)}</dd></div>}
               <div><dt>{t('total')}</dt><dd>{money(payable)}</dd></div>
             </dl></section>}
             {step===3 && <section className="pc-contact"><header className="pc-line"><h2>{t('recipient')}</h2><Button variant="link" disabled={sending} onClick={()=>goToStep(1)}>{t('change')}</Button></header>
               <strong>{customer.name}</strong><p>{customer.phone}</p><p>{customer.address}</p>{customer.note && <p>{customer.note}</p>}
             </section>}
           </CardContent></Card><aside className="checkout-side"><Card className="order-summary"><CardHeader><CardTitle>{t('cart')}</CardTitle><CardDescription>{t('orderLines',{count})}</CardDescription></CardHeader><CardContent><div className="summary-lines">{lines.map(item=><div className="summary-line" key={item.id}><img src={item.image} alt=""/><div><strong>{menuText(item.name)}</strong><span>{cart[item.id]} × {money(price(item))}</span></div><b>{money(price(item)*cart[item.id])}</b></div>)}</div><Separator/><dl className="summary-total"><div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>{promoDiscount>0 && <div><dt>{t('discount')}</dt><dd>−{money(promoDiscount)}</dd></div>}<div><dt>{t('total')}</dt><dd>{money(payable)}</dd></div></dl></CardContent><CardFooter className="flow-pay">{message && <p role="alert">{t(message)}</p>}<Button disabled={sending || !canContinue || (step>0 && !validContact)} onClick={()=>step===3 ? void submit() : goToStep(step+1)}>{sending?t('sending'):step===3?t('confirm'):step===0?t('checkout'):nextLabel}<ArrowRight size={16}/></Button></CardFooter></Card></aside></div>}
       </div>}
   </main>;}
 return <div className="storefront"><header className="topbar"><div className="identity"><a className="site-home-link" href="/"><img className="market-logo" src="/restaurant/logo-thien-long-tile.svg" alt=""/><b>{restaurant.name}</b></a></div><div className="market-intro"><h1>{t('hero')}</h1><p>{t('heroSubtitle')}</p></div><div className="header-search"><Search size={18} aria-hidden="true"/><Input type="search" aria-label={t('search')} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('search')}/></div><LanguagePicker/></header>
 {featuredPromo&&<div className="promo-banner"><Tag size={16} aria-hidden="true"/><span><b>{featuredPromo.name}</b>{featuredPromo.type==='cart_percent'?` · −${featuredPromo.percent}%`:featuredPromo.type==='cart_amount'?` · −${money(featuredPromo.amount_cents/100)}`:''}{featuredPromo.min_order_cents?` · đơn từ ${money(featuredPromo.min_order_cents/100)}`:''}{featuredPromo.display==='limited'?` · ${featuredPromo.fromTime}–${featuredPromo.toTime}`:''}</span></div>}

 {menuError&&<p role="alert" className="menu-load-status">{t(menuError)}</p>}{!menuError&&!ready&&<p role="status" className="menu-load-status">{t('menuLoading')}</p>}{ready&&!liveItems.length&&<p role="status" className="menu-load-status">{t('menuUnavailable')}</p>}<div className="ordering-layout"><aside className="category-sidebar"><h2>{t('categories')}</h2>{navigation()}</aside><main className="catalog"><section className="hero"><div><h1>{t('hero')}</h1><p>{t('heroSubtitle')}</p></div></section><div id="menu-categories" className="mobile-navigation">{navigation(true)}</div>
 {sections.every(s=>s.foods.length===0)&&<p className="empty">{t('empty')}</p>}
 {sections.filter(s=>s.foods.length).map(section=><section className="menu-section" id={'category-'+section.index} data-category={section.name} key={section.name}><div className="section-head"><h2>{defaultCategories.includes(section.name)?t('category'+defaultCategories.indexOf(section.name)):section.name}</h2><span>{section.foods.length}</span></div><div className="grid">{section.foods.map(item=><motion.article layout initial={false} animate={{opacity:1}} whileTap={reduced?undefined:{scale:.99}} transition={{duration:reduced?0:.2}} className={'item '+(section.index===0?'offer-item':'')} key={item.id}><div className="photo"><img src={item.image} alt="" loading="lazy"/>{section.index===0&&<span className="discount">−{Math.round((1-price(item)/item.price)*100)}%</span>}{cart[item.id]>0&&<span className="badge">{cart[item.id]}</span>}</div><div className="item-body"><h3>{menuText(item.name)}</h3><p>{menuText(item.description)}</p><div className="row"><strong>{money(price(item))} {offers[item.id]&&<del>{money(item.price)}</del>}</strong><QuantityControl quantity={cart[item.id]??0} name={menuText(item.name)} onChange={delta=>qty(item.id,delta)}/></div></div></motion.article>)}</div></section>)}
 </main><aside className="cart-sidebar"><h2><ShoppingBag size={20}/>{t('cart')}</h2>{!count&&<p className="cart-empty">{t('emptyCart')}</p>}{summary}{promoDiscount>0&&<div className="cart-promo-line"><span>{promoPick?.promo.name}</span><b>−{money(promoDiscount)}</b></div>}<div className="total"><b>{t('total')}</b><strong>{money(payable)}</strong></div><Button className="checkout" disabled={!count} onClick={()=>location.assign('/checkout')}>{t('checkout')}</Button></aside></div><MobileCartBar count={count} total={payable} onCheckout={()=>location.assign('/checkout')}/>

 </div>
}
const root=document.getElementById('root')!;
const path=location.pathname.replace(/\/+$/,'')||'/';
const isApp=/^\/admin/.test(path)||['/checkout','/menu','/online-bestellen'].includes(path);
// `data-page` marks a page that the build has already rendered in German (scripts/prerender.mjs).
if(!isApp&&root.dataset.page===pageAt(path)&&i18n.resolvedLanguage==='de')hydrateRoot(root,<><RestaurantSite path={path}/><CookieConsent/></>);
else{root.replaceChildren();createRoot(root).render(path.startsWith('/admin')?<Suspense fallback={<p role="status">Đang tải quản trị…</p>}><AdminPortal/></Suspense>:<>{isApp?<Storefront/>:<RestaurantSite path={path}/>}<CookieConsent/></>)}
