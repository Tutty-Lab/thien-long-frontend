import { Button } from '@/components/ui/button';
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {ChevronLeft, ChevronRight, Tag} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {useMotionTokens} from '@animate-ui/react/utils/motion';

type Category = {name:string; index:number};

export function CategoryRail({sections,label,mode='spy',active,onSelect}:{
  sections:Category[]; label:(name:string)=>string;
  mode?:'spy'|'select'; active?:string; onSelect?:(category:Category)=>void;
}) {
  const {t}=useTranslation();
  const {spring}=useMotionTokens();
  const reduced=useReducedMotion();
  const behavior=reduced?'instant':'smooth';
  const rail=useRef<HTMLElement>(null);
  const [spyCurrent,setSpyCurrent]=useState(sections[0].name);
  // In "select" mode (mobile) the active tab is controlled by the parent and only that group renders,
  // so there is no scroll-spy; in "spy" mode (desktop) it follows the scroll position.
  const current=mode==='select'?(active??sections[0].name):spyCurrent;
  const target=useRef<HTMLElement|null>(null);

  useEffect(()=>{
    if(mode==='select') return;
    const nodes=Array.from(document.querySelectorAll<HTMLElement>('.om-catalog [data-category]'));
    let timer:number;
    const sync=()=>{
      const threshold=(rail.current?.closest('.om-toolbar')?.clientHeight??0)+20;
      let active=nodes[0];
      for(const node of nodes){
        if(node.getBoundingClientRect().top>threshold) break;
        active=node;
      }
      if(active) setSpyCurrent(active.dataset.category!);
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
  },[sections,mode]);

  useEffect(()=>{
    const nav=rail.current;
    const activeTab=nav?.querySelector<HTMLElement>('[aria-current=true]');
    if(nav && activeTab) nav.scrollTo({left:activeTab.offsetLeft-(nav.clientWidth-activeTab.offsetWidth)/2,behavior});
  },[current,behavior,sections]);

  const jump=(category:Category)=>{
    const {name,index}=category;
    if(mode==='select'){
      onSelect?.(category);
      requestAnimationFrame(()=>document.getElementById('category-'+index)?.scrollIntoView({behavior,block:'start'}));
      return;
    }
    const section=document.getElementById('category-'+index);
    if(!section) return;
    setSpyCurrent(name);
    target.current=section;
    section.scrollIntoView({behavior});
  };
  const slide=(direction:number)=>{
    const nav=rail.current;
    if(nav) nav.scrollBy({left:direction*nav.clientWidth*.75,behavior});
  };
  // The ‹ › buttons only appear when the tabs don't fit (phones); on wide screens every tab is visible.
  const [overflowing,setOverflowing]=useState(false);
  useEffect(()=>{
    const nav=rail.current;
    if(!nav) return;
    const check=()=>setOverflowing(nav.scrollWidth>nav.clientWidth+1);
    const observer=new ResizeObserver(check);
    observer.observe(nav);
    nav.querySelectorAll('button').forEach(tab=>observer.observe(tab));
    check();
    return ()=>observer.disconnect();
  },[sections]);
  return <div className="om-navigation">
    {overflowing && <Button variant="ghost" onClick={()=>slide(-1)} aria-label={t('previousCategories')}><ChevronLeft size={19}/></Button>}
    <motion.nav ref={rail} layoutScroll aria-label={t('categories')} className="om-tabs">
      {sections.map(section=><Button variant="ghost" key={section.name} aria-current={current===section.name?'true':undefined}
        onClick={()=>jump(section)}>
        {section.name==='angebote' && <Tag size={15}/>}{label(section.name)}
        {current===section.name && <motion.span className="om-indicator" aria-hidden
          layoutId={reduced?undefined:'active-category'} transition={spring.selection}/>}
      </Button>)}
    </motion.nav>
    {overflowing && <Button variant="ghost" onClick={()=>slide(1)} aria-label={t('nextCategories')}><ChevronRight size={19}/></Button>}
  </div>;
}
