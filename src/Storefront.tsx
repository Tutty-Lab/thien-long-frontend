import {FieldSet,FieldLegend} from '@/components/ui/field';
import {rateLimitMessage,clearFormError,formError} from '@/lib/feedback';
import { SearchField } from '@/components/SearchField';
// Order app: /online-bestellen/ and /checkout. Loaded only there, so the public pages stay small.
import {track} from './consent';
import {translateMenuText} from './lib/menu-translations';
import {DishSheet,DISH_TEXT} from './DishSheet';
import {orderTitle} from './shop-head';
import {uuid} from './lib/uuid';
import {PickupTime} from './PickupTime';
import {CouponField,useCoupon} from './Coupon';
import {dishOffer,forEveryone,OfferHint,Offers} from './Offers';
import {basketLines,cartLines,hasChoice,lineKey,MAX_QUANTITY,parseLineKey,presetOptions,price,startingPrice,type Cart,type CartLine} from './lib/cart';
import {FACTS,markSearch,markText} from './lib/allergens';
import {hasPhoto,localize,money,spiceLabel,spiceOf} from './lib/dish';
import {berlinDate,dayLabel,langOf,moment} from './lib/guest-time';
import {closedOn,closedText,openingsOf,phoneHref,routeHref,usePickupDays,useShop,type Opening} from './lib/shop';
import {apiUrl,isFlagship,tenantKey,withTenant} from './lib/tenant';
import {readBookedTable,storeBookedTable} from './lib/booked-table';
import {areaOf,DELIVERY,feeFor,isStreet,nowhere,readAddress,storeAddress} from './lib/delivery';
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
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyMedia } from '@/components/ui/empty';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Banknote, Bike, Clock3, ArrowLeft, ChevronDown, NotebookPen, Store, PencilLine, PauseCircle, User, Phone, Globe, X, Plus, UtensilsCrossed} from 'lucide-react';

import {parseOrderReceipt,type OrderReceipt} from './lib/order-receipt';
import {addMyOrder} from './lib/my-orders';
import {countVisit} from './lib/visits';
import {OrderSuccess} from './OrderSuccess';
import {SiteNotices} from './SiteNotices';
import categoryNames from './data/order-categories.json';
import {groupOf, inMenuOrder, isMacroGroup, groupLabel as macroGroupLabel} from './data/menu-groups';
import {parsePublicMenu,type PublicMenuItem} from './lib/menu';
import {berlinParts,isRunning,pickAutoPromotion,subtotalOf,type Promotion} from './domain/promotions';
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
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
const defaultCategories=['Ưu đãi','Khai vị','Món chính','Mì & cơm','Đồ uống','Tráng miệng'];

const MotionButton=motion.create(Button);

const legacyBunChaPhoto = 'https://lh3.googleusercontent.com/aida-public/AB6AXuAmokGNT9dkPess-4dSlQej0nOknAkaF13hr9iALpUT98CrgwbaF7_ef8m5sc4rr3dcuySZTnnK6BbTLNadP9ettsuqAFm6Hq4wLFiLxrXZmEYgmSTnJ8eU-LBzttrR6ODS69lfFEYtxJ-VPqL5O180mq5Rx-UPKkYdFmWKtkWVBiY-CYtQnK-l_ruqtNzN0IVYbUkhrxMKzgroX5JjRILSDvcwVKxb8BHCcEdF-_d1';

