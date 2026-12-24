import {FieldSet,FieldLegend} from '@/components/ui/field';
import {rateLimitMessage,clearFormError,formError} from '@/lib/feedback';
import { SearchField } from '@/components/SearchField';
// Order app: /online-bestellen/ and /checkout. Loaded only there, so the public pages stay small.
import {track} from './consent';
import {translateMenuText} from './lib/menu-translations';
import {CategoryRail} from './CategoryRail';
import {QuantityControl} from './QuantityControl';
import {Select,SelectContent,SelectGroup,SelectItem,SelectLabel,SelectTrigger} from '@/components/ui/select';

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
import { Clock3, ArrowLeft, ChevronDown, NotebookPen, Store, Utensils, PencilLine, PauseCircle, User, Phone, Globe, X, Plus } from 'lucide-react';

import {parseOrderReceipt,type OrderReceipt} from './lib/order-receipt';
import {addMyOrder} from './lib/my-orders';
import {OrderSuccess} from './OrderSuccess';
import categoryNames from './data/order-categories.json';
import {categorySortKey, groupOf, groupLabel as macroGroupLabel} from './data/menu-groups';
import {parsePublicMenu,type PublicMenuItem} from './lib/menu';
import {pickAutoPromotion,isWithinWindow,berlinParts,type Promotion} from './domain/promotions';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShoppingBag, Soup, Tag, MapPin } from 'lucide-react';
import {ReducedMotionConfig, useMotionTokens} from "@animate-ui/react/utils/motion";
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import '@fontsource-variable/inter';
import './menu-market.css';
import './pickup-checkout.css';
import {paths, photos, restaurant as brand} from './landing-content';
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

