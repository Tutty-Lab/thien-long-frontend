import type {OptionGroup} from '../domain/options';
export type MenuI18n={name?:Record<string,string>;description?:Record<string,string>}|null;
export type PublicMenuItem={id:string;name:string;category:string;description:string;image:string;price:number;sale:number|null;spice:number;optionGroups:OptionGroup[];i18n:MenuI18n;/** What the shop states is in the dish: null while it has said nothing. */allergens:string[]|null;marks:string[];soldOut?:boolean;/** When a sold-out dish returns, if the shop said so. */backAt?:string};
const texts=(value:unknown)=>Array.isArray(value)?value.filter((x):x is string=>typeof x==='string'):null;
export function parsePublicMenu(value:unknown):PublicMenuItem[]{
 if(!Array.isArray(value))throw new Error('Invalid menu response');
 return value.map(item=>{
  if(!item||typeof item!=='object'||!['id','name','category','description','image'].every(key=>typeof item[key]==='string')||typeof item.price!=='number'||!Number.isFinite(item.price)||item.price<=0||(item.sale!==null&&(typeof item.sale!=='number'||!Number.isFinite(item.sale)||item.sale<=0||item.sale>item.price)))throw new Error('Invalid menu item');
  return {id:item.id,name:item.name,category:item.category,description:item.description,image:item.image,price:item.price,sale:item.sale,spice:typeof item.spice==='number'&&Number.isFinite(item.spice)?Math.min(Math.max(Math.round(item.spice),0),3):0,optionGroups:Array.isArray(item.optionGroups)?item.optionGroups as OptionGroup[]:[],i18n:(item.i18n&&typeof item.i18n==='object')?item.i18n as MenuI18n:null,allergens:texts(item.allergens),marks:texts(item.marks)??[],...(item.soldOut===true?{soldOut:true,...(typeof item.backAt==='string'?{backAt:item.backAt}:{})}:{})};
 });
}
