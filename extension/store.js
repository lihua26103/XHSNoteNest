import {classifyTitle} from './src/lib/classifier.js';
import * as db from './src/lib/db.js';
import {noteLink,recordKey} from './links.js';
import {ingestFavorites} from './src/lib/ingest.js';
const groups=['IP 与文创|ip,吉祥物,文创,潮玩,衍生品','品牌与平面|品牌,标志,logo,海报,排版,包装','空间设计|室内,门头,展板,咖啡馆,空间设计','数字交互|交互,网页,游戏,数字艺术','插画与风格|插画,梦核,昭和,配色,手绘','软件教程|blender,建模,教程,sketchup,渲染','赛事与求职|征集,比赛,大赛,作品集,实习,招聘'];
export async function setup(){
 const cfg=await db.getConfig();
 if(!cfg.localVersion)return db.patchConfig({localVersion:1,custom_categories:groups.map(g=>{const [name,k]=g.split('|');return {name,keywords:k.split(',')}})});
 return cfg
}
export async function saveRows(rows,kind){
 await setup();
 const clean=rows.map(r=>{
 const link=noteLink(r.open_url||r.href,noteLink(r.href)?.href.split('/').pop());
 if(!noteLink(r.href)||!link)throw Error('链接与笔记不匹配');
 return {title:r.title,author:r.author,thumbnail_url:coverUrl(r.thumbnail_url),href:link.href,open_url:link.open_url};
 });
 const result=await ingestFavorites(clean,{siteMode:'xiaohongshu',kind});
 return '新增 '+result.imported_count+' 条，合并 '+result.duplicate_count+' 条，失败 '+result.failed_count+' 条。';
}
export async function repairRows(rows){
 let count=0;
 for(const r of rows){
 const id=r.href.split('/').pop();
 const link=noteLink(r.open_url,id);
 if(!link?.hasParams)continue;
 const post=await db.getPostByNoteId(id);
 if(!post)continue;
 await db.updatePost(post.id,{open_url:link.open_url});
 count++;
 }
 return count;
}
export function coverUrl(raw){
 try{
 const u=new URL(raw,'https://www.xiaohongshu.com');
 if(!raw||!/^https?:$/.test(u.protocol)||u.username||u.password||u.port||!/(^|\.)(xhscdn\.com|xiaohongshu\.com)$/.test(u.hostname))return '';
 if(!/^(https?:)?\/\//i.test(raw))return '';
 u.protocol='https:';u.hash='';return u.href;
 }catch{return ''}
}
export function suggest(post,defs){
 if(post.category_is_manual||post.deleted_at)return post.category;
 const title=String(post.title||'').toLowerCase();
 const result=classifyTitle(title,defs);
 return result==='Uncategorized'?post.category:result
}
export async function refreshCovers(rows){
 const imgs=new Map();
 for(const r of rows){
 const url=coverUrl(r.thumbnail_url);
 if(url)imgs.set(r.href.split('/').pop(),url)
 }
 const posts=await db.allPosts();
 return db.changePosts(posts.filter(p=>!p.deleted_at&&imgs.has(p.note_id)).map(p=>p.id),p=>p.deleted_at?null:{thumbnail_url:imgs.get(p.note_id)})
}

export function planDuplicates(posts){
 const buckets=new Map(),changes=[],now=new Date().toISOString();
 for(const p of posts){
 const key=recordKey(p);
 if(!key||p.deleted_at)continue;
 if(!buckets.has(key))buckets.set(key,[]);
 buckets.get(key).push(p)
 }
 for(const [key,items] of buckets){
 if(items.length<2)continue;
 const score=p=>Number(p.note_id===key)*4+Number(!!p.category_is_manual)*2+Number(!!p.my_notes);
 const [keep,...rest]=items.sort((a,b)=>score(b)-score(a));
 const merged={...keep,sources:[...new Set(items.flatMap(x=>x.sources||[]))]};
 const manual=items.find(x=>x.category_is_manual);
 if(manual){merged.category=manual.category;merged.category_is_manual=true}
 if(items.some(x=>x.xhs_favorite_status==='favorited'))merged.xhs_favorite_status='favorited';
 for(const field of ['my_notes','raw_text'])merged[field]=[...new Set(items.map(x=>x[field]).filter(Boolean))].join(field==='my_notes'?' ｜ ':'\n\n')||null;
 for(const field of ['author','thumbnail_url'])merged[field]=items.find(x=>x[field])?.[field]||keep[field];
 merged.title=items.find(x=>x.title&&x.title!=='未命名笔记')?.title||keep.title;
 const best=items.flatMap(x=>[x.open_url,x.source_url]).map(x=>noteLink(x,key)).find(x=>x?.hasParams);
 if(best)merged.open_url=best.open_url;
 changes.push(merged,...rest.map(x=>({...x,deleted_at:now})))
 }
 return changes
}
