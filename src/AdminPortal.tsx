import {clearFormError,formError} from '@/lib/feedback';
import { SearchField } from '@/components/SearchField';
import { Field, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupInput, InputGroupButton, InputGroupAddon } from '@/components/ui/input-group';
import { Spinner } from '@/components/ui/spinner';
import {AdminPassword} from './AdminPassword';
import {Dialog,DialogContent,DialogTitle} from '@/components/ui/dialog';
import {Table,TableBody,TableRow,TableCell} from '@/components/ui/table';
import {AdminDashboard} from './AdminDashboard';
import {Tabs,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Badge as StatusBadge} from '@/components/ui/badge';
import {Card} from '@/components/ui/card';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {useEffect,useState} from 'react';
import {BadgePercent,ChevronRight,ClipboardList,Download,Eye,EyeOff,LayoutDashboard,LogOut,Phone,RefreshCw,Search,Settings,ShoppingBag,Store,UtensilsCrossed} from 'lucide-react';
import {orderLabel,previewOrders,statusLabels,money,type Order} from './admin-data';
import './admin-theme.css';
import './admin.css';
import './admin-layout.css';
import {AdminCatalog,AdminSettings} from './AdminManagement';
import {AdminPromotions} from './AdminPromotions';

import {Images} from 'lucide-react';
import {MediaLibrary} from './MediaLibrary';
import {BookingSettings} from './Reservations';
import {useResource} from './Studio';
import {CalendarDays} from 'lucide-react';
import {Reservations} from './Reservations';
import {PanelsTopLeft} from 'lucide-react';
import {PageEditor} from './PageEditor';
import {Newspaper} from 'lucide-react';
import {PostEditor} from './PostEditor';
import {Mail} from 'lucide-react';
import {Inbox} from './Inbox';
import {ChartColumn} from 'lucide-react';
import {Reports} from './Reports';
import {Megaphone,LayoutGrid} from 'lucide-react';
import {Announcements} from './Announcements';
type Page='announcements'|'reports'|'forms'|'posts'|'pages'|'reservations'|'media'|'overview'|'orders'|'menu'|'promotions'|'settings';
const tabs=[{id:'overview',label:'Tổng quan',short:'Tổng quan',icon:LayoutDashboard},{id:'orders',label:'Đơn đặt món',short:'Đơn hàng',icon:ClipboardList},{id:'menu',label:'Quản lý thực đơn',short:'Thực đơn',icon:UtensilsCrossed},{id:'promotions',label:'Khuyến mãi & giảm giá',short:'Khuyến mãi',icon:BadgePercent},{id:'settings',label:'Cài đặt nhà hàng',short:'Cài đặt',icon:Settings},{id:'media',label:'Thư viện ảnh',short:'Thư viện ảnh',icon:Images},{id:'reservations',label:'Đặt bàn',short:'Đặt bàn',icon:CalendarDays},{id:'pages',label:'Trang web',short:'Trang web',icon:PanelsTopLeft},{id:'posts',label:'Blog',short:'Blog',icon:Newspaper},{id:'forms',label:'Liên hệ',short:'Liên hệ',icon:Mail},{id:'reports',label:'Báo cáo',short:'Báo cáo',icon:ChartColumn},{id:'announcements',label:'Thông báo',short:'Thông báo',icon:Megaphone}] as const;
const localPreview=import.meta.env.DEV && ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
const preview=localPreview && location.pathname.replace(/\/+$/,'')==='/admin/preview';
const clock=(date:string)=>new Date(date).toLocaleTimeString('vi-VN',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});
function Badge({status}:{status:string}){return <StatusBadge variant="secondary" className={'ad-badge ad-'+status.toLowerCase()}><i/>{statusLabels[status]??status}</StatusBadge>}

