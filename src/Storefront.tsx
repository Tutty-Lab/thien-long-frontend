import {FieldSet,FieldLegend} from '@/components/ui/field';
import {rateLimitMessage,clearFormError,formError} from '@/lib/feedback';
import { SearchField } from '@/components/SearchField';
// Order app: /online-bestellen/ and /checkout. Loaded only there, so the public pages stay small.
import {track} from './consent';
import {translateMenuText} from './lib/menu-translations';
import {CategoryRail} from './CategoryRail';
import {QuantityControl} from './QuantityControl';
import {Select,SelectContent,SelectItem,SelectTrigger} from '@/components/ui/select';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldLabel } from '@/components/ui/field';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyMedia } from '@/components/ui/empty';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Clock3, ArrowLeft, ChevronDown, NotebookPen, Store, Utensils, PencilLine } from 'lucide-react';

import {parseOrderReceipt,type OrderReceipt} from './lib/order-receipt';
import {OrderSuccess} from './OrderSuccess';
import categoryNames from './data/order-categories.json';
import {parsePublicMenu,type PublicMenuItem} from './lib/menu';
import {pickAutoPromotion,isWithinWindow,berlinParts,type Promotion} from './domain/promotions';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShoppingBag, Soup, Tag, MapPin } from 'lucide-react';
import {ReducedMotionConfig, useMotionTokens} from "@animate-ui/react/utils/motion";
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import './menu-market.css';
import './pickup-checkout.css';
import {paths} from './landing-content';
type Item=PublicMenuItem;
const categoryOrder=new Map(categoryNames.map((item,index)=>[item.de,index]));
function localize(item:Item,key:'name'|'description',language:string){
 return item.i18n?.[key]?.[language]||translateMenuText(item[key],language);
}
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
const defaultCategories=['Ưu đãi','Khai vị','Món chính','Mì & cơm','Đồ uống','Tráng miệng'];

const MotionButton=motion.create(Button);
const money=(v:number)=>v.toLocaleString('de-DE',{style:'currency',currency:'EUR'});

const legacyBunChaPhoto = 'https://lh3.googleusercontent.com/aida-public/AB6AXuAmokGNT9dkPess-4dSlQej0nOknAkaF13hr9iALpUT98CrgwbaF7_ef8m5sc4rr3dcuySZTnnK6BbTLNadP9ettsuqAFm6Hq4wLFiLxrXZmEYgmSTnJ8eU-LBzttrR6ODS69lfFEYtxJ-VPqL5O180mq5Rx-UPKkYdFmWKtkWVBiY-CYtQnK-l_ruqtNzN0IVYbUkhrxMKzgroX5JjRILSDvcwVKxb8BHCcEdF-_d1';

