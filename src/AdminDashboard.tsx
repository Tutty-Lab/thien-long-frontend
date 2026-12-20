import {ChartContainer,ChartTooltip,ChartTooltipContent} from '@/components/ui/chart';
import {Bar,BarChart,CartesianGrid,XAxis,YAxis} from 'recharts';
import {useEffect,useState} from 'react';
import {Card} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Button} from '@/components/ui/button';
import {Euro,ShoppingBag,PackageCheck,X} from 'lucide-react';
import {orderLabel,money,statusLabels,type Order} from './admin-data';
import {Table,TableHeader,TableHead,TableBody,TableRow,TableCell} from '@/components/ui/table';
import {Badge} from '@/components/ui/badge';
type Bucket={hour:number;status:string;count:number;total_cents:number};
export function AdminDashboard({orders,onOpen,preview}:{orders:Order[];preview:boolean;onOpen:(id:string)=>void}){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'}).format(new Date());
 const [date,setDate]=useState(today),[rows,setRows]=useState<Bucket[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const demoOrders=preview?orders:null;
 useEffect(()=>{
   if(demoOrders){
     const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin'});
     const hour=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',hourCycle:'h23'});
     setRows(demoOrders.filter(order=>day.format(new Date(order.created_at))===date).map(order=>({
       hour:Number(hour.format(new Date(order.created_at))),status:order.status,count:1,total_cents:order.total_cents
     })));
     setLoading(false);
     return;
   }
   const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;const load=async()=>{setLoading(true);try{const r=await fetch('/api/index?action=admin-summary&date='+encodeURIComponent(date),{signal:controller.signal});if(!r.ok)throw Error(r.status===401?'Phiên đăng nhập hết hạn.':'Không tải được số liệu.');const data=await r.json();if(!controller.signal.aborted){setRows(data);setError('')}}catch(e){if(!controller.signal.aborted){setRows([]);setError((e as Error).message)}}finally{if(!controller.signal.aborted){setLoading(false);timer=setTimeout(load,15000)}}};void load();return()=>{controller.abort();clearTimeout(timer)}},[date,retry,demoOrders]);
 const sum=(statuses?:string[])=>rows.filter(x=>!statuses||statuses.includes(x.status)).reduce((s,x)=>s+x.count,0);
 const metrics=[{label:'Giá trị đơn đã lấy',value:money(rows.filter(x=>x.status==='DONE').reduce((s,x)=>s+x.total_cents,0)),Icon:Euro},{label:'Đơn trong ngày',value:sum(),Icon:ShoppingBag},{label:'Đang xử lý',value:sum(['NEW','PREPARING','READY']),Icon:PackageCheck},{label:'Đã hủy',value:sum(['CANCELLED']),Icon:X}];
 const pending=orders.filter(o=>!['DONE','CANCELLED'].includes(o.status)).slice(0,5);
 const hours=Array.from({length:24},(_,hour)=>({hour,count:rows.filter(x=>x.hour===hour).reduce((s,x)=>s+x.count,0)})),max=Math.max(1,...hours.map(x=>x.count));
 return <><div className="ad-date-toolbar"><Label htmlFor="dashboard-date">Ngày thống kê</Label><Input id="dashboard-date" aria-label="Ngày thống kê · Giờ Đức" type="date" value={date} max={today} onChange={e=>{if(e.target.value)setDate(e.target.value)}}/><div className="ad-date-actions"><Button variant="outline" onClick={()=>setDate(today)}>Hôm nay</Button><Button variant="ghost" onClick={()=>setRetry(x=>x+1)}>Cập nhật</Button></div></div>{error?<p role="alert" className="ad-error">{error}</p>:<><div className="ad-metrics" aria-busy={loading}>{metrics.map(m=><Card className="ad-metric" key={m.label}><div><span>{m.label}</span><m.Icon size={19}/></div><strong>{loading?'—':m.value}</strong></Card>)}</div><Card className="ad-daily-chart"><div className="ad-section-heading"><h2>Đơn hàng theo giờ</h2><span>Giờ Berlin</span></div>{loading?<p role="status">Đang tải…</p>:<><ChartContainer className="ad-bars w-full" config={{count:{label:'Đơn hàng',color:'var(--primary)'}}}><BarChart accessibilityLayer data={hours}><CartesianGrid vertical={false}/><XAxis dataKey="hour" tickLine={false} axisLine={false} tickFormatter={value=>value+'h'}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={30}/><ChartTooltip content={<ChartTooltipContent labelFormatter={value=>value+'h'}/>}/><Bar dataKey="count" fill="var(--color-count)" maxBarSize={26} radius={[6,6,0,0]}/></BarChart></ChartContainer>{!rows.length&&<p className="ad-muted">Không có đơn trong ngày này.</p>}</>}</Card><Card className="ad-daily-chart"><div className="ad-section-heading"><h2>Đang chờ xử lý</h2></div>{!pending.length?<p className="ad-muted">Không có đơn chờ xử lý.</p>:<Table className="ad-pending"><TableHeader><TableRow><TableHead>Đơn</TableHead><TableHead>Khách hàng</TableHead><TableHead>Trạng thái</TableHead><TableHead className="text-right">Tổng cộng</TableHead><TableHead><span className="sr-only">Thao tác</span></TableHead></TableRow></TableHeader><TableBody>{pending.map(o=><TableRow key={o.id}><TableCell>#{o.id.slice(0,8)}</TableCell><TableCell>{o.customer_name||orderLabel(o)}</TableCell><TableCell><Badge variant="secondary">{statusLabels[o.status]}</Badge></TableCell><TableCell className="text-right">{money(o.total_cents)}</TableCell><TableCell><Button variant="ghost" onClick={()=>onOpen(o.id)}>Xem</Button></TableCell></TableRow>)}</TableBody></Table>}</Card></>}</>
}
