import * as db from './src/lib/db.js';
import {recordKey,noteLink} from './links.js';
import {activeCategories,classificationDefs,parseTerms} from './src/lib/classifier.js';
import {planDuplicates,setup,saveRows,suggest,coverUrl} from './store.js';
const $=s=>document.getElementById(s);
let reportsOn=true;
let posts=[],shown=[],cats=[];
const label=c=>cats.find(x=>x.slug===c)?.label_zh||c;
function el(t,v){const e=document.createElement(t);e.textContent=v;return e}
async function load(){
 const mergedCount=await db.tidyPosts(planDuplicates);if(mergedCount)$('result').textContent='已自动合并 '+mergedCount+' 篇重复原帖，副本已移入回收站。';
 const cfg=await setup();reportsOn=cfg.features?.report!==false;cats=activeCategories(cfg);defs=classificationDefs(cfg);posts=(await db.allPosts()).reverse();
 const before=$('cat').value;$('cat').replaceChildren(new Option('全部分类',''),...cats.map(c=>new Option(c.label_zh,c.slug)));
 if(cats.some(c=>c.slug===before))$('cat').value=before;
 render()
}
function render(){
 const query=$('q').value.trim().toLowerCase();
 const pool=posts.filter(p=>!!p.deleted_at===trash);shown=pool.filter(p=>(!$('origin').value||p.sources.includes($('origin').value))&&(!$('cat').value||p.category===$('cat').value)&&(!$('state').value||p.review_status===$('state').value)&&[p.title,p.author,p.my_notes,label(p.category)].join(' ').toLowerCase().includes(query));
 const visible=new Set(shown.map(p=>p.id));for(const id of chosen)if(!visible.has(id))chosen.delete(id);selection();
 $('count').textContent=(trash?'回收站':'资料库')+' · 当前 '+shown.length+' 篇　 /　 共 '+pool.length+' 篇';
 const report=$('localReport');report.hidden=!reportsOn||trash;
 if(!report.hidden){
 const totals=new Map();
 for(const p of shown){const key=label(p.category);totals.set(key,(totals.get(key)||0)+1)}
 report.textContent='本地报告 · 当前 '+shown.length+' 篇　'+[...totals].sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+' '+n).join(' · ')
 }else report.textContent='';
 const grid=$('grid');grid.replaceChildren();
 if(!shown.length)grid.append(el('p',posts.length?'没有匹配的笔记，请调整筛选条件。':'这里还没有笔记。打开个人主页的「赞过」列表，点击 XHSNoteNest 扩展预览，或在上方手动添加链接。'));
 for(const p of shown){
 const card=el('article',''),c=el('select',''),s=el('select',''),memo=el('input',''),a=el('a','打开原帖 ↗');
 c.append(...cats.map(x=>new Option(x.label_zh,x.slug)));c.value=p.category;
 s.append(...Array.from($('state').options).slice(1).map(x=>new Option(x.text,x.value)));s.value=p.review_status;
 c.onchange=async()=>{await db.updatePost(p.id,{category:c.value,category_is_manual:true});await load()};
 s.onchange=async()=>{await db.updatePost(p.id,{review_status:s.value});await load()};
 memo.placeholder='添加备注，离开输入框保存';memo.value=p.my_notes||'';memo.onchange=async()=>{p.my_notes=memo.value;await db.updatePost(p.id,{my_notes:memo.value})};
 const link=noteLink(p.open_url,p.note_id)||noteLink(p.source_url,p.note_id);
 if(link)a.href=link.open_url;a.target='_blank';a.rel='noopener noreferrer';
 attachCover(card,p,a);card.append(el('small',p.sources.join(' · ')+'　 /　 '+(p.author||'作者未知')),el('h3',p.title||'未命名笔记'),c,s,memo,a);
 if(!link?.hasParams)card.append(el('p','缺少原帖参数。如遇扫码，请在原列表预览并点「只更新已有链接」。'));
 const search=el('a','按标题搜索 ↗');search.href='https://www.xiaohongshu.com/search_result?keyword='+encodeURIComponent(p.title);search.target='_blank';search.rel='noopener noreferrer';search.style.marginLeft='12px';card.append(search);if(!trash){const learn=kbutton('加入知识中转站',()=>transfer([p]));learn.className='learnOne';card.append(learn)}grid.append(card)
 }}