const hasPhoto=(item:Item)=>item.image && !item.image.includes('logo_thien_long');
const price=(x:Item)=>x.sale??x.price;
type QuantityChange=(id:string,delta:number,quantity:number)=>void;
const MenuDish=memo(function MenuDish({item,quantity,eager,onChange,showImage}:{
  item:Item;quantity:number;eager:boolean;onChange:QuantityChange;showImage:boolean
}){
  const {i18n}=useTranslation();
  const language=i18n.resolvedLanguage||'vi';
  const name=localize(item,'name',language);
  const description=localize(item,'description',language);
  return <article className="om-dish" data-selected={quantity>0 || undefined}>
    {showImage && hasPhoto(item) && <img src={item.image} alt="" loading={eager?'eager':'lazy'} onError={event=>{event.currentTarget.hidden=true}}/>}
    <div className="om-copy">
      <h3>{name}</h3>
      {description && <p>{description}</p>}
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
 const [restaurant,setRestaurant]=useState<{name:string;address:string;acceptingNow?:boolean}>({name:'Thiên Long',address:'Olgastraße 5, 89518 Heidenheim'});
 const paused=restaurant.acceptingNow===false;
 useEffect(()=>{fetch('/api/index?action=restaurant').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setRestaurant).catch(()=>{})},[]);
 const [liveItems,setLiveItems]=useState<Item[]>([]),[menuError,setMenuError]=useState(''),[ready,setReady]=useState(false),[sending,setSending]=useState(false);
 const [promos,setPromos]=useState<Promotion[]>([]);
 useEffect(()=>{fetch('/api/index?action=promotions').then(r=>r.ok?r.json():[]).then(d=>setPromos(Array.isArray(d)?d as Promotion[]:[])).catch(()=>{})},[]);
 const categories=useMemo(()=>['Ưu đãi',...Array.from(new Set(liveItems.map(x=>x.category)))
   .sort((a,b)=>(categoryOrder.get(a)??Infinity)-(categoryOrder.get(b)??Infinity))],[liveItems]);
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
 useEffect(()=>{fetch('/api/index?action=menu').then(r=>{if(!r.ok)throw Error();return r.json()}).then(raw=>{const data=parsePublicMenu(raw);setLiveItems(data.map(item => item.image === legacyBunChaPhoto ? {...item, image: '/restaurant/bun-cha.jpg'} : item));setReady(true)}).catch(()=>{setReady(false);setMenuError('menuError')})},[]);
 const submit=async()=>{
   if(sending||receipt||paused)return;
   setSending(true);
   clearFormError();
   const items=lines.map(({id})=>({id,quantity:cart[id],note:notes[id]?.trim()||undefined}));
   const contact=atTable?{tableNumber:tableNumber.trim(),note:customer.note}:customer;
   try {
     const response=await fetch('/api/index?action=orders',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({...contact,mode,key:requestKey.current,items})});
     const data=await response.json();
     if(response.status===429)return formError(rateLimitMessage(response));
     if(!response.ok)throw Error(data.error);
     const paid=parseOrderReceipt(data);
     track('order',{value:paid.total,currency:'EUR',transaction_id:paid.id});
     setReceipt({...paid,items:items.map((item,i)=>({...item,name:displayName(lines[i])})),
       tableNumber:atTable?tableNumber.trim():undefined, customer:atTable?{name:'',phone:'',note:customer.note}:customer});
     setCart({});
     setNotes({});
     setMode('pickup');
     requestKey.current=crypto.randomUUID();
   } catch {formError(t('sendError'))} finally {setSending(false)}
 };

 const {t,i18n}=useTranslation();
 useEffect(()=>{document.title=t('pageTitle')},[t]);
 const language=i18n.resolvedLanguage||'vi';
 const displayName=(item:Item)=>localize(item,'name',language);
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
 const categoryLabel=(name:string)=>{
   if(defaultCategories.includes(name))return t('category'+defaultCategories.indexOf(name));
   const index=categoryOrder.get(name);
   return index===undefined?name:categoryNames[index][language as 'vi'|'de'|'en']||name;
 };
 const visibleSections=useMemo(()=>{
   const grouped=new Map<string,Item[]>();
   const search=normalize(query.trim());
   for(const item of liveItems){
     if(search&&!normalize([item.name,localize(item,'name',language),item.id].join(' ')).includes(search))continue;
     for(const key of item.sale!==null&&item.category!=='Ưu đãi'?[item.category,'Ưu đãi']:[item.category]){
       let group=grouped.get(key);
       if(!group){group=[];grouped.set(key,group)}
       group.push(item);
     }
   }
   return categories.flatMap((name,index)=>{
     const foods=grouped.get(name);
     if(!foods)return [];
     const photo=foods.length>1&&hasPhoto(foods[0])&&foods.every(item=>item.image===foods[0].image)?foods[0].image:null;
     return [{name,index,foods,photo}];
   });
 },[query,liveItems,categories,language]);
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
         <Button variant="ghost" size="icon" type="button" disabled={sending} aria-label={t('backToMenu')} onClick={()=>location.assign(paths.order)}><ArrowLeft size={18} aria-hidden/></Button>
         <h1>{t('checkoutPage')}</h1>
       </header>
       {menuError || !ready || paused || !lines.length ? (
         <Card className="pc-state">
           <Empty className="pc-empty">
             <EmptyHeader>
               {ready && !menuError ? paused ?
                 <EmptyMedia variant="icon" className="size-14 rounded-full bg-accent text-primary"><Clock3 className="size-7"/></EmptyMedia>
                 : <motion.img src="/restaurant/empty-bag.svg" width="168" height="124" alt=""
                     initial={{opacity:0,scale:.94}} animate={{opacity:1,scale:1}} transition={spring.pop}/>
                 : !menuError && <Spinner className="size-6 text-primary"/>}
               <EmptyTitle role="status">{t(menuError || (!ready?'menuLoading':paused?'orderingPaused':'emptyCheckout'))}</EmptyTitle>
               {ready && !menuError && <EmptyDescription>{paused ? <>{restaurant.name}<br/>{restaurant.address}</> : t('chooseDishes')}</EmptyDescription>}
             </EmptyHeader>
             {(ready || menuError) && <Button asChild size="lg"><a href={paths.order}>{t('backToMenu')}</a></Button>}
           </Empty>
         </Card>
       ) : (
         <form className="pc-grid" onSubmit={event=>{
           event.preventDefault();
           if (validContact && !sending) void submit();
         }}>
           <FieldSet className="block gap-0" disabled={sending}>
             <FieldLegend className="sr-only">{t('cart')}</FieldLegend>
             <AnimatePresence initial={false}>
             {lines.map(item=>{
               const name=displayName(item);
               return <motion.article className="pc-dish" key={item.id}
                 exit={{opacity:0,height:0,paddingBlock:0,transition:transition.collapse}}>

                 <div className="pc-photo">
                   <Soup aria-hidden/>
                   {hasPhoto(item) && <img src={item.image} alt="" onError={event=>{event.currentTarget.hidden=true}}/>}
                 </div>
                 <h3>{name}</h3>
                 <strong><span className="order-amount" key={cart[item.id]}>{money(price(item)*cart[item.id])}</span></strong>
                 <Button variant="ghost" size="sm" type="button" className="pc-line-note" aria-expanded={editing===item.id}
                   aria-label={t('note')+' · '+name} onClick={()=>setEditing(editing===item.id?null:item.id)}>
                   <PencilLine size={14}/><span>{(editing===item.id?'':notes[item.id]?.trim())||t('note')}</span>
                 </Button>
                 <QuantityControl name={name} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta,cart[item.id])}/>
                 <AnimatePresence initial={false}>
                   {editing===item.id && <motion.div className="pc-line-editor"
                     initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}}
                     transition={{height:spring.height,opacity:transition.fade}}>
                     <Textarea rows={2} maxLength={300} autoFocus aria-label={t('note')+' · '+name}
                       placeholder={t('noteExample')} value={notes[item.id]??''}
                       onKeyDown={e=>{if(e.key==='Escape'){setEditing(null);e.currentTarget.closest('article')?.querySelector('button')?.focus()}}}
                       onChange={e=>{const value=e.target.value;setNotes(prev=>({...prev,[item.id]:value}))}}/>
                   </motion.div>}
                 </AnimatePresence>
               </motion.article>
             })}
             </AnimatePresence>
             <ToggleGroup className="pc-modes" type="single" value={mode}
               onValueChange={value=>{if(value==='pickup'||value==='table')setMode(value)}} aria-label={t('fulfillment')}>
               {(['pickup','table'] as const).map(option=>{
                 const Icon=option==='pickup'?Store:Utensils;
                 return <ToggleGroupItem key={option} value={option}>
                   {mode===option && <motion.span className="pc-selected" layoutId="fulfillment" transition={spring.selection}/>}
                   <Icon size={16}/>{t(option==='pickup'?'pickupMode':'tableMode')}
                 </ToggleGroupItem>
               })}
             </ToggleGroup>
             <motion.div className="pc-fields" key={mode} initial={{opacity:0}} animate={{opacity:1}} transition={transition.fade}>
               {atTable?<Field className="gap-1.5">
                 <FieldLabel htmlFor="pc-table">{t('tableNumber')}<em aria-hidden>*</em></FieldLabel>
                 <Input id="pc-table" required autoComplete="off" value={tableNumber} maxLength={16} placeholder={t('tableExample')}
                   onChange={e=>{clearFormError();setTableNumber(e.target.value)}} onBlur={()=>{setTouched(prev=>({...prev,table:true}));if(!validContact)formError(t('tableError'))}}
                   aria-invalid={touched.table&&!validContact||undefined}/>
               </Field>:fields.map(({key,label,autoComplete,min})=>{
                 const invalid=touched[key] && customer[key].trim().length<min;
                 return <Field key={key} className="gap-1.5" data-invalid={invalid||undefined}>
                   <FieldLabel htmlFor={'pc-'+key}>{label}<em aria-hidden>*</em></FieldLabel>
                   <Input id={'pc-'+key} type={key==='phone'?'tel':'text'} autoComplete={autoComplete} required
                     value={customer[key]} aria-invalid={invalid || undefined}
                     onBlur={()=>{setTouched(prev=>({...prev,[key]:true}));if(customer[key].trim().length<min)formError(label+' · '+t('minChars',{min}))}}
                     onChange={e=>{clearFormError();setCustomer({...customer,[key]:e.target.value})}}/>
                 </Field>
               })}
             </motion.div>
             <Collapsible className="pc-note">
               <CollapsibleTrigger asChild>
                 <Button type="button" variant="ghost"><NotebookPen aria-hidden/>{t('orderNote')}<ChevronDown aria-hidden/></Button>
               </CollapsibleTrigger>
               <CollapsibleContent>
                 <Textarea rows={2} maxLength={500} aria-label={t('orderNote')} value={customer.note}
                   onChange={e=>setCustomer({...customer,note:e.target.value})}/>
               </CollapsibleContent>
             </Collapsible>
           </FieldSet>
           <aside className="pc-summary"><Card className="gap-0 py-0"><CardContent>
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
               <MotionButton className="pc-primary" type="submit" disabled={sending || !validContact}
                 whileTap={{scale:0.98}} transition={spring.press}>{sending && <Spinner/>}{t(sending?'sending':atTable?'sendToTable':'placeOrder')}</MotionButton>
             </div>
           </CardContent></Card></aside>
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
         <Button variant="secondary" size="icon" asChild><a href="/" aria-label={restaurant.name}><ArrowLeft/></a></Button>
         <LanguagePicker/>
       </div>
       <h1>{restaurant.name}</h1>
       <p><MapPin size={17}/>{restaurant.address}</p>
     </div>
   </header>
   {paused && <Alert className="om-promo" role="status"><Clock3/><AlertDescription>{t('orderingPaused')}</AlertDescription></Alert>}
   {!paused && featuredPromo && <div className="om-promo"><Tag size={16}/><strong>{featuredPromo.name}</strong>
     {featuredPromo.type==='cart_percent'?' −'+featuredPromo.percent+'%':featuredPromo.type==='cart_amount'?' −'+money(featuredPromo.amount_cents/100):''}
     {!!featuredPromo.min_order_cents && ' · '+t('minimumOrder')+' '+money(featuredPromo.min_order_cents/100)}
     {featuredPromo.display==='limited' && ' · '+featuredPromo.fromTime+'–'+featuredPromo.toTime}
   </div>}
   <div className="om-toolbar">
     <div className="om-wrap">
       <SearchField className="om-search" value={query} onChange={event=>{
           setQuery(event.target.value);
           const before=event.target.closest('.om-toolbar')?.previousElementSibling;
           const bottom=before?.getBoundingClientRect().bottom;
           if(bottom!==undefined && bottom<0) window.scrollBy({top:bottom,behavior:'instant'});
         }} placeholder={t('search')} aria-label={t('search')}/>
       {visibleSections.length>0 && <CategoryRail sections={visibleSections} label={categoryLabel}/>}
     </div>
   </div>
   <div className="om-wrap om-layout">
     <main className="om-catalog" data-filtered={query.length>0 || undefined}>
       {menuError ? <Alert variant="destructive"><AlertDescription>{t(menuError)}</AlertDescription></Alert> : !ready || !visibleSections.length ?
         !ready ? <div role="status" aria-label={t('menuLoading')} className="grid gap-3">
           {[1,2,3,4].map(i=><Skeleton key={i} className="h-20 rounded-xl"/>)}
         </div> : <Empty role="status"><EmptyMedia variant="icon"><Search/></EmptyMedia><EmptyTitle>{t(liveItems.length?'empty':'menuUnavailable')}</EmptyTitle></Empty> :
         visibleSections.map(section=><section id={'category-'+section.index} data-category={section.name} key={section.name}>
           <div className="om-section-title">
             {section.photo&&<img alt="" loading={section===visibleSections[0]?'eager':'lazy'} src={section.photo} onError={event=>{event.currentTarget.hidden=true}}/>}
             <h2>{categoryLabel(section.name)}</h2><Badge variant="secondary">{section.foods.length}</Badge>
           </div>
           {section.foods.map(item=><MenuDish key={item.id} item={item} quantity={cart[item.id]??0}
             showImage={!section.photo} eager={section===visibleSections[0]} onChange={qty}/>)}
         </section>)}
     </main>
     <aside className="om-basket"><Card className="gap-0 py-5"><CardContent className="px-5">
       <h2><ShoppingBag size={22}/>{t('cart')}{count>0 && <Badge variant="secondary">{count}</Badge>}</h2>
       <div className="om-cart-content">
         <AnimatePresence initial={false} mode="popLayout">
         {!lines.length ? <motion.div className="om-empty" key="empty"
           initial={reduced?false:{opacity:0,y:6}} animate={{opacity:1,y:0}}
           exit={{opacity:0}} transition={reduced?transition.instant:transition.fade}><Empty className="gap-2 p-0 md:p-0"><EmptyMedia variant="icon" className="size-12 rounded-full bg-accent text-primary"><Soup/></EmptyMedia><EmptyDescription>{t('emptyCart')}</EmptyDescription></Empty></motion.div> :
         <motion.div key="items" className="om-lines" layoutScroll exit={{opacity:0}} transition={reduced?transition.instant:transition.fade}>
           <AnimatePresence mode="popLayout">
           {lines.map(item=><motion.div className="om-line" key={item.id} layout={reduced?false:'position'}
             initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}}
             exit={{opacity:0,x:reduced?0:12}} transition={reduced?transition.instant:{layout:spring.reflow,y:spring.pop,opacity:transition.fade}}>
           <strong>{displayName(item)}</strong><b><span className="order-amount" key={cart[item.id]}>{money(price(item)*cart[item.id])}</span></b>
           <QuantityControl name={displayName(item)} quantity={cart[item.id]} onChange={delta=>qty(item.id,delta,cart[item.id])}/>
         </motion.div>)}
           </AnimatePresence>
         </motion.div>}
         </AnimatePresence>
       </div>
       {promoDiscount>0 && <p className="om-saving">{promoPick?.promo.name}<b>−{money(promoDiscount)}</b></p>}
       <motion.div layout={reduced?false:"position"} transition={spring.reflow} className="om-total" aria-live="polite"><b>{t('total')}</b><strong><span className="order-amount" key={payable}>{money(payable)}</span></strong></motion.div>
       <MotionButton layout={reduced?false:"position"} transition={spring.reflow} className="om-pay" disabled={paused||!lines.length} onClick={checkout}>{t(paused?'orderClosed':'checkoutPage')}</MotionButton>
     </CardContent></Card></aside>
   </div>
   <AnimatePresence>
   {lines.length>0 && <motion.footer className="om-mobile"
     initial={reduced?false:{y:'100%'}} animate={{y:0}}
     exit={{y:reduced?0:'100%',opacity:0,transition:reduced?transition.instant:transition.drawerOut}}
     transition={reduced?transition.instant:spring.toast}>
     <Button className="om-pay" disabled={paused} onClick={checkout}><ShoppingBag size={19}/><span className="order-amount" key={count}>{count}</span> · {t(paused?'orderClosed':'checkoutPage')}<strong><span className="order-amount" key={payable}>{money(payable)}</span></strong></Button>
   </motion.footer>}
   </AnimatePresence>
 </div></ReducedMotionConfig>
}
