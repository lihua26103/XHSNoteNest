import {allPosts,knowledgeRows,writeKnowledge} from './src/lib/db.js';
import {readCards} from './scan.js';
import {saveRows,repairRows,refreshCovers,coverUrl} from './store.js';
import {appendExcerpt,recordKey,noteLink} from './links.js';
const $=s=>document.getElementById(s);
let rows=[];
const maintenance=document.createElement('button');maintenance.className='light';maintenance.hidden=true;
$('scan').after(maintenance);
let knownRows=[],newRows=[];
function preview(existing){
 rows=existing?knownRows.slice(-20):newRows;
 $('list').replaceChildren();
 rows.forEach(r=>{const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=true;l.append(c,r.title);$('list').append(l)});
 $('msg').textContent=existing?'仅更新已有记录，选择正确的点赞或收藏来源后可合并来源。':'可新增 '+rows.length+' 篇，已跳过 '+knownRows.length+' 篇已有原帖。';
 maintenance.hidden=!knownRows.length;
 maintenance.textContent=existing?'返回新增列表':'查看已有并更新';
 maintenance.onclick=()=>preview(!existing);
 covers.hidden=repair.hidden=!existing;
 $('save').hidden=!rows.length;
 $('save').textContent=existing?'合并来源并更新':'确认存到本机'
}
const repair=document.createElement('button');repair.textContent='只更新已有链接';repair.hidden=true;$('save').after(repair);
const covers=document.createElement('button');covers.textContent='仅补已有封面';covers.hidden=true;repair.after(covers);
covers.onclick=async()=>{
 const selected=rows.filter((r,i)=>$('list').children[i].firstChild.checked);
 if(!selected.length)return;
 covers.disabled=true;
 try{const n=await refreshCovers(selected);$('kind').onchange();$('msg').textContent='已更新 '+n+' 篇封面，没有新增笔记。请刷新资料库。'}catch{$('msg').textContent='补图失败，请重试。'}finally{covers.disabled=false}
};
repair.onclick=async()=>{
 const selected=rows.filter((r,i)=>$('list').children[i].firstChild.checked);
 if(!selected.length)return;
 repair.disabled=$('save').disabled=true;
 try{const n=await repairRows(selected);$('kind').onchange();$('msg').textContent=n?'已更新 '+n+' 篇原帖链接，未新增笔记。请刷新资料库。':'未匹配到带参数的已保存笔记。请检查原列表或手动粘贴原帖长链接。'}
 catch{$('msg').textContent='更新失败，请重试。'}finally{repair.disabled=$('save').disabled=false}
};
$('show').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html')});
const createCategory=document.createElement('button');
createCategory.textContent='＋ 新增分类';
createCategory.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html')+'#new-category'});
$('show').after(createCategory);
$('kind').onchange=()=>{$('report').textContent='';maintenance.hidden=true;$('list').replaceChildren();covers.hidden=repair.hidden=$('save').hidden=true;$('msg').textContent=''};
$('scan').onclick=scanList;
$('save').onclick=async()=>{
 const selected=rows.filter((r,i)=>$('list').children[i].firstChild.checked);
 if(!selected.length)return;
 $('save').disabled=true;
 try{const result=await saveRows(selected,$('kind').value);$('kind').onchange();$('msg').textContent='已处理。';if(options.report)$('report').textContent=result}catch{$('msg').textContent='保存失败，请检查浏览器本地存储。'}finally{$('save').disabled=false}
};
const station=document.createElement('button');station.textContent='知识中转站';station.className='light';
station.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html')+'#inbox'});
const extract=document.createElement('button');extract.textContent='摘录当前原帖';
const area=document.createElement('textarea');area.hidden=true;area.rows=6;
const keep=document.createElement('button');keep.hidden=true;keep.textContent='确认存入中转站';
$('show').after(station,extract,area,keep);
let selectedNote;
extract.onclick=async()=>{
 area.hidden=keep.hidden=true;
 try{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 const link=noteLink(tab.url);if(!link)throw Error();
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
 const body=document.querySelector('#detail-desc,.note-content .desc,.note-detail-mask .desc');
 return {url:location.href,title:document.querySelector('#detail-title,.note-content .title')?.innerText||document.title,text:window.getSelection()?.toString()?.trim()||body?.innerText||''}
 }});
 if(noteLink(result.url)?.href!==link.href)throw Error();
 selectedNote={note:link.href.split('/').pop(),title:result.title||'原帖摘录'};
 area.value=result.text;area.hidden=keep.hidden=false;area.placeholder='没有读到文字，请粘贴原文。';
 $('msg').textContent='请核对可见正文。若已收录，将追加摘录，不覆盖已有内容。';
 }catch{$('msg').textContent='请先打开小红书原帖详情，或在知识中转站手动粘贴文字。'}
};
keep.onclick=async()=>{
 if(!area.value.trim()){area.focus();return}
 keep.disabled=true;
 try{
 const id='learn:'+selectedNote.note;
 const old=(await knowledgeRows()).find(x=>x.id===id);
 if(old?.stage==='trash')throw Error('这篇笔记在回收站，请到「我的笔记」恢复后再添加摘录。');
 const item=old||{id,title:selectedNote.title,stage:'inbox',refs:[selectedNote]};
 const text=area.value.trim();
 const next=appendExcerpt(item.raw||'',text);
 if(next===item.raw){$('msg').textContent='这段文字已摘录，已跳过重复内容。';return}
 item.raw=next;
 await writeKnowledge([item]);area.hidden=keep.hidden=true;
 $('msg').textContent='摘录已保存。';chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html')+'#edit-'+selectedNote.note})
 }catch(e){$('msg').textContent=e.message}finally{keep.disabled=false}
};

