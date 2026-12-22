import {Dialog,DialogTrigger,DialogContent,DialogTitle} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {ChevronLeft, ChevronRight, Tag, ListFilter} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {useMotionTokens} from '@animate-ui/react/utils/motion';

type Category = {name:string; index:number};

export function CategoryRail({sections,label}:{sections:Category[];label:(name:string)=>string}) {
  const {t}=useTranslation();
  const {spring}=useMotionTokens();
  const reduced=useReducedMotion();
  const behavior=reduced?'instant':'smooth';
  const [open,setOpen]=useState(false);
  const rail=useRef<HTMLElement>(null);
  const [current,setCurrent]=useState(sections[0].name);
  const target=useRef<HTMLElement|null>(null);

  useEffect(()=>{
    const nodes=Array.from(document.querySelectorAll<HTMLElement>('.om-catalog [data-category]'));
    let timer:number;
    const sync=()=>{
      const threshold=(rail.current?.closest('.om-toolbar')?.clientHeight??0)+20;
      let active=nodes[0];
      for(const node of nodes){
        if(node.getBoundingClientRect().top>threshold) break;
        active=node;
      }
      if(active) setCurrent(active.dataset.category!);
    };
    // Hold the selected tab while smooth scrolling crosses intermediate sections.
    const finish=()=>{
      const selected=target.current;
      target.current=null;
      if(!selected || selected.getBoundingClientRect().top>=innerHeight || selected.getBoundingClientRect().bottom<=0) sync();
    };
    const scroll=()=>{
      if(!target.current) return sync();
      clearTimeout(timer);
      timer=window.setTimeout(finish,130);
    };
    const interrupt=()=>{target.current=null};
    sync();
    window.addEventListener('scroll',scroll,{passive:true});
    window.addEventListener('wheel',interrupt,{passive:true});
    window.addEventListener('touchstart',interrupt,{passive:true});
    return ()=>{
      clearTimeout(timer);
      target.current=null;
      window.removeEventListener('scroll',scroll);
      window.removeEventListener('wheel',interrupt);
      window.removeEventListener('touchstart',interrupt);
    };
  },[sections]);

  useEffect(()=>{
    const nav=rail.current;
    const active=nav?.querySelector<HTMLElement>('[aria-current=true]');
    if(nav && active) nav.scrollTo({left:active.offsetLeft-(nav.clientWidth-active.offsetWidth)/2,behavior});
  },[current,behavior,sections]);

  const jump=({name,index}:Category)=>{
    const section=document.getElementById('category-'+index);
    if(!section) return;
    setCurrent(name);
    target.current=section;
    section.scrollIntoView({behavior});
  };
  const slide=(direction:number)=>{
    const nav=rail.current;
    if(nav) nav.scrollBy({left:direction*nav.clientWidth*.75,behavior});
  };
  return <div className="om-navigation">
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="icon" className="om-index" aria-label={t('categories')}><ListFilter/></Button></DialogTrigger>
      <DialogContent aria-describedby={undefined} className="om-category-picker">
        <DialogTitle>{t('categories')}</DialogTitle>
        <div>{sections.map(section=><Button key={section.name} variant={current===section.name?'secondary':'ghost'}
          onClick={()=>{setOpen(false);jump(section)}}>{label(section.name)}</Button>)}</div>
      </DialogContent>
    </Dialog>
    <Button variant="ghost" onClick={()=>slide(-1)} aria-label={t('previousCategories')}><ChevronLeft size={19}/></Button>
    <motion.nav ref={rail} layoutScroll aria-label={t('categories')} className="om-tabs">
      {sections.map(section=><Button variant="ghost" key={section.name} aria-current={current===section.name?'true':undefined}
        onClick={()=>jump(section)}>
        {section.index===0 && <Tag size={15}/>}{label(section.name)}
        {current===section.name && <motion.span className="om-indicator" aria-hidden
          layoutId={reduced?undefined:'active-category'} transition={spring.selection}/>}
      </Button>)}
    </motion.nav>
    <Button variant="ghost" onClick={()=>slide(1)} aria-label={t('nextCategories')}><ChevronRight size={19}/></Button>
  </div>;
}
