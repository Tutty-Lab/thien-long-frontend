import {ChartContainer,ChartTooltip,ChartTooltipContent} from '@/components/ui/chart';
import {Bar,BarChart,CartesianGrid,XAxis,YAxis} from 'recharts';
import {useEffect,useState} from 'react';
import {Card} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import {Alert,AlertDescription} from '@/components/ui/alert';
import {Skeleton} from '@/components/ui/skeleton';
import {Empty,EmptyHeader,EmptyMedia,EmptyTitle,EmptyDescription} from '@/components/ui/empty';
import {Bike,ArrowRight,ChartColumn,ChevronRight,Clock3,ReceiptText,RefreshCw,ShoppingBag,CircleX,Utensils,Inbox,CalendarDays,Mail} from 'lucide-react';
import {apiUrl} from '@/lib/tenant';
import {isDelivery,orderLabel,orderNo,money,statusLabels,type Order} from './admin-data';
import {Table,TableHeader,TableHead,TableBody,TableRow,TableCell} from '@/components/ui/table';
import {Badge} from '@/components/ui/badge';

type Bucket={hour:number;status:string;count:number;total_cents:number};
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'});
const hour=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',hourCycle:'h23'});
const clock=new Intl.DateTimeFormat('vi-VN',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});
type Props={badges:{reservations:number;forms:number};onTask:(id:'reservations'|'forms')=>void;orders:Order[];preview:boolean;onOpen:(id:string)=>void;onReports:()=>void;onOrders:()=>void};