for(const id of ['origin','cat','state','q'])$(id).oninput=()=>{chosen.clear();$('result').textContent='';render()};
$('add').onclick=async()=>{
 const rows=[];
 for(const line of $('links').value.trim().split(/\r?\n/)){
 const m=line.match(/https:\/\/www\.xiaohongshu\.com\/(?:explore|discovery\/item|search_result|user\/profile\/[^/\s]+)\/([a-z0-9_-]{8,64})(?=[?#/\s]|$)/i);
 if(!m){$('notice').textContent='请检查第 '+(rows.length+1)+' 行的链接，本次没有保存。';return}
 const link=noteLink(line.slice(m.index).split(/\s/)[0],m[1]);
 if(!link){$('notice').textContent='请检查链接格式';return}
 rows.push({title:line.slice(0,m.index).trim().slice(0,160)||'未命名笔记',href:link.href,open_url:link.open_url})
 }
 $('notice').textContent=await saveRows(rows,$('src').value);$('links').value='';await load()
};
$('export').onclick=()=>{
 if(!shown.length)return;
 const csv=[['标题','作者','来源','分类','状态','备注','原帖'],...shown.map(p=>[p.title,p.author,p.sources.join('/'),label(p.category),({keep:'保留',unreviewed:'待整理',archive:'已归档'})[p.review_status],p.my_notes,p.source_url])].map(row=>row.map(v=>'"'+String(v||'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=el('a','');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='XHSNoteNest-笔记.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
const chosen=new Set();
let trash=false,defs=[],busy=false;
function selection(){
 const n=chosen.size;
 $('all').checked=!!shown.length&&n===shown.length;
 $('all').indeterminate=!!n&&n<shown.length;
 $('all').disabled=!shown.length||busy;
 $('selected').textContent='已选 '+n+' 篇';
 $('sendKnowledge').hidden=trash;$('sendKnowledge').disabled=busy||!n;
 $('organize').hidden=trash;
 $('organize').disabled=busy||!shown.length;
 $('organize').textContent=n?'整理已选 ('+n+')':'一键整理';
 $('remove').textContent=trash?'恢复已选':'批量删除';
 $('remove').disabled=!n||busy;
 $('empty').hidden=!trash;
 $('empty').disabled=!n||busy;
 $('trash').textContent=trash?'返回资料库':'回收站 ('+posts.filter(p=>p.deleted_at).length+')';
}
$('all').onchange=()=>{chosen.clear();if($('all').checked)shown.forEach(p=>chosen.add(p.id));render()};
$('trash').onclick=()=>{trash=!trash;chosen.clear();for(const key of ['q','state','cat','origin'])$(key).value='';$('result').textContent='';render()};
async function batch(mode){
 if(busy)return;
 const ids=shown.filter(p=>chosen.has(p.id)||(mode==='sort'&&!chosen.size)).map(p=>p.id);
 if(!ids.length)return;
 if(mode==='remove'&&!confirm('将选中的 '+ids.length+' 篇移入本机回收站？可以恢复，不会取消点赞或收藏。'))return;
 if(mode==='purge'&&!confirm('永久删除选中的 '+ids.length+' 篇本机记录及备注？删除后无法恢复。不会影响小红书。'))return;
 busy=true;selection();
 try{
 const count=await db.changePosts(ids,p=>{
 if(mode==='sort'){const category=suggest(p,defs);return category!==p.category?{category}:null}
 if(mode==='purge')return p.deleted_at?'purge':null;
 if(mode==='restore')return p.deleted_at?{deleted_at:null}:null;
 return !p.deleted_at?{deleted_at:new Date().toISOString()}:null
 });
 chosen.clear();
 $('result').textContent=mode==='sort'?'已检查 '+ids.length+' 篇，更新 '+count+' 篇分类。手动分类保持不变。':({remove:'已移入回收站',restore:'已恢复',purge:'已永久删除'})[mode]+' '+count+' 篇。';
 await load()
 }catch{$('result').textContent='操作未完成，请刷新后重试。'}finally{busy=false;selection()}
}
$('organize').onclick=()=>batch('sort');
$('remove').onclick=()=>batch(trash?'restore':'remove');
$('empty').onclick=()=>batch('purge');
function attachCover(card,p,a){
 const tile=a.cloneNode(false);tile.className='cover';tile.title='打开原帖';tile.textContent=label(p.category);
 const url=coverUrl(p.thumbnail_url);
 if(url){
 const image=new Image();image.loading='lazy';image.alt=p.title||'笔记封面';image.referrerPolicy='no-referrer';
 image.onerror=()=>{tile.textContent='封面失效 · 请重新预览'};image.src=url;tile.replaceChildren(image)
 }
 const check=el('input','');check.type='checkbox';check.className='tick';check.checked=chosen.has(p.id);
 check.setAttribute('aria-label','选择 '+p.title);
 check.onchange=()=>{if(check.checked)chosen.add(p.id);else chosen.delete(p.id);selection()};
 card.prepend(check,tile)
}
const editor=$('editor'),list=$('categoryList');
let originalRules='',initialFields='';
function fields(){return JSON.stringify([$('catName').value,$('words').value])}
function openRule(slug=''){
 const item=cats.find(x=>x.slug===slug);
 list.value=slug;lastSlug=slug;
 $('catName').value=item?.label_zh||'';
 $('words').value=item?.keywords.join('，')||'';
 $('deleteCat').hidden=!item;
 const used=posts.filter(p=>p.category===slug).length;
 $('deleteCat').disabled=!!used;
 $('deleteCat').textContent=used?'已关联 '+used+' 篇，暂不可删':'删除空分类';
 $('saveCat').textContent=item?'保存修改':'保存新分类';
 initialFields=fields();$('catError').textContent='';previewTerms()
}
function previewTerms(){
 const words=parseTerms($('words').value);
 $('terms').replaceChildren(...words.map((word,index)=>{
 const tag=el('button',word+' ×');tag.type='button';tag.setAttribute('aria-label','移除关键词 '+word);
 tag.onclick=()=>{$('words').value=words.filter((_,i)=>i!==index).join('，');previewTerms();$('words').focus()};
 return tag
 }));
 const n=posts.filter(p=>!p.deleted_at&&words.some(k=>String(p.title).toLowerCase().includes(k.toLowerCase()))).length;
 $('matches').textContent=words.length?words.length+' 个关键词 · 当前资料库有 '+n+' 篇标题含这些词':'未设置关键词，可手动归类。';
}
function leaveForm(){return initialFields===fields()||confirm('放弃未保存的分类修改？')}
async function showRules(create){
 if(editor.open)return;
 await load();originalRules=JSON.stringify(cats);
 $('rulePicker').hidden=create;
 $('edTitle').textContent=create?'新增分类':'管理分类';
 list.replaceChildren(new Option('新增分类',''),...cats.filter(x=>x.slug!=='Uncategorized').map(x=>new Option(x.label_zh,x.slug)));
 openRule(create||$('cat').value==='Uncategorized'?'':$('cat').value);editor.showModal();$('catName').focus()
};
$('manage').onclick=()=>showRules(false);
$('createCategory').onclick=()=>showRules(true);
let lastSlug='';
editor.addEventListener('close',()=>{lastSlug=''});

$('done').onclick=()=>{if(leaveForm())editor.close()};
editor.oncancel=e=>{if(!leaveForm())e.preventDefault()};
$('words').oninput=previewTerms;
list.onchange=()=>{if(!leaveForm()){list.value=lastSlug;return}lastSlug=list.value;openRule(lastSlug)};
$('newCat').onclick=()=>{if(leaveForm()){lastSlug='';openRule();$('catName').focus()}};
async function commitRule(remove){
 const current=list.value;
 $('catError').textContent='';
 try{
 const cfg=await db.getConfig();
 if(JSON.stringify(activeCategories(cfg))!==originalRules)throw Error('分类已在另一页更新，请关闭后重新打开。');
 const items=cats.filter(x=>x.slug!=='Uncategorized');
 let next=items.filter(x=>x.slug!==current);
 if(remove){
 if(!current||(await db.allPosts()).some(p=>p.category===current))throw Error('请先将该分类下的笔记改到其他分类，包括回收站中的笔记。');
 if(!confirm('删除空分类「'+label(current)+'」及其关键词？'))return;
 }else{
 const name=$('catName').value.trim();
 if(!name)throw Error('请输入分类名称。');
 if(cats.some(x=>x.slug!==current&&x.label_zh.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()))throw Error('这个名称已经存在，请换一个名称。');
 const entry={slug:current||'custom-'+crypto.randomUUID(),label_zh:name,keywords:parseTerms($('words').value)};
 const old=items.find(x=>x.slug===current);
 if(old&&JSON.stringify(old.keywords)===JSON.stringify(entry.keywords))next=items.map(x=>x.slug===current?entry:x);
 else next.unshift(entry);
 }
 await db.patchConfig({libraryRules:next.map(({slug,label_zh,keywords})=>({slug,label_zh,keywords}))});
 editor.close();await load();
 $('result').textContent=remove?'空分类已删除。':'分类已保存。新笔记会自动匹配，已有笔记可点击「一键整理」。'
 }catch(err){$('catError').textContent=err.message}
}
$('catForm').onsubmit=e=>{e.preventDefault();commitRule(false)};
$('deleteCat').onclick=()=>commitRule(true);
let pane='lib',library=[],current=null,baseForm='',saving=false;
const marked=new Set(),kdialog=$('kedit');
const headings={trash:['笔记回收站','删除的笔记保留在本机，恢复后会回到我的笔记和原专题。'],inbox:['知识中转站','从原帖资料库勾选笔记加入，或直接写一条摘录。整理完成后保存到我的笔记。'],topics:['专题知识库','按专题查看已完成的笔记。可以把多篇资料汇总成一篇独立的专题笔记。'],notes:['我的笔记','用专题和标签整理笔记。']};
const fieldsK=['title','topic','tags','raw'];
function formK(){return Object.fromEntries(fieldsK.map(k=>[k,$('k'+k).value]))}
function dirtyK(){return kdialog.open&&JSON.stringify(formK())!==baseForm}
function closeK(){
 if(saving||dirtyK()&&!confirm('放弃尚未保存的编辑？'))return;
 kdialog.close()
}
window.addEventListener('beforeunload',e=>{if(dirtyK()){e.preventDefault();e.returnValue=true}});
$('kclose').onclick=closeK;kdialog.oncancel=e=>{e.preventDefault();closeK()};
function makeRow(p){
 if(p)p={...p,note_id:recordKey(p)||p.note_id};
 return {id:'learn:'+(p?.note_id||crypto.randomUUID()),title:p?.title||'',raw:[p?.raw_text,p?.my_notes].filter(Boolean).join('\n\n'),refs:p?[{note:p.note_id,title:p.title,author:p.author}]:[],stage:'inbox'}
}
function kbutton(title,action){
 const btn=el('button',title);btn.type='button';btn.onclick=action;return btn
}
async function transfer(items){
 try{
 const n=await db.writeKnowledge(items.map(makeRow),true);
 chosen.clear();await openPane('inbox');
 $('kstatus').textContent='已加入 '+n+' 篇，跳过 '+(items.length-n)+' 篇已有记录。已有记录可在中转站、我的笔记或笔记回收站中查找。'
 }catch(e){alert(e.message)}
}
$('sendKnowledge').onclick=()=>transfer(shown.filter(p=>chosen.has(p.id)));
async function refreshK(){
 library=(await db.knowledgeRows()).sort((a,b)=>b.updated-a.updated);
 const names=[...new Set(library.filter(r=>(r.stage==='trash')===(pane==='trash')).map(x=>x.topic).filter(Boolean))];
 const was=$('kfilter').value;
 $('kfilter').replaceChildren(new Option('全部专题',''),...names.map(x=>new Option(x,x)));
 if(names.includes(was))$('kfilter').value=was;
 $('kgroups').replaceChildren(...names.map(x=>new Option(x,x)));
 renderK()
}
async function openPane(id){
 pane=id;marked.clear();
 for(const b of $('knav').children)b.setAttribute('aria-pressed',String(b.dataset.pane===(id==='trash'?'notes':id)));
 $('library').hidden=id!=='lib';$('knowledge').hidden=id==='lib';
 if(id==='lib'){await load();return}
 $('kheading').textContent=headings[id][0];$('kintro').textContent=headings[id][1];
 $('ksearch').value='';$('kfilter').value='';
 await refreshK()
}
for(const b of $('knav').children)b.onclick=()=>openPane(b.dataset.pane);
async function moveNotes(rows){
 const restore=pane==='trash',from=restore?'trash':'notes';
 if(saving||!rows.length||pane!==from||rows.some(r=>r.stage!==from))return;
 const target=rows.length===1?'「'+rows[0].title+'」':'选中的 '+rows.length+' 篇笔记';
 if(!restore&&!confirm('将'+target+'移至笔记回收站？可随时恢复，原帖资料库和小红书点赞不受影响。'))return;
 saving=true;
 try{
 await db.writeKnowledge(rows.map(r=>({...r,stage:restore?'notes':'trash'})));
 marked.clear();
 await refreshK();
 if(pane===from)$('kstatus').textContent=rows.length+' 篇笔记已'+(restore?'恢复到我的笔记':'移至回收站，可在回收站恢复');
 }catch(e){alert(e.message)}finally{saving=false}
}
$('kbin').onclick=()=>openPane(pane==='trash'?'notes':'trash');
function renderK(){
 if(pane==='lib')return;
 const q=$('ksearch').value.toLowerCase().trim(),topic=$('kfilter').value;
 const trash=pane==='trash',canDelete=pane==='notes';
 $('knew').hidden=$('ksum').hidden=trash;
 $('kbulk').hidden=$('kbin').hidden=!(trash||canDelete);
 $('kbin').textContent=trash?'返回我的笔记':'回收站（'+library.filter(r=>r.stage==='trash').length+'）';
 $('kbulk').textContent=trash?'恢复选中':'删除选中';
 $('kbulk').className=trash?'light':'kremove';
 const data=library.filter(r=>r.stage===(trash?'trash':pane==='inbox'?'inbox':'notes')&&(!topic||r.topic===topic)&&fieldsK.some(k=>String(r[k]||'').toLowerCase().includes(q)));
 $('kbulk').onclick=()=>moveNotes(data.filter(r=>marked.has(r.id)));
 const visible=new Set(data.map(r=>r.id));
 for(const id of marked)if(!visible.has(id))marked.delete(id);
 const list=$('klist');list.replaceChildren();
 const update=()=>{$('kstatus').textContent=data.length+' 篇 · 已选 '+marked.size+' 篇';$('ksum').disabled=marked.size<2;$('kbulk').disabled=!marked.size};
 update();
 if(!data.length)list.append(el('p',q||topic?'没有符合条件的笔记。':trash?'回收站为空。':pane==='inbox'?'还没有待处理的材料。可从原帖资料库添加。':'暂无笔记。先写一篇，保存时填写专题。'));
 const groupsK=new Map();
 for(const row of data){
 const name=pane==='topics'?(row.topic||'未设专题'):'';
 if(!groupsK.has(name))groupsK.set(name,[]);
 groupsK.get(name).push(row)
 }
 for(const [name,rows] of groupsK){
 if(name){
 const h=el('div','');h.className='kh';h.append(el('h2',name+' · '+rows.length));
 if(rows.length>1)h.append(kbutton('汇总本组',()=>combine(rows)));list.append(h)
 }
 const grid=el('div','');grid.className='kcards';list.append(grid);
 for(const r of rows){
 const card=el('article',''),box=el('input','');box.type='checkbox';box.checked=marked.has(r.id);box.setAttribute('aria-label','选择 '+r.title);
 box.onchange=()=>{if(box.checked)marked.add(r.id);else marked.delete(r.id);update()};
 const header=el('div','');header.className='kh';
 header.append(el('small',(trash?'已删除':r.stage==='notes'?'已整理':'待整理')+' · '+(r.topic||'未设专题')),box);
 card.append(header,el('h3',r.title),el('p',(r.raw||'打开原帖补充材料').slice(0,140)),el('small',r.tags||''));
 const actions=el('div','');actions.className='knoteActions';
 if(!trash)actions.append(kbutton('编辑笔记',()=>editK(r)));
 if(canDelete||trash){
 const btn=kbutton(trash?'恢复':'删除',()=>moveNotes([r]));
 if(!trash)btn.className='kremove';
 actions.append(btn)
 }
 card.append(actions);
 grid.append(card)
 }
 }
}
$('ksearch').oninput=$('kfilter').onchange=renderK;
$('knew').onclick=()=>editK({...makeRow(),topic:$('kfilter').value});
function editK(row){
 current=row;$('klabel').textContent=row.rev?'编辑笔记':'写笔记';
 $('kerror').textContent='';
 $('ksources').replaceChildren();
 for(const ref of row.refs||[]){
 const p=posts.find(p=>p.note_id===ref.note);
 const link=noteLink(p?.open_url,ref.note)||noteLink(p?.source_url,ref.note)||noteLink('https://www.xiaohongshu.com/explore/'+ref.note,ref.note);
 const a=el(link?'a':'span',(ref.author?ref.author+' · ':'')+ref.title+(link?' ↗':''));
 if(link){a.href=link.open_url;a.target='_blank';a.rel='noopener noreferrer'}
 $('ksources').append(a)
 }
 for(const k of fieldsK)$('k'+k).value=row[k]||'';
 baseForm=JSON.stringify(formK());kdialog.showModal();kdialog.scrollTop=0;
}
async function saveK(stage){
 if(saving)return;
 const f=formK();
 if(!f.title.trim()){$('kerror').textContent='请先填写标题';$('ktitle').focus();return}
 saving=true;
 try{
 await db.writeKnowledge([{...current,...f,title:f.title.trim(),topic:f.topic.trim(),stage}]);
 kdialog.close();await openPane(stage==='inbox'?'inbox':'notes');$('kstatus').textContent='已保存到本机 · '+f.title
 }catch(e){$('kerror').textContent=e.message}finally{saving=false}
}
$('ksave').onclick=()=>saveK('notes');$('klater').onclick=()=>saveK('inbox');
function combine(rows){
 const missing=rows.filter(r=>!r.raw?.trim());
 if(missing.length){$('kstatus').textContent='有 '+missing.length+' 篇只有标题，请先补充笔记正文，再合并。';return}
 const topic=rows.every(r=>r.topic===rows[0].topic)?rows[0].topic:'';
 const material=rows.map((r,i)=>'['+(i+1)+'] '+r.title+'\n'+r.raw).join('\n\n');
 const refs=[...new Map(rows.flatMap(r=>r.refs||[]).map(r=>[r.note,r])).values()];
 editK({...makeRow(),refs,raw:material,topic,title:(topic||'专题')+' · '+rows.length+' 篇合辑'});

}
$('ksum').onclick=()=>combine(library.filter(r=>marked.has(r.id)));
$('kexport').onclick=()=>{
 const f=formK(),src=(current.refs||[]).map(r=>'- '+r.title+' https://www.xiaohongshu.com/explore/'+r.note);
 const md=['# '+f.title,'专题　'+f.topic+'　标签　'+f.tags,f.raw,...(src.length?['## 来源',...src]:[])].join('\n\n');
 const a=el('a','');a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown;charset=utf-8'}));a.download=(f.title||'我的笔记').replace(/[\\/:*?"<>|]/g,'_').slice(0,80)+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
window.onfocus=()=>{if(!busy&&!editor.open&&!kdialog.open)(pane==='lib'?load():refreshK()).catch(()=>{})};
async function boot(){
 const route=location.hash.slice(1);
 if(route)history.replaceState(null,'',location.pathname);
 $('knav').firstElementChild.setAttribute('aria-pressed','true');
 if(route==='new-category')return showRules(true);
 await load();
 if(route==='inbox'||route.startsWith('edit-')){
 await openPane('inbox');
 const row=library.find(r=>r.id==='learn:'+route.slice(5));
 if(row?.stage==='trash')await openPane('trash');else if(row)editK(row)
 }
}
boot().catch(()=>{$('count').textContent='本地数据库不可用，请用普通浏览器窗口打开。'});
