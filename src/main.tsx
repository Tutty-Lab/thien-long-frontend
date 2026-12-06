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
import { createRoot } from 'react-dom/client';
import { Search, ShoppingBag, X, Tag } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import './i18n';
import './styles.css';
import './store.css';
import './checkout.css';
import {RestaurantHome} from './RestaurantHome';
const AdminPortal=lazy(()=>import('./AdminPortal').then(module=>({default:module.AdminPortal})));
type Item={id:string;name:string;category:string;price:number;image:string;description:string};
const defaultCategories=['Ưu đãi','Khai vị','Món chính','Mì & cơm','Đồ uống','Tráng miệng'];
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
 return <div className="tl-mobilebar"><div className="tl-mobilebar-info"><span>{count} {t('items')}</span><strong>{money(total)}</strong></div><Button className="tl-mobilebar-btn" disabled={!count} onClick={onCheckout}><ShoppingBag size={17}/>{t('checkout')}</Button></div>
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
 useEffect(()=>{fetch('/api/index?action=menu').then(r=>{if(!r.ok)throw Error();return r.json()}).then(raw=>{const data=parsePublicMenu(raw);setLiveItems(data.map(item => {
   const image = item.image.trim();
   if (!image || image.split(/[?#]/)[0].endsWith('/logo_thien_long-removebg-preview-1.png')) return {...item, image: ''};
   return image === legacyBunChaPhoto ? {...item, image: '/restaurant/bun-cha.jpg'} : item;
 }));Object.keys(offers).forEach(k=>delete offers[k]);data.forEach((x:Item&{sale:number|null})=>{if(x.sale!==null)offers[x.id]=x.sale});setReady(true)}).catch(()=>{setReady(false);setMenuError('menuError')})},[]);
 const submit=async()=>{if(sending||receipt)return;setSending(true);setMessage('');try{const response=await fetch('/api/index?action=orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...customer,key:requestKey.current,items:Object.entries(cart).filter(([,q])=>q>0).map(([id,quantity])=>({id,quantity}))})});const data=await response.json();if(!response.ok)throw Error(data.error);setReceipt({...parseOrderReceipt(data),items:liveItems.filter(x=>cart[x.id]>0).map(x=>({id:x.id,name:x.name,quantity:cart[x.id]})),customer:{...customer}});setCart({});requestKey.current=crypto.randomUUID()}catch{setMessage('sendError')}finally{setSending(false)}};

 const {t,i18n}=useTranslation();
 const menuText=(value:string)=>translateMenuText(value,i18n.resolvedLanguage||'vi');
 const reduced=useReducedMotion();
 const [cat,setCat]=useState('VORSPEISEN'),[query,setQuery]=useState(''),[cart,setCart]=useState<Record<string,number>>(() => {
   try {
     const saved = JSON.parse(sessionStorage.getItem('pickup-cart') ?? '{}');
     return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isSafeInteger(entry[1]) && entry[1] > 0));
   } catch { return {}; }
 });
 useEffect(() => { sessionStorage.setItem('pickup-cart', JSON.stringify(cart)); }, [cart]);
 const sections=useMemo(()=>categories.map((name,index)=>({name,index,foods:liveItems.filter(x=>(name==='Ưu đãi'?offers[x.id]!==undefined:x.category===name)&&(x.name+' '+menuText(x.name)).toLocaleLowerCase().includes(query.toLocaleLowerCase()))})),[query,liveItems,categories,i18n.resolvedLanguage]);
 const count=Object.values(cart).reduce((a,b)=>a+b,0),total=liveItems.reduce((sum,x)=>sum+price(x)*(cart[x.id]??0),0);
 const now=berlinParts();
 const promoPick=promos.length?pickAutoPromotion(promos,{day:now.day,time:now.time,subtotalCents:Math.round(total*100),orderMode:'pickup'}):null;
 const promoDiscount=promoPick?promoPick.discountCents/100:0;
 const payable=total-promoDiscount;
 const featuredPromo=promos.find(p=>isWithinWindow(p,now));
 const qty=(id:string,d:number)=>setCart(c=>({...c,[id]:Math.max(0,(c[id]??0)+d)}));
 const categoryLabel = (name:string) => defaultCategories.includes(name)
   ? t('category'+defaultCategories.indexOf(name)) : name;
 const availableCategories = categories.filter(name => name !== 'Ưu đãi' || Object.keys(offers).length > 0);
 const activeCategory = availableCategories.includes(cat) ? cat : availableCategories[0];
 const searching = Boolean(query.trim());
 const visibleSections = sections.filter(section => section.foods.length > 0 &&
   (searching ? section.name !== 'Ưu đãi' : section.name === activeCategory));
 const menuTitle = ({vi:'Thực đơn',de:'Speisekarte',en:'Menu'} as Record<string,string>)[i18n.resolvedLanguage ?? 'vi'] ?? 'Menu';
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
   const back = () => step ? goToStep(step - 1) : location.assign('/menu');
   const subtotal = lines.reduce((sum, item) => sum + item.price * cart[item.id], 0);
   const fields = [
     {key:'name', label:t('name'), autoComplete:'name'},
     {key:'phone', label:t('phone'), autoComplete:'tel'},
     {key:'address', label:t('address'), autoComplete:'street-address'},
     {key:'note', label:t('note'), autoComplete:'off'},
   ] as const;
   return <main className="tl-checkout">
     <header className="tl-co-top"><a href="/"><img src="/restaurant/logo_thien_long-removebg-preview-1.png" alt=""/>{restaurant.name}</a><Badge variant="outline" className="tl-co-pickup"><Store size={14}/>{t('pickupAt')}</Badge></header>
     {receipt ? <div className="tl-co-wrap tl-co-wrap-success"><OrderSuccess receipt={receipt} address={restaurant.address} onClose={()=>location.assign('/menu')}/></div> :
       <div className="tl-co-wrap">
         <div className="tl-co-head"><Button variant="ghost" size="icon" disabled={sending} aria-label={t('categories')} onClick={back}><ArrowLeft/></Button><div><span className="tl-co-kicker">{t('payment')} · {step+1}/{steps.length}</span><h1>{steps[step]}</h1></div></div>
         <ol className="tl-co-steps" aria-label={t('checkoutTitle')}>{steps.map((label,index)=><li key={index} aria-current={index===step?'step':undefined} data-state={index<step?'done':index===step?'current':'todo'}><button type="button" disabled={index>=step || sending} aria-label={label} onClick={()=>goToStep(index)}><span className="tl-co-dot">{index<step?<Check size={14}/>:index+1}</span><span className="tl-co-steplabel">{label}</span></button></li>)}</ol>
         {menuError || !ready || !lines.length ? <div className="tl-co-empty"><p role="status">{t(menuError || (!ready?'menuLoading':'emptyCart'))}</p><Button asChild variant="outline"><a href="/menu">{t('categories')}</a></Button></div> :
           <div className="tl-co-grid">
             <section className="tl-co-main">
               {(step===0 || step===3) && <div className="tl-co-card"><div className="tl-co-card-head"><h2><ClipboardCheck size={17}/>{t('orderLines',{count})}</h2>{step===3 && <Button variant="link" disabled={sending} onClick={()=>goToStep(0)}>{t('change')}</Button>}</div>
                 <div className="tl-co-dishes">{lines.map(item=><div key={item.id} className="tl-co-dish">{item.image && <img src={item.image} alt=""/>}<div className="tl-co-dish-body"><h3>{menuText(item.name)}</h3>{step===0 ? <QuantityControl name={menuText(item.name)} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta)}/> : <small>× {cart[item.id]}</small>}</div><div className="tl-co-dish-amt"><strong>{money(price(item)*cart[item.id])}</strong>{step===0 && <Button variant="ghost" size="icon-sm" aria-label={t('remove')+' '+item.name} onClick={()=>qty(item.id,-cart[item.id])}><Trash2 size={15}/></Button>}</div></div>)}</div></div>}
               {step===1 && <div className="tl-co-card"><div className="tl-co-card-head"><h2><UserRound size={17}/>{t('recipient')}</h2><span className="tl-co-hint">{t('optional')}</span></div><div className="tl-co-fields">{fields.map(({key,label,autoComplete})=><Label key={key}>{label}{key!=='note' && ' *'}{key==='note' ? <Textarea value={customer.note} onChange={e=>setCustomer({...customer,note:e.target.value})}/> : <Input type={key==='phone'?'tel':'text'} autoComplete={autoComplete} required value={customer[key]} onChange={e=>setCustomer({...customer,[key]:e.target.value})}/>}</Label>)}</div></div>}
               {step===2 && <div className="tl-co-card"><div className="tl-co-card-head"><h2><ReceiptText size={17}/>{t('paymentTotal')}</h2><span className="tl-co-hint">{t('pickupAt')}</span></div><dl className="tl-co-ledger"><div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>{subtotal>total && <div className="tl-co-ledger-off"><dt>{t('discount')}</dt><dd>−{money(subtotal-total)}</dd></div>}{promoDiscount>0 && <div className="tl-co-ledger-off"><dt>{promoPick?.promo.name}</dt><dd>−{money(promoDiscount)}</dd></div>}<div className="tl-co-ledger-total"><dt>{t('total')}</dt><dd>{money(payable)}</dd></div></dl></div>}
               {step===3 && <div className="tl-co-card"><div className="tl-co-card-head"><h2><UserRound size={17}/>{t('recipient')}</h2><Button variant="link" disabled={sending} onClick={()=>goToStep(1)}>{t('change')}</Button></div><div className="tl-co-contact"><strong>{customer.name}</strong><p>{customer.phone}</p><p>{customer.address}</p>{customer.note && <p>{customer.note}</p>}</div></div>}
             </section>
             <aside className="tl-co-summary"><div className="tl-co-sum-card"><div className="tl-co-sum-head"><h2>{t('cart')}</h2><span>{t('orderLines',{count})}</span></div>
               <div className="tl-co-sum-lines">{lines.map(item=><div className="tl-co-sum-line" key={item.id}>{item.image && <img src={item.image} alt=""/>}<div><strong>{menuText(item.name)}</strong><span>{cart[item.id]} × {money(price(item))}</span></div><b>{money(price(item)*cart[item.id])}</b></div>)}</div>
               <dl className="tl-co-sum-total"><div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>{promoDiscount>0 && <div><dt>{t('discount')}</dt><dd>−{money(promoDiscount)}</dd></div>}<div className="tl-co-sum-grand"><dt>{t('total')}</dt><dd>{money(payable)}</dd></div></dl>
               <div className="tl-co-pay">{message && <p role="alert">{t(message)}</p>}<Button disabled={sending || !canContinue || (step>0 && !validContact)} onClick={()=>step===3 ? void submit() : goToStep(step+1)}>{sending?t('sending'):step===3?t('confirm'):step===0?t('checkout'):nextLabel}<ArrowRight size={16}/></Button></div>
             </div></aside>
           </div>}
       </div>}
   </main>;}
 return <div className="tl-store">
   <header className="tl-topbar">
     <a className="tl-brand" href="/"><img src="/restaurant/logo_thien_long-removebg-preview-1.png" alt=""/><span><b>{restaurant.name}</b><small>{restaurant.address}</small></span></a>
     <div className="tl-search"><Search size={18} aria-hidden="true"/><Input type="search" aria-label={t('search')} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('search')}/></div>
     <LanguagePicker/>
   </header>
   <div className="tl-hero">
     <img src="/restaurant/Sushi-thien-long-paradies.jpg" alt="" loading="lazy"/>
     <div className="tl-hero-body"><Badge className="tl-hero-badge"><Store size={13}/>{t('pickupAt')}</Badge><h1>{menuTitle}</h1><p>{restaurant.name} · {liveItems.length} {t('items')}</p></div>
   </div>
   {featuredPromo&&<div className="tl-promo"><Tag size={16} aria-hidden="true"/><span><b>{featuredPromo.name}</b>{featuredPromo.type==='cart_percent'?` · −${featuredPromo.percent}%`:featuredPromo.type==='cart_amount'?` · −${money(featuredPromo.amount_cents/100)}`:''}{featuredPromo.min_order_cents?` · đơn từ ${money(featuredPromo.min_order_cents/100)}`:''}{featuredPromo.display==='limited'?` · ${featuredPromo.fromTime}–${featuredPromo.toTime}`:''}</span></div>}
   <nav className="tl-cats" aria-label={t('categories')}>{availableCategories.map(name=><button key={name} type="button" className={!searching&&name===activeCategory?'tl-cat tl-cat-active':'tl-cat'} aria-current={!searching&&name===activeCategory?'true':undefined} onClick={()=>{setCat(name);setQuery('')}}>{categoryLabel(name)}</button>)}</nav>
   <div className="tl-layout">
     <main className="tl-catalog">
       {menuError&&<p role="alert" className="tl-status">{t(menuError)}</p>}
       {ready&&!liveItems.length&&<p role="status" className="tl-status">{t('menuUnavailable')}</p>}
       {!ready&&!menuError&&<div className="tl-skeleton" aria-hidden="true">{Array.from({length:6}).map((_,i)=><div className="tl-sk" key={i}><span/><span/></div>)}</div>}
       {ready&&!!liveItems.length&&sections.every(s=>s.foods.length===0)&&<p className="tl-status">{t('empty')}</p>}
       {visibleSections.map(section=><section className="tl-section" id={'category-'+section.index} key={section.name}>
         <div className="tl-section-head"><h2>{categoryLabel(section.name)}</h2><span>{section.foods.length} {t('items')}</span></div>
         <div className="tl-items">{section.foods.map(item=><motion.article layout initial={false} animate={{opacity:1}} whileTap={reduced?undefined:{scale:.99}} transition={{duration:reduced?0:.18}} className={item.image?'tl-item':'tl-item tl-item-text'} key={item.id}>
           {item.image&&<div className="tl-thumb"><img src={item.image} alt="" loading="lazy"/>{section.index===0&&<span className="tl-off">−{Math.round((1-price(item)/item.price)*100)}%</span>}{cart[item.id]>0&&<span className="tl-thumb-qty">{cart[item.id]}</span>}</div>}
           <div className="tl-item-body"><h3>{menuText(item.name)}</h3>{item.description&&<p>{menuText(item.description)}</p>}
             <div className="tl-item-foot"><span className="tl-price">{money(price(item))}{offers[item.id]&&<del>{money(item.price)}</del>}</span><QuantityControl quantity={cart[item.id]??0} name={menuText(item.name)} onChange={delta=>qty(item.id,delta)}/></div>
           </div>
         </motion.article>)}</div>
       </section>)}
     </main>
     <aside className="tl-cart">
       <div className="tl-cart-head"><ShoppingBag size={18}/><h2>{t('cart')}</h2>{count>0&&<Badge className="tl-cart-count">{count}</Badge>}</div>
       {!count&&<p className="tl-cart-empty">{t('emptyCart')}</p>}
       {count>0&&<><div className="tl-cart-lines">{lines.map(x=><div className="tl-cart-line" key={x.id}><div className="tl-cart-line-top"><b>{menuText(x.name)}</b><span>{money(price(x)*cart[x.id])}</span></div><div className="tl-cart-line-foot"><QuantityControl quantity={cart[x.id]} name={menuText(x.name)} onChange={delta=>qty(x.id,delta)}/><Button variant="ghost" size="icon-sm" className="tl-cart-remove" aria-label={t('remove')+' '+menuText(x.name)} onClick={()=>setCart(c=>({...c,[x.id]:0}))}><X size={15}/></Button></div></div>)}</div>
         {promoDiscount>0&&<div className="tl-cart-promo"><span>{promoPick?.promo.name}</span><b>−{money(promoDiscount)}</b></div>}
         <div className="tl-cart-total"><span>{t('total')}</span><strong>{money(payable)}</strong></div>
         <Button className="tl-cart-cta" disabled={!count} onClick={()=>location.assign('/checkout')}>{t('checkout')}<ArrowRight size={16}/></Button></>}
     </aside>
   </div>
   <MobileCartBar count={count} total={payable} onCheckout={()=>location.assign('/checkout')}/>
 </div>
}
createRoot(document.getElementById('root')!).render(location.pathname.startsWith('/admin')?<Suspense fallback={<p role="status">Đang tải quản trị…</p>}><AdminPortal/></Suspense>:['/checkout','/checkout/','/menu','/speisekarte','/speisekarte/'].includes(location.pathname)?<Storefront/>:<RestaurantHome/>);