export function AdminDashboard({badges,onTask,orders,onOpen,preview,onReports,onOrders}:Props){
 const today=day.format(new Date());
 const [picked,setPicked]=useState('');
 const date=picked||today;
 const [rows,setRows]=useState<Bucket[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState(false);
 const [retry,setRetry]=useState(0);
 const demoOrders=preview?orders:null;
 useEffect(()=>{
   if(demoOrders){
     setRows(demoOrders.filter(order=>day.format(new Date(order.created_at))===date).map(order=>({
       hour:Number(hour.format(new Date(order.created_at))),status:order.status,count:1,total_cents:order.total_cents
     })));
     setLoading(false);
     return;
   }
   const controller=new AbortController();
   let timer:ReturnType<typeof setTimeout>;
   let fetching=false;
   async function load(){
     if(document.hidden||fetching)return;
     fetching=true;
     clearTimeout(timer);
     try{
       const r=await fetch(apiUrl('admin-summary&date='+encodeURIComponent(date)),{signal:controller.signal});
       if(!r.ok)throw Error();
       const data=await r.json();
       if(!controller.signal.aborted){setRows(data);setError(false)}
     }catch{
       if(!controller.signal.aborted)setError(true);
     }finally{
       fetching=false;
       if(!controller.signal.aborted){
         setLoading(false);
         if(date===today)timer=setTimeout(load,30000);
       }
     }
   }
   setLoading(true);
   setError(false);
   void load();
   document.addEventListener('visibilitychange',load);
   return()=>{controller.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',load)};
 },[date,today,retry,demoOrders]);

 const sum=(statuses?:string[])=>rows.filter(x=>!statuses||statuses.includes(x.status)).reduce((s,x)=>s+x.count,0);
 const metrics=[
   {label:'Doanh thu',value:money(rows.filter(x=>x.status==='DONE').reduce((s,x)=>s+x.total_cents,0)),Icon:ReceiptText},
   {label:'Tổng số đơn',value:sum(),Icon:ShoppingBag},
   {label:'Đang xử lý',value:sum(['NEW','PREPARING','READY']),Icon:Clock3},
   {label:'Đã hủy',value:sum(['CANCELLED']),Icon:CircleX}
 ];
 const pending=orders.filter(o=>!['DONE','CANCELLED'].includes(o.status));
 const hours=Array.from({length:24},(_,hour)=>({hour,count:rows.filter(x=>x.hour===hour).reduce((s,x)=>s+x.count,0)}));
 const peak=hours.reduce((a,b)=>a.count>=b.count?a:b);
 return <>
   <div className="ad-overview-heading">
     <h1>Tổng quan</h1>
     <div className="ad-calendar">
       <Input id="dashboard-date" aria-label="Ngày thống kê · Giờ Đức" type="date" value={date} max={today} onChange={e=>{if(e.target.validity.valid)setPicked(e.target.value)}}/>
       {date!==today&&<Button variant="outline" onClick={()=>setPicked('')}>Hôm nay</Button>}
       <Button variant="outline" size="icon" aria-label="Cập nhật thống kê" onClick={()=>setRetry(x=>x+1)}><RefreshCw className={loading?'ad-spin':''}/></Button>
       <Button onClick={onReports} aria-label="Báo cáo"><ChartColumn/><span>Báo cáo</span></Button>
     </div>
   </div>
   {error?<Alert variant="destructive"><AlertDescription>Không tải được thống kê. <Button variant="link" onClick={()=>setRetry(x=>x+1)}>Thử lại</Button></AlertDescription></Alert>:
   <Card className="ad-totals" aria-busy={loading}>
     {metrics.map(m=><div className="ad-total" key={m.label}><div title={m.Icon===ReceiptText?"Tổng giá trị đơn đã hoàn tất":undefined}><m.Icon size={17}/>{m.label}</div>{loading?<Skeleton className="h-8 w-16"/>:<strong>{m.value}</strong>}</div>)}
   </Card>}
   <div className="ad-overview-body">
     <Card className="ad-queue">
       <header><h2>Đang chờ xử lý <Badge variant="secondary">{pending.length}</Badge></h2>
         <Button variant="ghost" size="sm" onClick={onOrders}>Tất cả <ArrowRight/></Button>
       </header>
       {!pending.length?<Empty><EmptyHeader><EmptyMedia variant="icon"><Inbox/></EmptyMedia><EmptyTitle>Không có đơn chờ xử lý.</EmptyTitle><EmptyDescription>Đơn mới sẽ tự xuất hiện tại đây.</EmptyDescription></EmptyHeader></Empty>:
       <Table className="ad-pending">
         <TableHeader><TableRow><TableHead>Khách hàng</TableHead><TableHead>Trạng thái</TableHead><TableHead className="text-right">Tổng tiền</TableHead><TableHead><span className="sr-only">Chi tiết</span></TableHead></TableRow></TableHeader>
         <TableBody>{pending.slice(0,6).map(o=>{
           const Icon=isDelivery(o)?Bike:o.tableNumber?Utensils:ShoppingBag;
           return <TableRow key={o.id} onClick={()=>onOpen(o.id)}>
             <TableCell><div className="ad-queue-guest"><Icon size={17}/><div><b>{o.customer_name||orderLabel(o)}</b><small>{orderNo(o)} · {clock.format(new Date(o.created_at))}</small></div></div></TableCell>
             <TableCell><Badge variant="secondary" className={'ad-badge ad-'+o.status.toLowerCase()}><i/>{statusLabels[o.status]}</Badge></TableCell>
             <TableCell className="text-right font-semibold">{money(o.total_cents)}</TableCell>
             <TableCell><Button variant="ghost" size="icon-sm" aria-label={'Xem đơn '+orderNo(o)}><ChevronRight/></Button></TableCell>
           </TableRow>
         })}</TableBody>
       </Table>}
       {(badges.reservations>0||badges.forms>0)&&<footer className="ad-tasks">
         {badges.reservations>0&&<Button variant="ghost" size="sm" onClick={()=>onTask('reservations')}><CalendarDays/>{badges.reservations} đặt bàn chờ duyệt</Button>}
         {badges.forms>0&&<Button variant="ghost" size="sm" onClick={()=>onTask('forms')}><Mail/>{badges.forms} liên hệ mới</Button>}
       </footer>}
     </Card>
     {!error&&<Card className="ad-volume">
       <header><h2>Đơn theo giờ</h2><span>Giờ Berlin</span></header>
       {loading?<Skeleton className="h-44 mx-5"/>:!sum()?<Empty><EmptyHeader><EmptyMedia variant="icon"><ChartColumn/></EmptyMedia><EmptyTitle>Chưa có đơn trong ngày</EmptyTitle><EmptyDescription>Chọn ngày khác để xem thống kê.</EmptyDescription></EmptyHeader></Empty>:
       <><ChartContainer className="ad-hourly" config={{count:{label:'Đơn hàng',color:'var(--primary)'}}}>
         <BarChart accessibilityLayer data={hours} margin={{left:0,right:12,top:8}}>
           <CartesianGrid vertical={false} strokeDasharray="3 4"/>
           <XAxis dataKey="hour" tickLine={false} axisLine={false} interval={3} tickFormatter={v=>v+'h'}/>
           <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28}/>
           <ChartTooltip content={<ChartTooltipContent labelFormatter={v=>v+'h'}/>}/>
           <Bar dataKey="count" isAnimationActive={false} fill="var(--color-count)" maxBarSize={19} radius={[4,4,0,0]}/>
         </BarChart>
       </ChartContainer><footer>Giờ cao điểm <b>{peak.hour}h – {peak.hour+1}h · {peak.count} đơn</b></footer></>}
     </Card>}
   </div>
 </>
}