// The three image tiles under the hero (each jumps to its macro group).
const PHOTO_TILES:{id:string;img:string}[]=[
  {id:'hauptgerichte',img:'/restaurant/landing/lust-ente.webp'},
  {id:'sushi',img:'/restaurant/landing/lust-nudeln.webp'},
  {id:'vorspeisen',img:'/restaurant/landing/karte-suppen.webp'},
];
// Labels for the top-level page tabs (order / address / hours), per language.
const PAGE_TABS:Record<'de'|'vi'|'en',{order:string;address:string;hours:string;account:string;directions:string}>={
  de:{order:'Bestellen',address:'Adresse',hours:'Öffnungszeiten',account:'Konto',directions:'Route planen'},
  vi:{order:'Đặt món',address:'Địa chỉ',hours:'Giờ mở cửa',account:'Tài khoản',directions:'Chỉ đường'},
  en:{order:'Order',address:'Address',hours:'Opening hours',account:'Account',directions:'Get directions'},
};
// Tablets and desktops (≥744px) open on a photo poster beside the restaurant's info card, as Timmo booking does.
const POSTER=[photos.sushi,'/restaurant/landing/lust-ente.webp','/restaurant/landing/karte-suppen.webp','/restaurant/landing/lust-nudeln.webp'];
const INFO_TEXT:Record<'de'|'vi'|'en',{today:string;openNow:string;closedNow:string;closedToday:string;until:string;opensAt:string;call:string;days:string[];clock:string}>={
  de:{today:'Heute',openNow:'Geöffnet',closedNow:'Geschlossen',closedToday:'Geschlossen',until:'bis',opensAt:'öffnet um',call:'Anrufen',days:['So','Mo','Di','Mi','Do','Fr','Sa'],clock:' Uhr'},
  vi:{today:'Hôm nay',openNow:'Đang mở cửa',closedNow:'Đang đóng cửa',closedToday:'Nghỉ',until:'đến',opensAt:'mở lúc',call:'Gọi điện',days:['CN','T2','T3','T4','T5','T6','T7'],clock:''},
  en:{today:'Today',openNow:'Open now',closedNow:'Closed now',closedToday:'Closed',until:'until',opensAt:'opens at',call:'Call',days:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],clock:''},
};
/** Today's opening slots in Berlin and whether the restaurant is open right now. */
function openingStatus(now:Date){
  const {day,time}=berlinParts(now);
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(now);
  const slots=brand.closedDates.includes(date)?[]:brand.openings.find(o=>o.days.includes(day))?.times??[];
  const current=slots.find(([from,to])=>time>=from&&time<to);
  return {day,slots,open:!!current,until:current?.[1],next:slots.find(([from])=>time<from)?.[0]};
}
const LOGO_PLACEHOLDER='/restaurant/logo-thien-long.svg';
const hasPhoto=(item:Item)=>!!item.image && !item.image.includes('logo_thien_long');
const price=(x:Item)=>x.sale??x.price;
// Spice level 0–3. Prefer a restaurant-set `spice` field; until that field exists,
// fall back to detecting "scharf" in the (German) description so the chilli shows on real data.
const SPICE:Record<1|2|3,Record<'de'|'vi'|'en',string>>={
  1:{de:'Leicht scharf',vi:'Hơi cay',en:'Mild'},
  2:{de:'Scharf',vi:'Cay',en:'Spicy'},
  3:{de:'Sehr scharf',vi:'Rất cay',en:'Very spicy'},
};
const HEAT_NOTE:Record<'de'|'vi'|'en',string>={
  de:'Schärfegrad vom Restaurant angegeben: 🌶️ leicht · 🌶️🌶️ scharf · 🌶️🌶️🌶️ sehr scharf.',
  vi:'Độ cay do nhà hàng đặt: 🌶️ hơi cay · 🌶️🌶️ cay · 🌶️🌶️🌶️ rất cay.',
  en:'Spice level set by the restaurant: 🌶️ mild · 🌶️🌶️ spicy · 🌶️🌶️🌶️ very spicy.',
};
const VIEW_CART:Record<'de'|'vi'|'en',string>={de:'Warenkorb ansehen',vi:'Xem giỏ hàng',en:'View cart'};
/** The code the demo accepts (dev only; real codes come by SMS from the backend). */
const DEMO_CODE='123456';
const CHECKOUT_TEXT={
 de:{title:'Kasse',method:'Bestellart',free:'Kostenlos',tableSub:'Du sitzt bereits bei uns im Restaurant.',contact:'Kontakt',
   smsHint:'Wir schicken dir per SMS einen Code, um deine Nummer zu bestätigen.',addNote:'Anmerkung zur Bestellung',optional:'optional',
   payment:'Bezahlung',payOnSite:'Bezahlung im Restaurant',paySub:'Du bezahlst bei der Abholung.',payTableSub:'Du bezahlst wie gewohnt vor Ort.',
   placeOrder:'Zahlungspflichtig bestellen',privacyLead:'Wie wir mit deinen Daten umgehen, steht in unserer',privacyLink:'Datenschutzerklärung',
   back:'Zurück zur Speisekarte',summary:'Deine Bestellung',edit:'Bearbeiten',showSummary:'Bestellübersicht anzeigen',hideSummary:'Bestellübersicht ausblenden',
   vat:'inkl. MwSt.',addItemNote:'Notiz hinzufügen',editItemNote:'Notiz ändern',nameError:'Bitte gib deinen Namen ein.',phoneError:'Bitte gib eine gültige Telefonnummer ein.',
   verifyTitle:'Bestätigungscode eingeben',sentTo:'Wir haben dir eine SMS mit einem 6-stelligen Code geschickt an',codeLabel:'Bestätigungscode',
   resend:'Code erneut senden',resendIn:(s:number)=>`Code erneut senden (${s} s)`,change:'Nummer ändern',
   wrongCode:'Der Code stimmt nicht. Bitte prüfe die SMS und versuche es erneut.',sendFail:'Der Code konnte nicht gesendet werden. Bitte prüfe deine Nummer.',
   sendingCode:'Code wird gesendet…'},
 en:{title:'Checkout',method:'Order type',free:'Free',tableSub:'You’re already seated in the restaurant.',contact:'Contact',
   smsHint:'We’ll text you a code to confirm your number.',addNote:'Note for the kitchen',optional:'optional',
   payment:'Payment',payOnSite:'Pay at the restaurant',paySub:'You pay when you pick up your order.',payTableSub:'You pay at the restaurant as usual.',
   placeOrder:'Place order',privacyLead:'Learn how we handle your data in our',privacyLink:'privacy policy',
   back:'Back to menu',summary:'Your order',edit:'Edit',showSummary:'Show order summary',hideSummary:'Hide order summary',
   vat:'incl. VAT',addItemNote:'Add note',editItemNote:'Edit note',nameError:'Please enter your name.',phoneError:'Please enter a valid phone number.',
   verifyTitle:'Enter verification code',sentTo:'We texted a 6-digit code to',codeLabel:'Verification code',
   resend:'Resend code',resendIn:(s:number)=>`Resend code (${s}s)`,change:'Change number',
   wrongCode:'That code isn’t right. Check the text message and try again.',sendFail:'We couldn’t send the code. Please check your number.',
   sendingCode:'Sending code…'},
 vi:{title:'Thanh toán',method:'Cách nhận món',free:'Miễn phí',tableSub:'Bạn đang ngồi tại nhà hàng.',contact:'Liên hệ',
   smsHint:'Chúng tôi sẽ gửi mã qua SMS để xác minh số điện thoại của bạn.',addNote:'Ghi chú cho nhà bếp',optional:'không bắt buộc',
   payment:'Thanh toán',payOnSite:'Trả tiền tại nhà hàng',paySub:'Bạn trả tiền khi đến lấy món.',payTableSub:'Bạn trả tiền tại nhà hàng như bình thường.',
   placeOrder:'Đặt món',privacyLead:'Cách chúng tôi xử lý dữ liệu của bạn được nêu trong',privacyLink:'chính sách bảo mật',
   back:'Quay lại thực đơn',summary:'Món bạn đã chọn',edit:'Sửa',showSummary:'Xem tóm tắt đơn',hideSummary:'Ẩn tóm tắt đơn',
   vat:'đã gồm VAT',addItemNote:'Thêm ghi chú',editItemNote:'Sửa ghi chú',nameError:'Vui lòng nhập tên.',phoneError:'Vui lòng nhập số điện thoại hợp lệ.',
   verifyTitle:'Nhập mã xác minh',sentTo:'Mã 6 số đã được gửi qua SMS tới',codeLabel:'Mã xác minh',
   resend:'Gửi lại mã',resendIn:(s:number)=>`Gửi lại mã (${s} giây)`,change:'Đổi số',
   wrongCode:'Mã không đúng. Vui lòng kiểm tra SMS và thử lại.',sendFail:'Không gửi được mã. Vui lòng kiểm tra lại số.',
   sendingCode:'Đang gửi mã…'},
};
const PAUSED_SHORT:Record<'de'|'vi'|'en',string>={de:'Zurzeit nicht bestellbar',vi:'Tạm ngừng nhận đơn',en:'Currently unavailable'};
const lang3=(language:string)=>(['de','vi','en'].includes(language)?language:'de') as 'de'|'vi'|'en';
const spiceLabel=(level:number,language:string)=>SPICE[Math.min(Math.max(level,1),3) as 1|2|3][lang3(language)];
function spiceOf(item:Item):number{
  // Restaurant-set field wins when > 0; otherwise fall back to detecting "scharf" in the German text.
  const raw=(item as {spice?:unknown}).spice;
  if(typeof raw==='number'&&Number.isFinite(raw)&&raw>0)return Math.min(Math.round(raw),3);
  const text=(item.description+' '+(item.i18n?.description?.de??'')).toLowerCase();
  if(/extra scharf|sehr scharf/.test(text))return 3;
  if(/leicht scharf|etwas scharf/.test(text))return 1;
  if(/scharf/.test(text))return 2;
  if(/pikant/.test(text))return 1;
  return 0;
}
type QuantityChange=(id:string,delta:number,quantity:number)=>void;
const MenuDish=memo(function MenuDish({item,quantity,eager,paused,onChange,onOpen,thumbSrc,thumbLogo}:{
  item:Item;quantity:number;eager:boolean;paused:boolean;onChange:QuantityChange;onOpen:(item:Item)=>void;thumbSrc:string;thumbLogo:boolean
}){
  const {i18n}=useTranslation();
  const language=i18n.resolvedLanguage||'vi';
  const name=localize(item,'name',language);
  const description=localize(item,'description',language);
  const heat=spiceOf(item);
  const open=()=>onOpen(item);
  return <article className="om-dish" data-selected={quantity>0 || undefined}>
    <img className="om-dish-thumb" src={thumbSrc} data-logo={thumbLogo?true:undefined} alt="" loading={eager?'eager':'lazy'} onClick={open} onError={event=>{event.currentTarget.hidden=true}}/>
    <div className="om-copy" role="button" tabIndex={0} onClick={open}
      onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open()}}}>
      <h3>{name}{heat>0 && <span className="om-heat-badge" title={spiceLabel(heat,language)} aria-label={spiceLabel(heat,language)}>{'🌶️'.repeat(Math.min(heat,3))}</span>}</h3>
      {description && <p>{description}</p>}
    </div>
    <div className="om-price"><strong>{money(price(item))}</strong>
      {price(item)<item.price && <del>{money(item.price)}</del>}
    </div>
    <QuantityControl quantity={quantity} name={name} addDisabled={paused} onChange={delta=>onChange(item.id,delta,quantity)}/>
  </article>;
});

