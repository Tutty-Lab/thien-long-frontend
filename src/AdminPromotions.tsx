import {Empty,EmptyTitle,EmptyDescription} from '@/components/ui/empty';
import {clearFormError,formError} from '@/lib/feedback';
import {api} from '@/lib/api';
import { SearchField } from '@/components/SearchField';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import {useEffect,useState} from 'react';
import {toast} from 'sonner';
import {BadgePercent,Clock,PauseCircle,Pencil,Plus,Search,Ticket,Trash2,TrendingUp} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {Table,TableHeader,TableBody,TableRow,TableHead,TableCell} from '@/components/ui/table';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {Switch} from '@/components/ui/switch';
import {Badge as StatusBadge} from '@/components/ui/badge';
import {Card} from '@/components/ui/card';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {money} from './admin-data';
import type {ReactNode} from 'react';

// Các loại ưu đãi mô phỏng theo GloriaFood "Menü-Werbeangebot".
type PromoType='cart_percent'|'item_percent'|'cart_amount'|'free_delivery'|'bogo'|'free_item';
type DisplayMode='always'|'limited'|'coupon_only';
type OrderMode='any'|'pickup'|'delivery';
type Customer='any'|'new'|'returning';
type Promo={
 id:string;name:string;description:string;type:PromoType;
 percent:number;amount_cents:number;min_order_cents:number;
 orderMode:OrderMode;customer:Customer;oncePerCustomer:boolean;exclusive:boolean;
 display:DisplayMode;days:number[];fromTime:string;toTime:string;coupon:string;
 active:boolean;used:number;
};

const TYPE_LABELS:Record<PromoType,string>={
 cart_percent:'% trên tổng giỏ',
 item_percent:'% trên món chọn',
 cart_amount:'Giảm số tiền cố định',
 free_delivery:'Miễn phí giao hàng',
 bogo:'Mua 1 tặng 1',
 free_item:'Tặng món kèm',
};
// What the order calculation knows today. The other types stay readable, but nobody can pick one that never applies.
const USABLE:PromoType[]=['cart_percent','cart_amount'];
const TYPE_HINTS:Record<PromoType,string>={
 cart_percent:'Giảm % trên tổng giá trị giỏ hàng, thường kèm điều kiện đơn tối thiểu.',
 item_percent:'Ví dụ: giảm 30% cho mọi món tráng miệng hoặc đồ uống.',
 cart_amount:'Giảm một số tiền cố định trên tổng giỏ hàng.',
 free_delivery:'Miễn phí (hoặc giảm) phí giao cho đơn từ một mức giỏ nhất định.',
 bogo:'Ví dụ: mua một món chính, tặng món thứ hai.',
 free_item:'Ví dụ: tặng đồ uống cho mỗi đơn từ 30 €.',
};
const DISPLAY_LABELS:Record<DisplayMode,string>={
 always:'Luôn hiển thị cho khách đủ điều kiện',
 limited:'Giới hạn khung giờ',
 coupon_only:'Ẩn khỏi menu, chỉ dùng mã giảm giá',
};
const DAYS=['T2','T3','T4','T5','T6','T7','CN'];

const SEED:Promo[]=[
 {id:'promo-lunch',name:'Giảm giá buổi trưa',description:'Ưu đãi giờ vàng cho khách tự đến lấy.',type:'cart_percent',percent:15,amount_cents:0,min_order_cents:1500,orderMode:'pickup',customer:'any',oncePerCustomer:false,exclusive:false,display:'limited',days:[0,1,2,3,4],fromTime:'10:00',toTime:'15:00',coupon:'',active:true,used:128},
 {id:'promo-five',name:'Giảm 5 € từ 40 €',description:'',type:'cart_amount',percent:0,amount_cents:500,min_order_cents:4000,orderMode:'any',customer:'any',oncePerCustomer:false,exclusive:false,display:'always',days:[0,1,2,3,4,5,6],fromTime:'10:00',toTime:'22:00',coupon:'',active:true,used:54},
 {id:'promo-welcome',name:'Chào khách mới -10%',description:'',type:'cart_percent',percent:10,amount_cents:0,min_order_cents:2000,orderMode:'any',customer:'new',oncePerCustomer:true,exclusive:false,display:'coupon_only',days:[0,1,2,3,4,5,6],fromTime:'10:00',toTime:'22:00',coupon:'WILLKOMMEN',active:false,used:9},
];

const blank=():Promo=>({id:crypto.randomUUID(),name:'',description:'',type:'cart_percent',percent:10,amount_cents:0,min_order_cents:0,orderMode:'any',customer:'any',oncePerCustomer:false,exclusive:false,display:'always',days:[0,1,2,3,4],fromTime:'10:00',toTime:'15:00',coupon:'',active:true,used:0});

