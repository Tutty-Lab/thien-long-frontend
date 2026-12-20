// Order app: /online-bestellen/ and /checkout. Loaded only there, so the public pages stay small.
import {track} from './consent';
import {translateMenuText} from './lib/menu-translations';
import {CategoryRail} from './CategoryRail';
import {QuantityControl} from './QuantityControl';
import {Select,SelectContent,SelectItem,SelectTrigger} from '@/components/ui/select';

import { ArrowLeft, ChevronDown, NotebookPen, Store, Utensils, PencilLine } from 'lucide-react';

import {parseOrderReceipt,type OrderReceipt} from './lib/order-receipt';
import {OrderSuccess} from './OrderSuccess';
import {parsePublicMenu} from './lib/menu';
import {pickAutoPromotion,isWithinWindow,berlinParts,type Promotion} from './domain/promotions';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShoppingBag, Soup, Tag, MapPin } from 'lucide-react';
import {ReducedMotionConfig, useMotionTokens} from "@animate-ui/react/utils/motion";
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
type QuantityChange=(id:string,delta:number,quantity:number)=>void;
const MenuDish=memo(function MenuDish({item,quantity,eager,onChange}:{
  item:Item;quantity:number;eager:boolean;onChange:QuantityChange
}){
  const {i18n}=useTranslation();
  const text=(value:string)=>translateMenuText(value,i18n.resolvedLanguage||'vi');
  const name=text(item.name);
  return <article className="om-dish" data-selected={quantity>0 || undefined}>
    {hasPhoto(item) && <img src={item.image} alt="" loading={eager?'eager':'lazy'} onError={event=>{event.currentTarget.hidden=true}}/>}
    <div className="om-copy">
      <h3>{name}</h3>
      {item.description && <p>{text(item.description)}</p>}
    </div>
    <div className="om-price"><strong>{money(price(item))}</strong>
      {price(item)<item.price && <del>{money(item.price)}</del>}
    </div>
    <QuantityControl quantity={quantity} name={name} onChange={delta=>onChange(item.id,delta,quantity)}/>
  </article>;
});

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
 const [customer,setCustomer]=useState({name:'',phone:'',note:''});
 const [mode,setMode]=useState<'pickup'|'table'>(()=>{
   try {return sessionStorage.getItem('order-mode')==='table'?'table':'pickup'} catch {return 'pickup'}
 });
 const [tableNumber,setTableNumber]=useState('');
 const [notes,setNotes]=useState<Record<string,string>>(()=>{
   try {
     const saved=JSON.parse(sessionStorage.getItem('dish-notes')||'{}');
     return Object.fromEntries(Object.entries(saved).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));
   } catch {return {}}
 });
 const [editing,setEditing]=useState<string|null>(null);
 const {spring,transition}=useMotionTokens();
 const atTable=mode==='table';

 const requestKey=useRef(crypto.randomUUID());
 useEffect(()=>{fetch('/api/index?action=menu').then(r=>{if(!r.ok)throw Error();return r.json()}).then(raw=>{const data=parsePublicMenu(raw);setLiveItems(data.map(item => item.image === legacyBunChaPhoto ? {...item, image: '/restaurant/bun-cha.jpg'} : item));Object.keys(offers).forEach(k=>delete offers[k]);data.forEach((x:Item&{sale:number|null})=>{if(x.sale!==null)offers[x.id]=x.sale});setReady(true)}).catch(()=>{setReady(false);setMenuError('menuError')})},[]);
 const submit=async()=>{
   if(sending||receipt)return;
   setSending(true);
   setMessage('');
   const items=lines.map(({id})=>({id,quantity:cart[id],note:notes[id]?.trim()||undefined}));
   const contact=atTable?{tableNumber:tableNumber.trim(),note:customer.note}:customer;
   try {
     const response=await fetch('/api/index?action=orders',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({...contact,mode,key:requestKey.current,items})});
     const data=await response.json();
     if(!response.ok)throw Error(data.error);
     const paid=parseOrderReceipt(data);
     track('order',{value:paid.total,currency:'EUR',transaction_id:paid.id});
     setReceipt({...paid,items:items.map((item,i)=>({...item,name:lines[i].name})),
       tableNumber:atTable?tableNumber.trim():undefined, customer:atTable?{name:'',phone:'',note:customer.note}:customer});
     setCart({});
     setNotes({});
     setMode('pickup');
     requestKey.current=crypto.randomUUID();
   } catch {setMessage('sendError')} finally {setSending(false)}
 };

 const {t,i18n}=useTranslation();
 useEffect(()=>{document.title=t('pageTitle')},[t]);
 const menuText=(value:string)=>translateMenuText(value,i18n.resolvedLanguage||'vi');
 const reduced=useReducedMotion();
 const [query,setQuery]=useState(''),[cart,setCart]=useState<Record<string,number>>(() => {
   try {
     const saved = JSON.parse(sessionStorage.getItem('pickup-cart') ?? '{}');
     return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isSafeInteger(entry[1]) && entry[1] > 0));
   } catch { return {}; }
 });
 useEffect(()=>{
   try {
     sessionStorage.setItem('pickup-cart',JSON.stringify(cart));
     sessionStorage.setItem('order-mode',mode);
     sessionStorage.setItem('dish-notes',JSON.stringify(notes));
   } catch { /* Storage can be unavailable in private browsing. */ }
 },[cart,mode,notes]);
 const sections=useMemo(()=>categories.map((name,index)=>({name,index,foods:liveItems.filter(x=>(name==='Ưu đãi'?offers[x.id]!==undefined:x.category===name)&&(x.name+' '+menuText(x.name)).toLocaleLowerCase().includes(query.toLocaleLowerCase()))})),[query,liveItems,categories,i18n.resolvedLanguage]);
 const categoryLabel=(name:string)=>defaultCategories.includes(name)?t('category'+defaultCategories.indexOf(name)):name;
 const visibleSections=useMemo(()=>sections.filter(section=>section.foods.length),[sections]);
 const count=Object.values(cart).reduce((a,b)=>a+b,0),total=liveItems.reduce((sum,x)=>sum+price(x)*(cart[x.id]??0),0);
 const now=berlinParts();
 const promoPick=promos.length?pickAutoPromotion(promos,{day:now.day,time:now.time,subtotalCents:Math.round(total*100),orderMode:mode}):null;
 const promoDiscount=promoPick?promoPick.discountCents/100:0;
 const payable=total-promoDiscount;
 const featuredPromo=promos.find(p=>(p.orderMode==='any'||p.orderMode===mode)&&isWithinWindow(p,now));
 const qty=useCallback<QuantityChange>((id,d,quantity)=>{
   if(d<0 && quantity+d<=0){
     setNotes(prev=>{const next={...prev};delete next[id];return next});
     setEditing(current=>current===id?null:current);
   }
   setCart(c=>({...c,[id]:Math.max(0,(c[id]??0)+d)}));
 },[]);
 const lines=liveItems.filter(x=>cart[x.id]>0);
 const [touched,setTouched]=useState<Partial<Record<keyof typeof customer|'table',boolean>>>({});
 if (location.pathname.replace(/\/$/, '') === '/checkout') {
   const subtotal = lines.reduce((sum, item) => sum + item.price * cart[item.id], 0);
   const fields = [
     {key:'name', label:t('name'), autoComplete:'name', min:2},
     {key:'phone', label:t('phone'), autoComplete:'tel', min:7},
   ] as const;
   const validContact = atTable ? /^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(tableNumber.trim()) : fields.every(({key,min})=>customer[key].trim().length>=min);
   if (receipt) return <main className="pickup-checkout">
     <OrderSuccess receipt={receipt} address={restaurant.address} onClose={()=>location.assign(paths.order)}/>
   </main>;

   return <ReducedMotionConfig><main className="pickup-checkout">
     <div className="pc-shell">
       <header className="pc-heading">
         <button type="button" disabled={sending} aria-label={t('backToMenu')} onClick={()=>location.assign(paths.order)}><ArrowLeft size={18} aria-hidden/></button>
         <h1>{t('checkoutPage')}</h1>
       </header>
       {menuError || !ready || !lines.length ? (
         <section className="pc-empty">
           {ready && !menuError && <motion.img src="/restaurant/empty-bag.svg" width="168" height="124" alt=""
             initial={{opacity:0,scale:.94}} animate={{opacity:1,scale:1}} transition={spring.pop}/>}
           <h2 role="status">{t(menuError || (!ready?'menuLoading':'emptyCheckout'))}</h2>
           {ready && !menuError && <p>{t('chooseDishes')}</p>}
           {(ready || menuError) && <a className="pc-primary" href={paths.order}>{t('backToMenu')}</a>}
         </section>
       ) : (
         <form className="pc-grid" onSubmit={event=>{
           event.preventDefault();
           if (validContact && !sending) void submit();
         }}>
           <fieldset disabled={sending}>
             <legend className="sr-only">{t('cart')}</legend>
             <AnimatePresence initial={false}>
             {lines.map(item=>{
               const name=menuText(item.name);
               return <motion.article className="pc-dish" key={item.id}
                 exit={{opacity:0,height:0,paddingBlock:0,transition:transition.collapse}}>

                 <div className="pc-photo">
                   <Soup aria-hidden/>
                   {hasPhoto(item) && <img src={item.image} alt="" onError={event=>{event.currentTarget.hidden=true}}/>}
                 </div>
                 <h3>{name}</h3>
                 <strong><span className="order-amount" key={cart[item.id]}>{money(price(item)*cart[item.id])}</span></strong>
                 <button type="button" className="pc-line-note" aria-expanded={editing===item.id}
                   aria-label={t('note')+' · '+name} onClick={()=>setEditing(editing===item.id?null:item.id)}>
                   <PencilLine size={14}/><span>{(editing===item.id?'':notes[item.id]?.trim())||t('note')}</span>
                 </button>
                 <QuantityControl name={name} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta,cart[item.id])}/>
                 <AnimatePresence initial={false}>
                   {editing===item.id && <motion.div className="pc-line-editor"
                     initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}}
                     transition={{height:spring.height,opacity:transition.fade}}>
                     <textarea rows={2} maxLength={300} autoFocus aria-label={t('note')+' · '+name}
                       placeholder={t('noteExample')} value={notes[item.id]??''}
                       onKeyDown={e=>{if(e.key==='Escape'){setEditing(null);e.currentTarget.closest('article')?.querySelector('button')?.focus()}}}
                       onChange={e=>{const value=e.target.value;setNotes(prev=>({...prev,[item.id]:value}))}}/>
                   </motion.div>}
                 </AnimatePresence>
               </motion.article>
             })}
             </AnimatePresence>
             <div className="pc-modes" role="group" aria-label={t('fulfillment')}>
               {(['pickup','table'] as const).map(option=>{
                 const Icon=option==='pickup'?Store:Utensils;
                 return <button key={option} type="button" aria-pressed={mode===option} onClick={()=>setMode(option)}>
                   {mode===option && <motion.span className="pc-selected" layoutId="fulfillment" transition={spring.selection}/>}
                   <Icon size={16}/>{t(option==='pickup'?'pickupMode':'tableMode')}
                 </button>
               })}
             </div>
             <motion.div className="pc-fields" key={mode} initial={{opacity:0}} animate={{opacity:1}} transition={transition.fade}>
               {atTable?<label>
                 <span>{t('tableNumber')}<em aria-hidden> *</em></span>
                 <input required autoComplete="off" value={tableNumber} maxLength={16} placeholder={t('tableExample')}
                   onChange={e=>setTableNumber(e.target.value)} onBlur={()=>setTouched(prev=>({...prev,table:true}))}
                   aria-invalid={touched.table&&!validContact||undefined}/>
                 {touched.table&&!validContact&&<small role="alert">{t('tableError')}</small>}
               </label>:fields.map(({key,label,autoComplete,min})=>{
                 const invalid=touched[key] && customer[key].trim().length<min;
                 return <label key={key}>
                   <span>{label}<em aria-hidden> *</em></span>
                   <input type={key==='phone'?'tel':'text'} autoComplete={autoComplete} required
                     value={customer[key]} aria-invalid={invalid || undefined}
                     aria-describedby={invalid?'pc-error-'+key:undefined}
                     onBlur={()=>setTouched(prev=>({...prev,[key]:true}))}
                     onChange={e=>setCustomer({...customer,[key]:e.target.value})}/>
                   {invalid && <small id={'pc-error-'+key} role="alert">{t('minChars',{min})}</small>}
                 </label>
               })}
             </motion.div>
             <details className="pc-note">
               <summary><NotebookPen size={17} aria-hidden/>{t('orderNote')}<ChevronDown size={16} aria-hidden/></summary>
               <textarea rows={2} maxLength={500} aria-label={t('orderNote')} value={customer.note}
                 onChange={e=>setCustomer({...customer,note:e.target.value})}/>
             </details>
           </fieldset>
           <aside className="pc-summary">
             {!atTable && <div className="pc-location">
               <Store size={16} aria-hidden/>
               <div><h2>{t('pickupAt')} {restaurant.name}</h2><p>{restaurant.address}</p></div>
             </div>}
             <dl>
               <div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>
               {subtotal>total && <div className="pc-saving"><dt>{t('discount')}</dt><dd>−{money(subtotal-total)}</dd></div>}
               {promoDiscount>0 && <div className="pc-saving"><dt>{promoPick?.promo.name}</dt><dd>−{money(promoDiscount)}</dd></div>}
             </dl>
             <div className="pc-pay">
               <div aria-live="polite"><span>{t('total')}</span><strong><span className="order-amount" key={payable}>{money(payable)}</span></strong></div>
               {message && <p role="alert">{t(message)}</p>}
               <motion.button className="pc-primary" type="submit" disabled={sending || !validContact}
                 whileTap={{scale:0.98}} transition={spring.press}>{t(sending?'sending':atTable?'sendToTable':'placeOrder')}</motion.button>
             </div>
           </aside>
         </form>
       )}
     </div>
   </main></ReducedMotionConfig>;
 }
 const checkout=()=>location.assign('/checkout');
 return <ReducedMotionConfig><div className="order-menu">
   <header className="om-cover">
     <div className="om-wrap">
       <div className="om-tools">
         <a href="/" aria-label={restaurant.name}><ArrowLeft/></a>
         <LanguagePicker/>
       </div>
       <h1>{restaurant.name}</h1>
       <p><MapPin size={17}/>{restaurant.address}</p>
     </div>
   </header>
   {featuredPromo && <div className="om-promo"><Tag size={16}/><strong>{featuredPromo.name}</strong>
     {featuredPromo.type==='cart_percent'?' −'+featuredPromo.percent+'%':featuredPromo.type==='cart_amount'?' −'+money(featuredPromo.amount_cents/100):''}
     {!!featuredPromo.min_order_cents && ' · '+t('minimumOrder')+' '+money(featuredPromo.min_order_cents/100)}
     {featuredPromo.display==='limited' && ' · '+featuredPromo.fromTime+'–'+featuredPromo.toTime}
   </div>}
   <div className="om-toolbar">
     <div className="om-wrap">
       <label className="om-search"><Search size={18}/>
         <input type="search" value={query} onChange={event=>{
           setQuery(event.target.value);
           const before=event.target.closest('.om-toolbar')?.previousElementSibling;
           const bottom=before?.getBoundingClientRect().bottom;
           if(bottom!==undefined && bottom<0) window.scrollBy({top:bottom,behavior:'instant'});
         }} placeholder={t('search')} aria-label={t('search')}/>
       </label>
       {visibleSections.length>0 && <CategoryRail sections={visibleSections} label={categoryLabel}/>}
     </div>
   </div>
   <div className="om-wrap om-layout">
     <main className="om-catalog" data-filtered={query.length>0 || undefined}>
       {menuError ? <p role="alert">{t(menuError)}</p> : !ready || !visibleSections.length ?
         <p role="status">{t(!ready?'menuLoading':liveItems.length?'empty':'menuUnavailable')}</p> :
         visibleSections.map(section=><section id={'category-'+section.index} data-category={section.name} key={section.name}>
           <h2>{categoryLabel(section.name)}</h2>
           {section.foods.map(item=><MenuDish key={item.id} item={item} quantity={cart[item.id]??0}
             eager={section.index===0} onChange={qty}/>)}
         </section>)}
     </main>
     <aside className="om-basket">
       <h2><ShoppingBag size={22}/>{t('cart')}</h2>
       <div className="om-cart-content">
         <AnimatePresence initial={false} mode="popLayout">
         {!lines.length ? <motion.div className="om-empty" key="empty"
           initial={reduced?false:{opacity:0,y:6}} animate={{opacity:1,y:0}}
           exit={{opacity:0}} transition={reduced?transition.instant:transition.fade}><Soup size={52} strokeWidth={1.3}/><p>{t('emptyCart')}</p></motion.div> :
         <motion.div key="items" className="om-lines" layoutScroll exit={{opacity:0}} transition={reduced?transition.instant:transition.fade}>
           <AnimatePresence mode="popLayout">
           {lines.map(item=><motion.div className="om-line" key={item.id} layout={reduced?false:'position'}
             initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}}
             exit={{opacity:0,x:reduced?0:12}} transition={reduced?transition.instant:{layout:spring.reflow,y:spring.pop,opacity:transition.fade}}>
           <strong>{menuText(item.name)}</strong><b><span className="order-amount" key={cart[item.id]}>{money(price(item)*cart[item.id])}</span></b>
           <QuantityControl name={menuText(item.name)} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta,cart[item.id])}/>
         </motion.div>)}
           </AnimatePresence>
         </motion.div>}
         </AnimatePresence>
       </div>
       {promoDiscount>0 && <p className="om-saving">{promoPick?.promo.name}<b>−{money(promoDiscount)}</b></p>}
       <motion.div layout={reduced?false:"position"} transition={spring.reflow} className="om-total" aria-live="polite"><b>{t('total')}</b><strong><span className="order-amount" key={payable}>{money(payable)}</span></strong></motion.div>
       <motion.button layout={reduced?false:"position"} transition={spring.reflow} className="om-pay" disabled={!lines.length} onClick={checkout}>{t('checkoutPage')}</motion.button>
     </aside>
   </div>
   <AnimatePresence>
   {lines.length>0 && <motion.footer className="om-mobile"
     initial={reduced?false:{y:'100%'}} animate={{y:0}}
     exit={{y:reduced?0:'100%',opacity:0,transition:reduced?transition.instant:transition.drawerOut}}
     transition={reduced?transition.instant:spring.toast}>
     <button className="om-pay" onClick={checkout}><ShoppingBag size={19}/><span className="order-amount" key={count}>{count}</span> · {t('checkoutPage')}<strong><span className="order-amount" key={payable}>{money(payable)}</span></strong></button>
   </motion.footer>}
   </AnimatePresence>
 </div></ReducedMotionConfig>
}
