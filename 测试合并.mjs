import assert from 'node:assert/strict';
import {saveRows} from './extension/store.js';
import {allPosts,updatePost} from './extension/src/lib/db.js';
const mem={posts:new Map(),config:new Map()};
function request(result){const req={result:structuredClone(result)};queueMicrotask(()=>req.onsuccess());return req}
globalThis.indexedDB={open(){
const req={result:{transaction(name){
const map=mem[name];return {objectStore:()=>({
index:()=>({get:key=>request([...map.values()].find(x=>x.note_id===key))}),getAll:()=>request([...map.values()]),get:id=>request(map.get(id)),put:obj=>{let id=obj.id||map.size+1;map.set(id,structuredClone({...obj,id}));return request(id)}
})}}}};queueMicrotask(()=>req.onsuccess());return req}};
const rows=[{href:'https://www.xiaohongshu.com/explore/abcdef123456abcdef123456',title:'文创吉祥物'}];
await saveRows(rows,'点赞');
let [post]=await allPosts();
assert.equal(post.category,'IP 与文创');assert.deepEqual(post.sources,['点赞']);assert.equal(post.xhs_favorite_status,'unknown');
await updatePost(post.id,{review_status:'archive',my_notes:'测试备注'});
await saveRows(rows,'收藏');await saveRows(rows,'点赞');
let all=await allPosts();
assert.equal(all.length,1);assert.deepEqual(all[0].sources,['点赞','收藏']);assert.equal(all[0].my_notes,'测试备注');assert.equal(all[0].review_status,'archive');console.log('PASS: classification, source merge, deduplication, archive and notes preserved (mock DB)');
import {repairRows} from './extension/store.js';
import {noteLink} from './extension/links.js';
const base=rows[0].href;
const fresh={...rows[0],open_url:base+'?xsec_token=TEST%2B%3D&xsec_source=pc_user&tracking=test'};
const updated=base+'?xsec_token=TEST%2B%3D&xsec_source=pc_user';
assert.equal(noteLink(fresh.open_url).open_url,updated);
assert.equal(noteLink('https://example.org/explore/abcdefgh'),null);
assert.equal(noteLink(fresh.open_url,'otherid'),null);
assert.equal(await repairRows([fresh,{href:base+'1',open_url:base+'1?xsec_token=TEST'}]),1);
await saveRows(rows,'点赞');
let [fixed]=await allPosts();
assert.equal(fixed.open_url,updated);assert.equal(fixed.source_url,base);assert.equal(fixed.my_notes,'测试备注');assert.equal(fixed.review_status,'archive');assert.equal((await allPosts()).length,1);
await saveRows([{...fresh,open_url:base+'?xsec_token=NEW'}],'点赞');
assert.equal((await allPosts())[0].open_url,base+'?xsec_token=NEW');
console.log('PASS link refresh, origin, ID, CSV, duplicate, preservation');