function loginError(status:number, reason?:string){
 if(status===401)return 'Mật khẩu không đúng. Vui lòng nhập lại.';
 if(status===403)return 'Máy chủ từ chối địa chỉ đăng nhập. Kiểm tra kết nối API.';
 if(status===429)return 'Đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 5 phút.';
 if(status===503&&reason==='Admin not configured')return 'Máy chủ chưa cấu hình đăng nhập quản trị.';
 if(status===404)return 'Không tìm thấy API đăng nhập. Kiểm tra địa chỉ máy chủ.';
 if(status>=500)return 'Dịch vụ đăng nhập đang gặp lỗi. Vui lòng thử lại sau.';
 return 'Phản hồi đăng nhập không hợp lệ. Kiểm tra kết nối API.';
}

export function AdminPortal(){
 const [authenticated,setAuthenticated]=useState(preview),[checking,setChecking]=useState(!preview),[busy,setBusy]=useState(false),[orders,setOrders]=useState<Order[]>(preview?previewOrders:[]),[showPassword,setShowPassword]=useState(false),[page,setPage]=useState<Page>('overview'),[query,setQuery]=useState(''),[filter,setFilter]=useState('ALL'),[selected,setSelected]=useState<string|null>(null);
 useEffect(()=>{document.documentElement.classList.add('ad-document');return()=>document.documentElement.classList.remove('ad-document')},[]);
 const [orderPage,setOrderPage]=useState(1);
 const [compact,setCompact]=useState(()=>matchMedia('(max-width:900px)').matches);
 useEffect(()=>{const media=matchMedia('(max-width:900px)');const change=()=>setCompact(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change)},[]);
 const {data:badges,refresh:reloadBadges}=useResource('admin-counts',preview||!authenticated,{reservations:preview?1:0,forms:preview?1:0});
 const load=async()=>{if(preview)return;const r=await fetch('/api/index?action=admin-orders');if(r.status===401){setAuthenticated(false);throw Error('Phiên đăng nhập đã hết hạn.')}if(!r.ok)throw Error('Không tải được đơn hàng.');setOrders(await r.json())};
 useEffect(()=>{if(preview)return;fetch('/api/index?action=session').then(r=>{if(!r.ok)throw Error();return r.json()}).then(async x=>{setAuthenticated(x.authenticated);if(x.authenticated)await load()}).catch(()=>formError('Không kết nối được API. Kiểm tra môi trường chạy server.')).finally(()=>setChecking(false))},[]);
 useEffect(()=>{if(!authenticated||preview)return;let stopped=false,reported=false;let timer:ReturnType<typeof setTimeout>;const poll=async()=>{try{if(!document.hidden&&!busy){await load();reloadBadges();reported=false}}catch(e){if(!stopped&&!reported){reported=true;formError(e instanceof Error?e.message:'Không tải được dữ liệu.')}}finally{if(!stopped)timer=setTimeout(poll,15000)}};timer=setTimeout(poll,15000);return()=>{stopped=true;clearTimeout(timer)}},[authenticated,busy]);
 const refresh=async()=>{setBusy(true);clearFormError();try{await load()}catch(e){formError(e instanceof Error?e.message:'Không tải được dữ liệu.')}finally{setBusy(false)}};
 const login=async(form:HTMLFormElement)=>{
   if(busy)return;
   const password=new FormData(form).get('password');
   if(!password){formError('Vui lòng nhập mật khẩu.');return}
   setBusy(true);
   clearFormError();
   try{
     const r=await fetch('/api/index?action=login',{
       method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({username:'admin',password})
     });
     const result=await r.json().catch(()=>null);
     if(!r.ok||result?.authenticated!==true){
       formError(loginError(r.status,result?.error));
       return;
     }
     if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
     form.reset();
     setShowPassword(false);
     setAuthenticated(true);
     await load();
   }catch(e){
     formError(e instanceof TypeError?'Không kết nối được máy chủ. Vui lòng thử lại.':(e as Error).message);
   }finally{setBusy(false)}
 };
 const signOut=()=>{setAuthenticated(false);setOrders([]);setPage('overview');setSelected(null);setShowPassword(false);setQuery('');setFilter('ALL')};
 const logout=async()=>{if(preview){location.href='/admin';return}setBusy(true);try{const r=await fetch('/api/index?action=logout',{method:'POST'});if(!r.ok)throw Error();signOut()}catch{formError('Chưa đăng xuất được. Vui lòng thử lại.')}finally{setBusy(false)}};
 const update=async(o:Order,status:string)=>{if(preview)return;setBusy(true);clearFormError();try{const r=await fetch('/api/index?action=admin-orders',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:o.id,status})});if(!r.ok)throw Error();await load()}catch{formError('Không cập nhật được trạng thái. Vui lòng thử lại.')}finally{setBusy(false)}};
 const active=orders.filter(o=>!['DONE','CANCELLED'].includes(o.status));
 const visible=orders.filter(o=>(filter==='ALL'||o.status===filter)&&`${o.id} ${o.customer_name} ${o.phone} ${orderLabel(o)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 const pageCount=Math.max(1,Math.ceil(visible.length/6));
 const currentPage=Math.min(orderPage,pageCount);
 const pageOrders=visible.slice((currentPage-1)*6,currentPage*6);
 useEffect(()=>{setOrderPage(1)},[filter,query]);
 const detail=orders.find(o=>o.id===selected)??(compact?undefined:pageOrders[0]);
 const [more,openMore]=useState(false);
 const navigate=(p:Page)=>{openMore(false);window.scrollTo(0,0);setPage(p);setQuery('');setSelected(null);setOrderPage(1)};
 const orderDetail=detail?<Card className="ad-order-detail"><div className="ad-section-heading"><div className="ad-order-identity"><h2>#{(detail.id.startsWith('demo-')?detail.id.replace('demo-','TL-'):detail.id.slice(0,8))}</h2><p className="ad-muted ad-order-time">{new Date(detail.created_at).toLocaleString('vi-VN',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'})} · Giờ Đức</p></div><Badge status={detail.status}/></div><div className="ad-customer"><b>{orderLabel(detail)}</b>{detail.customer_name&&<strong>{detail.customer_name}</strong>}{detail.phone && detail.phone!=='—'?<a href={'tel:'+detail.phone}><Phone size={14}/>{detail.phone}</a>:null}{detail.address&&<p>{detail.address}</p>}</div>{detail.note&&<div className="ad-order-note"><b>Ghi chú</b><p>{detail.note}</p></div>}<h3>Chi tiết món</h3><Table className="ad-receipt-table"><TableBody>{detail.items.map((x,i)=><TableRow key={i}><TableCell className="text-muted-foreground">{x.quantity}×</TableCell><TableCell>{x.name}{x.note&&<small className="ad-dish-note">{x.note}</small>}</TableCell><TableCell className="text-right font-semibold">{money(x.quantity*x.unitCents)}</TableCell></TableRow>)}</TableBody></Table><div className="ad-order-total"><span>Tổng cộng</span><strong>{money(detail.total_cents)}</strong></div><Label className="ad-status-label">Cập nhật trạng thái<Select disabled={busy||preview} value={detail.status} onValueChange={value=>void update(detail,value)}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent>{Object.entries(statusLabels).map(([s,label])=><SelectItem key={s} value={s}>{label}</SelectItem>)}</SelectContent></Select></Label>{preview&&<small className="ad-muted">Thao tác lưu bị khóa trong bản xem mẫu.</small>}</Card>:null;
 const exportCsv=()=>{const esc=(v:unknown)=>'"'+String(v).replace(/"/g,'""')+'"';const header=['Mã đơn','Thời gian (Berlin)','Nhận món','Khách','SĐT','Địa chỉ','Trạng thái','Số món','Tổng (EUR)','Món'];const rows=visible.map(o=>[o.id,new Date(o.created_at).toLocaleString('de-DE',{timeZone:'Europe/Berlin'}),orderLabel(o),o.customer_name,o.phone,o.address,statusLabels[o.status]??o.status,String(o.items.reduce((s,x)=>s+x.quantity,0)),(o.total_cents/100).toFixed(2),o.items.map(x=>x.quantity+'× '+x.name+(x.note?' ('+x.note+')':'')).join(' | ')].map(esc).join(','));const csv='﻿'+[header.map(esc).join(','),...rows].join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='thienlong-don-hang-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);};
 if(checking)return <main className="ad-login"><p role="status">Đang kiểm tra phiên đăng nhập…</p></main>;
 if(!authenticated)return <main className="ad-login"><div className="ad-login-shell">
   <div className="ad-login-photo"><a href="/">Thiên Long</a></div>
   <Card className="ad-login-card">
     <h1>Đăng nhập quản trị</h1>
     <form noValidate onSubmit={e=>{e.preventDefault();void login(e.currentTarget)}}>
       <Field className="gap-2">
         <FieldLabel htmlFor="admin-account">Tài khoản</FieldLabel>
         <Input id="admin-account" name="username" value="admin" readOnly autoComplete="username"/>
       </Field>
       <Field className="gap-2">
         <FieldLabel htmlFor="admin-password">Mật khẩu</FieldLabel>
         <InputGroup className="h-[46px] rounded-xl">
           <InputGroupInput id="admin-password" type={showPassword?'text':'password'} name="password"
             onInput={clearFormError}
             autoComplete="current-password" placeholder="Nhập mật khẩu" required/>
           <InputGroupAddon align="inline-end">
             <InputGroupButton size="icon-sm" aria-label={showPassword?'Ẩn mật khẩu':'Hiện mật khẩu'}
               onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff/>:<Eye/>}</InputGroupButton>
           </InputGroupAddon>
         </InputGroup>
       </Field>
       <Button className="ad-primary" disabled={busy}>{busy&&<Spinner/>}{busy?'Đang đăng nhập…':'Đăng nhập'}</Button>
     </form>
   </Card></div></main>;
 return <div className="ad-app"><aside className="ad-sidebar"><div className="ad-brand"><span><Store size={21}/></span><div><b>Thiên Long</b><small>Quản trị nhà hàng</small></div></div><nav aria-label="Quản trị">{tabs.map(t=><Button data-page={t.id} variant="ghost" key={t.id} aria-current={page===t.id?'page':undefined} onClick={()=>navigate(t.id)}><t.icon size={19}/><span className="ad-nav-desktop">{t.short}</span><span className="ad-nav-mobile">{t.short}</span>{t.id==='forms'&&badges.forms>0&&<b>{badges.forms}</b>}{t.id==='reservations'&&badges.reservations>0&&<b>{badges.reservations}</b>}{t.id==='orders'&&active.length>0&&<b>{active.length}</b>}</Button>)}<Button variant="ghost" className="ad-more" aria-haspopup="dialog" aria-current={tabs.slice(4).some(t=>t.id===page)?'page':undefined} onClick={()=>openMore(true)}><LayoutGrid size={19}/>Thêm</Button></nav>
 <Dialog open={more} onOpenChange={openMore}><DialogContent className="ad-extra-pages" aria-describedby={undefined}><DialogTitle>Quản trị nhà hàng</DialogTitle><div>{tabs.slice(4).map(t=><Button variant="outline" key={t.id} data-page={t.id} aria-current={page===t.id?'page':undefined} onClick={()=>navigate(t.id)}><t.icon size={18}/>{t.short}{t.id==='forms'&&badges.forms>0?' ('+badges.forms+')':t.id==='reservations'&&badges.reservations>0?' ('+badges.reservations+')':''}</Button>)}</div></DialogContent></Dialog>
   <a className="ad-store-link" href="/online-bestellen/"><ShoppingBag size={17}/>Trang đặt món<ChevronRight size={15}/></a>
   </aside><div className="ad-workspace"><main className="ad-content">{preview&&<div className="ad-preview" role="status"><span>Bản xem thử · Dữ liệu mẫu, không lưu thay đổi</span><a href="/admin">Thoát xem thử</a></div>}{['overview','orders','settings'].includes(page)&&<div className="ad-page-heading"><div><h1>{page==='overview'?'Tổng quan':page==='orders'?'Đơn đặt món':'Thông tin nhà hàng'}</h1>{page==='orders'&&<span className="ad-order-count">{orders.length} đơn</span>}</div>{page==='settings'&&<AdminPassword preview={preview} onSignOut={signOut}/>}{page==='overview'&&<Button variant="outline" className="ad-outline" onClick={()=>navigate('reports')}><ChartColumn size={16}/> Báo cáo</Button>}{page==='orders'&&<div className="ad-action-row"><Button variant="outline" className="ad-outline" onClick={exportCsv} disabled={!visible.length}><Download size={16}/> Xuất CSV</Button><Button variant="outline" className="ad-outline" onClick={()=>void refresh()} disabled={busy||preview}><RefreshCw size={16} className={busy?'ad-spin':''}/> Cập nhật</Button></div>}</div>}
 {page==='media'&&<MediaLibrary preview={preview} />}
 {page==='reservations'&&<Reservations preview={preview} onChange={reloadBadges}/>}
 {page==='pages'&&<PageEditor preview={preview} />}
 {page==='posts'&&<PostEditor preview={preview} />}
 {page==='forms'&&<Inbox preview={preview} onChange={reloadBadges}/>}
 {page==='reports'&&<Reports preview={preview} />}
 {page==='announcements'&&<Announcements preview={preview} />}
 {page==='overview'&&<AdminDashboard preview={preview} orders={orders} onOpen={id=>{navigate('orders');setSelected(id)}}/>}
 {page==='orders'&&<><div className="ad-controls"><SearchField className="ad-search" aria-label="Tìm đơn" placeholder="Tìm mã đơn, bàn, tên, SĐT…" value={query} onChange={e=>{setQuery(e.target.value);setSelected(null)}}/></div><Tabs className="ad-order-status-tabs" value={filter} onValueChange={value=>{setFilter(value);setSelected(null)}}><TabsList variant="line" className="ad-order-tabs" aria-label="Trạng thái đơn"><TabsTrigger value="ALL">Tất cả <b>{orders.length}</b></TabsTrigger>{Object.entries(statusLabels).map(([key,label])=><TabsTrigger key={key} value={key}>{label}<b>{orders.filter(o=>o.status===key).length}</b></TabsTrigger>)}</TabsList></Tabs><div className="ad-orders-layout"><section className="ad-order-list" aria-label="Danh sách đơn">{pageOrders.map(o=><Button className={'ad-order '+(detail?.id===o.id?'selected':'')} key={o.id} onClick={()=>setSelected(o.id)}><div><b>#{(o.id.startsWith('demo-')?o.id.replace('demo-','TL-'):o.id.slice(0,8))}</b><Badge status={o.status}/></div><div><strong>{o.customer_name||orderLabel(o)}</strong><strong>{money(o.total_cents)}</strong></div><span>{o.phone?<><Phone size={13}/>{o.phone}</>:'Tại bàn'}<small>{clock(o.created_at)}</small></span><p>{o.items.reduce((s,x)=>s+x.quantity,0)} món{!o.tableNumber && " · Tự đến lấy"} <ChevronRight size={15}/></p></Button>)}{!visible.length&&<div className="ad-empty"><Search size={30}/><h3>Chưa có đơn phù hợp</h3><p>Thử từ khóa hoặc trạng thái khác.</p></div>}</section><nav className="ad-order-pagination" aria-label="Phân trang đơn"><Button variant="outline" disabled={currentPage===1} onClick={()=>{setOrderPage(currentPage-1);setSelected(null)}}>Trước</Button><span>{currentPage} / {pageCount}</span><Button variant="outline" disabled={currentPage===pageCount} onClick={()=>{setOrderPage(currentPage+1);setSelected(null)}}>Sau</Button></nav>{detail&&(compact?<Dialog open={!!selected} onOpenChange={open=>{if(!open)setSelected(null)}}><DialogContent className="ad-order-dialog" aria-describedby={undefined}><DialogTitle className="sr-only">Chi tiết đơn hàng</DialogTitle>{orderDetail}</DialogContent></Dialog>:orderDetail)}</div></>}
 {page==='menu'&&<AdminCatalog preview={preview}/>}
 {page==='promotions'&&<AdminPromotions preview={preview}/>}
 {page==='settings'&&<><AdminSettings preview={preview}/><BookingSettings preview={preview}/><div className="ad-settings-logout"><Button variant="outline" onClick={()=>void logout()} disabled={busy}><LogOut size={18}/>{preview?'Thoát xem thử':'Đăng xuất'}</Button></div></>}

 </main></div></div>
}
