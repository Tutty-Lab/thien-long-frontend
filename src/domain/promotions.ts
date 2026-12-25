// Mirror of server/promotions.ts: the discount the page shows. The API works it out again when an order is sent and
// refuses to charge more than the guest saw.

export type PromotionType='cart_percent'|'item_percent'|'cart_amount'|'free_delivery'|'bogo'|'free_item';
export type OrderMode='any'|'pickup'|'delivery';
export type Customer='any'|'new'|'returning';

export type Promotion={
 id:string;name:string;description:string;type:PromotionType;
 percent:number;amount_cents:number;min_order_cents:number;
 /** The dishes it is about, by id or by category. Empty where it takes from the whole basket. */
 dishes:string[];categories:string[];
 orderMode:OrderMode;customer:Customer;oncePerCustomer:boolean;
 display:'always'|'limited';days:number[];fromTime:string;toTime:string;
 /** First and last day, YYYY-MM-DD. */
 startsOn:string|null;endsOn:string|null;
 /** Empty: every guest gets it without a code. */
 coupon:string;
};

// Day index used throughout: 0 = Monday … 6 = Sunday.
const WEEKDAY:Record<string,number>={Mon:0,Tue:1,Wed:2,Thu:3,Fri:4,Sat:5,Sun:6};

/** Current weekday (Mon=0), YYYY-MM-DD and HH:MM in the Europe/Berlin timezone. */
export function berlinParts(date:Date=new Date()):{day:number;date:string;time:string}{
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(date);
 const get=(t:string)=>parts.find(p=>p.type===t)?.value??'';
 const day=WEEKDAY[get('weekday')]??0;
 let hour=get('hour');if(hour==='24')hour='00';
 return {day,date:`${get('year')}-${get('month')}-${get('day')}`,time:`${hour}:${get('minute')}`};
}

/** True when a "limited" promotion is live for the given weekday/time; non-limited promos are always in-window. */
export function isWithinWindow(promo:Pick<Promotion,'display'|'days'|'fromTime'|'toTime'>,now:{day:number;time:string}):boolean{
 if(promo.display!=='limited')return true;
 return promo.days.includes(now.day)&&now.time>=promo.fromTime&&now.time<promo.toTime;
}

/** `dishCents` is the price of one without the extras a guest may leave out: only that much is ever free. */
export type BasketLine={id:string;category:string;quantity:number;unitCents:number;dishCents:number};
export type Basket={day:number;date:string;time:string;orderMode:'pickup'|'delivery'|'table';lines:BasketLine[]};
export type Offer={promo:Promotion;discountCents:number};

const sum=(values:number[])=>values.reduce((total,value)=>total+value,0);
export const subtotalOf=(lines:BasketLine[])=>sum(lines.map(line=>line.unitCents*line.quantity));
export const covers=(promo:Pick<Promotion,'dishes'|'categories'>,dish:{id:string;category:string})=>promo.dishes.includes(dish.id)||promo.categories.includes(dish.category);

export const isOnDate=(promo:Pick<Promotion,'startsOn'|'endsOn'>,date:string)=>(!promo.startsOn||date>=promo.startsOn)&&(!promo.endsOn||date<=promo.endsOn);
/** On right now for this kind of order. */
export const isRunning=(promo:Promotion,now:Omit<Basket,'lines'>)=>
 (promo.orderMode==='any'||promo.orderMode===now.orderMode)&&isOnDate(promo,now.date)&&isWithinWindow(promo,now);

/** How many of its dishes a promotion needs in the basket. */
const NEEDS:Partial<Record<PromotionType,number>>={item_percent:1,bogo:2,free_item:1};
/** What a promotion takes off, or what the basket lacks for it: order value (this many cents) or its dishes. Null while it is not on. */
export function worthOf(promo:Promotion,basket:Basket):{lacks:null|'value'|'dish';cents:number}|null{
 if(!isRunning(promo,basket))return null;
 const subtotal=subtotalOf(basket.lines);
 const own=basket.lines.filter(line=>covers(promo,line));
 const singles=own.flatMap(line=>Array<number>(line.quantity).fill(line.dishCents)).sort((a,b)=>b-a);
 // The free dish does not count towards the order value that earns it.
 const gift=promo.type==='free_item'?singles.find(price=>subtotal-price>=promo.min_order_cents)??singles.at(-1)??0:0;
 const short=promo.min_order_cents-(subtotal-gift);
 if(short>0)return {lacks:'value',cents:short};
 if(singles.length<(NEEDS[promo.type]??0))return {lacks:'dish',cents:0};
 const part=(cents:number)=>Math.floor(cents*promo.percent/100);
 const cents={
  cart_percent:part(subtotal),
  cart_amount:promo.amount_cents,
  item_percent:part(subtotalOf(own)),
  bogo:part(sum(singles.filter((_,index)=>index%2))), // the cheaper one of every two
  free_item:gift,
  free_delivery:0,
 }[promo.type];
 // Keep the order total strictly positive (orders.total_cents CHECK(>0)).
 return cents>0&&subtotal>1?{lacks:null,cents:Math.min(cents,subtotal-1)}:null;
}

function best(promos:Promotion[],basket:Basket):Offer|null{
 let found:Offer|null=null;
 for(const promo of promos){
  const worth=worthOf(promo,basket);
  if(worth&&!worth.lacks&&worth.cents>(found?.discountCents??0))found={promo,discountCents:worth.cents};
 }
 return found;
}
/** The promotion that takes most off without a code. The caller has sorted out who the guest is. */
export const pickAutoPromotion=(promos:Promotion[],basket:Basket)=>best(promos.filter(promo=>!promo.coupon),basket);