// German and English first: most guests ordering online are not Vietnamese.
const LANGUAGES=[{code:'de',label:'Deutsch'},{code:'en',label:'English'},{code:'vi',label:'Tiếng Việt'}] as const;
function LanguagePicker(){
 const {i18n,t}=useTranslation();
 const language=i18n.resolvedLanguage??'vi';
 return <div className="language-picker">
  <Select value={language} onValueChange={code=>{void i18n.changeLanguage(code);document.documentElement.lang=code}}>
   <SelectTrigger className="language-trigger" aria-label={t('language')}>
    <Globe className="language-globe" aria-hidden/>
    <span className="language-current">{language.toUpperCase()}</span>
   </SelectTrigger>
   <SelectContent position="popper" align="end" sideOffset={8} collisionPadding={12} className="language-menu">
    <SelectGroup>
     <SelectLabel className="language-menu-title"><Globe aria-hidden/>{t('language')}</SelectLabel>
     {LANGUAGES.map(({code,label})=><SelectItem key={code} value={code} className="language-option">
      <span className="language-code">{code.toUpperCase()}</span>{label}
     </SelectItem>)}
    </SelectGroup>
   </SelectContent>
  </Select>
 </div>;
}
/**
 * Dev-only demo: opening /online-bestellen/?demo on a local dev server treats the restaurant as open and fakes the
 * order request, so the whole ordering flow can be clicked through without sending a real order. `?demo=0` ends it.
 */
