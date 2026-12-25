import assert from 'node:assert/strict';
import {readCards} from './extension/scan.js';
import {normalizeExtractedPost,dedupeExtractedPosts} from './extension/src/lib/extraction.js';
import {classifyTitle} from './extension/src/lib/classifier.js';
globalThis.location=new URL('https://www.xiaohongshu.com/user/profile/demo');
const cards=Array.from({length:24},(_,i)=>({getClientRects:()=>[1],querySelectorAll:()=>[{href:'https://www.xiaohongshu.com/user/profile/demo/'+String(i).padStart(24,'0')+'?hidden=1'}],querySelector:()=>({innerText:'作品集'})}));
globalThis.document={querySelectorAll:()=>cards};
const rows=readCards();assert.equal(rows.length,20);assert(!rows[0].href.includes('?'));
const row=normalizeExtractedPost(rows[0],{siteKey:'xiaohongshu',allowedDomains:['www.xiaohongshu.com']});assert(row);
assert.equal(dedupeExtractedPosts([row,row]).deduped.length,1);
assert.equal(classifyTitle('作品集',[{name:'求职',keywords:['作品集']}]),'求职');
globalThis.location=new URL('https://example.org/user/profile/demo');assert.equal(readCards(),null);
console.log('Passed: 20-card limit, URL cleanup, ingest normalization, dedup, classification, domain restriction');

