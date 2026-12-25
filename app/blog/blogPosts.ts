import { BLOG_POSTS, getBlogPost as getOriginalBlogPost } from "./blogData";
import { ADDITIONAL_BLOG_POSTS } from "./additionalPosts";
import { NEW_BLOG_POSTS } from "./newPosts";
import { DAILY_BLOG_POSTS } from "./dailyPosts";
import { DAILY_BLOG_POSTS_2 } from "./dailyPosts2";
import { DAILY_BLOG_POSTS_3 } from "./dailyPosts3";
import { DAILY_BLOG_POSTS_4 } from "./dailyPosts4";
import { DAILY_BLOG_POSTS_5 } from "./dailyPosts5";
import { DAILY_BLOG_POSTS_6 } from "./dailyPosts6";
import { FRESH_BLOG_POSTS } from "./freshPosts";
import { RECOVERY_BLOG_POSTS } from "./recoveryPosts";
import { NOVEMBER_BLOG_POSTS } from "./novemberPosts";
import { NOVEMBER_7_BLOG_POSTS } from "./november7Post";
import { NOVEMBER_8_BLOG_POSTS } from "./november8Post";
import { NOVEMBER_9_BLOG_POSTS } from "./november9Post";
import { NOVEMBER_10_BLOG_POSTS } from "./november10Post";
import { NOVEMBER_11_BLOG_POSTS } from "./november11Post";
import { NOVEMBER_12_BLOG_POSTS } from "./november12Post";
import { NOVEMBER_13_BLOG_POSTS } from "./november13Post";
import { NOVEMBER_14_BLOG_POSTS } from "./november14Post";
import { NOVEMBER_15_BLOG_POSTS } from "./november15Post";
import { NOVEMBER_16_BLOG_POSTS } from "./november16Post";
import { NOVEMBER_17_BLOG_POSTS } from "./november17Post";
import { NOVEMBER_18_BLOG_POSTS } from "./november18Post";
import { NOVEMBER_19_BLOG_POSTS } from "./november19Post";
import { NOVEMBER_20_BLOG_POSTS } from "./november20Post";
import { NOVEMBER_21_BLOG_POSTS } from "./november21Post";
import { NOVEMBER_22_BLOG_POSTS } from "./november22Post";
import { NOVEMBER_23_BLOG_POSTS } from "./november23Post";
import { CALENDAR_WALKTHROUGH_BLOG_POSTS } from "./calendarWalkthroughPost";

export const ALL_BLOG_POSTS = [...BLOG_POSTS, ...ADDITIONAL_BLOG_POSTS, ...NEW_BLOG_POSTS, ...DAILY_BLOG_POSTS, ...DAILY_BLOG_POSTS_2, ...DAILY_BLOG_POSTS_3, ...DAILY_BLOG_POSTS_4, ...DAILY_BLOG_POSTS_5, ...DAILY_BLOG_POSTS_6, ...FRESH_BLOG_POSTS, ...RECOVERY_BLOG_POSTS, ...NOVEMBER_BLOG_POSTS, ...NOVEMBER_7_BLOG_POSTS, ...NOVEMBER_8_BLOG_POSTS, ...NOVEMBER_9_BLOG_POSTS, ...NOVEMBER_10_BLOG_POSTS, ...NOVEMBER_11_BLOG_POSTS, ...NOVEMBER_12_BLOG_POSTS, ...NOVEMBER_13_BLOG_POSTS, ...NOVEMBER_14_BLOG_POSTS, ...NOVEMBER_15_BLOG_POSTS, ...NOVEMBER_16_BLOG_POSTS, ...NOVEMBER_17_BLOG_POSTS, ...NOVEMBER_18_BLOG_POSTS, ...NOVEMBER_19_BLOG_POSTS, ...NOVEMBER_20_BLOG_POSTS, ...NOVEMBER_21_BLOG_POSTS, ...NOVEMBER_22_BLOG_POSTS, ...NOVEMBER_23_BLOG_POSTS, ...CALENDAR_WALKTHROUGH_BLOG_POSTS].sort(
  (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
);

export function getBlogPost(slug: string) {
  return getOriginalBlogPost(slug)
    ?? ADDITIONAL_BLOG_POSTS.find(post => post.slug === slug)
    ?? NEW_BLOG_POSTS.find(post => post.slug === slug)
    ?? DAILY_BLOG_POSTS.find(post => post.slug === slug)
    ?? DAILY_BLOG_POSTS_2.find(post => post.slug === slug)
    ?? DAILY_BLOG_POSTS_3.find(post => post.slug === slug)
    ?? DAILY_BLOG_POSTS_4.find(post => post.slug === slug)
    ?? DAILY_BLOG_POSTS_5.find(post => post.slug === slug)
    ?? DAILY_BLOG_POSTS_6.find(post => post.slug === slug)
    ?? FRESH_BLOG_POSTS.find(post => post.slug === slug)
    ?? RECOVERY_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_7_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_8_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_9_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_10_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_11_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_12_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_13_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_14_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_15_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_16_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_17_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_18_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_19_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_20_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_21_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_22_BLOG_POSTS.find(post => post.slug === slug)
    ?? NOVEMBER_23_BLOG_POSTS.find(post => post.slug === slug)
    ?? CALENDAR_WALKTHROUGH_BLOG_POSTS.find(post => post.slug === slug);
}