function orderDemo(){
 if(!import.meta.env.DEV||typeof window==='undefined'||!['127.0.0.1','localhost','[::1]'].includes(location.hostname))return false;
 try {
   const q=new URLSearchParams(location.search);
   if(q.has('demo'))sessionStorage.setItem('order-demo',q.get('demo')==='0'?'':'1');
   return sessionStorage.getItem('order-demo')==='1';
 } catch {return false}
}
export function Storefront(){
 const [demo]=useState(orderDemo);
 const [restaurant,setRestaurant]=useState<{name:string;address:string;acceptingNow?:boolean}>({name:'Thiên Long',address:'Olgastraße 5, 89518 Heidenheim'});
 const paused=restaurant.acceptingNow===false;
 useEffect(()=>{fetch('/api/index?action=restaurant').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>setRestaurant(demo?{...data,acceptingNow:true}:data)).catch(()=>{})},[demo]);
 const [liveItems,setLiveItems]=useState<Item[]>([]),[menuError,setMenuError]=useState(''),[ready,setReady]=useState(false),[sending,setSending]=useState(false);
 const [promos,setPromos]=useState<Promotion[]>([]);
 useEffect(()=>{fetch('/api/index?action=promotions').then(r=>r.ok?r.json():[]).then(d=>setPromos(Array.isArray(d)?d as Promotion[]:[])).catch(()=>{})},[]);
 const categories=useMemo(()=>['Ưu đãi',...Array.from(new Set(liveItems.map(x=>x.category)))
   .sort((a,b)=>(categorySortKey(a)-categorySortKey(b))||((categoryOrder.get(a)??Infinity)-(categoryOrder.get(b)??Infinity)))],[liveItems]);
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
 // Pickup orders need a phone code: requestCode texts one to the guest, submit(code) sends it with the order.
 const [summaryOpen,setSummaryOpen]=useState(false);
 const [verifyOpen,setVerifyOpen]=useState(false),[code,setCode]=useState(''),[codeError,setCodeError]=useState('');
 const [codeSending,setCodeSending]=useState(false),[resendAt,setResendAt]=useState(0),[tick,setTick]=useState(()=>Date.now());
 useEffect(()=>{
   if(!verifyOpen)return;
   const timer=setInterval(()=>setTick(Date.now()),1000);
   const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setVerifyOpen(false)};
   document.addEventListener('keydown',onKey);
   const previous=document.body.style.overflow;document.body.style.overflow='hidden';
   return ()=>{clearInterval(timer);document.removeEventListener('keydown',onKey);document.body.style.overflow=previous};
 },[verifyOpen]);
 // The confirmation starts at the top, after the code dialog has let go of the page scroll.
 useEffect(()=>{if(receipt)window.scrollTo({top:0})},[receipt]);
 const requestCode=async()=>{
   if(codeSending)return;
   const CO=CHECKOUT_TEXT[lang3(language)];
   setCodeSending(true);setCodeError('');clearFormError();
   try {
     if(demo)await new Promise(resolve=>setTimeout(resolve,500));
     else {
       const response=await fetch('/api/index?action=phone-code',{method:'POST',headers:{'Content-Type':'application/json'},
         body:JSON.stringify({phone:customer.phone.trim()})});
       if(response.status===429){const message=rateLimitMessage(response);verifyOpen?setCodeError(message):formError(message);return}
       if(!response.ok)throw Error();
     }
     setCode('');setResendAt(Date.now()+30_000);setTick(Date.now());setVerifyOpen(true);
   } catch {verifyOpen?setCodeError(CO.sendFail):formError(CO.sendFail)} finally {setCodeSending(false)}
 };
 const submit=async(phoneCode?:string)=>{
   if(sending||receipt||paused)return;
   setSending(true);
   clearFormError();
   const CO=CHECKOUT_TEXT[lang3(language)];
   const wrongCode=()=>{setCodeError(CO.wrongCode);setCode('')};
   const items=lines.map(({id})=>({id,quantity:cart[id],note:notes[id]?.trim()||undefined}));
   const contact=atTable?{tableNumber:tableNumber.trim(),note:customer.note}:customer;
   try {
     let paid;
     if(demo){
       // Demo: nothing is sent; wait a moment so the sending state shows, then answer like the server would.
       await new Promise(resolve=>setTimeout(resolve,900));
       if(!atTable && phoneCode!==DEMO_CODE)return wrongCode();
       paid={id:crypto.randomUUID(),total:payable};
     } else {
       const response=await fetch('/api/index?action=orders',{method:'POST',headers:{'Content-Type':'application/json'},
         body:JSON.stringify({...contact,mode,key:requestKey.current,items,...(phoneCode?{phoneCode}:{})})});
       const data=await response.json();
       if(response.status===429)return formError(rateLimitMessage(response));
       if(response.status===401||data.error==='invalid_code')return wrongCode();
       if(!response.ok)throw Error(data.error);
       paid=parseOrderReceipt(data);
       addMyOrder({id:paid.id,total:paid.total,at:Date.now(),items:items.map((item,i)=>({name:displayName(lines[i]),quantity:item.quantity}))});
       track('order',{value:paid.total,currency:'EUR',transaction_id:paid.id});
     }
     setReceipt({...paid,items:items.map((item,i)=>({...item,name:displayName(lines[i]),total:price(lines[i])*item.quantity,thumb:thumbFor(lines[i])})),
       tableNumber:atTable?tableNumber.trim():undefined, customer:atTable?{name:'',phone:'',note:customer.note}:customer});
     setVerifyOpen(false);
     setCart({});
     setNotes({});
     setMode('pickup');
     requestKey.current=crypto.randomUUID();
   } catch {formError(t('sendError'));if(phoneCode)setCodeError(t('sendError'))} finally {setSending(false)}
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
 // Images reused across two or more dishes are category/mood photos, not a dish's own picture.
 const sharedImages=useMemo(()=>{
   const counts=new Map<string,number>();
   for(const item of liveItems)if(hasPhoto(item))counts.set(item.image,(counts.get(item.image)||0)+1);
   return new Set([...counts].filter(([,n])=>n>1).map(([k])=>k));
 },[liveItems]);
 // A dish shows its own photo only when that photo is unique to it; otherwise it falls back to the logo.
 const thumbFor=(item:Item)=>hasPhoto(item)&&!sharedImages.has(item.image)
   ?{src:item.image,logo:false}:{src:LOGO_PLACEHOLDER,logo:true};
 // Cluster the fine category sections into the macro groups the nav/tabs show.
 const groups=useMemo(()=>{
   const out:{id:string;index:number;sections:typeof visibleSections}[]=[];
   for(const section of visibleSections){
     const id=section.name==='Ưu đãi'?'angebote':groupOf(section.name);
     const last=out[out.length-1];
     if(last&&last.id===id)last.sections.push(section);
     else out.push({id,index:out.length,sections:[section]});
   }
   return out;
 },[visibleSections]);
 const groupTitle=(id:string)=>id==='angebote'?t('category0'):macroGroupLabel(id,language);
 // On every screen size, show one macro group at a time (tap a tab to switch) instead of one endless scroll
 // of 300+ dishes. A search shows its matches from all groups together.
 const [activeCat,setActiveCat]=useState(0);
 const [view,setView]=useState<'order'|'address'|'hours'>('order');
 const [detail,setDetail]=useState<Item|null>(null);
 useEffect(()=>{
   if(!detail)return;
   const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setDetail(null)};
   document.addEventListener('keydown',onKey);
   const previous=document.body.style.overflow;document.body.style.overflow='hidden';
   return ()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=previous};
 },[detail]);
 // From 744px the info card shows address and hours beside the poster, so the page tabs go away.
 const [isWide,setIsWide]=useState(false);
 useEffect(()=>{
   const mq=matchMedia('(min-width: 744px)');
   const sync=()=>setIsWide(mq.matches);
   sync();
   mq.addEventListener('change',sync);
   return ()=>mq.removeEventListener('change',sync);
 },[]);
 // Re-render once a minute so "open now / closed" stays right while the page is open.
 const [clock,setClock]=useState(()=>new Date());
 useEffect(()=>{const id=setInterval(()=>setClock(new Date()),60_000);return ()=>clearInterval(id)},[]);
 const oneGroup=!query.trim();
 const activeGroup=groups.find(g=>g.index===activeCat)??groups[0];
 const shownGroups=oneGroup&&activeGroup?[activeGroup]:groups;
 const jumpToGroup=(index:number)=>{setActiveCat(index);requestAnimationFrame(()=>document.getElementById('category-'+index)?.scrollIntoView({behavior:'smooth',block:'start'}));};
 const count=Object.values(cart).reduce((a,b)=>a+b,0),total=liveItems.reduce((sum,x)=>sum+price(x)*(cart[x.id]??0),0);
 const now=berlinParts();
 const promoPick=promos.length?pickAutoPromotion(promos,{day:now.day,time:now.time,subtotalCents:Math.round(total*100),orderMode:mode}):null;
 const promoDiscount=promoPick?promoPick.discountCents/100:0;
 const payable=total-promoDiscount;
 const featuredPromo=promos.find(p=>(p.orderMode==='any'||p.orderMode===mode)&&isWithinWindow(p,now));
 const qty=useCallback<QuantityChange>((id,d,quantity)=>{
   // While ordering is paused nothing goes into the cart; taking things out still works.
   if(d>0 && paused)return;
   if(d<0 && quantity+d<=0){
     setNotes(prev=>{const next={...prev};delete next[id];return next});
     setEditing(current=>current===id?null:current);
   }
   setCart(c=>({...c,[id]:Math.max(0,(c[id]??0)+d)}));
 },[paused]);
 const lines=liveItems.filter(x=>cart[x.id]>0);
 // Phones and iPad portrait have no basket column: the bottom bar opens the basket as a sheet.
 const [cartOpen,setCartOpen]=useState(false);
 useEffect(()=>{if(!lines.length)setCartOpen(false)},[lines.length]);
 useEffect(()=>{
   if(!cartOpen)return;
   const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setCartOpen(false)};
   document.addEventListener('keydown',onKey);
   const previous=document.body.style.overflow;document.body.style.overflow='hidden';
   return ()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=previous};
 },[cartOpen]);
 const [touched,setTouched]=useState<Partial<Record<keyof typeof customer|'table',boolean>>>({});
 if (location.pathname.replace(/\/$/, '') === '/checkout') {
   const subtotal = lines.reduce((sum, item) => sum + item.price * cart[item.id], 0);
   const fields = [
     {key:'name', label:t('name'), autoComplete:'name', min:2},
     {key:'phone', label:t('phone'), autoComplete:'tel', min:7},
   ] as const;
   const validContact = atTable ? /^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(tableNumber.trim()) : fields.every(({key,min})=>customer[key].trim().length>=min);
   const CO=CHECKOUT_TEXT[lang3(language)];
   const secondsLeft=Math.max(0,Math.ceil((resendAt-tick)/1000));
   const busy=sending||codeSending;
   const header=<header className="pc-header">
     <div className="pc-header-in">
       <a className="pc-brand" href={paths.order} aria-label={t('backToMenu')} aria-disabled={sending||undefined}
         onClick={event=>{if(sending)event.preventDefault()}}>
         <ArrowLeft className="pc-brand-back" aria-hidden/>
         <img src="/restaurant/logo-thien-long-tile.svg" alt=""/>
         <span>{restaurant.name}</span>
       </a>
       <LanguagePicker/>
     </div>
   </header>;
   if (receipt) return <ReducedMotionConfig><main className="order-menu pickup-checkout">
     {header}
     <OrderSuccess receipt={receipt} name={restaurant.name} address={restaurant.address} onClose={()=>location.assign(paths.order)}/>
   </main></ReducedMotionConfig>;

   const fieldError=(key:'name'|'phone')=>key==='name'?CO.nameError:CO.phoneError;
   const focusFirstInvalid=()=>{
     setTouched({name:true,phone:true,table:true});
     const id=atTable?'pc-table':'pc-'+(fields.find(({key,min})=>customer[key].trim().length<min)?.key??'name');
     requestAnimationFrame(()=>document.getElementById(id)?.focus());
   };
   const itemCount=lines.reduce((sum,item)=>sum+cart[item.id],0);

   return <ReducedMotionConfig><main className="order-menu pickup-checkout">
     {header}
     {menuError || !ready || paused || !lines.length ? (
       <div className="pc-state-wrap"><Card className="pc-state">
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
       </Card></div>
     ) : (
       <div className="pc-layout">
         {/* Order summary: grey side panel on wide screens, a collapsible bar at the top on phones. */}
         <aside className="pc-aside" data-open={summaryOpen||undefined} aria-label={CO.summary}>
           <button type="button" className="pc-summary-toggle" aria-expanded={summaryOpen} aria-controls="pc-summary"
             onClick={()=>setSummaryOpen(open=>!open)}>
             <ShoppingBag aria-hidden/>
             <span>{summaryOpen?CO.hideSummary:CO.showSummary}</span>
             <ChevronDown className="pc-summary-chevron" aria-hidden/>
             <strong>{money(payable)}</strong>
           </button>
           <div className="pc-aside-in" id="pc-summary">
             <div className="pc-summary-head">
               <h2>{CO.summary} <span>({itemCount})</span></h2>
               <a className="pc-link" href={paths.order}>{CO.edit}</a>
             </div>
             <ul className="pc-items">
               <AnimatePresence initial={false}>
               {lines.map(item=>{
                 const name=displayName(item);
                 const th=thumbFor(item);
                 const unit=price(item);
                 const note=notes[item.id]?.trim();
                 return <motion.li className="pc-item" key={item.id} exit={{opacity:0,height:0,transition:transition.collapse}}>
                   <span className="pc-item-thumb">
                     <img src={th.src} data-logo={th.logo||undefined} alt=""/>
                     <b aria-label={`${cart[item.id]} ×`}>{cart[item.id]}</b>
                   </span>
                   <div className="pc-item-copy">
                     <span className="pc-item-name">{name}</span>
                     <span className="pc-item-meta">{money(unit)}{unit<item.price && <del>{money(item.price)}</del>}</span>
                     {note && editing!==item.id && <span className="pc-item-note">„{note}“</span>}
                     <button type="button" className="pc-link pc-item-notebtn" disabled={sending} aria-expanded={editing===item.id}
                       onClick={()=>setEditing(editing===item.id?null:item.id)}>{note?CO.editItemNote:CO.addItemNote}</button>
                     <AnimatePresence initial={false}>
                       {editing===item.id && <motion.div className="pc-item-editor"
                         initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}}
                         transition={{height:spring.height,opacity:transition.fade}}>
                         <Textarea rows={2} maxLength={300} autoFocus aria-label={t('note')+' · '+name}
                           placeholder={t('noteExample')} value={notes[item.id]??''}
                           onKeyDown={e=>{if(e.key==='Escape'){setEditing(null)}}}
                           onBlur={()=>setEditing(current=>current===item.id?null:current)}
                           onChange={e=>{const value=e.target.value;setNotes(prev=>({...prev,[item.id]:value}))}}/>
                       </motion.div>}
                     </AnimatePresence>
                   </div>
                   <span className="pc-item-price"><span className="order-amount" key={cart[item.id]}>{money(unit*cart[item.id])}</span></span>
                 </motion.li>
               })}
               </AnimatePresence>
             </ul>
             <dl className="pc-totals">
               <div><dt>{t('subtotal')}</dt><dd>{money(subtotal)}</dd></div>
               {subtotal>total && <div className="pc-saving"><dt>{t('discount')}</dt><dd>−{money(subtotal-total)}</dd></div>}
               {promoPick && promoDiscount>0 && <div className="pc-saving"><dt>{promoPick.promo.name}</dt><dd>−{money(promoDiscount)}</dd></div>}
               {!atTable && <div><dt>{t('pickupMode')}</dt><dd>{CO.free}</dd></div>}
             </dl>
             <div className="pc-grand" aria-live="polite">
               <span>{t('total')}<small>{CO.vat}</small></span>
               <strong><span className="order-amount" key={payable}>{money(payable)}</span></strong>
             </div>
           </div>
         </aside>

         <form className="pc-form" noValidate onSubmit={event=>{
           event.preventDefault();
           if (busy) return;
           if (!validContact) return focusFirstInvalid();
           // Table guests are in the restaurant; pickup guests confirm their phone number first.
           if (atTable) void submit(); else void requestCode();
         }}>
           <FieldSet className="pc-form-in gap-0" disabled={sending}>
             <FieldLegend className="sr-only">{CO.title}</FieldLegend>
             <h1 className="pc-title">{CO.title}</h1>

             <section className="pc-section" aria-labelledby="pc-method-title">
               <h2 id="pc-method-title">{CO.method}</h2>
               <div className="pc-options" role="radiogroup" aria-labelledby="pc-method-title">
                 <label className="pc-option" data-checked={!atTable||undefined}>
                   <input type="radio" name="pc-mode" value="pickup" checked={!atTable} onChange={()=>setMode('pickup')}/>
                   <span className="pc-radio" aria-hidden/>
                   <span className="pc-option-copy"><b>{t('pickupMode')}</b><small>{restaurant.name} · {restaurant.address}</small></span>
                   <span className="pc-option-end">{CO.free}</span>
                 </label>
                 <label className="pc-option" data-checked={atTable||undefined}>
                   <input type="radio" name="pc-mode" value="table" checked={atTable} onChange={()=>setMode('table')}/>
                   <span className="pc-radio" aria-hidden/>
                   <span className="pc-option-copy"><b>{t('tableMode')}</b><small>{CO.tableSub}</small></span>
                 </label>
               </div>
             </section>

             <section className="pc-section" aria-labelledby="pc-contact-title">
               <h2 id="pc-contact-title">{atTable?t('tableNumber'):CO.contact}</h2>
               <div className="pc-fields">
                 {atTable ? <Field className="gap-1.5" data-invalid={touched.table&&!validContact||undefined}>
                   <FieldLabel htmlFor="pc-table">{t('tableNumber')}</FieldLabel>
                   <Input id="pc-table" autoComplete="off" value={tableNumber} maxLength={16} placeholder={t('tableExample')}
                     aria-invalid={touched.table&&!validContact||undefined} aria-describedby={touched.table&&!validContact?'pc-table-error':undefined}
                     onChange={e=>setTableNumber(e.target.value)} onBlur={()=>setTouched(prev=>({...prev,table:true}))}/>
                   {touched.table&&!validContact && <p className="pc-error" id="pc-table-error">{t('tableError')}</p>}
                 </Field> : fields.map(({key,label,autoComplete,min})=>{
                   const invalid=!!touched[key] && customer[key].trim().length<min;
                   const describedBy=[invalid?`pc-${key}-error`:'',key==='phone'?'pc-phone-help':''].filter(Boolean).join(' ')||undefined;
                   return <Field key={key} className="gap-1.5" data-invalid={invalid||undefined}>
                     <FieldLabel htmlFor={'pc-'+key}>{label}</FieldLabel>
                     <Input id={'pc-'+key} type={key==='phone'?'tel':'text'} autoComplete={autoComplete}
                       inputMode={key==='phone'?'tel':undefined} placeholder={key==='phone'?'0151 23456789':undefined}
                       value={customer[key]} aria-invalid={invalid||undefined} aria-describedby={describedBy}
                       onBlur={()=>setTouched(prev=>({...prev,[key]:true}))}
                       onChange={e=>setCustomer({...customer,[key]:e.target.value})}/>
                     {invalid && <p className="pc-error" id={`pc-${key}-error`}>{fieldError(key)}</p>}
                   </Field>
                 })}
               </div>
               {!atTable && <p className="pc-help" id="pc-phone-help">{CO.smsHint}</p>}
               <Collapsible className="pc-note" defaultOpen={!!customer.note}>
                 <CollapsibleTrigger asChild>
                   <button type="button" className="pc-link pc-note-toggle"><Plus aria-hidden/>{CO.addNote} <span>({CO.optional})</span></button>
                 </CollapsibleTrigger>
                 <CollapsibleContent>
                   <Textarea rows={3} maxLength={500} aria-label={CO.addNote} placeholder={t('noteExample')} value={customer.note}
                     onChange={e=>setCustomer({...customer,note:e.target.value})}/>
                 </CollapsibleContent>
               </Collapsible>
             </section>

             <section className="pc-section" aria-labelledby="pc-payment-title">
               <h2 id="pc-payment-title">{CO.payment}</h2>
               <div className="pc-paybox">
                 <Store aria-hidden/>
                 <span><b>{CO.payOnSite}</b><small>{atTable?CO.payTableSub:CO.paySub}</small></span>
               </div>
             </section>

             {/* Phones and tablets: the summary is folded away at the top, so the total sits right above the button. */}
             <div className="pc-form-total" aria-hidden><span>{t('total')}<small>{CO.vat}</small></span><strong>{money(payable)}</strong></div>
             <MotionButton className="pc-submit" type="submit" disabled={busy} whileTap={{scale:0.985}} transition={spring.press}>
               {busy && <Spinner/>}
               <span>{codeSending?CO.sendingCode:sending?t('sending'):CO.placeOrder}</span>
               {!busy && <span className="pc-submit-amount">{money(payable)}</span>}
             </MotionButton>
             <p className="pc-legal">{CO.privacyLead} <a href={paths.privacy}>{CO.privacyLink}</a>.</p>
             <a className="pc-back pc-link" href={paths.order}><ArrowLeft aria-hidden/>{CO.back}</a>
           </FieldSet>
         </form>
       </div>
     )}
     <AnimatePresence>
       {verifyOpen && <motion.div className="pc-otp" role="dialog" aria-modal="true" aria-labelledby="pc-otp-title"
         initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={transition.fade}
         onPointerDown={event=>{if(event.target===event.currentTarget&&!sending)setVerifyOpen(false)}}>
         <motion.div className="pc-otp-card" initial={{y:24,opacity:0}} animate={{y:0,opacity:1}} exit={{y:24,opacity:0,transition:transition.drawerOut}} transition={spring.toast}>
           <button type="button" className="pc-otp-close" aria-label={t('close')} disabled={sending} onClick={()=>setVerifyOpen(false)}><X aria-hidden/></button>
           <h2 id="pc-otp-title">{CO.verifyTitle}</h2>
           <p className="pc-otp-sub">{CO.sentTo} <strong>{customer.phone.trim()}</strong>.</p>
           <label className="pc-otp-cells" data-error={codeError?true:undefined} data-busy={sending||undefined}>
             <input autoFocus value={code} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6}
               aria-label={CO.codeLabel} aria-invalid={codeError?true:undefined} readOnly={sending}
               onChange={event=>{
                 const value=event.target.value.replace(/\D/g,'').slice(0,6);
                 setCode(value);setCodeError('');
                 if(value.length===6&&!sending)void submit(value);
               }}/>
             {Array.from({length:6},(_,i)=><span key={i} aria-hidden data-filled={i<code.length||undefined}
               data-current={i===Math.min(code.length,5)||undefined}>{code[i]??''}</span>)}
           </label>
           <p className="pc-otp-status" role={codeError?'alert':'status'}>
             {sending ? <><Spinner/>{t('sending')}</> : codeError}
           </p>
           <div className="pc-otp-actions">
             <button type="button" className="pc-link" disabled={secondsLeft>0||codeSending||sending} onClick={()=>void requestCode()}>
               {codeSending?CO.sendingCode:secondsLeft>0?CO.resendIn(secondsLeft):CO.resend}
             </button>
             <span aria-hidden>·</span>
             <button type="button" className="pc-link" disabled={sending}
               onClick={()=>{setVerifyOpen(false);requestAnimationFrame(()=>document.getElementById('pc-phone')?.focus())}}>{CO.change}</button>
           </div>
           {demo && <p className="pc-otp-demo">Demo · Code {DEMO_CODE}</p>}
         </motion.div>
       </motion.div>}
     </AnimatePresence>
   </main></ReducedMotionConfig>;
 }
 const checkout=()=>location.assign('/checkout');
 const L=PAGE_TABS[(language as 'de'|'vi'|'en')]??PAGE_TABS.vi;
 const I=INFO_TEXT[lang3(language)];
 const dayName=(d:number)=>I.days[d];
 const dayRange=(days:number[])=>days.length>1?dayName(days[0])+'–'+dayName(days[days.length-1]):dayName(days[0]);
 const slotText=(times:string[][])=>times.map(([a,b])=>a+'–'+b).join(', ')+I.clock;
 const status=openingStatus(clock);
 const pageView=isWide?'order':view;
 const directionsUrl='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(restaurant.address);
 // Basket body, shared by the desktop column and the sheet the phone bar opens.
 const basket=(inSheet:boolean)=><>
       <header className="om-basket-head">
         <h2><ShoppingBag size={20}/>{t('cart')}</h2>
         <div className="om-basket-head-end">
           {count>0 && <span className="om-basket-count"><span className="order-amount" key={count}>{count}</span> {t('items')}</span>}
           {inSheet && <button type="button" className="om-basket-close" onClick={()=>setCartOpen(false)} aria-label={t('close')}><X size={18}/></button>}
         </div>
       </header>
       <div className="om-cart-content">
         <AnimatePresence initial={false} mode="popLayout">
         {!lines.length ? <motion.div className="om-empty" key="empty"
           initial={reduced?false:{opacity:0,y:6}} animate={{opacity:1,y:0}}
           exit={{opacity:0}} transition={reduced?transition.instant:transition.fade}><Empty className="gap-3 p-0 md:p-0"><EmptyMedia variant="icon" className="om-empty-icon"><Soup/></EmptyMedia><EmptyDescription>{t('emptyCart')}</EmptyDescription></Empty></motion.div> :
         <motion.div key="items" className="om-lines" layoutScroll exit={{opacity:0}} transition={reduced?transition.instant:transition.fade}>
           <AnimatePresence mode="popLayout">
           {lines.map(item=>{const th=thumbFor(item);const name=displayName(item);return <motion.div className="om-line" key={item.id} layout={reduced?false:'position'}
             initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}}
             exit={{opacity:0,x:reduced?0:12}} transition={reduced?transition.instant:{layout:spring.reflow,y:spring.pop,opacity:transition.fade}}>
             <img className="om-line-thumb" src={th.src} data-logo={th.logo||undefined} alt="" loading="lazy"/>
             <div className="om-line-copy">
               <strong>{name}</strong>
               <small>{money(price(item))}{price(item)<item.price && <del>{money(item.price)}</del>}</small>
               {notes[item.id] && <em><NotebookPen size={12} aria-hidden/>{notes[item.id]}</em>}
             </div>
             <b className="om-line-total"><span className="order-amount" key={cart[item.id]}>{money(price(item)*cart[item.id])}</span></b>
             <QuantityControl name={name} quantity={cart[item.id]} addDisabled={paused} onChange={delta=>qty(item.id,delta,cart[item.id])}/>
           </motion.div>})}
           </AnimatePresence>
         </motion.div>}
         </AnimatePresence>
       </div>
       <motion.footer layout={reduced?false:"position"} transition={spring.reflow} className="om-basket-foot">
         {promoDiscount>0 && <>
           <p className="om-subtotal"><span>{t('subtotal')}</span><span>{money(total)}</span></p>
           <p className="om-saving"><span><Tag size={14} aria-hidden/>{promoPick?.promo.name}</span><b>−{money(promoDiscount)}</b></p>
         </>}
         <div className="om-total" aria-live="polite"><b>{t('total')}</b><strong><span className="order-amount" key={payable}>{money(payable)}</span></strong></div>
         {paused
           ? <p className="om-basket-paused" role="status"><PauseCircle size={16} aria-hidden/>{PAUSED_SHORT[lang3(language)]}</p>
           : <MotionButton className="om-pay om-basket-pay" disabled={!lines.length} onClick={checkout}>
               <span>{t('checkoutPage')}</span>
               {lines.length>0 && <strong><span className="order-amount" key={payable}>{money(payable)}</span></strong>}
             </MotionButton>}
         <p className="om-basket-note"><Store size={14} aria-hidden/>{t('pickupMode')} · {restaurant.address}</p>
       </motion.footer>
 </>;
 return <ReducedMotionConfig><div className="order-menu">
   <header className="om-bar">
     <div className="om-wrap">
       <Button variant="secondary" size="icon" asChild><a href="/" aria-label={restaurant.name}><ArrowLeft/></a></Button>
       <div className="om-bar-actions">
         <LanguagePicker/>
         <a className="om-account" href="/konto/" aria-label={L.account}><User size={20}/></a>
       </div>
     </div>
   </header>
   <nav className="om-pagetabs">
     <div className="om-wrap">
       <button type="button" className={view==='order'?'is-active':undefined} aria-current={view==='order'||undefined} onClick={()=>setView('order')}>{L.order}</button>
       <button type="button" className={view==='address'?'is-active':undefined} aria-current={view==='address'||undefined} onClick={()=>setView('address')}>{L.address}</button>
       <button type="button" className={view==='hours'?'is-active':undefined} aria-current={view==='hours'||undefined} onClick={()=>setView('hours')}>{L.hours}</button>
     </div>
   </nav>
   {pageView==='address' && <section className="om-panel"><div className="om-wrap"><div className="om-infocard">
     <h2>{L.address}</h2>
     <p className="om-infoline"><MapPin size={18}/>{restaurant.address}</p>
     <p className="om-infoline"><Phone size={18}/><a href={brand.phoneHref}>{brand.phone}</a></p>
     <a className="om-infobtn" href={directionsUrl} target="_blank" rel="noopener noreferrer">{L.directions}</a>
   </div></div></section>}
   {pageView==='hours' && <section className="om-panel"><div className="om-wrap"><div className="om-infocard">
     <h2>{L.hours}</h2>
     <div className="om-hours">{brand.openings.map(o=>{const label=dayRange(o.days);return <div key={label}><span>{label}</span><span>{slotText(o.times)}</span></div>;})}</div>
   </div></div></section>}
   {pageView==='order' && <>
   {!query.trim() && <section className="om-showcase" aria-label={restaurant.name}>
     <div className="om-poster">
       {POSTER.map((src,index)=><img key={src} src={src} alt="" loading={index<2?'eager':'lazy'}/>)}
     </div>
     <div className="om-info">
       <div className="om-info-head">
         <span className="om-hp-logo"><img src="/restaurant/logo-thien-long-tile.svg" alt=""/></span>
         <div className="om-info-brand">
           <h2>{restaurant.name}</h2>
           <a href={directionsUrl} target="_blank" rel="noopener noreferrer"><MapPin size={15}/>{restaurant.address}</a>
         </div>
       </div>
       <div className="om-info-today">
         <span className="om-info-label">{I.today}</span>
         <strong>{status.slots.length?slotText(status.slots):I.closedToday}</strong>
         {status.slots.length>0 && <span className="om-info-status" data-open={status.open||undefined}>
           {status.open?I.openNow+' · '+I.until+' '+status.until+I.clock:status.next?I.closedNow+' · '+I.opensAt+' '+status.next+I.clock:I.closedNow}
         </span>}
       </div>
       <div className="om-info-hours" role="list" aria-label={L.hours}>
         {brand.openings.map(o=>{const label=dayRange(o.days);return <div role="listitem" key={label} data-today={o.days.includes(status.day)||undefined}>
           <span>{label}</span><span>{slotText(o.times)}</span>
         </div>;})}
       </div>
       <div className="om-info-actions">
         <a href={brand.phoneHref}><Phone size={16}/>{I.call}</a>
         <a href={directionsUrl} target="_blank" rel="noopener noreferrer"><MapPin size={16}/>{L.directions}</a>
       </div>
     </div>
   </section>}
   {!query.trim() && <section className="om-hero-promo">
     <div className="om-hp-text">
       <span className="om-hp-logo"><img src="/restaurant/logo-thien-long-tile.svg" alt=""/></span>
       <div className="om-hp-brand">
         <h2 className="om-hp-title">{restaurant.name}</h2>
         <p className="om-hp-sub"><MapPin size={15}/>{restaurant.address}</p>
       </div>
     </div>
     <div className="om-hp-media"><img src={photos.sushi} alt="" loading="eager"/>
       {/* Phones: the paused notice sits on top of the photo, the first thing a guest sees. */}
       {paused && <div className="om-hp-notice" role="status"><PauseCircle size={16} aria-hidden/><span>{t('orderingPaused')}</span></div>}
     </div>
   </section>}
   {/* Wide screens show the banner under the poster; phones show it here only while a search hides the hero. */}
   {paused && (isWide || !!query.trim()) && <div className="om-banner" role="status"><PauseCircle size={17}/><span>{t('orderingPaused')}</span></div>}
   {!query.trim() && groups.length>0 && <div className="om-phototiles">
     {PHOTO_TILES.map(pt=>{const g=groups.find(x=>x.id===pt.id);if(!g)return null;return (
       <button type="button" key={pt.id} className="om-phototile" aria-label={groupTitle(pt.id)} onClick={()=>jumpToGroup(g.index)}>
         <img src={pt.img} alt=""/>
       </button>);})}
   </div>}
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
       {groups.length>0 && <CategoryRail sections={groups.map(g=>({name:g.id,index:g.index}))} label={groupTitle}
         mode={oneGroup?'select':'spy'} active={activeGroup?.id} onSelect={c=>setActiveCat(c.index)}/>}
     </div>
   </div>
   <div className="om-wrap om-layout">
     <main className="om-catalog" data-filtered={query.length>0 || undefined}>
       {menuError ? <Alert variant="destructive"><AlertDescription>{t(menuError)}</AlertDescription></Alert> : !ready || !visibleSections.length ?
         !ready ? <div role="status" aria-label={t('menuLoading')} className="grid gap-3">
           {[1,2,3,4].map(i=><Skeleton key={i} className="h-20 rounded-xl"/>)}
         </div> : <Empty role="status"><EmptyMedia variant="icon"><Search/></EmptyMedia><EmptyTitle>{t(liveItems.length?'empty':'menuUnavailable')}</EmptyTitle></Empty> :
         shownGroups.map(group=><section className="om-group" id={'category-'+group.index} data-category={group.id} key={group.id}>
           <h2 className="om-group-title">{groupTitle(group.id)}</h2>
           {group.sections.map(section=><div className="om-sub" key={section.name}>
             {group.sections.length>1 && <div className="om-section-title">
               <h3>{categoryLabel(section.name)}</h3><Badge variant="secondary">{section.foods.length}</Badge>
             </div>}
             <div className="om-grid">
               {section.foods.map(item=>{const th=thumbFor(item);return <MenuDish key={item.id} item={item} quantity={cart[item.id]??0}
                 thumbSrc={th.src} thumbLogo={th.logo} eager={group.index===0} paused={paused} onChange={qty} onOpen={setDetail}/>})}
             </div>
           </div>)}
         </section>)}
     </main>
     <aside className="om-basket" aria-label={t('cart')}><Card className="gap-0 py-0"><CardContent className="px-0">
       {basket(false)}
     </CardContent></Card></aside>
   </div>
   </>}
   <footer className="om-footer">
     <div className="om-wrap">
       <img className="om-footer-logo" src="/restaurant/logo-thien-long.svg" alt=""/>
       <strong>{brand.name}</strong>
       <p>{restaurant.address} · <a href={brand.phoneHref}>{brand.phone}</a></p>
       <nav className="om-footer-links">
         <a href={paths.contact}>Kontakt</a><span aria-hidden>·</span>
         <a href={paths.imprint}>Impressum</a><span aria-hidden>·</span>
         <a href={paths.privacy}>Datenschutz</a>
       </nav>
       <small>© {new Date().getFullYear()} {brand.name}</small>
       <a className="om-powered" href="https://timmo.com.vn" target="_blank" rel="noopener noreferrer">Powered by <b>Timmo Booking</b></a>
     </div>
   </footer>
   <AnimatePresence>
   {lines.length>0 && <motion.footer className="om-mobile"
     initial={reduced?false:{y:'100%'}} animate={{y:0}}
     exit={{y:reduced?0:'100%',opacity:0,transition:reduced?transition.instant:transition.drawerOut}}
     transition={reduced?transition.instant:spring.toast}>
     <Button className="om-pay" onClick={()=>setCartOpen(true)} aria-haspopup="dialog" aria-expanded={cartOpen}>
       <span className="om-mobile-count"><ShoppingBag size={17} aria-hidden/><span className="order-amount" key={count}>{count}</span></span>
       {VIEW_CART[lang3(language)]}
       <strong><span className="order-amount" key={payable}>{money(payable)}</span></strong>
     </Button>
   </motion.footer>}
   </AnimatePresence>
   <AnimatePresence>
   {cartOpen && <motion.div className="om-cart-sheet" role="dialog" aria-modal="true" aria-label={t('cart')}
     onPointerDown={event=>{if(event.target===event.currentTarget)setCartOpen(false)}}
     initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:0,transition:reduced?transition.instant:transition.fade}}
     transition={reduced?transition.instant:transition.fade}>
     <motion.div className="om-cart-panel"
       initial={reduced?false:{y:'100%'}} animate={{y:0}}
       exit={{y:reduced?0:'100%',transition:reduced?transition.instant:transition.drawerOut}}
       transition={reduced?transition.instant:spring.toast}>
       <span className="om-cart-grip" aria-hidden/>
       {basket(true)}
     </motion.div>
   </motion.div>}
   </AnimatePresence>
   {detail && (()=>{
     const dname=localize(detail,'name',language);
     const ddesc=localize(detail,'description',language);
     const heat=spiceOf(detail);
     const inCart=cart[detail.id]??0;
     const showImg=hasPhoto(detail);
     const saving=price(detail)<detail.price;
     return <div className="om-sheet" role="dialog" aria-modal="true" aria-label={dname}
       onPointerDown={event=>{if(event.target===event.currentTarget)setDetail(null)}}>
       <div className="om-sheet-card">
         <button type="button" className="om-sheet-x" onClick={()=>setDetail(null)} aria-label={t('close')}>✕</button>
         <div className={'om-sheet-media'+(showImg?'':' is-logo')}>
           <img src={showImg?detail.image:LOGO_PLACEHOLDER} alt="" onError={event=>{event.currentTarget.style.visibility='hidden'}}/>
         </div>
         <div className="om-sheet-body">
           <h2 className="om-sheet-title">{dname}</h2>
           {heat>0 && <div className="om-sheet-heat">
             <span className="om-heat-chip">{'🌶️'.repeat(Math.min(heat,3))} {spiceLabel(heat,language)}</span>
             <p className="om-heat-note">{HEAT_NOTE[lang3(language)]}</p>
           </div>}
           {ddesc && <p className="om-sheet-desc">{ddesc}</p>}
         </div>
         <div className="om-sheet-foot">
           <div className="om-sheet-price"><strong>{money(price(detail))}</strong>{saving && <del>{money(detail.price)}</del>}</div>
           {paused
             ? <span className="om-sheet-paused">{PAUSED_SHORT[lang3(language)]}</span>
             : inCart>0
               ? <QuantityControl name={dname} quantity={inCart} onChange={delta=>qty(detail.id,delta,inCart)}/>
               : <button type="button" className="om-sheet-add" onClick={()=>qty(detail.id,1,0)}>{t('add')} · {money(price(detail))}</button>}
         </div>
       </div>
     </div>;
   })()}
 </div></ReducedMotionConfig>
}
