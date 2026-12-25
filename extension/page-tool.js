// Runs in the current tab's isolated world. No requests, credentials or background clicks.
export async function pageTool(mode,url,name=''){
 const visible=e=>!!e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const all=(root,selector)=>Array.from(root.querySelectorAll(selector)).filter(visible);
 const safe=()=>location.origin==='https://www.xiaohongshu.com'&&location.href===url&&!document.hidden&&!document.querySelector('.login-container,.captcha-container,#captcha,.verify-page,[class*="captcha-mask"]');
 const ok=msg=>({msg}),halt=()=>ok('无法核实页面或按钮状态，已停止。请在小红书页面核对。');
 if(!safe())return halt();
 if(mode==='source'||mode==='next'){
 const active=all(document,'.reds-tabs .active,.reds-tab-item.activate,.reds-tab-item.active-tab,.reds-tabs .selected,.reds-tab-item[aria-selected=true],.user .active,.user-tabs .active,.tabs-wrapper .active,.feeds-tab .active,.reds-tab-item.active,.reds-tabs [aria-selected=true],.user-page .tab-item.active,.feeds-tab-container [role=tab][aria-selected=true]');
 const labels=[...new Set(active.map(e=>(e.innerText||'').trim().replace(/\s*[\d.万w+]+$/,'')).filter(t=>/^(赞过|点赞|喜欢|收藏|笔记)$/.test(t)))];
 const kind=labels.length===1?(labels[0]==='收藏'?'收藏':labels[0]==='笔记'?'':'点赞'):'';
 if(!kind||document.querySelector('.note-detail-mask'))return halt();
 if(mode==='next'&&kind===name)window.scrollBy(0,Math.max(400,innerHeight*.92));
 return {kind}
 }
 return halt()
}

// Re-check the visible post and its own heart immediately before each click.
export async function inspectHeart(url,id,execute=false){
 const visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const find=(root,q)=>Array.from(root.querySelectorAll(q)).filter(visible);
 const fail=msg=>({ok:false,msg});
 const valid=()=>location.origin==='https://www.xiaohongshu.com'&&location.href===url&&!document.hidden&&!find(document,'.login-container,.captcha-container,#captcha,.verify-page,[class*="captcha-mask"],.reds-modal-open .modal').length;
 const parse=href=>{
 try{
 const u=new URL(href,location.href);
 if(u.origin!==location.origin)return '';
 const m=u.pathname.match(/^\/(?:explore|discovery\/item|search_result|user\/profile\/[^/]+)\/([a-z0-9_-]{8,64})\/?$/i);
 return m?(/^[a-f0-9]{24}$/i.test(m[1])?m[1].toLowerCase():m[1]):''
 }catch{return ''}
 };
 const detail=parse(url);
 const locate=()=>{
 if(!valid())return fail('页面已变化、被遮挡或需要验证，请重新打开原帖。');
 let root;
 if(detail){
 if(detail!==id)return fail('原帖已切换，请重新选择。');
 root=document
 }else{
 if(!/^\/user\/profile\/[^/]+\/?$/.test(location.pathname)||find(document,'.note-detail-mask').length)return fail('请返回个人主页的「赞过」列表。');
 const labels=new Set(find(document,'.reds-tabs .active,.reds-tab-item.activate,.reds-tab-item.active-tab,.reds-tabs .selected,.reds-tab-item[aria-selected=true],.user .active,.user-tabs .active,.tabs-wrapper .active,.feeds-tab .active,.reds-tab-item.active,.reds-tabs [aria-selected=true],.user-page .tab-item.active,.feeds-tab-container [role=tab][aria-selected=true]').map(e=>(e.innerText||'').trim().replace(/\s*[\d.万w+]+$/,'')).filter(t=>/^(赞过|点赞|喜欢|收藏|笔记)$/.test(t)));
 if(labels.size!==1||!['赞过','点赞','喜欢'].includes([...labels][0]))return fail('未确认当前为「赞过」列表，操作已停止。');
 const cards=find(document,'section.note-item,div.note-item,article.note-item,[data-note-id]').filter(el=>{
 const box=el.getBoundingClientRect();
 if(box.right<=0||box.left>=innerWidth)return false;
 const keys=new Set(Array.from(el.querySelectorAll('a[href]'),a=>parse(a.href)).filter(Boolean));
 return keys.size===1&&keys.has(id)
 });
 const exact=cards.filter(a=>!cards.some(b=>a!==b&&a.contains(b)));
 if(exact.length!==1)return fail('找不到唯一匹配的原帖卡片，请重新预览。');
 root=exact[0]
 }
 const buttons=find(root,detail?'#note-page-like,.note-detail-mask .interact-container .like-wrapper,.note-container .interact-container .like-wrapper,.note-detail-mask .engage-bar .like-wrapper,.note-container .engage-bar .like-wrapper,#noteContainer .like-wrapper,.note-detail-mask .buttons-wrapper .like-wrapper':'.like-wrapper,.like-container,[aria-label="取消点赞"],[aria-label="已点赞"]').filter(b=>!b.closest('.comment-item,.comments-container,.comment-inner-container,.comment-list,.comment-info,.reply-container,.comments-el,.comment-content,.sub-comment-container')&&(!detail||!b.closest('.note-item')));
 const unique=buttons.filter(b=>!buttons.some(c=>b!==c&&b.contains(c)));
 if(unique.length!==1)return fail(unique.length?'识别到多个点赞按钮，为避免点错已停止。':'没有找到原帖点赞按钮，请打开帖子详情重试。');
 const btn=unique[0];
 if(btn.matches(':disabled,.disabled,[aria-disabled=true],[aria-busy=true]'))return fail('点赞按钮暂不可用。');
 const signals=new Set();
 const aria=btn.getAttribute('aria-pressed'),label=btn.getAttribute('aria-label')||'';
 if(aria==='true'||/^(已点赞|取消点赞)$/.test(label))signals.add(true);
 if(aria==='false'||label==='点赞')signals.add(false);
 for(const use of btn.querySelectorAll('svg use')){
 const icon=(use.getAttribute('href')||use.getAttribute('xlink:href')||'').split('#').pop();
 if(['liked','like-filled','like-active'].includes(icon))signals.add(true);
 if(['like','like-outline'].includes(icon))signals.add(false)
 }
 if(signals.size!==1)return fail('无法确定红心状态，未继续操作。请在原帖核对。');
 return {ok:true,btn,liked:signals.has(true)}
 };
 const before=locate();
 if(!before.ok)return before;
 if(!before.liked)return fail('页面显示尚未点赞，已跳过。');
 if(!execute)return {ok:true,msg:'已确认红心状态'};
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 before.btn.click();
 for(let i=0;i<7;i++){
 await wait(i?350:950);
 const after=locate();
 if(after.ok&&!after.liked){
 await wait(450);
 const final=locate();
 if(final.ok&&!final.liked)return {ok:true,msg:'页面显示已取消点赞。'};
 break
 }
 }
 return fail('已点击一次，网页未能确认结果。请刷新核对，未自动重试。')
}