import {pageTool,inspectHeart} from './page-tool.js';
import {getConfig,patchConfig} from './src/lib/db.js';
const labels={favorites:'读取收藏',classify:'自动分类',report:'生成本地报告',unlike:'自动取消点赞',pages:'自动连续翻页'};
const defaults={classify:true,report:true};
let options={},running=false,stop=false;
const controls={};
function showOptions(){
 $('hearts').hidden=true;const permitted=options.favorites;
 $('kind').options[1].disabled=!permitted;
 if(!permitted&&$('kind').value==='收藏')$('kind').value='点赞';
 $('switchCount').textContent=Object.values(options).filter(Boolean).length+' / '+Object.keys(labels).length+' 已开启';
 $('actions').replaceChildren();
 const btn=document.createElement('button');btn.className='light';
 btn.textContent=options.unlike?'选择帖子取消点赞':'检查点赞状态';
 btn.onclick=prepareHeart;
 $('actions').append(btn);
 $('report').hidden=!options.report;
 $('report').textContent='';
 $('scan').textContent=options.pages?'连续预览 · 最多 5 次滚动':'预览本页'
}
function lock(on){
 running=on;
 for(const el of document.querySelectorAll('button, #kind, #switches input, #hearts input'))if(el.id!=='stopScan'&&el.id!=='heartStop')el.disabled=on;
 if(!on&&!$('heartGo').hidden)$('heartGo').disabled=!$('heartItems').querySelector('input:checked');
}
async function initialize(){
 const cfg=await getConfig();
 for(const [key,label] of Object.entries(labels)){
 const line=document.createElement('label'),box=document.createElement('input');
 box.type='checkbox';box.setAttribute('role','switch');box.setAttribute('aria-label',label);
 options[key]=box.checked=(cfg.features?.[key]??defaults[key])===true;
 controls[key]=box;line.append(label,box);$('switches').append(line);
 box.onchange=async()=>{
 const old=options[key];options[key]=box.checked;
 lock(true);
 try{
 await patchConfig({features:{...options}});
 $('kind').onchange();showOptions();$('msg').textContent=label+(box.checked?'已开启':'已关闭')+' · 已保存到本机';
 }catch{options[key]=box.checked=old;$('msg').textContent='设置保存失败，请重试。'}
 finally{lock(false)}
 }
 }
 showOptions();lock(false)
}
async function page(tab,mode,name=''){
 const [res]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:pageTool,args:[mode,tab.url,name]});
 return res.result
}
async function scanList(){
 if(running)return;
 $('kind').onchange();lock(true);stop=false;
 const kind=$('kind').value;
 try{
 if(kind==='收藏'&&(!options.favorites||(await getConfig()).features?.favorites!==true))throw Error('读取收藏已关闭。');
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab.url?.startsWith('https://www.xiaohongshu.com/user/profile/'))throw Error('请在小红书个人主页打开对应列表。');
 
 const known=new Set((await allPosts()).map(recordKey).filter(Boolean)),cards=new Map();
 let stale=0;
 $('stopScan').hidden=!options.pages;
 for(let i=0;i<=(options.pages?5:0);i++){
 if(stop)break;
 const result=await page(tab,i?'next':'source',kind);
 if(result.kind!==kind)throw Error('无法确认当前为「'+kind+'」列表。请先切到对应标签，关闭原帖详情。');
 if(i)await new Promise(r=>setTimeout(r,1500));
 if(stop)break;
 const prev=cards.size;
 const [res]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:readCards,args:[true,tab.url,kind]});
 if(!res.result)throw Error('页面或来源已变化，已停止。');
 for(const row of res.result)cards.set(row.href.split('/').pop(),row);
 stale=cards.size===prev?stale+1:0;
 $('msg').textContent='已检查 '+cards.size+' 篇 · 滚动 '+i+' 次';
 if(stale>=2||[...cards.keys()].filter(id=>!known.has(id)).length>=20)break
 }
 const seen=r=>known.has(r.href.split('/').pop());
 newRows=[...cards.values()].filter(r=>!seen(r)).slice(-20);
 knownRows=[...cards.values()].filter(seen);
 preview(false);
 if(!cards.size)$('msg').textContent=stop?'已停止。':'未找到笔记，请等列表加载后重试。';
 else if(options.report)$('report').textContent='本次预览 · '+kind+' '+cards.size+' 篇，已入库 '+knownRows.length+' 篇，待选 '+newRows.length+' 篇。';
 }catch(e){$('msg').textContent=e.message}finally{$('stopScan').hidden=true;lock(false)}
}
$('stopScan').onclick=()=>{stop=true};
lock(true);initialize().catch(()=>{$('msg').textContent='无法加载设置，请重新打开扩展。'});

