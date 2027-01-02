import {GymIcon} from "../../components/GymIcon";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ALL_BLOG_POSTS, getBlogPost } from "../blogPosts";
import "../blog.css";
import {PROGRAM_COLLECTIONS, collectionHref} from "../../workout-programs/programCollections";
const topicalCollections: [RegExp,string][]=[[/beginner|starting out|first workout/i,"beginner-workout-plans"],[/muscle|hypertrophy|bodybuilding/i,"muscle-building-workout-plans"],[/strength|stronger/i,"strength-workout-plans"],[/dumbbell/i,"dumbbell-workout-plans"],[/home gym|home workout|at home|bodyweight/i,"home-workout-plans"],[/powerlifting|powerlifter/i,"powerlifting-workout-plans"],[/glute/i,"glute-workout-plans"],[/running|runner|marathon/i,"running-workout-plans"]];

export function generateStaticParams() { return ALL_BLOG_POSTS.map(post => ({ slug: post.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return {title:"Article not found",robots:{index:false,follow:false}};
  const url=`/blog/${post.slug}`;return {title:post.title,description:post.description,alternates:{canonical:url},openGraph:{type:"article",url,title:post.title,description:post.description,images:[post.image]},twitter:{card:"summary_large_image",title:post.title,description:post.description,images:[post.image]}};
}

const workoutProgramHero = "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1600&q=85";

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) notFound();
  const focus=post.title+" "+post.keyword; const matchedCollections=PROGRAM_COLLECTIONS.filter(c=>topicalCollections.some(([pattern,slug])=>slug===c.slug&&pattern.test(focus))||focus.toLowerCase().includes(c.slug.replace("-workout-plans",""))).slice(0,3);
  const related = ALL_BLOG_POSTS.filter(p => p.slug !== post.slug).slice(0, 3);
  const heroImage = post.slug === "how-to-pick-the-right-workout-program" ? workoutProgramHero : post.image;
  const heroAlt = post.slug === "how-to-pick-the-right-workout-program" ? "Athlete strength training in a gym" : post.imageAlt;
  return <main className="blog-article-shell"><article className="blog-article"><header className="article-header"><Link href="/blog" className="article-back"><GymIcon name="back"/> Gym Log Blog</Link><span>{post.keyword}</span><h1>{post.title}</h1><p>{post.description}</p><small>{post.date}</small></header><figure className="article-hero"><img src={heroImage} alt={heroAlt} /><figcaption>Training should fit your goals, equipment and schedule.</figcaption></figure><div className="article-layout"><div className="article-content">{post.sections.map((section, index) => <section key={`${post.slug}-${index}`}>{section.heading && <h2>{section.heading}</h2>}{section.paragraphs?.map((paragraph, i) => <p key={i}>{paragraph}</p>)}{section.bullets && <ul>{section.bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}</ul>}</section>)}<div className="article-cta"><strong>Ready to put it into practice?</strong><p>Choose a routine from the Gym Log program library and start tracking your training.</p><Link href="/workout-programs">Browse workout programs <GymIcon name="forward"/></Link>{matchedCollections.map(c=><p key={c.slug}><Link href={collectionHref(c.slug)}>Explore free {c.title.toLowerCase()} <GymIcon name="forward"/></Link></p>)}<p><Link href="/exercises">Exercise library and technique guides <GymIcon name="forward"/></Link></p></div></div><aside className="article-links"><h2>Keep exploring</h2>{post.links.map(link => <Link href={link.href} key={link.href}>{link.label} <GymIcon name="forward"/></Link>)}<Link href="/trainers/workout-builder">Workout builder for personal trainers <GymIcon name="forward"/></Link><Link href="/trainers">Gym Log for Trainers <GymIcon name="forward"/></Link></aside></div></article><section className="related"><span>MORE FROM GYM LOG</span><h2>Keep reading</h2><div className="related-grid">{related.map(item => <Link href={`/blog/${item.slug}`} key={item.slug}><span>{item.keyword}</span><h3>{item.title}</h3><p>{item.description}</p>Read article <GymIcon name="forward"/></Link>)}</div></section></main>;
}
