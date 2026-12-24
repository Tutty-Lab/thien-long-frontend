import { apiUrl } from './lib/tenant';
import { Button } from '@/components/ui/button';
// /blog/ and the single posts. The posts are Markdown files in src/blog/, read by blog.ts.
import {useState} from 'react';
import type {Article} from './domain/posts-contract';
import {cover} from './LiveBlog';
import {translate} from './PublicBlocks';
import {postPath, posts, type Post} from './blog';
import {paths, type Copy, type Language} from './landing-content';
import {photoProps, withCopies} from './photo-sizes';
import {ContactLinks, Hours, type PageProps} from './site-parts';

const day = (date: string, language: Language) => new Date(`${date}T12:00Z`).toLocaleDateString({de: 'de-DE', vi: 'vi-VN', en: 'en-GB'}[language], {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});

export function BlogPage({c, language,articles=[]}: PageProps & {articles?:Article[]}) {
  const [extra,add]=useState<Article[]>([]),[more,setMore]=useState(true);
  const live=[...articles,...extra];
  const {title, intro, german} = c.blogPage;
  return <div className="rh-blog">
    <header><h1>{title}</h1><p>{intro}{german && <> {german}</>}</p></header>
    {!!live.length&&<ul className="rh-posts">{live.map(p=><li key={p.id}><a href={'/blog/'+p.slug+'/'}>
    <span className="rh-zoom"><img src={cover(p)} alt={translate(p.title,language)}/></span>
    <div><h2>{translate(p.title,language)}</h2><p>{translate(p.excerpt,language)}</p><span className="rh-post-more">{c.blogPage.read}</span></div></a></li>)}</ul>}
    {more&&live.length>0&&live.length%20===0&&<Button className="rh-button" onClick={async()=>{
      const r=await fetch(apiUrl('posts&page='+(live.length/20+1)));if(r.ok){const next=await r.json();setMore(next.length===20);add([...extra,...next])}
    }}>{c.blogPage.more}</Button>}
    <PostList {...{c, language}} list={posts.filter(x=>!live.some(p=>p.slug===x.slug))} heading="h2"/>
  </div>;
}

/** The first post is shown large on /blog/. */
function PostList({c, language, list, heading: Heading}: PageProps & {list: Post[]; heading: 'h2' | 'h3'}) {
  const large = (index: number) => Heading === 'h2' && index === 0;
  return <ul className="rh-posts">{list.map((post, index) => <li key={post.slug}><a href={postPath(post)}>
    <span className="rh-zoom"><img loading={large(index) ? undefined : 'lazy'} {...photoProps(post.image, large(index) ? '(max-width: 860px) 100vw, 700px' : '(max-width: 860px) 150px, 380px')} alt=""/></span>
    <div>
      <time dateTime={post.date}>{day(post.date, language)}</time>
      <Heading lang="de">{post.title}</Heading>
      <p lang="de">{post.description}</p>
      <span className="rh-post-more">{c.blogPage.read}</span>
    </div>
  </a></li>)}</ul>;
}

export function PostPage({c, language, post}: PageProps & {post: Post}) {
  const others = posts.filter(entry => entry !== post).slice(0, 3);
  return <>
    <article lang="de">
      <header className="rh-head rh-post-head">
        <img {...photoProps(post.image, '(max-width: 860px) 100vw, 66vw')} alt={post.alt} fetchPriority="high"/>
        <div><a href={paths.blog}>{c.nav.blog}</a><h1>{post.title}</h1><time dateTime={post.updated}>{day(post.updated, 'de')}</time></div>
      </header>
      <div className="rh-post">
        <div className="rh-post-text" dangerouslySetInnerHTML={{__html: withCopies(post.html)}}/>
        <Visit c={c} language={language}/>
      </div>
    </article>
    {others.length > 0 && <section className="rh-blog rh-post-others"><h2>{c.blogPage.more}</h2><PostList {...{c, language}} list={others} heading="h3"/></section>}
  </>;
}

/** Address, opening times and the two ways to a meal, beside every post. */
function Visit({c, language}: {c: Copy; language: Language}) {
  return <aside className="rh-post-visit" lang={language}>
    <h2>{c.blogPage.visit}</h2>
    <Hours title={c.hours} days={c.days}/>
    <ContactLinks/>
    <div className="rh-actions">
      <Button asChild><a className="rh-button" href={paths.reserve}>{c.reserve}</a></Button>
      <Button asChild variant="outline"><a className="rh-button rh-button-plain" href={paths.order}>{c.order}</a></Button>
    </div>
  </aside>;
}
