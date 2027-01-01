import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProgramThemeShell from "../../ProgramThemeShell";
import { PROGRAM_COLLECTIONS, collectionHref, getCollectionPrograms } from "../../programCollections";

type Props={params:Promise<{collection:string}>};
export const dynamicParams=false;
export function generateStaticParams(){return PROGRAM_COLLECTIONS.map(c=>({collection:c.slug}));}
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {collection}=await params;const c=PROGRAM_COLLECTIONS.find(x=>x.slug===collection);
 if(!c)return {title:"Workout Collection Not Found",robots:{index:false,follow:false}};
 const title=`Free ${c.title}`; const url=collectionHref(c.slug);
 return {title,description:c.description,alternates:{canonical:url},openGraph:{type:"website",url,title:`${title} | Gym Log`,description:c.description},twitter:{card:"summary",title:`${title} | Gym Log`,description:c.description}};
}
export default async function CollectionPage({params}:Props){
 const {collection}=await params;const c=PROGRAM_COLLECTIONS.find(x=>x.slug===collection);if(!c)notFound();
 const programs=getCollectionPrograms(c);
 const related=c.related
   ? c.related.flatMap(slug=>PROGRAM_COLLECTIONS.find(x=>x.slug===slug)??[])
   : PROGRAM_COLLECTIONS.filter(x=>x.slug!==c.slug);
 const origin="https://www.gymlogapp.com";
 const schema={"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Gym Log",item:origin},{"@type":"ListItem",position:2,name:"Workout Programs",item:origin+"/workout-programs"},{"@type":"ListItem",position:3,name:c.title,item:origin+collectionHref(c.slug)}]};
 const pageSchema={
   "@context":"https://schema.org", "@type":"CollectionPage",
   name:`Free ${c.title}`, url:origin+collectionHref(c.slug), description:c.description,
   mainEntity:{"@type":"ItemList",numberOfItems:programs.length,
     itemListElement:programs.map((p,i)=>({"@type":"ListItem",position:i+1,name:p.name,url:origin+"/workout-programs/"+p.slug}))},
 };
 return <ProgramThemeShell><section style={{maxWidth:1000,margin:"auto",padding:"30px 20px 60px"}}>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify([schema,pageSchema]).replace(/</g,"\\u003c")}}/>
 <Link href="/workout-programs" style={{color:"var(--program-text)"}}>← All workout programs</Link>
 <h1 style={{fontSize:"clamp(30px,5vw,48px)",lineHeight:1.15,margin:"24px 0 12px"}}>Free {c.title}</h1>
 <p style={{maxWidth:750,color:"var(--program-muted)",lineHeight:1.7}}>{c.description}</p>
 <h2>How to choose a plan</h2><p style={{maxWidth:750,lineHeight:1.7,color:"var(--program-muted)"}}>{c.guidance}</p>
 {c.question && c.answer && <details style={{maxWidth:750,margin:"16px 0 28px",lineHeight:1.6}}>
   <summary style={{cursor:"pointer",fontWeight:700}}>{c.question}</summary>
   <p style={{color:"var(--program-muted)"}}>{c.answer}</p>
 </details>}
 <h2>{programs.length} available workout programs</h2>
 <p style={{color:"var(--program-muted)"}}>Open any program to compare the exercises, sets, repetitions and progression before importing it into Gym Log.</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,270px),1fr))",gap:12,marginTop:18}}>
 {programs.map(p=><Link key={p.slug} href={`/workout-programs/${p.slug}`} style={{display:"block",padding:16,border:"1px solid var(--program-border)",borderRadius:14,background:"var(--program-surface)",color:"var(--program-text)",textDecoration:"none"}}><strong>{p.name}</strong><p style={{fontSize:13,color:"var(--program-muted)",margin:"6px 0"}}>{p.days} days/week · {p.level} · {p.equipment}</p><span style={{fontSize:13,color:"var(--program-muted)"}}>{p.goal}</span>{c.picks && <><p style={{fontSize:14,lineHeight:1.6}}>{p.description}</p><span style={{fontWeight:600}}>View workouts →</span></>}</Link>)}
 </div>
 <h2 style={{marginTop:36}}>{c.related ? "Related workout plans" : "Explore other collections"}</h2><div style={{display:"flex",gap:10,flexWrap:"wrap"}}>{related.map(x=><Link key={x.slug} href={collectionHref(x.slug)} style={{padding:"8px 12px",border:"1px solid var(--program-border)",borderRadius:10,color:"var(--program-text)"}}>{x.title}</Link>)}</div>
 <p style={{marginTop:28}}><Link href="/exercises">Browse exercise guides</Link> · <Link href="/blog">Training articles</Link> · <Link href="/workout-programs">Find your workout program</Link></p>
 </section></ProgramThemeShell>;
}