let heartStop=false;
async function heartCheck(tab,id,execute=false){
 const [res]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:inspectHeart,args:[tab.url,id,execute]});
 if(!res?.result)throw Error('页面无响应，请重新打开扩展。');
 return res.result
}
function bindHeartSelection(choices){
 const all=$('heartAll');
 function update(){
 const n=choices.filter(x=>x.box.checked).length;
 all.checked=n===choices.length;
 all.indeterminate=n>0&&!all.checked;
 $('heartCount').textContent='已选 '+n+' / '+choices.length+' 篇';
 $('heartGo').disabled=running||!n
 }
 all.onchange=()=>{
 for(const {box} of choices)box.checked=all.checked;
 update()
 };
 for(const {box} of choices)box.onchange=update;
 $('heartSelection').hidden=false;
 update()
}
async function prepareHeart(){
 if(running)return;
 lock(true);
 const panel=$('hearts'),out=$('heartStatus');
 panel.hidden=false;$('features').open=false;
 $('heartItems').replaceChildren();$('heartGo').hidden=$('heartSelection').hidden=true;
 out.textContent='正在核对当前页面，尚未操作。';
 try{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 const link=noteLink(tab.url);
 const items=[];
 if(link)items.push({title:tab.title,id:link.href.split('/').pop()});
 else{
 if(!/^https:\/\/www\.xiaohongshu\.com\/user\/profile\/[^/?#]+\/?([?#]|$)/.test(tab.url))throw Error('请在小红书原帖或个人主页「赞过」列表中打开扩展。');
 const [result]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:readCards,args:[true,tab.url,'点赞']});
 if(!result.result?.length)throw Error('请切到个人主页「赞过」标签，等卡片加载后再试。');
 const saved=new Set((await allPosts()).filter(p=>!p.deleted_at).map(recordKey));
 for(const row of result.result.slice(-20)){
 const id=row.href.split('/').pop();
 items.push({id,title:row.title,saved:saved.has(id)})
 }
 }
 const choices=[];
 let reason='';
 for(const item of items){
 const check=await heartCheck(tab,item.id);
 if(!check.ok){reason=check.msg;continue}
 const label=document.createElement('label'),box=document.createElement('input');
 box.type='checkbox';box.checked=!!link;box.disabled=true;
 label.append(box,(item.saved?'已入库 · ':'')+item.title);
 $('heartItems').append(label);
 choices.push({...item,box})
 }
 if(!choices.length)throw Error(reason||'没有可取消的点赞。');
 out.textContent='已核实 '+choices.length+' 篇已点赞。'+(link?'':'请勾选需要取消的帖子。')+(options.unlike?'':'执行前需开启「自动取消点赞」。');
 bindHeartSelection(choices);
 $('heartGo').hidden=!options.unlike;
 $('heartGo').onclick=async()=>{
 if(running||!options.unlike)return;
 const selected=choices.filter(x=>x.box.checked);
 if(!selected.length){out.textContent='请先勾选帖子。';return}
 if(!confirm('确认取消以下 '+selected.length+' 篇的点赞？会改变当前账号，不会删除本机资料。\n\n'+selected.map((x,i)=>(i+1)+' · '+x.title).join('\n')))return;
 heartStop=false;lock(true);$('heartSelection').hidden=true;$('heartStop').hidden=false;
 let done=0;
 try{
 for(const item of selected){
 if(heartStop)break;
 if((await getConfig()).features?.unlike!==true)throw Error('开关已关闭。');
 const [active]=await chrome.tabs.query({active:true,currentWindow:true});
 if(active.id!==tab.id||active.url!==tab.url)throw Error('页面发生变化。');
 if(heartStop)break;
 out.textContent='正在处理 '+(done+1)+' / '+selected.length+' · '+item.title;
 const result=await heartCheck(tab,item.id,true);
 if(!result.ok)throw Error(result.msg);
 item.box.checked=false;done++
 }
 out.textContent=(heartStop?'已停止。':'')+'页面确认已取消 '+done+' 篇点赞。'
 }catch(e){out.textContent='已确认 '+done+' 篇，已停止。'+e.message}
 finally{$('heartStop').hidden=$('heartGo').hidden=true;lock(false);$('heartItems').replaceChildren();$('kind').onchange()}
 }
 }catch(e){out.textContent=e.message}
 finally{lock(false)}
}
$('heartStop').onclick=()=>{heartStop=true};
$('heartClose').onclick=()=>{$('hearts').hidden=true};
