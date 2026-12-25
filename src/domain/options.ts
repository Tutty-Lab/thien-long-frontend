// Mirror of server/options.ts — option-group types + pricing used by the storefront picker.
export type Option={id:string;name:string;price_cents:number;soldOut?:boolean;/** When it returns, if the shop said so. */backAt?:string};
export type OptionGroup={id:string;name:string;minSelect:number;maxSelect:number;options:Option[]};
/** `extraCents` is the part of the surcharge the guest could have left out, so not the size of a drink. */
export type PricedOptions={surchargeCents:number;extraCents:number;snapshot:Option[]};

export function priceOptions(groups:OptionGroup[],selected:string[]):PricedOptions|{error:string}{
 const chosen=new Set(selected);
 const validIds=new Set(groups.flatMap(g=>g.options.filter(o=>!o.soldOut).map(o=>o.id)));
 for(const id of selected)if(!validIds.has(id))return {error:'Lựa chọn không hợp lệ'};
 let surchargeCents=0,extraCents=0;const snapshot:Option[]=[];
 for(const g of groups){
  const inGroup=g.options.filter(o=>chosen.has(o.id));
  const max=g.maxSelect===0?Infinity:g.maxSelect;
  if(inGroup.length<g.minSelect)return {error:`Nhóm "${g.name}" cần chọn ít nhất ${g.minSelect}.`};
  if(inGroup.length>max)return {error:`Nhóm "${g.name}" chỉ chọn tối đa ${g.maxSelect}.`};
  for(const o of inGroup){surchargeCents+=o.price_cents;if(!g.minSelect)extraCents+=o.price_cents;snapshot.push({id:o.id,name:o.name,price_cents:o.price_cents});}
 }
 return {surchargeCents,extraCents,snapshot};
}
/** Whether a selection fully satisfies every group's min/max (for enabling the Add button). */
export function optionsComplete(groups:OptionGroup[],selected:string[]):boolean{
 const r=priceOptions(groups,selected);return !('error' in r);
}
