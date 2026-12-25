export function readCards(preview=false,url,kind){
 if(url){
 if(document.hidden||location.href!==url||document.querySelector('.note-detail-mask,.login-container,.captcha-container,#captcha,.verify-page'))return null;
 const active=Array.from(document.querySelectorAll('.reds-tabs .active,.reds-tab-item.activate,.reds-tab-item.active-tab,.reds-tabs .selected,.reds-tab-item[aria-selected=true],.user .active,.user-tabs .active,.tabs-wrapper .active,.feeds-tab .active,.reds-tab-item.active,.reds-tabs [aria-selected=true],.user-page .tab-item.active,.feeds-tab-container [role=tab][aria-selected=true]')).filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
 const labels=[...new Set(active.map(e=>(e.innerText||'').trim().replace(/\s*[\d.万w+]+$/,'')).filter(t=>/^(赞过|点赞|喜欢|收藏|笔记)$/.test(t)))];
 const found=labels.length===1?(labels[0]==='收藏'?'收藏':labels[0]==='笔记'?'':'点赞'):'';
 
 if(found!==kind)return null;
 }
 if(location.origin!=='https://www.xiaohongshu.com'||!location.pathname.startsWith('/user/profile/'))return null;
 const out=new Map();
 for(const card of document.querySelectorAll("section.note-item,div.note-item,article.note-item,[data-note-id]")){
 if(!card.getClientRects().length)continue;
 if(url){
 const rect=card.getBoundingClientRect();
 if(rect.right<=0||rect.left>=innerWidth||getComputedStyle(card).visibility==='hidden')continue;
 }
 for(const a of card.querySelectorAll('a[href]')){
 const u=new URL(a.href,location.href);
 const m=u.pathname.match(/^\/(?:explore|discovery\/item|search_result|user\/profile\/[^/]+)\/([a-z0-9_-]{8,64})\/?$/i);
 if(!m||u.origin!==location.origin)continue;
 const title=(card.querySelector(".title,.note-title,[class*='title']")?.innerText||card.querySelector("img")?.alt||card.innerText?.split('\n')[0]||"未命名笔记").trim().slice(0,160);
 const author=card.querySelector(".author .name,.author,.user-name")?.innerText?.trim().slice(0,60)||"";
 if(u.username||u.password)continue;
 if(/^[a-f0-9]{24}$/i.test(m[1]))m[1]=m[1].toLowerCase();
 if(!out.has(m[1])||u.searchParams.get('xsec_token')){
   const img=card.querySelector('a.cover img,.cover img,img.cover,.cover-mask img')||Array.from(card.querySelectorAll('img')).find(i=>i.tagName==='IMG'&&!i.closest('.author,.avatar,.user-info')&&!String(i.className).includes('avatar'));
   const thumbnail_url=[img?.currentSrc,img?.src,img?.dataset?.src,img?.dataset?.original].find(v=>v&&/^(https?:)?\/\//.test(v))||'';
   out.set(m[1],{title,author,thumbnail_url,href:location.origin+'/explore/'+m[1],open_url:u.href});
 }
 if(u.searchParams.get('xsec_token'))break;
 }}
 return preview?[...out.values()]:[...out.values()].slice(-20);
}
