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
import {optionsComplete,type OptionGroup} from './domain/options';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Search, ShoppingBag, X, Tag, Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import './i18n';
import './styles.css';
import './store.css';
import './checkout.css';
import {RestaurantHome} from './RestaurantHome';
const AdminPortal=lazy(()=>import('./AdminPortal').then(module=>({default:module.AdminPortal})));
type Item={id:string;name:string;category:string;price:number;image:string;description:string;optionGroups:OptionGroup[];i18n:{name?:Record<string,string>;description?:Record<string,string>}|null};
type CartLine={id:string;options:string[];qty:number};
const lineKey=(id:string,options:string[])=>options.length?id+'|'+[...options].sort().join(','):id;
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
function MobileCartBar({count,total,onCheckout,accepting=true}:{count:number;total:number;onCheckout:()=>void;accepting?:boolean}){
 const {t}=useTranslation();
 if (!count) return null;
 return <div className="tl-mobilebar"><div className="tl-mobilebar-info"><span>{count} {t('items')}</span><strong>{money(total)}</strong></div><Button className="tl-mobilebar-btn" disabled={!count||!accepting} onClick={onCheckout}><ShoppingBag size={17}/>{t('checkout')}</Button></div>
}
function Storefront(){
 const [restaurant,setRestaurant]=useState<{name:string;address:string;acceptingNow:boolean}>({name:'Thiên Long',address:'Olgastraße 5, 89518 Heidenheim',acceptingNow:true});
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
 const submit=async()=>{if(sending||receipt)return;setSending(true);setMessage('');try{const response=await fetch('/api/index?action=orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...customer,key:requestKey.current,items:cartLines.map(l=>({id:l.id,quantity:l.qty,options:l.options}))})});const data=await response.json();if(!response.ok)throw Error(data.error);setReceipt({...parseOrderReceipt(data),items:cartLines.map(l=>{const it=itemsById.get(l.id);return {id:l.id,name:(it?dishName(it):'')+(optionNames(l).length?' ('+optionNames(l).map(menuText).join(', ')+')':''),quantity:l.qty};}),customer:{...customer}});setCart({});requestKey.current=crypto.randomUUID()}catch{setMessage('sendError')}finally{setSending(false)}};

 const {t,i18n}=useTranslation();
 const menuText=(value:string)=>translateMenuText(value,i18n.resolvedLanguage||'vi');
 const uiLang=i18n.resolvedLanguage||'vi';
 const dishName=(it:Item)=>it.i18n?.name?.[uiLang]||menuText(it.name);
 const dishDesc=(it:Item)=>it.i18n?.description?.[uiLang]||menuText(it.description);
 const reduced=useReducedMotion();
 const [cat,setCat]=useState('VORSPEISEN'),[query,setQuery]=useState(''),[cart,setCart]=useState<Record<string,CartLine>>(() => {
   try {
     const saved = JSON.parse(sessionStorage.getItem('pickup-cart') ?? '{}') as Record<string,unknown>;
     const out:Record<string,CartLine>={};
     for(const [k,v] of Object.entries(saved)){const l=v as {id?:unknown;options?:unknown;qty?:unknown};if(l&&typeof l.id==='string'&&Array.isArray(l.options)&&l.options.every(o=>typeof o==='string')&&typeof l.qty==='number'&&Number.isSafeInteger(l.qty)&&l.qty>0)out[k]={id:l.id,options:l.options as string[],qty:l.qty};}
     return out;
   } catch { return {}; }
 });
 useEffect(() => { sessionStorage.setItem('pickup-cart', JSON.stringify(cart)); }, [cart]);
 const [pickerItem,setPickerItem]=useState<Item|null>(null),[pickerSel,setPickerSel]=useState<string[]>([]);
 const itemsById=useMemo(()=>new Map(liveItems.map(i=>[i.id,i])),[liveItems]);
 const surcharge=(line:{id:string;options:string[]})=>{const it=itemsById.get(line.id);if(!it)return 0;return it.optionGroups.flatMap(g=>g.options).filter(o=>line.options.includes(o.id)).reduce((s,o)=>s+o.price_cents,0)/100;};
 const lineUnit=(line:{id:string;options:string[]})=>{const it=itemsById.get(line.id);return it?price(it)+surcharge(line):0;};
 const optionNames=(line:{id:string;options:string[]})=>{const it=itemsById.get(line.id);if(!it)return [];return it.optionGroups.flatMap(g=>g.options).filter(o=>line.options.includes(o.id)).map(o=>o.name);};
 const addLine=(id:string,options:string[])=>setCart(c=>{const k=lineKey(id,options);return {...c,[k]:{id,options,qty:(c[k]?.qty??0)+1}};});
 const qtyLine=(key:string,d:number)=>setCart(c=>{const cur=c[key];if(!cur)return c;const q=cur.qty+d;const n={...c};if(q<=0)delete n[key];else n[key]={...cur,qty:q};return n;});
 const addItem=(item:Item)=>{if(item.optionGroups.length){setPickerItem(item);setPickerSel([])}else addLine(item.id,[]);};
 const toggleOpt=(g:OptionGroup,optId:string)=>setPickerSel(sel=>{const inG=g.options.map(o=>o.id);const has=sel.includes(optId);if(g.maxSelect===1)return has?sel.filter(x=>x!==optId):[...sel.filter(x=>!inG.includes(x)),optId];if(has)return sel.filter(x=>x!==optId);const max=g.maxSelect===0?Infinity:g.maxSelect;if(sel.filter(x=>inG.includes(x)).length>=max)return sel;return [...sel,optId];});
 const sections=useMemo(()=>categories.map((name,index)=>({name,index,foods:liveItems.filter(x=>(name==='Ưu đãi'?offers[x.id]!==undefined:x.category===name)&&(x.name+' '+menuText(x.name)).toLocaleLowerCase().includes(query.toLocaleLowerCase()))})),[query,liveItems,categories,i18n.resolvedLanguage]);
 const cartLines=Object.entries(cart).map(([key,l])=>({key,...l})).filter(l=>itemsById.has(l.id));
 const count=cartLines.reduce((a,l)=>a+l.qty,0),total=cartLines.reduce((sum,l)=>sum+lineUnit(l)*l.qty,0);
 const itemQty=(id:string)=>cartLines.filter(l=>l.id===id).reduce((s,l)=>s+l.qty,0);
 const simpleQty=(id:string)=>cart[id]?.qty??0;
 const now=berlinParts();
 const promoPick=promos.length?pickAutoPromotion(promos,{day:now.day,time:now.time,subtotalCents:Math.round(total*100),orderMode:'pickup'}):null;
 const promoDiscount=promoPick?promoPick.discountCents/100:0;
 const payable=total-promoDiscount;
 const featuredPromo=promos.find(p=>isWithinWindow(p,now));
 const simpleAdjust=(id:string,d:number)=>{const k=lineKey(id,[]);if(d>0)addLine(id,[]);else qtyLine(k,d);};
 const categoryLabel = (name:string) => defaultCategories.includes(name)
   ? t('category'+defaultCategories.indexOf(name)) : name;
 const availableCategories = categories.filter(name => name !== 'Ưu đãi' || Object.keys(offers).length > 0);
 const activeCategory = availableCategories.includes(cat) ? cat : availableCategories[0];
 const searching = Boolean(query.trim());
 const visibleSections = sections.filter(section => section.foods.length > 0 &&
   (searching ? section.name !== 'Ưu đãi' : section.name === activeCategory));
 const menuTitle = ({vi:'Thực đơn',de:'Speisekarte',en:'Menu'} as Record<string,string>)[i18n.resolvedLanguage ?? 'vi'] ?? 'Menu';
 const canContinue = ready && cartLines.length > 0 && !menuError;
 const validContact = customer.name.trim().length >= 2 && customer.phone.trim().length >= 7 && customer.address.trim().length >= 3;
 if (location.pathname.replace(/\/$/, '') === '/checkout') {
   const subtotal = cartLines.reduce((sum, l) => {const it=itemsById.get(l.id); return sum + (it?(it.price+surcharge(l)):0) * l.qty;}, 0);
   const fields = [
     {key:'name', label:t('name'), autoComplete:'name'},
     {key:'phone', label:t('phone'), autoComplete:'tel'},
     {key:'address', label:t('address'), autoComplete:'street-address'},
     {key:'note', label:t('note'), autoComplete:'off'},
   ] as const;
   return <main className="tl-checkout">
     {receipt ? <div className="tl-co-wrap tl-co-wrap-success"><OrderSuccess receipt={receipt} address={restaurant.address} onClose={()=>location.assign('/menu')}/></div> :
       <div className="tl-co-wrap">
         <div className="tl-co-head"><Button variant="ghost" size="icon" disabled={sending} aria-label={t('categories')} onClick={()=>location.assign('/menu')}><ArrowLeft/></Button><h1>{t('payment')}</h1></div>
         {menuError || !ready || !cartLines.length ? <div className="tl-co-empty"><p role="status">{t(menuError || (!ready?'menuLoading':'emptyCart'))}</p><Button asChild variant="outline"><a href="/menu">{t('categories')}</a></Button></div> :
           <div className="tl-co-grid">
             <section className="tl-co-main">
               <div className="tl-co-card"><div className="tl-co-card-head"><h2><ClipboardCheck size={17}/>{t('orderLines',{count})}</h2></div>
                 <div className="tl-co-dishes">{cartLines.map(l=>{const it=itemsById.get(l.id)!;return <div key={l.key} className="tl-co-dish">{it.image && <img src={it.image} alt=""/>}<div className="tl-co-dish-body"><h3>{dishName(it)}</h3>{optionNames(l).length>0&&<p className="tl-co-dish-opts">{optionNames(l).map(menuText).join(', ')}</p>}<QuantityControl name={dishName(it)} quantity={l.qty} onChange={delta=>qtyLine(l.key,delta)}/></div><div className="tl-co-dish-amt"><strong>{money(lineUnit(l)*l.qty)}</strong><Button variant="ghost" size="icon-sm" aria-label={t('remove')+' '+it.name} onClick={()=>qtyLine(l.key,-l.qty)}><Trash2 size={15}/></Button></div></div>;})}</div></div>
               <div className="tl-co-card"><div className="tl-co-card-head"><h2><UserRound size={17}/>{t('recipient')}</h2></div><div className="tl-co-fields">{fields.map(({key,label,autoComplete})=><Label key={key}>{label}{key!=='note' && ' *'}{key==='note' ? <Textarea value={customer.note} onChange={e=>setCustomer({...customer,note:e.target.value})}/> : <Input type={key==='phone'?'tel':'text'} autoComplete={autoComplete} required value={customer[key]} onChange={e=>setCustomer({...customer,[key]:e.target.value})}/>}</Label>)}</div></div>
             </section>
             <aside className="tl-co-summary"><div className="tl-co-sum-card"><div className="tl-co-sum-head"><h2>{t('paymentTotal')}</h2><span>{t('orderLines',{count})}</span></div>
               <dl className="tl-co-sum-total"><div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>{subtotal>total && <div className="tl-co-ledger-off"><dt>{t('discount')}</dt><dd>−{money(subtotal-total)}</dd></div>}{promoDiscount>0 && <div className="tl-co-ledger-off"><dt>{promoPick?.promo.name}</dt><dd>−{money(promoDiscount)}</dd></div>}<div className="tl-co-sum-grand"><dt>{t('total')}</dt><dd>{money(payable)}</dd></div></dl>
               <div className="tl-co-pay">{message && <p role="alert">{t(message)}</p>}<Button disabled={sending || !canContinue || !validContact} onClick={()=>void submit()}>{sending?t('sending'):t('payment')}</Button></div>
             </div></aside>
           </div>}
       </div>}
   </main>;}
 return <div className="tl-store">
   <header className="tl-topbar">
     <a className="tl-brand" href="/"><span><b>{restaurant.name}</b><small>{restaurant.address}</small></span></a>
     <div className="tl-search"><Search size={18} aria-hidden="true"/><Input type="search" aria-label={t('search')} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('search')}/></div>
     <LanguagePicker/>
   </header>
   <div className="tl-hero">
     <img src="/restaurant/Sushi-thien-long-paradies.jpg" alt="" loading="lazy"/>
     <div className="tl-hero-body"><Badge className="tl-hero-badge"><Store size={13}/>{t('pickupAt')}</Badge><h1>{menuTitle}</h1><p>{restaurant.name} · {liveItems.length} {t('items')}</p></div>
   </div>
   {!restaurant.acceptingNow&&<div className="tl-closed" role="status">{({vi:'Hiện đang tạm ngừng nhận đơn. Vui lòng quay lại trong giờ phục vụ.',de:'Zurzeit nehmen wir keine Bestellungen an. Bitte versuchen Sie es während der Servicezeiten.',en:'Online ordering is paused right now. Please come back during service hours.'} as Record<string,string>)[i18n.resolvedLanguage??'vi']}</div>}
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
           {item.image&&<div className="tl-thumb"><img src={item.image} alt="" loading="lazy"/>{section.index===0&&<span className="tl-off">−{Math.round((1-price(item)/item.price)*100)}%</span>}{itemQty(item.id)>0&&<span className="tl-thumb-qty">{itemQty(item.id)}</span>}</div>}
           <div className="tl-item-body"><h3>{dishName(item)}</h3>{item.description&&<p>{dishDesc(item)}</p>}
             <div className="tl-item-foot"><span className="tl-price">{money(price(item))}{offers[item.id]&&<del>{money(item.price)}</del>}</span>{item.optionGroups.length>0?<Button size="sm" className="tl-item-choose" onClick={()=>addItem(item)}><Plus size={15}/>{({vi:'Chọn',de:'Wählen',en:'Choose'} as Record<string,string>)[i18n.resolvedLanguage??'vi']}</Button>:<QuantityControl quantity={simpleQty(item.id)} name={dishName(item)} onChange={delta=>simpleAdjust(item.id,delta)}/>}</div>
           </div>
         </motion.article>)}</div>
       </section>)}
     </main>
     <aside className="tl-cart">
       <div className="tl-cart-head"><ShoppingBag size={18}/><h2>{t('cart')}</h2>{count>0&&<Badge className="tl-cart-count">{count}</Badge>}</div>
       {!count&&<p className="tl-cart-empty">{t('emptyCart')}</p>}
       {count>0&&<><div className="tl-cart-lines">{cartLines.map(l=>{const it=itemsById.get(l.id)!;return <div className="tl-cart-line" key={l.key}><div className="tl-cart-line-top"><b>{dishName(it)}</b><span>{money(lineUnit(l)*l.qty)}</span></div>{optionNames(l).length>0&&<p className="tl-cart-line-opts">{optionNames(l).map(menuText).join(', ')}</p>}<div className="tl-cart-line-foot"><QuantityControl quantity={l.qty} name={dishName(it)} onChange={delta=>qtyLine(l.key,delta)}/><Button variant="ghost" size="icon-sm" className="tl-cart-remove" aria-label={t('remove')+' '+dishName(it)} onClick={()=>qtyLine(l.key,-l.qty)}><X size={15}/></Button></div></div>;})}</div>
         {promoDiscount>0&&<div className="tl-cart-promo"><span>{promoPick?.promo.name}</span><b>−{money(promoDiscount)}</b></div>}
         <div className="tl-cart-total"><span>{t('total')}</span><strong>{money(payable)}</strong></div>
         <Button className="tl-cart-cta" disabled={!count||!restaurant.acceptingNow} onClick={()=>location.assign('/checkout')}>{t('checkout')}<ArrowRight size={16}/></Button></>}
     </aside>
   </div>
   <MobileCartBar count={count} total={payable} accepting={restaurant.acceptingNow} onCheckout={()=>location.assign('/checkout')}/>
   {pickerItem&&<div className="tl-picker-overlay" role="dialog" aria-modal="true" onClick={e=>{if(e.target===e.currentTarget)setPickerItem(null)}}>
     <div className="tl-picker">
       <div className="tl-picker-head"><h2>{dishName(pickerItem)}</h2><Button variant="ghost" size="icon-sm" aria-label={t('remove')} onClick={()=>setPickerItem(null)}><X size={18}/></Button></div>
       <div className="tl-picker-body">{pickerItem.optionGroups.map(g=><div className="tl-picker-group" key={g.id}><div className="tl-picker-group-head"><b>{menuText(g.name)}</b><span>{g.minSelect>=1?(g.maxSelect===1?'Bắt buộc':`Chọn ${g.minSelect}${g.maxSelect===0?'+':'–'+g.maxSelect}`):'Tùy chọn'}</span></div>{g.options.map(o=>{const sel=pickerSel.includes(o.id);return <label key={o.id} className={'tl-picker-opt'+(sel?' on':'')}><input type={g.maxSelect===1?'radio':'checkbox'} name={g.id} checked={sel} onChange={()=>toggleOpt(g,o.id)}/><span>{menuText(o.name)}</span>{o.price_cents>0&&<em>+{money(o.price_cents/100)}</em>}</label>;})}</div>)}</div>
       <div className="tl-picker-foot"><Button className="tl-picker-add" disabled={!optionsComplete(pickerItem.optionGroups,pickerSel)} onClick={()=>{addLine(pickerItem.id,pickerSel);setPickerItem(null);}}>{({vi:'Thêm vào giỏ',de:'In den Warenkorb',en:'Add to cart'} as Record<string,string>)[i18n.resolvedLanguage??'vi']}</Button></div>
     </div>
   </div>}
 </div>
}
createRoot(document.getElementById('root')!).render(location.pathname.startsWith('/admin')?<Suspense fallback={<p role="status">Đang tải quản trị…</p>}><AdminPortal/></Suspense>:['/checkout','/checkout/','/menu','/speisekarte','/speisekarte/'].includes(location.pathname)?<Storefront/>:<RestaurantHome/>);
