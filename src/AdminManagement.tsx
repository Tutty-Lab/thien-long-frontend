import {Empty,EmptyTitle,EmptyDescription} from '@/components/ui/empty';
import {clearFormError,formError} from '@/lib/feedback';
import {api} from '@/lib/api';
import { SearchField } from '@/components/SearchField';
import { ConfirmDelete } from '@/components/ConfirmDelete';
import { Checkbox } from '@/components/ui/checkbox';
import {MediaPicker} from './MediaLibrary';
import {toast} from 'sonner';
import {uploadAsset} from './MediaLibrary';
import {Skeleton} from '@/components/ui/skeleton';
import {Textarea} from '@/components/ui/textarea';
import {Switch} from '@/components/ui/switch';
import {Modal} from '@/components/Modal';
import {Table,TableHeader,TableBody,TableRow,TableHead,TableCell} from '@/components/ui/table';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Badge as StatusBadge} from '@/components/ui/badge';
import {Card} from '@/components/ui/card';
import {Collapsible,CollapsibleContent,CollapsibleTrigger} from '@/components/ui/collapsible';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {lazy,Suspense,useEffect,useState,useMemo} from 'react';
import {ArrowUpDown,ChevronRight,Clock,CopyPlus,FolderPlus,ImagePlus,PauseCircle,Pencil,Plus,Search,Settings2,Shapes,Tags,Trash2,UtensilsCrossed,X} from 'lucide-react';
import {menuInput,categoryInput,optionGroupInput} from './domain/admin-contracts';
import type {OptionGroup} from './domain/options';
import {money} from './admin-data';
import {AllergenSheet,statedText} from './Allergens';
import {RowButton} from '@/components/RowButton';
import {MARKS} from './lib/allergens';
import seed from './data/preview-menu.json';
const MenuOrder=lazy(()=>import('./MenuOrder').then(m=>({default:m.MenuOrder})));
type ItemI18n={name?:Record<string,string>;description?:Record<string,string>}|null;
type Item={id:string;name:string;category:string;description:string;image:string;price_cents:number;sale_cents:number|null;available:boolean;hidden:boolean;spice:number;optionGroupIds:string[];i18n:ItemI18n;allergens:string[]|null;marks:string[]};
type Cat={name:string;hidden:boolean;scheduleEnabled:boolean;days:number[];fromTime:string;toTime:string};
const DAYS=['T2','T3','T4','T5','T6','T7','CN'];
const fold=(value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d');
/** The part of an id that tells dishes apart: a copied menu puts the shop's own id in front. */
const dishCode=(id:string)=>id.slice(id.lastIndexOf(':')+1).slice(0,24);
/** Many groups share a name like "Größe"; their options and prices tell them apart. */
const choicesOf=(g:OptionGroup)=>g.options.slice(0,3).map(o=>o.name+(o.price_cents?' +'+money(o.price_cents):'')).join(', ')+(g.options.length>3?'…':'');
const pageSize=24;
const sample=seed.map((x,i)=>({...x,image:['/restaurant/landing/karte-suppen.webp','','/restaurant/bun-cha.jpg','/restaurant/landing/lust-reis.webp','',''][i]??'',price_cents:Math.round(x.price*100),sale_cents:({'1':1150,'3':1090,'5':390} as Record<string,number>)[x.id]??null,available:true,hidden:false,spice:0,optionGroupIds:[] as string[],i18n:null as ItemI18n,allergens:null as string[]|null,marks:[] as string[]}));
const blankGroup=():OptionGroup=>({id:crypto.randomUUID(),name:'',minSelect:1,maxSelect:1,options:[{id:crypto.randomUUID(),name:'',price_cents:0}]});
const previewCats:Cat[]=[...new Set(sample.map(x=>x.category))].map(name=>({name,hidden:false,scheduleEnabled:false,days:[0,1,2,3,4],fromTime:'10:00',toTime:'15:00'}));
const request=(action:string,method='GET',body?:unknown)=>api<any>(action,method,body);

export function AdminCatalog({preview}:{preview:boolean}){
 const [items,setItems]=useState<Item[]>(preview?sample:[]),[categories,setCategories]=useState<string[]>(preview?[...new Set(sample.map(x=>x.category))]:[]),[query,setQuery]=useState(''),[category,setCategory]=useState('Tất cả'),[availability,setAvailability]=useState('ALL'),[loading,setLoading]=useState(!preview),[busy,setBusy]=useState(false),[editor,setEditor]=useState<Item|null>(null),[isNew,setIsNew]=useState(false),[addCategory,setAddCategory]=useState(false),[categoryName,setCategoryName]=useState('');
 const [categoryRows,setCategoryRows]=useState<Cat[]>(preview?previewCats:[]),[manageCats,setManageCats]=useState(false),[catDraft,setCatDraft]=useState<Cat|null>(null),[catName,setCatName]=useState('');
 const [arranging,setArranging]=useState(false),[stating,setStating]=useState(false);
 const [optionGroups,setOptionGroups]=useState<OptionGroup[]>([]),[manageOpts,setManageOpts]=useState(false),[optDraft,setOptDraft]=useState<OptionGroup|null>(null);
 const load=async()=>{const [foods,groups,optGroups]=await Promise.all([request('admin-menu'),request('admin-categories'),request('admin-option-groups')]);setItems((foods as Item[]).map(f=>({...f,available:!!f.available,hidden:!!f.hidden,optionGroupIds:Array.isArray(f.optionGroupIds)?f.optionGroupIds:[],allergens:f.allergens??null,marks:f.marks??[]})));setCategories(groups.map((x:{name:string})=>x.name));setCategoryRows((groups as Cat[]).map(c=>({...c,hidden:!!c.hidden,scheduleEnabled:!!c.scheduleEnabled,days:Array.isArray(c.days)?c.days:[],fromTime:c.fromTime||'10:00',toTime:c.toTime||'15:00'})));setOptionGroups(optGroups as OptionGroup[])};
 useEffect(()=>{if(preview)return;load().catch(e=>formError(e.message)).finally(()=>setLoading(false))},[preview]);
 const notify=(message:string)=>toast.success(message);
 const save=async()=>{if(!editor)return;const parsed=menuInput.safeParse(editor);if(!parsed.success){formError('Kiểm tra tên, danh mục, giá và ảnh. Giá ưu đãi không được lớn hơn giá bán.');return}setBusy(true);clearFormError();try{if(preview){setItems(prev=>isNew?[...prev,editor]:prev.map(x=>x.id===editor.id?editor:x))}else{await request('admin-menu',isNew?'POST':'PUT',parsed.data);await load()}setEditor(null);notify(preview?'Đã cập nhật bản xem mẫu. Không ghi DB.':'Đã lưu món ăn.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 const editI18n=(field:'name'|'description',lang:string,val:string)=>setEditor(e=>{if(!e)return e;const cur=e.i18n||{};const grp={...((cur[field]as Record<string,string>)||{})};if(val)grp[lang]=val;else delete grp[lang];const next={name:cur.name,description:cur.description,[field]:grp};const nonEmpty=(o?:Record<string,string>)=>o&&Object.keys(o).length>0;return {...e,i18n:(nonEmpty(next.name)||nonEmpty(next.description))?next:null};});
 const createCategory=async()=>{const name=categoryName.trim();if(!categoryInput.safeParse({name}).success){formError('Tên danh mục cần 1–80 ký tự, không dùng Ưu đãi hoặc Tất cả.');return}setBusy(true);clearFormError();try{if(preview){if(categories.includes(name))throw Error('Danh mục đã tồn tại.');setCategories(x=>[...x,name])}else{await request('admin-categories','POST',{name});await load()}setAddCategory(false);setCategoryName('');notify(preview?'Đã thêm danh mục minh họa.':'Đã thêm danh mục.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 const removeDish=async()=>{if(!editor||busy)return;setBusy(true);clearFormError();try{if(preview)setItems(prev=>prev.filter(x=>x.id!==editor.id));else{await request('admin-menu','DELETE',{id:editor.id});await load()}setEditor(null);notify('Đã xoá '+editor.name+'.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 // The copy drops the translated names, which would still name the old dish to guests reading German, and what the old dish contains: that has to be stated anew.
 const duplicate=()=>{if(!editor)return;clearFormError();setIsNew(true);setEditor({...editor,id:crypto.randomUUID(),name:(editor.name+' (bản sao)').slice(0,160),i18n:editor.i18n?.description?{description:editor.i18n.description}:null,allergens:null,marks:[]})};
 const saveCat=async()=>{
  if(!catDraft||busy)return;
  const old=catDraft.name,name=catName.trim();
  if(!categoryInput.safeParse({name}).success)return formError('Tên danh mục cần 1–80 ký tự, không dùng Ưu đãi hoặc Tất cả.');
  if(name!==old&&categories.includes(name))return formError('Đã có danh mục tên này.');
  if(catDraft.scheduleEnabled&&!catDraft.days.length)return formError('Chọn ít nhất một ngày.');
  if(catDraft.scheduleEnabled&&catDraft.fromTime>=catDraft.toTime)return formError('Giờ kết thúc phải sau giờ bắt đầu.');
  const next={...catDraft,name};
  setBusy(true);clearFormError();
  try{
   if(preview){
    setCategoryRows(prev=>prev.map(x=>x.name===old?next:x));setCategories(prev=>prev.map(x=>x===old?name:x));
    setItems(prev=>prev.map(x=>x.category===old?{...x,category:name}:x));
   }else{
    // The schedule first: it is saved under the old name, so a failed rename leaves nothing half done.
    await request('admin-categories','PATCH',catDraft);
    if(name!==old)await request('admin-categories','PUT',{name:old,newName:name});
    await load();
   }
   if(category===old)setCategory(name);
   setCatDraft(null);notify('Đã lưu danh mục.');
  }catch(e){formError((e as Error).message)}finally{setBusy(false)}
 };
 const removeCat=async()=>{
  if(!catDraft||busy)return;
  const {name}=catDraft;
  setBusy(true);clearFormError();
  try{
   if(preview){setCategories(prev=>prev.filter(x=>x!==name));setCategoryRows(prev=>prev.filter(x=>x.name!==name))}
   else{await request('admin-categories','DELETE',{name});await load()}
   if(category===name)setCategory('Tất cả');
   setCatDraft(null);notify('Đã xoá danh mục '+name+'.');
  }catch(e){formError((e as Error).message)}finally{setBusy(false)}
 };
 const patchCat=async(c:Cat)=>{setBusy(true);clearFormError();try{if(preview)setCategoryRows(prev=>prev.map(x=>x.name===c.name?c:x));else{await request('admin-categories','PATCH',c);await load()}notify('Đã cập nhật danh mục.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 const saveOrder=async(of:string,keys:string[])=>{
   if(!preview){try{await request('admin-menu-order','PUT',of?{category:of,items:keys}:{categories:keys})}finally{await load()}return}
   const place=new Map(keys.map((key,i)=>[key,i]));
   if(of)setItems(prev=>[...prev].sort((a,b)=>a.category===of&&b.category===of?place.get(a.id)!-place.get(b.id)!:0));
   else setCategories(keys);
 };
 const toggleCatDay=(d:number)=>setCatDraft(c=>c?{...c,days:c.days.includes(d)?c.days.filter(x=>x!==d):[...c.days,d]}:c);
 const saveGroup=async()=>{if(!optDraft)return;const clean={...optDraft,name:optDraft.name.trim(),options:optDraft.options.map(o=>({...o,name:o.name.trim()}))};const parsed=optionGroupInput.safeParse(clean);if(!parsed.success){formError('Kiểm tra tên nhóm, số lượng chọn và danh sách lựa chọn.');return}const isNewG=!optionGroups.some(g=>g.id===clean.id);setBusy(true);clearFormError();try{if(preview)setOptionGroups(prev=>isNewG?[...prev,clean]:prev.map(g=>g.id===clean.id?clean:g));else{await request('admin-option-groups',isNewG?'POST':'PUT',parsed.data);await load()}setOptDraft(null);notify('Đã lưu nhóm lựa chọn.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 const removeGroup=async(id:string)=>{if(busy)return;setBusy(true);clearFormError();try{if(preview)setOptionGroups(prev=>prev.filter(g=>g.id!==id));else{await request('admin-option-groups','DELETE',{id});await load()}setOptDraft(null);notify('Đã xoá nhóm.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 const toggleAvailability=async(item:Item,available:boolean)=>{if(busy)return;setBusy(true);clearFormError();try{if(!preview)await request('admin-menu','PATCH',{id:item.id,available});setItems(prev=>prev.map(x=>x.id===item.id?{...x,available}:x));notify(available?'Đã mở bán lại.':'Đã báo hết món.')}catch(e){formError((e as Error).message)}finally{setBusy(false)}};
 /** What a group is for: many share a name like "Größe". */
 const dishesOf=(id:string)=>{const names=items.filter(x=>x.optionGroupIds.includes(id)).map(x=>x.name);return names.length?names.slice(0,2).join(', ')+(names.length>2?' +'+(names.length-2)+' món':''):'Chưa gắn món nào'};
 // The dish's own groups come first, also while one is unticked.
 const ownGroups=new Set([...(items.find(x=>x.id===editor?.id)?.optionGroupIds??[]),...(editor?.optionGroupIds??[])]);
 const groupChip=(g:OptionGroup)=>editor&&<Label key={g.id} className={'ad-opt-chip'+(editor.optionGroupIds.includes(g.id)?' on':'')}><Checkbox checked={editor.optionGroupIds.includes(g.id)} onCheckedChange={on=>setEditor({...editor,optionGroupIds:on===true?[...editor.optionGroupIds,g.id]:editor.optionGroupIds.filter(id=>id!==g.id)})}/><span>{g.name||'(chưa đặt tên)'}<small>{choicesOf(g)}</small></span></Label>;
 const edit=(x:Item)=>{clearFormError();setIsNew(false);setEditor({...x})};
 const [page,setPage]=useState(1);
 const counts=useMemo(()=>{
   const map=new Map<string,number>();
   for(const x of items)map.set(x.category,(map.get(x.category)??0)+1);
   return map;
 },[items]);
 const indexed=useMemo(()=>items.map(x=>({x,text:fold([x.id,x.name,x.category,...Object.values(x.i18n?.name??{})].join(' '))})),[items]);
 const term=fold(query.trim().replace(/^#/,''));
 const foods=indexed.filter(({x,text})=>(category==='Tất cả'||x.category===category)&&(availability==='ALL'||(availability==='HIDDEN'?x.hidden:!x.hidden&&x.available===(availability==='ON')))&&text.includes(term));
 const last=Math.max(1,Math.ceil(foods.length/pageSize));
 const current=Math.min(last,page);
 const start=(current-1)*pageSize;
 function goTo(n:number){
   setPage(n);
   document.querySelector('.ad-catalog-controls')?.scrollIntoView({block:'start'});
 }
 return <><div className="ad-page-heading ad-menu-heading"><div><h1>Thực đơn & danh mục</h1></div><div className="ad-action-row"><Button variant="outline" className="ad-outline" onClick={()=>{clearFormError();setManageCats(true);setCatDraft(null)}}><Settings2 size={16}/>Danh mục</Button><Button variant="outline" className="ad-outline" onClick={()=>{clearFormError();setManageOpts(true);setOptDraft(null)}}><Shapes size={16}/><span className="ow-long">Nhóm lựa chọn</span><span className="ow-short">Lựa chọn</span></Button><Button variant="outline" className="ad-outline" disabled={loading} onClick={()=>{clearFormError();setArranging(true)}}><ArrowUpDown size={16}/>Sắp xếp</Button><Button className="ad-primary" onClick={()=>{clearFormError();setIsNew(true);setEditor({id:crypto.randomUUID(),name:'',description:'',category:categories[0]??'',image:'',price_cents:0,sale_cents:null,available:true,hidden:false,spice:0,optionGroupIds:[],i18n:null,allergens:null,marks:[]})}}><Plus size={16}/>Thêm món</Button></div></div><div className="ad-catalog-heading"><div className="ad-catalog-count">{[{label:'Đang bán',value:items.filter(x=>x.available&&!x.hidden).length,unit:'món',Icon:UtensilsCrossed,tone:'green'},{label:'Tạm hết',value:items.filter(x=>!x.available&&!x.hidden).length,unit:'món',Icon:PauseCircle,tone:'red'},{label:'Nhóm món',value:categories.length,unit:'danh mục',Icon:Shapes,tone:'blue'},{label:'Ưu đãi',value:items.filter(x=>x.sale_cents!==null).length,unit:'món',Icon:Tags,tone:'orange'}].map(m=><Card className={'ad-catalog-stat ad-tone-'+m.tone} key={m.label}><div><span>{m.label}</span><p><b>{m.value}</b> {m.unit}</p></div><m.Icon size={20}/></Card>)}</div></div><div className="ad-controls ad-catalog-controls"><SearchField className="ad-search" aria-label="Tìm món admin" placeholder="Tìm tên, mã món hoặc danh mục…" value={query} onChange={e=>{setPage(1);setQuery(e.target.value)}}/>
 <Select value={category} onValueChange={v=>{setPage(1);setCategory(v)}}>
  <SelectTrigger aria-label="Danh mục món ăn"><SelectValue/></SelectTrigger>
  <SelectContent>{['Tất cả',...categories].map(c=><SelectItem key={c} value={c}>{c==='Tất cả'?'Tất cả danh mục':c} ({c==='Tất cả'?items.length:counts.get(c)??0})</SelectItem>)}</SelectContent>
 </Select>
 <Select value={availability} onValueChange={v=>{setPage(1);setAvailability(v)}}><SelectTrigger aria-label="Trạng thái bán" className="w-48"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="ALL">Tất cả trạng thái</SelectItem><SelectItem value="ON">Đang bán</SelectItem><SelectItem value="OFF">Tạm hết</SelectItem><SelectItem value="HIDDEN">Đang ẩn</SelectItem></SelectContent></Select></div>{loading?<Skeleton role="status" aria-label="Đang tải thực đơn" className="h-48"/>:<div className="ad-table-wrap"><Table className="ad-menu-table"><TableHeader><TableRow><TableHead>Món ăn & mã món</TableHead><TableHead>Danh mục</TableHead><TableHead>Đơn giá</TableHead><TableHead>Trạng thái</TableHead><TableHead><span className="sr-only">Thao tác</span></TableHead></TableRow></TableHeader><TableBody>{foods.slice(start,start+pageSize).map(({x})=><TableRow key={x.id} className={x.hidden?'hidden-dish':undefined} onClick={()=>edit(x)}><TableCell><div>{x.image?<img loading="lazy" decoding="async" src={x.image} alt=""/>:<div className="ad-image-placeholder"><ImagePlus size={20}/></div>}<span><b>{x.name}</b><small>{x.description}</small><span className="ad-food-meta"><small className="ad-code">#{dishCode(x.id)}</small><small className="ad-mobile-category">{x.category}</small>{x.hidden&&<StatusBadge variant="secondary" className="ow-tag">Đang ẩn</StatusBadge>}</span></span></div></TableCell><TableCell data-label="Danh mục"><StatusBadge variant="secondary" className="ad-category-badge">{x.category}</StatusBadge></TableCell><TableCell data-label="Đơn giá"><b>{money(x.sale_cents??x.price_cents)}</b>{x.sale_cents!==null&&<small><s>{money(x.price_cents)}</s></small>}</TableCell><TableCell data-label="Trạng thái" onClick={e=>e.stopPropagation()}><div className="ad-sale-toggle"><Switch aria-label={'Đang bán '+x.name} checked={x.available} disabled={busy} onCheckedChange={available=>void toggleAvailability(x,available)}/><span>{x.available?'Đang bán':'Tạm hết'}</span></div></TableCell><TableCell><Button variant="ghost" size="icon" className="ad-edit-button" aria-label={'Sửa '+x.name} onClick={e=>{e.stopPropagation();edit(x)}}><Pencil size={16}/></Button></TableCell></TableRow>)}</TableBody></Table>{!foods.length&&<Empty className="ad-empty gap-2"><Search size={28}/><EmptyTitle>Không tìm thấy món</EmptyTitle><EmptyDescription>Thay đổi bộ lọc hoặc thêm món mới.</EmptyDescription></Empty>}</div>}
 {last>1&&<nav className="ad-food-pages" aria-label="Phân trang thực đơn">
   <span aria-live="polite">{start+1}–{Math.min(foods.length,start+pageSize)} / {foods.length} món</span>
   <Button variant="outline" disabled={current===1} onClick={()=>goTo(current-1)}>Trước</Button>
   <Button variant="outline" disabled={current===last} onClick={()=>goTo(current+1)}>Sau</Button>
 </nav>}
 {editor&&<Modal title={isNew?'Thêm món mới':'Chỉnh sửa món ăn'} close={()=>{if(!busy)setEditor(null)}}><form onSubmit={e=>{e.preventDefault();void save()}}><div className="ad-editor-body"><Label className="ad-upload">{editor.image?<img src={editor.image} alt="Ảnh món ăn"/>:<ImagePlus size={28}/>}<span>Chọn ảnh</span><Input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);clearFormError();try{const image=await uploadAsset(file,preview);setEditor(current=>current?{...current,image}:null)}catch(error){formError((error as Error).message)}finally{setBusy(false)}}}/></Label><MediaPicker preview={preview} onPick={asset=>setEditor({...editor,image:asset.url})}/><Label>Tên món *<Input required minLength={2} maxLength={160} value={editor.name} onChange={e=>setEditor({...editor,name:e.target.value})}/></Label><Label>Mô tả thành phần<Textarea maxLength={1000} value={editor.description} onChange={e=>setEditor({...editor,description:e.target.value})}/></Label><Label>Danh mục *<Select required value={editor.category} onValueChange={category=>setEditor({...editor,category})}><SelectTrigger className="w-full"><SelectValue placeholder="Chọn danh mục"/></SelectTrigger><SelectContent>{categories.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></Label><div className="ad-form-grid pair"><Label>Giá bán (€) *<Input type="number" required min="0.01" max="10000" step="0.01" value={editor.price_cents/100||''} onChange={e=>setEditor({...editor,price_cents:Math.round(Number(e.target.value)*100)})}/></Label><Label>Giá ưu đãi (€)<Input type="number" min="0.01" max={editor.price_cents/100} step="0.01" value={editor.sale_cents===null?'':editor.sale_cents/100} onChange={e=>setEditor({...editor,sale_cents:e.target.value?Math.round(Number(e.target.value)*100):null})}/></Label></div><Label>Độ cay<Select value={String(editor.spice)} onValueChange={v=>setEditor({...editor,spice:Number(v)})}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="0">Không cay</SelectItem><SelectItem value="1">🌶️ Hơi cay</SelectItem><SelectItem value="2">🌶️🌶️ Cay</SelectItem><SelectItem value="3">🌶️🌶️🌶️ Rất cay</SelectItem></SelectContent></Select></Label><div><div className="ad-promo-field-label">Đánh dấu món</div><div className="ad-opt-attach">{Object.entries(MARKS).map(([code,{vi}])=><Label key={code} className={'ad-opt-chip'+(editor.marks.includes(code)?' on':'')}><Checkbox checked={editor.marks.includes(code)} onCheckedChange={on=>setEditor({...editor,marks:on===true?[...editor.marks,code]:editor.marks.filter(x=>x!==code)})}/>{vi}</Label>)}</div></div><div className="ad-availability"><div><b>Dị ứng & phụ gia</b><small>{editor.allergens?statedText(editor.allergens):'Chưa khai. Khách được nhắc hỏi quán trước khi đặt.'}</small></div><Button type="button" variant="outline" className="ad-outline" onClick={()=>setStating(true)}>{editor.allergens?'Sửa':'Khai'}</Button></div>{optionGroups.length>0&&<div><div className="ad-promo-field-label">Nhóm lựa chọn</div><div className="ad-opt-attach">{optionGroups.filter(g=>ownGroups.has(g.id)).map(groupChip)}</div><Collapsible><CollapsibleTrigger asChild><Button type="button" variant="ghost" size="sm" className="ad-opt-more"><Plus size={14}/>Gắn thêm nhóm</Button></CollapsibleTrigger><CollapsibleContent className="ad-opt-attach">{optionGroups.filter(g=>!ownGroups.has(g.id)).map(groupChip)}</CollapsibleContent></Collapsible></div>}<Label className="ad-availability"><span><b>Hiện trên thực đơn</b><small>Tắt để cất món đi, ví dụ món theo mùa. Món vừa hết thì dùng “Hết món”.</small></span><Switch checked={!editor.hidden} onCheckedChange={shown=>setEditor({...editor,hidden:!shown})}/></Label><div><div className="ad-promo-field-label">Bản dịch (tùy chọn)</div><div className="ad-form-grid"><Label>Tên (DE)<Input maxLength={160} value={editor.i18n?.name?.de??''} onChange={e=>editI18n('name','de',e.target.value)}/></Label><Label>Tên (EN)<Input maxLength={160} value={editor.i18n?.name?.en??''} onChange={e=>editI18n('name','en',e.target.value)}/></Label></div><div className="ad-form-grid"><Label>Mô tả (DE)<Textarea maxLength={1000} value={editor.i18n?.description?.de??''} onChange={e=>editI18n('description','de',e.target.value)}/></Label><Label>Mô tả (EN)<Textarea maxLength={1000} value={editor.i18n?.description?.en??''} onChange={e=>editI18n('description','en',e.target.value)}/></Label></div></div>{!isNew&&<div className="ow-dish-more"><Button type="button" variant="outline" disabled={busy} onClick={duplicate}><CopyPlus/>Nhân đôi món</Button><ConfirmDelete title={'Xóa '+editor.name+'?'} description="Món biến mất khỏi thực đơn và không khôi phục được. Đơn cũ vẫn giữ tên và giá. Nếu chỉ tạm ngưng bán, hãy tắt “Hiện trên thực đơn”." onConfirm={()=>void removeDish()}><Button type="button" variant="outline" className="danger" disabled={busy}><Trash2/>Xoá món</Button></ConfirmDelete></div>}</div><footer><Button type="button" className="ad-outline" disabled={busy} onClick={()=>setEditor(null)}>Hủy bỏ</Button><Button className="ad-primary" disabled={busy}>{busy?'Đang lưu…':preview?'Lưu bản mẫu':'Lưu thay đổi'}</Button></footer></form></Modal>}
 {editor&&stating&&<AllergenSheet title={editor.name||'Món mới'} about={editor.description} value={editor.allergens} options={editor.optionGroupIds.length>0} verb="Xong" save={allergens=>{setEditor({...editor,allergens});setStating(false)}} close={()=>setStating(false)}/>}
 {arranging&&<Suspense fallback={null}><MenuOrder categories={categories} dishes={items} save={saveOrder} close={()=>setArranging(false)}/></Suspense>}
 {addCategory&&<Modal title="Thêm danh mục mới" close={()=>{if(!busy)setAddCategory(false)}}><form onSubmit={e=>{e.preventDefault();void createCategory()}}><div className="ad-editor-body"><Label>Tên danh mục *<Input required maxLength={80} value={categoryName} onChange={e=>setCategoryName(e.target.value)} placeholder="Ví dụ: Món chay"/></Label></div><footer><Button className="ad-primary ad-full-submit" disabled={busy}>{busy?'Đang lưu…':preview?'Tạo bản mẫu':'Tạo danh mục'}</Button></footer></form></Modal>}
 {manageCats&&<Modal title={catDraft?('Sửa '+catDraft.name):'Quản lý danh mục'} close={()=>{if(!busy){setManageCats(false);setCatDraft(null)}}}>
  <div className="ad-editor-body">
   {!catDraft?<>
    {categoryRows.length===0&&<p className="ad-muted">Chưa có danh mục.</p>}
    {categoryRows.map(c=><div className="ad-cat-row" key={c.name}>
     <RowButton aria-label={'Sửa danh mục '+c.name} onClick={()=>{clearFormError();setCatName(c.name);setCatDraft({...c})}}><b>{c.name}</b><small>{c.hidden?'Đang ẩn':(counts.get(c.name)??0)+' món'}{c.scheduleEnabled&&<> · <Clock size={12}/> {c.days.length===7?'Cả tuần':c.days.length?c.days.slice().sort((a,b)=>a-b).map(d=>DAYS[d]).join(', '):'—'}, {c.fromTime}–{c.toTime}</>}</small></RowButton>
     <Switch aria-label={'Hiển thị '+c.name} checked={!c.hidden} disabled={busy} onCheckedChange={v=>void patchCat({...c,hidden:!v})}/>
    </div>)}
   </>:<>
    <Label>Tên danh mục *<Input required maxLength={80} value={catName} onChange={e=>setCatName(e.target.value)}/></Label>
    <Label className="ad-availability"><span><b>Chỉ hiện theo khung giờ</b><small>Danh mục chỉ xuất hiện và đặt được trong khung giờ đã chọn (giờ Đức).</small></span><Switch checked={catDraft.scheduleEnabled} onCheckedChange={v=>setCatDraft({...catDraft,scheduleEnabled:v})}/></Label>
    {catDraft.scheduleEnabled&&<div className="ad-promo-window-box">
     <div className="ad-promo-field-label">Ngày trong tuần</div>
     <div className="ad-day-row">{DAYS.map((d,i)=><Button variant="ghost" type="button" key={d} className={'ad-day'+(catDraft.days.includes(i)?' on':'')} aria-pressed={catDraft.days.includes(i)} onClick={()=>toggleCatDay(i)}>{d}</Button>)}</div>
     <div className="ad-form-grid pair ad-time-grid"><Label>Từ<Input type="time" value={catDraft.fromTime} onChange={e=>setCatDraft({...catDraft,fromTime:e.target.value})}/></Label><Label>Đến<Input type="time" value={catDraft.toTime} onChange={e=>setCatDraft({...catDraft,toTime:e.target.value})}/></Label></div>
     <small className="ad-muted">Ví dụ: menu trưa T2–T6, 10:00–15:00.</small>
    </div>}
    {counts.get(catDraft.name)?<p className="ow-tip">Danh mục đang có {counts.get(catDraft.name)} món. Chuyển hoặc xoá hết món thì mới xoá được danh mục.</p>
     :<div className="ow-dish-more"><ConfirmDelete title={'Xóa danh mục '+catDraft.name+'?'} onConfirm={()=>void removeCat()}><Button type="button" variant="outline" className="danger" disabled={busy}><Trash2/>Xoá danh mục</Button></ConfirmDelete></div>}

   </>}
  </div>
  <footer>{catDraft?<><Button type="button" className="ad-outline" disabled={busy} onClick={()=>{clearFormError();setCatDraft(null)}}>Quay lại</Button><Button className="ad-primary" disabled={busy} onClick={()=>void saveCat()}>{busy?'Đang lưu…':'Lưu danh mục'}</Button></>:<><Button type="button" variant="outline" className="ad-outline" onClick={()=>{clearFormError();setManageCats(false);setAddCategory(true)}}><FolderPlus size={16}/>Thêm danh mục</Button><Button type="button" className="ad-primary ad-full-submit" onClick={()=>setManageCats(false)}>Xong</Button></>}</footer>
 </Modal>}
 {manageOpts&&<Modal title={optDraft?'Nhóm lựa chọn':'Quản lý nhóm lựa chọn'} close={()=>{if(!busy){setManageOpts(false);setOptDraft(null)}}}>
  <div className="ad-editor-body">
   {!optDraft?<>
    {optionGroups.length===0&&<p className="ad-muted">Chưa có nhóm lựa chọn. Tạo nhóm để gắn vào món (ví dụ: chọn thịt, món thêm).</p>}
    {optionGroups.map(g=><div className="ad-cat-row" key={g.id}>
     <RowButton aria-label={'Sửa '+g.name} onClick={()=>{clearFormError();setOptDraft(JSON.parse(JSON.stringify(g)) as OptionGroup)}}><b>{g.name||'(chưa đặt tên)'}</b><small>{choicesOf(g)}</small><small>{dishesOf(g.id)}</small></RowButton>
     <ChevronRight size={18} aria-hidden/>
    </div>)}
   </>:<>
    <Label>Tên nhóm *<Input required maxLength={120} value={optDraft.name} onChange={e=>setOptDraft({...optDraft,name:e.target.value})} placeholder="Ví dụ: Chọn thịt"/></Label>
    <div className="ad-form-grid pair"><Label>Chọn tối thiểu<Input type="number" min={0} max={20} value={optDraft.minSelect} onChange={e=>setOptDraft({...optDraft,minSelect:Math.max(0,Number(e.target.value)||0)})}/></Label><Label>Tối đa (0 = tuỳ khách)<Input type="number" min={0} max={20} value={optDraft.maxSelect} onChange={e=>setOptDraft({...optDraft,maxSelect:Math.max(0,Number(e.target.value)||0)})}/></Label></div>
    <div className="ad-promo-field-label">Lựa chọn</div>
    {optDraft.options.map((o,oi)=><div className="ad-opt-row" key={o.id}><Input aria-label={'Lựa chọn '+(oi+1)} placeholder="Tên lựa chọn" maxLength={120} value={o.name} onChange={e=>setOptDraft({...optDraft,options:optDraft.options.map((x,i)=>i===oi?{...x,name:e.target.value}:x)})}/><Input aria-label={'Phụ thu lựa chọn '+(oi+1)+' (€)'} className="ad-opt-price" type="number" min="0" step="0.01" placeholder="+0,00 €" value={o.price_cents/100||''} onChange={e=>setOptDraft({...optDraft,options:optDraft.options.map((x,i)=>i===oi?{...x,price_cents:Math.round(Number(e.target.value)*100)||0}:x)})}/><Button type="button" variant="ghost" size="icon" aria-label="Xoá lựa chọn" disabled={optDraft.options.length<=1} onClick={()=>setOptDraft({...optDraft,options:optDraft.options.filter((_,i)=>i!==oi)})}><X size={14}/></Button></div>)}
    <Button type="button" variant="outline" size="sm" className="ad-outline" onClick={()=>setOptDraft({...optDraft,options:[...optDraft.options,{id:crypto.randomUUID(),name:'',price_cents:0}]})}><Plus size={14}/>Thêm lựa chọn</Button>
    {optionGroups.some(g=>g.id===optDraft.id)&&<div className="ow-dish-more"><ConfirmDelete title={'Xóa nhóm '+(optDraft.name||'lựa chọn')+'?'} description="Các món đang gắn với nhóm này sẽ mất các lựa chọn của nhóm." onConfirm={()=>void removeGroup(optDraft.id)}><Button type="button" variant="outline" className="danger" disabled={busy}><Trash2/>Xoá nhóm</Button></ConfirmDelete></div>}
   </>}
  </div>
  <footer>{optDraft?<><Button type="button" className="ad-outline" disabled={busy} onClick={()=>{clearFormError();setOptDraft(null)}}>Quay lại</Button><Button className="ad-primary" disabled={busy} onClick={()=>void saveGroup()}>{busy?'Đang lưu…':'Lưu nhóm'}</Button></>:<><Button type="button" className="ad-outline" onClick={()=>{clearFormError();setOptDraft(blankGroup())}}><Plus size={16}/>Thêm nhóm</Button><Button type="button" className="ad-primary ad-full-submit" onClick={()=>setManageOpts(false)}>Xong</Button></>}</footer>
 </Modal>}
 </>
}