// The three image tiles under the hero (each jumps to its macro group).
const PHOTO_TILES:{id:string;img:string}[]=[
  {id:'hauptgerichte',img:'/restaurant/landing/lust-ente.webp'},
  {id:'sushi',img:'/restaurant/landing/lust-nudeln.webp'},
  {id:'vorspeisen',img:'/restaurant/landing/karte-suppen.webp'},
];
// Labels for the top-level page tabs (order / address / hours), per language.
const PAGE_TABS:Record<'de'|'vi'|'en',{order:string;address:string;hours:string;account:string;reserve:string;directions:string}>={
  de:{order:'Bestellen',address:'Adresse',hours:'Öffnungszeiten',account:'Konto',reserve:'Tisch reservieren',directions:'Route planen'},
  vi:{order:'Đặt món',address:'Địa chỉ',hours:'Giờ mở cửa',account:'Tài khoản',reserve:'Đặt bàn',directions:'Chỉ đường'},
  en:{order:'Order',address:'Address',hours:'Opening hours',account:'Account',reserve:'Reserve a table',directions:'Get directions'},
};
// Tablets and desktops (≥744px) open on a photo poster beside the restaurant's info card, as Timmo booking does.
const POSTER=[photos.sushi,'/restaurant/landing/lust-ente.webp','/restaurant/landing/karte-suppen.webp','/restaurant/landing/lust-nudeln.webp'];
const INFO_TEXT:Record<'de'|'vi'|'en',{today:string;openNow:string;closedNow:string;closedToday:string;until:string;opensAt:string;call:string;days:string[];clock:string}>={
  de:{today:'Heute',openNow:'Geöffnet',closedNow:'Geschlossen',closedToday:'Geschlossen',until:'bis',opensAt:'öffnet um',call:'Anrufen',days:['So','Mo','Di','Mi','Do','Fr','Sa'],clock:' Uhr'},
  vi:{today:'Hôm nay',openNow:'Đang mở cửa',closedNow:'Đang đóng cửa',closedToday:'Nghỉ',until:'đến',opensAt:'mở lúc',call:'Gọi điện',days:['CN','T2','T3','T4','T5','T6','T7'],clock:''},
  en:{today:'Today',openNow:'Open now',closedNow:'Closed now',closedToday:'Closed',until:'until',opensAt:'opens at',call:'Call',days:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],clock:''},
};
/** Today's opening slots in Berlin and whether the restaurant is open right now. */
function openingStatus(now:Date,openings:Opening[],closed:boolean){
  const {day:fromMonday,time}=berlinParts(now);
  const day=(fromMonday+1)%7; // openings count from Sunday
  const slots=closed?[]:openings.find(o=>o.days.includes(day))?.times??[];
  const current=slots.find(([from,to])=>time>=from&&time<to);
  return {day,slots,open:!!current,until:current?.[1],next:slots.find(([from])=>time<from)?.[0]};
}
const LOGO_PLACEHOLDER='/restaurant/logo-thien-long.svg';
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
const GONE:Record<'de'|'vi'|'en',string>={de:'Nicht mehr verfügbar und aus dem Warenkorb entfernt',vi:'Đã hết nên được bỏ khỏi giỏ hàng',en:'No longer available and removed from your cart'};
const DISHES:Record<'de'|'vi'|'en',string>={de:'Gericht',vi:'Món',en:'Dish'};
const REFUSED:Record<'de'|'vi'|'en',{time:string;dish:string;total:string;table:string;twice:string}>={
 de:{total:'Ein Preis oder Angebot hat sich gerade geändert. Bitte prüfe den neuen Gesamtbetrag und bestelle noch einmal.',time:'Diese Abholzeit ist nicht mehr frei. Bitte wähle eine andere.',dish:'Ein Gericht ist nicht mehr verfügbar. Bitte prüfe deinen Warenkorb.',table:'Am Tisch kannst du hier gerade nicht bestellen. Bitte bestelle beim Personal.',twice:'Vielleicht ist deine Bestellung schon angekommen. Schau unter „Bestellungen“ nach oder ruf kurz an, bevor du noch einmal bestellst.'},
 vi:{total:'Giá hoặc ưu đãi vừa thay đổi. Mời bạn xem lại tổng tiền mới rồi đặt lại.',time:'Giờ lấy này không còn nữa. Mời bạn chọn giờ khác.',dish:'Có món vừa hết. Mời bạn xem lại giỏ hàng.',table:'Hiện không gọi món tại bàn ở đây được. Mời bạn gọi nhân viên.',twice:'Có thể đơn của bạn đã tới nhà hàng rồi. Hãy xem mục Đơn đã đặt hoặc gọi điện trước khi đặt lại.'},
 en:{total:'A price or offer has just changed. Please check the new total and order again.',time:'This pickup time is no longer available. Please choose another one.',dish:'A dish is no longer available. Please check your cart.',table:'You can’t order at the table here right now. Please ask our staff.',twice:'Your order may have arrived already. Check “Your orders” or give us a call before ordering again.'},
};
const AT_TABLE:Record<'de'|'vi'|'en',(table:string)=>string>={de:table=>`Du bestellst an Tisch ${table}.`,vi:table=>`Bạn đang gọi món ở bàn ${table}.`,en:table=>`You are ordering at table ${table}.`};
const BOOKED:Record<'de'|'vi'|'en',{choosing:(at:string)=>string;mode:string;detail:(at:string,guests:number)=>string;gone:string}>={
 de:{choosing:at=>`Du wählst Gerichte für deinen reservierten Tisch: ${at}.`,mode:'Zu deinem reservierten Tisch',detail:(at,guests)=>`${at} · ${guests} ${guests===1?'Person':'Personen'}`,gone:'Für diesen Tisch kannst du hier keine Gerichte mehr bestellen. Bitte ruf uns kurz an.'},
 vi:{choosing:at=>`Bạn đang chọn món cho bàn đã đặt: ${at}.`,mode:'Dọn ra bàn đã đặt',detail:(at,guests)=>`${at} · ${guests} khách`,gone:'Không đặt món cho bàn này ở đây được nữa. Mời bạn gọi cho nhà hàng.'},
 en:{choosing:at=>`You are choosing dishes for your booked table: ${at}.`,mode:'At your booked table',detail:(at,guests)=>`${at} · ${guests} ${guests===1?'guest':'guests'}`,gone:'You can’t order dishes for this table here anymore. Please give us a call.'},
};
const NO_SHOP:Record<'de'|'vi'|'en',string>={de:'Dieses Restaurant gibt es hier nicht.',vi:'Không tìm thấy nhà hàng này.',en:'We couldn’t find this restaurant.'};
type QuantityChange=(key:string,delta:number)=>void;
const MenuDish=memo(function MenuDish({item,offer,quantity,eager,paused,onChange,onOpen,thumbSrc,thumbLogo}:{
  item:Item;/** What an offer does for this dish, in a few words. */offer:string;quantity:number;eager:boolean;paused:boolean;onChange:QuantityChange;onOpen:(item:Item)=>void;thumbSrc:string;thumbLogo:boolean
}){
  const {i18n}=useTranslation();
  const language=i18n.resolvedLanguage||'vi';
  const T=DISH_TEXT[langOf(language)];
  const name=localize(item,'name',language);
  const description=localize(item,'description',language);
  const heat=spiceOf(item);
  const open=()=>onOpen(item);
  // A dish with something to choose opens its sheet; every other one goes straight into the basket.
  const choices=hasChoice(item.optionGroups);
  // The only size of a drink is not asked for anywhere, so the list has to name it.
  const fixed=item.optionGroups.filter(group=>group.options.length===group.minSelect).flatMap(group=>group.options.map(option=>translateMenuText(option.name,language)));
  const start=startingPrice(item);
  return <article className="om-dish" data-selected={quantity>0 || undefined} data-soldout={item.soldOut || undefined}>
    {thumbSrc && <img className="om-dish-thumb" src={thumbSrc} data-logo={thumbLogo || undefined} alt="" loading={eager?'eager':'lazy'} onClick={open} onError={event=>{event.currentTarget.hidden=true}}/>}
    <div className="om-copy" role="button" tabIndex={0} onClick={open}
      onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open()}}}>
      <h3>{name}{fixed.length>0 && <span className="om-dish-size"> {fixed.join(', ')}</span>}{heat>0 && <span className="om-heat-badge" title={spiceLabel(heat,language)} aria-label={spiceLabel(heat,language)}>{'🌶️'.repeat(heat)}</span>}{markText(item.marks,langOf(language)).map(mark=><span className="om-mark-badge" key={mark}>{mark}</span>)}</h3>
      {description && <p>{description}</p>}
    </div>
    <div className="om-price"><strong>{start.varies && <small>{T.from} </small>}{money(start.amount)}</strong>
      {price(item)<item.price && <del>{money(item.price)}</del>}
      {offer && <span className="om-offer">{offer}</span>}
    </div>
    {item.soldOut
      ? <span className="om-soldout">{T.soldOut}{item.backAt && <small>{T.back(dayLabel(berlinDate(new Date(item.backAt)),langOf(language)))}</small>}</span>
      : choices
        ? <span className="om-pick">{quantity>0 && <b>{quantity}×</b>}<QuantityControl quantity={0} name={name} addDisabled={paused} onChange={open}/></span>
        : <QuantityControl quantity={quantity} name={name} addDisabled={paused} onChange={delta=>onChange(lineKey(item.id,presetOptions(item.optionGroups)),delta)}/>}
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
   if(q.has('demo'))sessionStorage.setItem(tenantKey('order-demo'),q.get('demo')==='0'?'':'1');
   return sessionStorage.getItem(tenantKey('order-demo'))==='1';
 } catch {return false}
}
/** The QR code on a table opens the menu with `?tisch=12`, so the guest never has to type the number. */
function linkedTable(){
 try {
   const table=new URLSearchParams(location.search).get('tisch');
   if(table!==null){
     sessionStorage.setItem(tenantKey('order-table'),/^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(table)?table:'');
     sessionStorage.setItem(tenantKey('order-mode'),'table');
   }
   return sessionStorage.getItem(tenantKey('order-table'))??'';
 } catch {return ''}
}
/** The shop's logo, or its initial while it has none. */
const ShopLogo=({src,name}:{src:string;name:string})=>
 <span className="om-hp-logo">{src?<img src={src} alt=""/>:<b aria-hidden>{name.slice(0,1)}</b>}</span>;