const isPercent=(t:PromoType)=>t==='cart_percent'||t==='item_percent';
const isAmount=(t:PromoType)=>t==='cart_amount';

function windowLabel(p:Promo){
 if(p.display==='coupon_only')return p.coupon?('Mã: '+p.coupon):'Chỉ dùng mã';
 if(p.display==='always')return 'Mọi lúc';
 const days=p.days.length===7?'Cả tuần':p.days.length?p.days.slice().sort((a,b)=>a-b).map(d=>DAYS[d]).join(', '):'—';
 return days+' · '+p.fromTime+'–'+p.toTime;
}

function Modal({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
 return <Dialog open onOpenChange={open=>{if(!open)close()}}><DialogContent className="ad-editor p-0 gap-0 overflow-hidden" aria-describedby={undefined} showCloseButton={true}><DialogHeader className="ad-editor-header"><DialogTitle>{title}</DialogTitle></DialogHeader>{children}</DialogContent></Dialog>;
}

const request=(action:string,method='GET',body?:unknown)=>api<any>(action,method,body);

export function AdminPromotions({preview}:{preview:boolean}){
 const [items,setItems]=useState<Promo[]>(preview?SEED:[]);
 const [query,setQuery]=useState('');
 const [status,setStatus]=useState('ALL');
 const [editor,setEditor]=useState<Promo|null>(null);
 const [isNew,setIsNew]=useState(false);
 const [loading,setLoading]=useState(!preview);
 const [busy,setBusy]=useState(false);

 const notify=(m:string)=>toast.success(m);
 const load=async()=>{const rows=await request('admin-promotions');setItems(rows as Promo[])};
 useEffect(()=>{if(preview)return;load().catch(e=>formError((e as Error).message)).finally(()=>setLoading(false))},[preview]);

 const visible=items.filter(p=>(status==='ALL'||(status==='ON'?p.active:!p.active))&&(p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())||p.coupon.toLocaleLowerCase().includes(query.toLocaleLowerCase())));

 const toggleActive=async(p:Promo,active:boolean)=>{if(busy)return;setBusy(true);clearFormError();try{if(!preview)await request('admin-promotions','PATCH',{id:p.id,active});setItems(prev=>prev.map(x=>x.id===p.id?{...x,active}:x));notify(active?'Đã bật ưu đãi.':'Đã tạm dừng ưu đãi.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 const toggleDay=(d:number)=>setEditor(c=>c?{...c,days:c.days.includes(d)?c.days.filter(x=>x!==d):[...c.days,d]}:c);

 const remove=async()=>{if(!editor||busy)return;setBusy(true);clearFormError();try{if(preview)setItems(prev=>prev.filter(x=>x.id!==editor.id));else{await request('admin-promotions','DELETE',{id:editor.id});await load()}setEditor(null);notify('Đã xoá ưu đãi.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};

 const save=async()=>{
  if(!editor)return;
  if(editor.name.trim().length<2){formError('Tên ưu đãi cần ít nhất 2 ký tự.');return;}
  if(isPercent(editor.type)&&(editor.percent<1||editor.percent>100)){formError('Mức giảm phải trong khoảng 1–100%.');return;}
  if(isAmount(editor.type)&&editor.amount_cents<1){formError('Nhập số tiền giảm hợp lệ.');return;}
  if(editor.display==='limited'&&!editor.days.length){formError('Chọn ít nhất một ngày áp dụng khung giờ.');return;}
  if(editor.display==='limited'&&editor.fromTime>=editor.toTime){formError('Giờ kết thúc phải sau giờ bắt đầu.');return;}
  if(editor.display==='coupon_only'&&!editor.coupon.trim()){formError('Nhập mã giảm giá.');return;}
  const clean={...editor,name:editor.name.trim(),coupon:editor.coupon.trim().toUpperCase()};
  setBusy(true);clearFormError();
  try{
   if(preview)setItems(prev=>isNew?[...prev,clean]:prev.map(x=>x.id===clean.id?clean:x));
   else{await request('admin-promotions',isNew?'POST':'PUT',clean);await load()}
   setEditor(null);
   notify(preview?'Đã cập nhật bản xem mẫu. Không ghi dữ liệu.':'Đã lưu ưu đãi.');
  }catch(e){formError((e as Error).message)}finally{setBusy(false)}
 };

 const stats=[
  {label:'Đang chạy',value:items.filter(p=>p.active).length,unit:'ưu đãi',Icon:BadgePercent,tone:'green'},
  {label:'Tạm dừng',value:items.filter(p=>!p.active).length,unit:'ưu đãi',Icon:PauseCircle,tone:'red'},
  {label:'Khung giờ trưa',value:items.filter(p=>p.display==='limited').length,unit:'theo giờ',Icon:Clock,tone:'orange'},
  {label:'Tổng lượt dùng',value:items.reduce((s,p)=>s+p.used,0),unit:'lượt',Icon:TrendingUp,tone:'blue'},
 ] as const;

 return <>
  <div className="ad-page-heading ad-menu-heading">
   <div><h1>Khuyến mãi & giảm giá</h1></div>
   <div className="ad-action-row">
    <Button className="ad-primary" onClick={()=>{clearFormError();setIsNew(true);setEditor(blank());}}><Plus size={16}/>Thêm ưu đãi</Button>
   </div>
  </div>

  <div className="ad-catalog-heading"><div className="ad-catalog-count">
   {stats.map(m=><Card className={'ad-catalog-stat ad-tone-'+m.tone} key={m.label}><div><span>{m.label}</span><p><b>{m.value}</b> {m.unit}</p></div><m.Icon size={20}/></Card>)}
  </div></div>

  <div className="ad-controls ad-catalog-controls">
   <SearchField className="ad-search" aria-label="Tìm ưu đãi" placeholder="Tìm theo tên hoặc mã…" value={query} onChange={e=>setQuery(e.target.value)}/>
   <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Trạng thái ưu đãi" className="w-48"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="ALL">Tất cả trạng thái</SelectItem><SelectItem value="ON">Đang chạy</SelectItem><SelectItem value="OFF">Tạm dừng</SelectItem></SelectContent></Select>
  </div>

  {loading?<p role="status" className="ad-muted">Đang tải ưu đãi…</p>:<div className="ad-table-wrap"><Table className="ad-menu-table ad-promo-table">
   <TableHeader><TableRow><TableHead>Ưu đãi</TableHead><TableHead>Mã giảm</TableHead><TableHead>Khung hiển thị</TableHead><TableHead>Lượt dùng</TableHead><TableHead>Trạng thái</TableHead><TableHead><span className="sr-only">Thao tác</span></TableHead></TableRow></TableHeader>
   <TableBody>{visible.map(p=><TableRow key={p.id}>
    <TableCell><div><span className="ad-promo-icon"><Ticket size={18}/></span><span><b>{p.name}</b><small>{!USABLE.includes(p.type)&&<strong>Chưa áp dụng được · </strong>}{TYPE_LABELS[p.type]}{isPercent(p.type)?` · −${p.percent}%`:isAmount(p.type)?` · −${money(p.amount_cents)}`:''}{p.min_order_cents?` · đơn từ ${money(p.min_order_cents)}`:''}</small></span></div></TableCell>
    <TableCell data-label="Mã giảm">{p.coupon?<StatusBadge variant="secondary" className="ad-category-badge">{p.coupon}</StatusBadge>:<span className="ad-muted">—</span>}</TableCell>
    <TableCell data-label="Khung hiển thị"><span className="ad-promo-window">{p.display==='limited'&&<Clock size={13}/>}{windowLabel(p)}</span></TableCell>
    <TableCell data-label="Lượt dùng"><b>{p.used}</b><span className="ad-used"> lượt</span></TableCell>
    <TableCell data-label="Trạng thái"><div className="ad-sale-toggle"><Switch aria-label={'Bật ưu đãi '+p.name} checked={p.active} disabled={busy} onCheckedChange={active=>void toggleActive(p,active)}/><span>{p.active?'Đang chạy':'Tạm dừng'}</span></div></TableCell>
    <TableCell><Button variant="ghost" size="icon" className="ad-edit-button" aria-label={'Sửa '+p.name} onClick={()=>{clearFormError();setIsNew(false);setEditor({...p});}}><Pencil size={16}/></Button></TableCell>
   </TableRow>)}</TableBody>
  </Table>
  {!visible.length&&<Empty className="ad-empty gap-2"><Search size={28}/><EmptyTitle>Chưa có ưu đãi phù hợp</EmptyTitle><EmptyDescription>Đổi bộ lọc hoặc thêm ưu đãi mới.</EmptyDescription></Empty>}
  </div>}

  {editor&&<Modal title={isNew?'Thêm ưu đãi mới':'Chỉnh sửa ưu đãi'} close={()=>setEditor(null)}>
   <form onSubmit={e=>{e.preventDefault();void save();}}><div className="ad-editor-body">
    <Label>Loại ưu đãi *
     <Select value={editor.type} onValueChange={type=>setEditor({...editor,type:type as PromoType})}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent>{(Object.keys(TYPE_LABELS) as PromoType[]).filter(t=>USABLE.includes(t)||t===editor.type).map(t=><SelectItem key={t} value={t}>{TYPE_LABELS[t]}</SelectItem>)}</SelectContent></Select>
    </Label>
    <p className="ad-promo-hint">{TYPE_HINTS[editor.type]}</p>

    <Label>Tên hiển thị *<Input required minLength={2} maxLength={60} value={editor.name} onChange={e=>setEditor({...editor,name:e.target.value})} placeholder="Ví dụ: Giảm giá buổi trưa"/></Label>
    <Label>Mô tả (tuỳ chọn)<Textarea maxLength={200} value={editor.description} onChange={e=>setEditor({...editor,description:e.target.value})} placeholder="Để trống nếu tiêu đề đã đủ rõ."/></Label>

    <div className="ad-form-grid">
     {isPercent(editor.type)&&<Label>Mức giảm (%) *<Input type="number" min="1" max="100" step="1" value={editor.percent||''} onChange={e=>setEditor({...editor,percent:Math.round(Number(e.target.value))})}/></Label>}
     {isAmount(editor.type)&&<Label>Số tiền giảm (€) *<Input type="number" min="0.01" step="0.01" value={editor.amount_cents/100||''} onChange={e=>setEditor({...editor,amount_cents:Math.round(Number(e.target.value)*100)})}/></Label>}
     <Label>Đơn tối thiểu (€)<Input type="number" min="0" step="0.01" value={editor.min_order_cents/100||''} onChange={e=>setEditor({...editor,min_order_cents:Math.round(Number(e.target.value)*100)})} placeholder="0 = không yêu cầu"/></Label>
    </div>

    <div className="ad-form-grid">
     <Label>Hình thức đặt<Select value={editor.orderMode} onValueChange={v=>setEditor({...editor,orderMode:v as OrderMode})}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="any">Mọi hình thức</SelectItem><SelectItem value="pickup">Tự đến lấy</SelectItem>{editor.orderMode==='delivery'&&<SelectItem value="delivery">Giao hàng</SelectItem>}</SelectContent></Select></Label>
     <Label>Đối tượng khách<Select value={editor.customer} onValueChange={v=>setEditor({...editor,customer:v as Customer})}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="any">Mọi khách</SelectItem><SelectItem value="new">Khách mới</SelectItem><SelectItem value="returning">Khách quay lại</SelectItem></SelectContent></Select></Label>
    </div>

    <Label>Thời gian hiển thị
     <Select value={editor.display} onValueChange={v=>setEditor({...editor,display:v as DisplayMode})}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent>{(Object.keys(DISPLAY_LABELS) as DisplayMode[]).map(d=><SelectItem key={d} value={d}>{DISPLAY_LABELS[d]}</SelectItem>)}</SelectContent></Select>
    </Label>

    {editor.display==='limited'&&<div className="ad-promo-window-box">
     <div className="ad-promo-field-label">Ngày trong tuần</div>
     <div className="ad-day-row">{DAYS.map((d,i)=><Button variant="ghost" type="button" key={d} className={'ad-day'+(editor.days.includes(i)?' on':'')} aria-pressed={editor.days.includes(i)} onClick={()=>toggleDay(i)}>{d}</Button>)}</div>
     <div className="ad-form-grid ad-time-grid">
      <Label>Từ<Input type="time" value={editor.fromTime} onChange={e=>setEditor({...editor,fromTime:e.target.value})}/></Label>
      <Label>Đến<Input type="time" value={editor.toTime} onChange={e=>setEditor({...editor,toTime:e.target.value})}/></Label>
     </div>
     <small className="ad-muted">Ưu đãi chỉ xuất hiện trong khung giờ đã chọn — ví dụ giảm giá trưa 10:00–15:00.</small>
    </div>}

    {editor.display==='coupon_only'&&<Label>Mã giảm giá<Input maxLength={40} value={editor.coupon} onChange={e=>setEditor({...editor,coupon:e.target.value})} placeholder="Ví dụ: TRUA15"/></Label>}

    <div className="ad-availability"><div><b>Chỉ dùng 1 lần mỗi khách</b><small>Mỗi khách chỉ được áp dụng ưu đãi này một lần.</small></div><Switch checked={editor.oncePerCustomer} onCheckedChange={v=>setEditor({...editor,oncePerCustomer:v})}/></div>
    <div className="ad-availability"><div><b>Ưu đãi độc quyền</b><small>Không cộng gộp với các ưu đãi khác trong cùng đơn.</small></div><Switch checked={editor.exclusive} onCheckedChange={v=>setEditor({...editor,exclusive:v})}/></div>


   </div>
   <footer>{!isNew&&<ConfirmDelete title="Xóa ưu đãi này?" onConfirm={() => void remove()}><Button type="button" variant="ghost" className="ad-delete-promo" disabled={busy}><Trash2 size={16}/>Xoá</Button></ConfirmDelete>}<Button type="button" className="ad-outline" disabled={busy} onClick={()=>setEditor(null)}>Hủy bỏ</Button><Button className="ad-primary" disabled={busy}>{busy?'Đang lưu…':preview?'Lưu bản mẫu':'Lưu ưu đãi'}</Button></footer>
   </form>
  </Modal>}
 </>;
}