export function Storefront(){
 const [demo]=useState(orderDemo);
 const [checkoutPage]=useState(()=>location.pathname.replace(/\/$/,'')==='/checkout');
 const {t,i18n}=useTranslation();
 const language=i18n.resolvedLanguage||'vi';
 const lang=langOf(language);
 const {shop:restaurant,state:shopState,refresh:refreshShop}=useShop(demo);
 const {days,refresh:refreshTimes}=usePickupDays(demo?0:restaurant.orderAhead);
 const open=restaurant.acceptingNow;
 // Closed for now, but a later pickup time may still be free. While the times load, assume there is one.
 const ahead=restaurant.orderAhead>0 && (days===null || days.length>0);
 const [liveItems,setLiveItems]=useState<Item[]>([]),[menuError,setMenuError]=useState(''),[ready,setReady]=useState(false),[sending,setSending]=useState(false);
 const [promos,setPromos]=useState<Promotion[]>([]);
 const loadPromos=useCallback(()=>fetch(apiUrl('promotions')).then(r=>r.ok?r.json():null).then(d=>{if(Array.isArray(d))setPromos(d as Promotion[])}).catch(()=>{}),[]);
 useEffect(()=>{void loadPromos()},[loadPromos]);
 const categories=useMemo(()=>['Ưu đãi',...inMenuOrder(liveItems.map(x=>x.category))],[liveItems]);
 const [receipt,setReceipt]=useState<OrderReceipt|null>(null);
 const [customer,setCustomer]=useState({name:'',phone:'',note:''});
 const [arrived]=useState(readBookedTable);
 const [booked,setBooked]=useState(arrived.table);
 const [mode,setMode]=useState<'pickup'|'delivery'|'table'|'booking'>(()=>{
   if(arrived.linked)return 'booking';
   try {if(arrived.table && sessionStorage.getItem(tenantKey('order-mode'))==='booking')return 'booking';const last=sessionStorage.getItem(tenantKey('order-mode'));return linkedTable()||last==='table'?'table':last==='delivery'?last:'pickup'} catch {return 'pickup'}
 });
 const [tableNumber,setTableNumber]=useState(linkedTable);
 // The dishes are for the evening of the booking, so a pause or closed doors right now do not matter.
 const canPreorder=!!booked && restaurant.closedReason!=='off';
 const forBooking=mode==='booking' && canPreorder?booked:null;
 const paused=!open && !ahead && !forBooking;
 const closedNotice=open||forBooking?'':closedText(restaurant,lang,ahead);
 const seated=mode==='table' && open && restaurant.tableOrders && /^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(tableNumber);
 const notice=closedNotice||(forBooking?BOOKED[lang].choosing(moment(forBooking.at,lang)):seated?AT_TABLE[lang](tableNumber):'');
 const NoticeIcon=closedNotice?PauseCircle:UtensilsCrossed;
 const [notes,setNotes]=useState<Record<string,string>>(()=>{
   try {
     const saved=JSON.parse(sessionStorage.getItem(tenantKey('dish-notes'))||'{}');
     return Object.fromEntries(Object.entries(saved).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));
   } catch {return {}}
 });
 const [editing,setEditing]=useState<string|null>(null);
 const {spring,transition}=useMotionTokens();
 // Someone at a table orders for right now; that needs an open kitchen.
 const atTable=mode==='table' && open && restaurant.tableOrders;
 const dineIn=atTable||!!forBooking;
 // Brought by the shop: only where it goes, for its fee, and from its minimum on.
 const delivering=mode==='delivery' && restaurant.delivery.length>0;
 const [address,setAddress]=useState(readAddress);
 useEffect(()=>storeAddress(address),[address]);
 const area=delivering?areaOf(restaurant.delivery,address.zip):undefined;
 const {days:driveDays,refresh:refreshDrives}=usePickupDays(area&&!demo?restaurant.orderAhead:0,area?.zip);
 const D=DELIVERY[lang];

 const requestKey=useRef(uuid());
 const loadMenu=useCallback(async()=>{
   const response=await fetch(apiUrl('menu'));
   if(!response.ok)throw Error();
   setLiveItems(parsePublicMenu(await response.json()).map(item=>item.image===legacyBunChaPhoto?{...item,image:'/restaurant/bun-cha.jpg'}:item));
   setReady(true);
 },[]);
 useEffect(()=>{
   loadMenu().catch(()=>setMenuError('menuError'));
   // Sold-out dishes change during the evening; a page left open keeps up.
   const timer=setInterval(()=>{if(!document.hidden)loadMenu().catch(()=>{})},300_000);
   return ()=>clearInterval(timer);
 },[loadMenu]);
 // Where the shop confirms phone numbers, requestCode texts the guest a code and submit(code) sends it with the order.
 const needsCode=demo||restaurant.phoneVerification;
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
   const CO=CHECKOUT_TEXT[lang];
   setCodeSending(true);setCodeError('');clearFormError();
   try {
     if(demo)await new Promise(resolve=>setTimeout(resolve,500));
     else {
       const response=await fetch(apiUrl('phone-code'),{method:'POST',headers:{'Content-Type':'application/json'},
         body:JSON.stringify({phone:customer.phone.trim()})});
       if(response.status===429){const message=rateLimitMessage(response);verifyOpen?setCodeError(message):formError(message);return}
       if(!response.ok)throw Error();
     }
     setCode('');setResendAt(Date.now()+30_000);setTick(Date.now());setVerifyOpen(true);
   } catch {verifyOpen?setCodeError(CO.sendFail):formError(CO.sendFail)} finally {setCodeSending(false)}
 };
 /** The API turned the order down: bring the page up to date and say why. */
 const refused=async(status:number,reason?:string)=>{
   setVerifyOpen(false);
   if(reason==='pickup-time'){formError(delivering?D.time:REFUSED[lang].time);await Promise.all([refreshTimes(),refreshDrives()]);return}
   if(reason?.startsWith('delivery-')){formError(reason==='delivery-off'?D.off:D.changed);await Promise.all([refreshShop(),loadMenu()]);return}
   if(reason==='item-unavailable'||reason==='options'){formError(REFUSED[lang].dish);return loadMenu()}
   if(reason?.startsWith('coupon-'))return coupon.drop(true);
   if(reason==='total'){formError(REFUSED[lang].total);await Promise.all([loadMenu(),loadPromos()]);return}
   if(reason==='booking'){formError(BOOKED[lang].gone);setBooked(null);storeBookedTable(null);return setMode('pickup')}
   if(reason==='table-off'){formError(REFUSED[lang].table);return refreshShop()}
   if(reason){
     const [now]=await Promise.all([refreshShop(),refreshTimes(),refreshDrives()]);
     return formError(now&&!now.acceptingNow?closedText(now,lang,now.orderAhead>0):t('orderingPaused'));
   }
   if(status===409){
     // The same order arrived before with other contents, e.g. sent again after the connection dropped.
     requestKey.current=uuid();
     return formError(REFUSED[lang].twice);
   }
   formError(t('sendError'));
 };
 const submit=async(phoneCode?:string)=>{
   if(sending||receipt||paused)return;
   setSending(true);
   clearFormError();
   const CO=CHECKOUT_TEXT[lang];
   const wrongCode=()=>{setCodeError(CO.wrongCode);setCode('')};
   const items=orderItems.map((item,index)=>({...item,note:notes[lines[index].key]?.trim()||undefined}));
   const contact=forBooking?{mode:'booking',booking:forBooking.id,note:customer.note}:atTable?{mode,tableNumber:tableNumber.trim(),note:customer.note}:{...customer,...(area?{mode,...home}:{}),...(pickupAt?{pickupAt}:{})};
   try {
     let paid:OrderReceipt;
     if(demo){
       // Demo: nothing is sent; wait a moment so the sending state shows, then answer like the server would.
       await new Promise(resolve=>setTimeout(resolve,900));
       if(!dineIn && phoneCode!==DEMO_CODE)return wrongCode();
       paid={id:uuid(),number:12,total:payable,discount:discountCents/100,promotion:discountName};
     } else {
       const response=await fetch(apiUrl('orders'),{method:'POST',headers:{'Content-Type':'application/json'},
         body:JSON.stringify({...contact,key:requestKey.current,items,...(coupon.discountCents?{coupon:coupon.code}:{}),expectedCents:payableCents,...(phoneCode?{phoneCode}:{})})});
       const data=await response.json().catch(()=>null);
       if(response.status===429)return formError(rateLimitMessage(response));
       if(response.status===401||data?.error==='invalid_code')return wrongCode();
       if(!response.ok)return await refused(response.status,data?.reason);
       paid=parseOrderReceipt(data);
       addMyOrder({id:paid.id,number:paid.number,total:paid.total,at:Date.now(),
         items:lines.map(({item,quantity,options})=>({name:displayName(item),quantity,options:options.map(option=>optionName(option.name))}))});
       track('order',{value:paid.total,currency:'EUR',transaction_id:paid.id});
       // Reloading from here on shows the order under /konto/ instead of an empty checkout.
       history.replaceState(null,'',withTenant('/konto/'));
     }
     setReceipt({...paid,delivery:area&&{address:[home.street,`${area.zip} ${area.place}`,home.extra].filter(Boolean),feeCents,minutes:area.minutes},requestedAt:forBooking?.at??(atTable?null:pickupAt),guests:forBooking?.guests,
       items:lines.map(({key,item,quantity,options,unit})=>({key,name:displayName(item),quantity,options:options.map(option=>optionName(option.name)),
         note:notes[key]?.trim()||undefined,total:unit*quantity,thumb:thumbFor(item)})),
       tableNumber:atTable?tableNumber.trim():undefined, customer:dineIn?{name:'',phone:'',note:customer.note}:customer});
     setVerifyOpen(false);
     coupon.drop();
     setCart({});
     setNotes({});
     setAddress(nowhere);
     if(forBooking){setBooked(null);storeBookedTable(null)}
     setMode(linkedTable()?'table':'pickup');
     requestKey.current=uuid();
   } catch {formError(t('sendError'));if(phoneCode)setCodeError(t('sendError'))} finally {setSending(false)}
 };

 useEffect(()=>{
   if(receipt)return; // the confirmation shows the state of the order there
   document.title=isFlagship?t('pageTitle'):orderTitle(restaurant,lang);
 },[t,lang,restaurant.name,receipt]);
 const displayName=(item:Item)=>localize(item,'name',language);
 const optionName=(name:string)=>translateMenuText(name,language);
 const reduced=useReducedMotion();
 const [query,setQuery]=useState(''),[cart,setCart]=useState<Cart>(() => {
   try {
     const saved = JSON.parse(sessionStorage.getItem(tenantKey('pickup-cart')) ?? '{}');
     return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isSafeInteger(entry[1]) && entry[1] > 0));
   } catch { return {}; }
 });
 const {lines,gone}=useMemo(()=>cartLines(cart,liveItems),[cart,liveItems]);
 useEffect(()=>{
   if(!ready||!gone.length)return;
   const names=gone.map(key=>{const item=liveItems.find(({id})=>id===parseLineKey(key).id);return item?localize(item,'name',language):DISHES[lang]});
   setCart(current=>Object.fromEntries(Object.entries(current).filter(([key])=>!gone.includes(key))));
   formError(GONE[lang]+': '+[...new Set(names)].join(', '));
 },[ready,gone]);
 // A note goes with its line.
 useEffect(()=>setNotes(current=>{
   const kept=Object.entries(current).filter(([key])=>cart[key]);
   return kept.length===Object.keys(current).length?current:Object.fromEntries(kept);
 }),[cart]);
 useEffect(()=>{
   try {
     sessionStorage.setItem(tenantKey('pickup-cart'),JSON.stringify(cart));
     sessionStorage.setItem(tenantKey('order-mode'),mode);
     sessionStorage.setItem(tenantKey('dish-notes'),JSON.stringify(notes));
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
     if(search&&!normalize([item.name,localize(item,'name',language),item.id,markSearch(item.marks)].join(' ')).includes(search))continue;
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
 const placeholder=isFlagship?LOGO_PLACEHOLDER:restaurant.logo;
 const thumbFor=(item:Item)=>hasPhoto(item)&&!sharedImages.has(item.image)?{src:item.image,logo:false}:placeholder?{src:placeholder,logo:true}:null;
 // Thiên Long opens on photos of its own kitchen, every other shop on those of its dishes.
 const gallery=useMemo(()=>isFlagship?POSTER:[...new Set(liveItems.filter(hasPhoto).map(item=>item.image))].slice(0,4),[liveItems]);
 const heroPhoto=isFlagship?photos.sushi:gallery[0];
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
 const groupTitle=(id:string)=>id==='angebote'?t('category0'):isMacroGroup(id)?macroGroupLabel(id,language):categoryLabel(id);
 // On every screen size, show one macro group at a time (tap a tab to switch) instead of one endless scroll
 // of 300+ dishes. A search shows its matches from all groups together.
 const [activeCat,setActiveCat]=useState(0);
 const [view,setView]=useState<'order'|'address'|'hours'>('order');
 const [detail,setDetail]=useState<{item:Item;line?:CartLine}|null>(null);
 const openDish=useCallback((item:Item)=>setDetail({item}),[]);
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
 const inCart=useMemo(()=>{
   const counts=new Map<string,number>();
   for(const {item,quantity} of lines)counts.set(item.id,(counts.get(item.id)??0)+quantity);
   return counts;
 },[lines]);
 const count=lines.reduce((sum,{quantity})=>sum+quantity,0);
 // The pickup time: as soon as possible unless the guest picked one, or has to because the shop is closed.
 const [later,setLater]=useState<string|null>(null);
 const slots=delivering?area?driveDays:[]:days;
 const times=slots?.flatMap(day=>day.times)??[];
 const pickupAt=dineIn||(open&&!later)?null:later&&times.includes(later)?later:times[0]??null;
 const order={...berlinParts(),orderMode:dineIn?'table' as const:delivering?'delivery' as const:'pickup' as const,lines:basketLines(lines)};
 const subtotalCents=subtotalOf(order.lines),total=subtotalCents/100;
 const offers=promos.filter(promo=>isRunning(promo,order)),publicOffers=offers.filter(forEveryone);
 const promoPick=pickAutoPromotion(publicOffers,order);
 const orderItems=lines.map(({item,quantity,options})=>({id:item.id,quantity,options:options.map(option=>option.id)}));
 const coupon=useCoupon(checkoutPage&&restaurant.coupons,{items:orderItems,mode:order.orderMode,...(forBooking?{pickupAt:forBooking.at}:pickupAt?{pickupAt}:{})},lang);
 // One discount per order, the better one, as the API calculates it.
 const couponWins=coupon.discountCents>0 && coupon.discountCents>=(promoPick?.discountCents??0);
 const discountCents=couponWins?coupon.discountCents:promoPick?.discountCents??0;
 const discountName=couponWins?coupon.code:promoPick?.promo.name;
 const feeCents=area&&lines.length?feeFor(area,subtotalCents):0;
 const payableCents=subtotalCents-discountCents+feeCents,payable=payableCents/100;
 const missingCents=area&&lines.length?Math.max(0,area.minOrderCents-subtotalCents):0;
 const home={street:address.street.trim(),zip:address.zip,extra:address.extra.trim()};
 const qty=useCallback<QuantityChange>((key,delta)=>{
   // While ordering is paused nothing goes into the cart; taking things out still works.
   if(delta>0 && paused)return;
   setCart(current=>{
     const next={...current,[key]:Math.min(MAX_QUANTITY,(current[key]??0)+delta)};
     if(next[key]<=0)delete next[key];
     return next;
   });
 },[paused]);
 // Phones and iPad portrait have no basket column: the bottom bar opens the basket as a sheet.
 const [cartOpen,setCartOpen]=useState(false);
 useEffect(()=>{if(!lines.length)setCartOpen(false)},[lines.length]);
 const counting=ready&&!demo&&!checkoutPage;
 useEffect(()=>{if(counting)countVisit('menu')},[counting]);
 useEffect(()=>{if(counting&&lines.length)countVisit('basket')},[counting,lines.length]);
 useEffect(()=>{
   if(!cartOpen)return;
   const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!detail)setCartOpen(false)};
   document.addEventListener('keydown',onKey);
   const previous=document.body.style.overflow;document.body.style.overflow='hidden';
   return ()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=previous};
 },[cartOpen,detail]);
 const [touched,setTouched]=useState<Partial<Record<keyof typeof customer|'table'|'street'|'zip',boolean>>>({});
 if (checkoutPage) {
   const regular = lines.reduce((sum, line) => sum + Math.round(line.regular * 100) * line.quantity, 0) / 100;
   const fields = [
     {key:'name', label:t('name'), autoComplete:'name', valid:customer.name.trim().length>=2},
     {key:'phone', label:t('phone'), autoComplete:'tel', valid:customer.phone.replace(/\D/g,'').length>=7},
   ] as const;
   const streetValid=isStreet(address.street);
   // Closed for now, and no driver is free later either: nothing to order for.
   const noDrive=!!area && !open && driveDays?.length===0;
   const validContact = forBooking ? true : atTable ? /^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(tableNumber.trim()) : fields.every(field=>field.valid);
   const CO=CHECKOUT_TEXT[lang];
   const secondsLeft=Math.max(0,Math.ceil((resendAt-tick)/1000));
   const busy=sending||codeSending;
   const header=<header className="pc-header">
     <div className="pc-header-in">
       <a className="pc-brand" href={withTenant(paths.order)} aria-label={t('backToMenu')} aria-disabled={sending||undefined}
         onClick={event=>{if(sending)event.preventDefault()}}>
         <ArrowLeft className="pc-brand-back" aria-hidden/>
         {restaurant.logo && <img src={restaurant.logo} alt=""/>}
         <span>{restaurant.name}</span>
       </a>
       <LanguagePicker/>
     </div>
   </header>;
   if (receipt) return <ReducedMotionConfig><main className="order-menu pickup-checkout">
     {header}
     <OrderSuccess receipt={receipt} shop={restaurant} demo={demo} onClose={()=>location.assign(withTenant(paths.order))}/>
   </main></ReducedMotionConfig>;

   const fees=restaurant.delivery.map(({feeCents})=>feeCents).sort((a,b)=>a-b);
   const zipWrong=!area && (address.zip.length===5 || !!touched.zip);
   const fieldError=(key:'name'|'phone')=>key==='name'?CO.nameError:CO.phoneError;
   const focusFirstInvalid=()=>{
     setTouched({name:true,phone:true,table:true,street:true,zip:true});
     const id=atTable?'pc-table':delivering&&!streetValid?'pc-street':delivering&&!area?'pc-zip':'pc-'+(fields.find(field=>!field.valid)?.key??'name');
     requestAnimationFrame(()=>document.getElementById(id)?.focus());
   };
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
             <EmptyTitle role="status">{menuError || !ready || !paused ? t(menuError || (ready?'emptyCheckout':'menuLoading')) : DISH_TEXT[lang].paused}</EmptyTitle>
             {ready && !menuError && <EmptyDescription>{paused ? <>{closedNotice}<br/>{restaurant.name}<br/>{restaurant.address}</> : t('chooseDishes')}</EmptyDescription>}
           </EmptyHeader>
           {(ready || menuError) && <Button asChild size="lg"><a href={withTenant(paths.order)}>{t('backToMenu')}</a></Button>}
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
               <h2>{CO.summary} <span>({count})</span></h2>
               <a className="pc-link" href={withTenant(paths.order)}>{CO.edit}</a>
             </div>
             <ul className="pc-items">
               <AnimatePresence initial={false}>
               {lines.map(({key,item,quantity,options,unit,regular:full})=>{
                 const name=displayName(item);
                 const th=thumbFor(item);
                 const note=notes[key]?.trim();
                 return <motion.li className="pc-item" key={key} data-plain={!th||undefined} exit={{opacity:0,height:0,transition:transition.collapse}}>
                   <span className="pc-item-thumb">
                     {th && <img src={th.src} data-logo={th.logo||undefined} alt=""/>}
                     <b aria-label={`${quantity} ×`}>{quantity}</b>
                   </span>
                   <div className="pc-item-copy">
                     <span className="pc-item-name">{name}</span>
                     {options.length>0 && <span className="pc-item-meta">{options.map(option=>optionName(option.name)).join(', ')}</span>}
                     <span className="pc-item-meta">{money(unit)}{unit<full && <del>{money(full)}</del>}</span>
                     {note && editing!==key && <span className="pc-item-note">„{note}“</span>}
                     <button type="button" className="pc-link pc-item-notebtn" disabled={sending} aria-expanded={editing===key}
                       onClick={()=>setEditing(editing===key?null:key)}>{note?CO.editItemNote:CO.addItemNote}</button>
                     <AnimatePresence initial={false}>
                       {editing===key && <motion.div className="pc-item-editor"
                         initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}}
                         transition={{height:spring.height,opacity:transition.fade}}>
                         <Textarea rows={2} maxLength={300} autoFocus aria-label={t('note')+' · '+name}
                           placeholder={t('noteExample')} value={notes[key]??''}
                           onKeyDown={e=>{if(e.key==='Escape'){setEditing(null)}}}
                           onBlur={()=>setEditing(current=>current===key?null:current)}
                           onChange={e=>{const value=e.target.value;setNotes(prev=>({...prev,[key]:value}))}}/>
                       </motion.div>}
                     </AnimatePresence>
                   </div>
                   <span className="pc-item-price"><span className="order-amount" key={quantity}>{money(unit*quantity)}</span></span>
                 </motion.li>
               })}
               </AnimatePresence>
             </ul>
             <dl className="pc-totals">
               <div><dt>{t('subtotal')}</dt><dd>{money(regular)}</dd></div>
               {regular>total && <div className="pc-saving"><dt>{t('discount')}</dt><dd>−{money(regular-total)}</dd></div>}
               {discountCents>0 && <div className="pc-saving"><dt>{discountName}</dt><dd>−{money(discountCents/100)}</dd></div>}
               {!dineIn && <div><dt>{delivering?D.fee:t('pickupMode')}</dt><dd>{delivering&&!area?'–':feeCents?money(feeCents/100):CO.free}</dd></div>}
             </dl>
             <div className="pc-grand" aria-live="polite">
               <span>{t('total')}<small>{CO.vat}</small></span>
               <strong><span className="order-amount" key={payable}>{money(payable)}</span></strong>
             </div>
           </div>
         </aside>

         <form className="pc-form" noValidate onSubmit={event=>{
           event.preventDefault();
           // A code that is still being checked would be left out of the order.
           if (busy || coupon.busy) return;
           if (!validContact || (delivering && !(streetValid && area))) return focusFirstInvalid();
           if (missingCents || noDrive) return document.getElementById('pc-delivery-stop')?.scrollIntoView({block:'center',behavior:'smooth'});
           // Table guests are in the restaurant; pickup guests confirm their phone number first, where the shop asks for it.
           if (dineIn || !needsCode) void submit(); else void requestCode();
         }}>
           <FieldSet className="pc-form-in gap-0" disabled={sending}>
             <FieldLegend className="sr-only">{CO.title}</FieldLegend>
             <h1 className="pc-title">{CO.title}</h1>

             <section className="pc-section" aria-labelledby="pc-method-title">
               <h2 id="pc-method-title">{CO.method}</h2>
               <div className="pc-options" role="radiogroup" aria-labelledby="pc-method-title">
                 {booked && canPreorder && <label className="pc-option" data-checked={!!forBooking||undefined}>
                   <input type="radio" name="pc-mode" value="booking" checked={!!forBooking} onChange={()=>setMode('booking')}/>
                   <span className="pc-radio" aria-hidden/>
                   <span className="pc-option-copy"><b>{BOOKED[lang].mode}</b><small>{BOOKED[lang].detail(moment(booked.at,lang),booked.guests)}</small></span>
                 </label>}
                 <label className="pc-option" data-checked={!dineIn&&!delivering||undefined}>
                   <input type="radio" name="pc-mode" value="pickup" checked={!dineIn&&!delivering} onChange={()=>setMode('pickup')}/>
                   <span className="pc-radio" aria-hidden/>
                   <span className="pc-option-copy"><b>{t('pickupMode')}</b><small>{restaurant.name} · {restaurant.address}</small></span>
                   <span className="pc-option-end">{CO.free}</span>
                 </label>
                 {restaurant.delivery.length>0 && <label className="pc-option" data-checked={delivering||undefined}>
                   <input type="radio" name="pc-mode" value="delivery" checked={delivering} onChange={()=>setMode('delivery')}/>
                   <span className="pc-radio" aria-hidden/>
                   <span className="pc-option-copy"><b>{D.mode}</b><small>{D.detail}</small></span>
                   <span className="pc-option-end">{area?feeCents?money(feeCents/100):CO.free:fees[0]===fees.at(-1)?fees[0]?money(fees[0]/100):CO.free:D.from(money(fees[0]/100))}</span>
                 </label>}
                 {open && restaurant.tableOrders && <label className="pc-option" data-checked={atTable||undefined}>
                   <input type="radio" name="pc-mode" value="table" checked={atTable} onChange={()=>setMode('table')}/>
                   <span className="pc-radio" aria-hidden/>
                   <span className="pc-option-copy"><b>{t('tableMode')}</b><small>{CO.tableSub}</small></span>
                 </label>}
               </div>
             </section>

             {delivering && <section className="pc-section" aria-labelledby="pc-address-title">
               <h2 id="pc-address-title">{D.title}</h2>
               <div className="pc-fields pc-address">
                 <Field className="gap-1.5" data-invalid={touched.street&&!streetValid||undefined}>
                   <FieldLabel htmlFor="pc-street">{D.street}</FieldLabel>
                   <Input id="pc-street" autoComplete="address-line1" maxLength={120} placeholder={D.streetExample} value={address.street}
                     aria-invalid={touched.street&&!streetValid||undefined} aria-describedby={touched.street&&!streetValid?'pc-street-error':undefined}
                     onBlur={()=>setTouched(prev=>({...prev,street:true}))} onChange={e=>setAddress({...address,street:e.target.value})}/>
                   {touched.street&&!streetValid && <p className="pc-error" id="pc-street-error">{D.streetError}</p>}
                 </Field>
                 <Field className="gap-1.5" data-invalid={zipWrong||undefined}>
                   <FieldLabel htmlFor="pc-zip">{D.zip}</FieldLabel>
                   <Input id="pc-zip" autoComplete="postal-code" inputMode="numeric" maxLength={5} placeholder={restaurant.delivery[0].zip} value={address.zip}
                     aria-invalid={zipWrong||undefined} aria-describedby="pc-zip-help"
                     onBlur={()=>setTouched(prev=>({...prev,zip:true}))} onChange={e=>setAddress({...address,zip:e.target.value.replace(/\D/g,'').slice(0,5)})}/>
                 </Field>
                 {/* Said as soon as the postcode is complete: whether, for how much, and from which order value on. */}
                 <div id="pc-zip-help" role="status">
                   {area
                     ? <p className="pc-help"><b>{area.zip} {area.place}</b> · {[feeCents?money(feeCents/100):CO.free,open&&D.area(restaurant.preparation_minutes+area.minutes),area.minOrderCents>0&&D.minimum(money(area.minOrderCents/100)),feeCents>0&&area.freeFromCents!==null&&D.freeFrom(money(area.freeFromCents/100))].filter(Boolean).join(' · ')}</p>
                     : <>{zipWrong && <p className="pc-error">{address.zip.length===5?D.not(address.zip):D.zipError}</p>}
                       <p className="pc-help">{D.served}: {restaurant.delivery.map(({zip,place})=>zip+' '+place).join(', ')}</p></>}
                 </div>
                 <Field className="gap-1.5">
                   <FieldLabel htmlFor="pc-extra">{D.extra} <span>({CO.optional})</span></FieldLabel>
                   <Input id="pc-extra" autoComplete="address-line2" maxLength={120} value={address.extra} onChange={e=>setAddress({...address,extra:e.target.value})}/>
                 </Field>
               </div>
               {(missingCents>0||noDrive) && <p className="pc-closed" id="pc-delivery-stop" role="status"><ShoppingBag aria-hidden/><span>{noDrive?D.noTime
                 :<>{D.missing(money(missingCents/100),money(area!.minOrderCents/100))} <a className="pc-link" href={withTenant(paths.order)}>{D.more}</a></>}</span></p>}
             </section>}

             {closedNotice && <p className="pc-closed" role="status"><Clock3 aria-hidden/>{closedNotice}</p>}
             {!dineIn && !!slots?.length && <PickupTime days={slots} value={pickupAt} soon={open} minutes={restaurant.preparation_minutes+(area?.minutes??0)} home={delivering} lang={lang} onChange={setLater}/>}

             <section className="pc-section" aria-labelledby="pc-contact-title">
               <h2 id="pc-contact-title" className={forBooking?'sr-only':undefined}>{forBooking?CO.addNote:atTable?t('tableNumber'):CO.contact}</h2>
               {!forBooking && <div className="pc-fields">
                 {atTable ? <Field className="gap-1.5" data-invalid={touched.table&&!validContact||undefined}>
                   <FieldLabel htmlFor="pc-table">{t('tableNumber')}</FieldLabel>
                   <Input id="pc-table" autoComplete="off" value={tableNumber} maxLength={16} placeholder={t('tableExample')}
                     aria-invalid={touched.table&&!validContact||undefined} aria-describedby={touched.table&&!validContact?'pc-table-error':undefined}
                     onChange={e=>setTableNumber(e.target.value)} onBlur={()=>setTouched(prev=>({...prev,table:true}))}/>
                   {touched.table&&!validContact && <p className="pc-error" id="pc-table-error">{t('tableError')}</p>}
                 </Field> : fields.map(({key,label,autoComplete,valid})=>{
                   const invalid=!!touched[key] && !valid;
                   const describedBy=[invalid?`pc-${key}-error`:'',key==='phone'&&needsCode?'pc-phone-help':''].filter(Boolean).join(' ')||undefined;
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
               </div>}
               {!dineIn && needsCode && <p className="pc-help" id="pc-phone-help">{CO.smsHint}</p>}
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
                 {delivering?<Banknote aria-hidden/>:<Store aria-hidden/>}
                 <span><b>{delivering?D.pay:CO.payOnSite}</b><small>{delivering?D.paySub:dineIn?CO.payTableSub:CO.paySub}</small></span>
               </div>
             </section>

             {restaurant.coupons && <CouponField coupon={coupon} wins={couponWins} lang={lang}/>}

             {/* Phones and tablets: the summary is folded away at the top, so the total sits right above the button. */}
             <div className="pc-form-total" aria-hidden><span>{t('total')}<small>{CO.vat}</small></span><strong>{money(payable)}</strong></div>
             <MotionButton className="pc-submit" type="submit" disabled={busy||coupon.busy||(!!area&&!open&&driveDays===null)} whileTap={{scale:0.985}} transition={spring.press}>
               {busy && <Spinner/>}
               <span>{codeSending?CO.sendingCode:sending?t('sending'):CO.placeOrder}</span>
               {!busy && <span className="pc-submit-amount">{money(payable)}</span>}
             </MotionButton>
             <p className="pc-legal">{CO.privacyLead} <a href={withTenant(paths.privacy)}>{CO.privacyLink}</a>.</p>
             <a className="pc-back pc-link" href={withTenant(paths.order)}><ArrowLeft aria-hidden/>{CO.back}</a>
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
 const checkout=()=>{if(!demo)countVisit('checkout');location.assign(withTenant('/checkout'))};
 const L=PAGE_TABS[(language as 'de'|'vi'|'en')]??PAGE_TABS.vi;
 const I=INFO_TEXT[langOf(language)];
 const dayName=(d:number)=>I.days[d];
 const dayRange=(days:number[])=>days.length>1?dayName(days[0])+'–'+dayName(days[days.length-1]):dayName(days[0]);
 const slotText=(times:string[][])=>times.map(([a,b])=>a+'–'+b).join(', ')+I.clock;
 const openings=openingsOf(restaurant);
 const status=openingStatus(clock,openings,closedOn(restaurant,clock));
 const pageView=isWide?'order':view;
 // Thiên Long signs its pages with its full name, as on its website.
 const footerName=isFlagship?brand.name:restaurant.name;
 const directionsUrl=routeHref(restaurant.address);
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
           {lines.map(line=>{const {key,item,quantity,options,unit,regular}=line;const th=thumbFor(item);const name=displayName(item);return <motion.div className="om-line" data-plain={!th||undefined} key={key} layout={reduced?false:'position'}
             initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}}
             exit={{opacity:0,x:reduced?0:12}} transition={reduced?transition.instant:{layout:spring.reflow,y:spring.pop,opacity:transition.fade}}>
             {th && <img className="om-line-thumb" src={th.src} data-logo={th.logo||undefined} alt="" loading="lazy"/>}
             <div className="om-line-copy">
               <strong>{name}</strong>
               {hasChoice(item.optionGroups)
                 ? <button type="button" className="om-line-options" onClick={()=>setDetail({item,line})}>{options.map(option=>optionName(option.name)).join(', ')||DISH_TEXT[lang].update}<PencilLine size={12} aria-hidden/></button>
                 : options.length>0 && <small>{options.map(option=>optionName(option.name)).join(', ')}</small>}
               <small>{money(unit)}{unit<regular && <del>{money(regular)}</del>}</small>
               {notes[key] && <em><NotebookPen size={12} aria-hidden/>{notes[key]}</em>}
             </div>
             <b className="om-line-total"><span className="order-amount" key={quantity}>{money(unit*quantity)}</span></b>
             <QuantityControl name={name} quantity={quantity} addDisabled={paused} onChange={delta=>qty(key,delta)}/>
           </motion.div>})}
           </AnimatePresence>
         </motion.div>}
         </AnimatePresence>
       </div>
       <motion.footer layout={reduced?false:"position"} transition={spring.reflow} className="om-basket-foot">
         {!paused && lines.length>0 && !discountCents && <OfferHint promos={publicOffers} basket={order} menu={liveItems} name={displayName} lang={lang}
           add={item=>hasChoice(item.optionGroups)?openDish(item):qty(lineKey(item.id,presetOptions(item.optionGroups)),1)}/>}
         {(discountCents>0||feeCents>0) && <p className="om-subtotal"><span>{t('subtotal')}</span><span>{money(total)}</span></p>}
         {discountCents>0 && <p className="om-saving"><span><Tag size={14} aria-hidden/>{discountName}</span><b>−{money(discountCents/100)}</b></p>}
         {feeCents>0 && <p className="om-subtotal"><span>{D.fee}</span><span>{money(feeCents/100)}</span></p>}
         <div className="om-total" aria-live="polite"><b>{t('total')}</b><strong><span className="order-amount" key={payable}>{money(payable)}</span></strong></div>
         {missingCents>0 && <p className="om-basket-note" role="status">{D.missing(money(missingCents/100),money(area!.minOrderCents/100))}</p>}
         {paused
           ? <p className="om-basket-paused" role="status"><PauseCircle size={16} aria-hidden/>{DISH_TEXT[lang].paused}</p>
           : <MotionButton className="om-pay om-basket-pay" disabled={!lines.length} onClick={checkout}>
               <span>{t('checkoutPage')}</span>
               {lines.length>0 && <strong><span className="order-amount" key={payable}>{money(payable)}</span></strong>}
             </MotionButton>}
         <p className="om-basket-note">{delivering?<Bike size={14} aria-hidden/>:<Store size={14} aria-hidden/>}{forBooking?BOOKED[lang].mode+' · '+moment(forBooking.at,lang):delivering?[D.mode,area&&area.zip+' '+area.place].filter(Boolean).join(' · '):atTable?t('tableMode')+' '+tableNumber:t('pickupMode')+' · '+restaurant.address}</p>
       </motion.footer>
 </>;
 if(shopState==='missing')return <main className="order-menu"><Empty className="om-missing"><EmptyHeader><EmptyMedia variant="icon"><Store/></EmptyMedia><EmptyTitle role="status">{NO_SHOP[lang]}</EmptyTitle></EmptyHeader></Empty></main>;
 return <ReducedMotionConfig><div className="order-menu">
   {!isFlagship && <SiteNotices language={lang}/>}
   <header className="om-bar">
     <div className="om-wrap">
       {isFlagship
         ? <Button variant="secondary" size="icon" asChild><a href={withTenant('/')} aria-label={restaurant.name}><ArrowLeft/></a></Button>
         : <strong className="om-bar-name">{restaurant.name}</strong>}
       <div className="om-bar-actions">
         <LanguagePicker/>
         <a className="om-account" href={withTenant('/konto/')} aria-label={L.account}><User size={20}/></a>
       </div>
     </div>
   </header>
   <nav className="om-pagetabs">
     <div className="om-wrap">
       <button type="button" className={view==='order'?'is-active':undefined} aria-current={view==='order'||undefined} onClick={()=>setView('order')}>{L.order}</button>
       {(restaurant.address || restaurant.phone) && <button type="button" className={view==='address'?'is-active':undefined} aria-current={view==='address'||undefined} onClick={()=>setView('address')}>{L.address}</button>}
       {openings.length>0 && <button type="button" className={view==='hours'?'is-active':undefined} aria-current={view==='hours'||undefined} onClick={()=>setView('hours')}>{L.hours}</button>}
     </div>
   </nav>
   {pageView==='address' && <section className="om-panel"><div className="om-wrap"><div className="om-infocard">
     <h2>{L.address}</h2>
     {restaurant.address && <p className="om-infoline"><MapPin size={18}/>{restaurant.address}</p>}
     {restaurant.phone && <p className="om-infoline"><Phone size={18}/><a href={phoneHref(restaurant.phone)}>{restaurant.phone}</a></p>}
     {restaurant.address && <a className="om-infobtn" href={directionsUrl} target="_blank" rel="noopener noreferrer">{L.directions}</a>}
     {restaurant.delivery.length>0 && <div className="om-drives"><h2>{D.mode}</h2>
       <div className="om-hours">{restaurant.delivery.map(place=><div key={place.zip}><span>{place.zip} {place.place}</span>
         <span>{[place.feeCents?money(place.feeCents/100):CHECKOUT_TEXT[lang].free,place.minOrderCents>0&&D.minimum(money(place.minOrderCents/100))].filter(Boolean).join(' · ')}</span></div>)}</div>
     </div>}
   </div></div></section>}
   {pageView==='hours' && <section className="om-panel"><div className="om-wrap"><div className="om-infocard">
     <h2>{L.hours}</h2>
     <div className="om-hours">{openings.map(o=>{const label=dayRange(o.days);return <div key={label}><span>{label}</span><span>{slotText(o.times)}</span></div>;})}</div>
   </div></div></section>}
   {pageView==='order' && <>
   {!query.trim() && restaurant.name && <section className="om-showcase" data-plain={gallery.length<4||undefined} aria-label={restaurant.name}>
     {gallery.length>=4 && <div className="om-poster">
       {gallery.map((src,index)=><img key={src} src={src} alt="" loading={index<2?'eager':'lazy'}/>)}
     </div>}
     <div className="om-info">
       <div className="om-info-head">
         <ShopLogo src={restaurant.logo} name={restaurant.name}/>
         <div className="om-info-brand">
           <h2>{restaurant.name}</h2>
           {restaurant.address && <a href={directionsUrl} target="_blank" rel="noopener noreferrer"><MapPin size={15}/>{restaurant.address}</a>}
           {restaurant.delivery.length>0 && <p className="om-info-ways"><Bike size={15} aria-hidden/>{D.both}</p>}
         </div>
       </div>
       {openings.length>0 && <><div className="om-info-today">
         <span className="om-info-label">{I.today}</span>
         <strong>{status.slots.length?slotText(status.slots):I.closedToday}</strong>
         {status.slots.length>0 && <span className="om-info-status" data-open={status.open||undefined}>
           {status.open?I.openNow+' · '+I.until+' '+status.until+I.clock:status.next?I.closedNow+' · '+I.opensAt+' '+status.next+I.clock:I.closedNow}
         </span>}
       </div>
       <div className="om-info-hours" role="list" aria-label={L.hours}>
         {openings.map(o=>{const label=dayRange(o.days);return <div role="listitem" key={label} data-today={o.days.includes(status.day)||undefined}>
           <span>{label}</span><span>{slotText(o.times)}</span>
         </div>;})}
       </div></>}
       <div className="om-info-actions">
         {restaurant.phone && <a href={phoneHref(restaurant.phone)}><Phone size={16}/>{I.call}</a>}
         {restaurant.address && <a href={directionsUrl} target="_blank" rel="noopener noreferrer"><MapPin size={16}/>{L.directions}</a>}
       </div>
     </div>
   </section>}
   {!query.trim() && restaurant.name && <section className="om-hero-promo">
     <div className="om-hp-text">
       <ShopLogo src={restaurant.logo} name={restaurant.name}/>
       <div className="om-hp-brand">
         <h2 className="om-hp-title">{restaurant.name}</h2>
         {restaurant.address && <p className="om-hp-sub"><MapPin size={15}/>{restaurant.address}</p>}
         {restaurant.delivery.length>0 && <p className="om-hp-sub"><Bike size={15} aria-hidden/>{D.both}</p>}
       </div>
     </div>
     {heroPhoto && <div className="om-hp-media"><img src={heroPhoto} alt="" loading="eager"/>
       {/* Phones: the paused notice sits on top of the photo, the first thing a guest sees. */}
       {notice && <div className="om-hp-notice" role="status"><NoticeIcon size={16} aria-hidden/><span>{notice}</span></div>}
     </div>}
   </section>}
   {/* Wide screens show the banner under the poster; phones show it here only while a search hides the hero. */}
   {notice && (isWide || !!query.trim() || !heroPhoto) && <div className="om-banner" role="status"><NoticeIcon size={17} aria-hidden/><span>{notice}</span></div>}
   {isFlagship && !query.trim() && groups.length>0 && <div className="om-phototiles">
     {PHOTO_TILES.map(pt=>{const g=groups.find(x=>x.id===pt.id);if(!g)return null;return (
       <button type="button" key={pt.id} className="om-phototile" aria-label={groupTitle(pt.id)} onClick={()=>jumpToGroup(g.index)}>
         <img src={pt.img} alt=""/>
       </button>);})}
   </div>}
   {!paused && ready && <Offers promos={offers} lang={lang} names={promo=>[
     ...promo.categories.filter(name=>categories.includes(name)).map(categoryLabel),
     ...liveItems.filter(item=>promo.dishes.includes(item.id)).map(displayName),
   ]}/>}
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
         shownGroups.map((group,i)=><section className="om-group" id={'category-'+group.index} data-category={group.id} key={group.id}>
           {i===0 && liveItems.some(item=>item.allergens) && <p className="om-facts-hint">{FACTS[lang].hint}</p>}
           <h2 className="om-group-title">{groupTitle(group.id)}</h2>
           {group.sections.map(section=><div className="om-sub" key={section.name}>
             {group.sections.length>1 && <div className="om-section-title">
               <h3>{categoryLabel(section.name)}</h3><Badge variant="secondary">{section.foods.length}</Badge>
             </div>}
             <div className="om-grid">
               {section.foods.map(item=>{const th=thumbFor(item);return <MenuDish key={item.id} item={item} offer={dishOffer(publicOffers,item,lang)} quantity={inCart.get(item.id)??0}
                 thumbSrc={th?.src??''} thumbLogo={!!th?.logo} eager={group.index===0} paused={paused} onChange={qty} onOpen={openDish}/>})}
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
       {isFlagship && <img className="om-footer-logo" src={LOGO_PLACEHOLDER} alt=""/>}
       <strong>{footerName}</strong>
       <p>{restaurant.address}{restaurant.phone && <> · <a href={phoneHref(restaurant.phone)}>{restaurant.phone}</a></>}</p>
       <nav className="om-footer-links">
         {restaurant.reservations && <><a href={withTenant(paths.reserve)}>{L.reserve}</a><span aria-hidden>·</span></>}
         <a href={withTenant(paths.contact)}>Kontakt</a><span aria-hidden>·</span>
         <a href={withTenant(paths.imprint)}>Impressum</a><span aria-hidden>·</span>
         <a href={withTenant(paths.privacy)}>Datenschutz</a>
       </nav>
       <small>© {new Date().getFullYear()} {footerName}</small>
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
       {VIEW_CART[langOf(language)]}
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
   {detail && <DishSheet key={detail.line?.key??detail.item.id} item={detail.item} offer={dishOffer(publicOffers,detail.item,lang)} line={detail.line} language={language} phone={restaurant.phone} paused={paused}
     image={hasPhoto(detail.item)?{src:detail.item.image,logo:false}:placeholder?{src:placeholder,logo:true}:null}
     inCart={cart[lineKey(detail.item.id,presetOptions(detail.item.optionGroups))]??0}
     onStep={delta=>qty(lineKey(detail.item.id,presetOptions(detail.item.optionGroups)),delta)}
     onAdd={(options,quantity)=>{
       const key=lineKey(detail.item.id,options),from=detail.line?.key;
       setCart(({...next})=>{
         if(from)delete next[from];
         next[key]=Math.min(MAX_QUANTITY,(next[key]??0)+quantity);
         return next;
       });
       if(from)setNotes(({[from]:note,...rest})=>note?{...rest,[key]:rest[key]??note}:rest);
       setDetail(null);
     }} onClose={()=>setDetail(null)}/>}
 </div></ReducedMotionConfig>
}
