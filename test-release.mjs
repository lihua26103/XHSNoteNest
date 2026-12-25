import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=p=>fs.readFileSync('extension/'+p,'utf8');
const manifest=JSON.parse(read('manifest.json'));
assert.equal(manifest.name,'XHSNoteNest');
assert.deepEqual(manifest.permissions,['activeTab','scripting']);
assert.deepEqual(manifest.action.default_icon,manifest.icons);
assert.equal(manifest.action.default_popup,'popup.html');
for(const size of [16,48,128]){
 const img=fs.readFileSync('extension/'+manifest.icons[size]);
 assert.equal(img.toString('ascii',1,4),'PNG');
 for(const pos of [16,20])assert.equal(img.readUInt32BE(pos),size);
}
for(const name of ['dashboard','popup','privacy']){
 const html=read(name+'.html');
 const ids=[...html.matchAll(/\bid=["']?([\w-]+)/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size);
 for(const m of html.matchAll(/(?:href|src)="([^"]+)"/g))assert.ok(fs.existsSync('extension/'+m[1]),m[1]);
 if(name!=='privacy')for(const [,id] of read(name+'.js').matchAll(/\$\(['"]([\w-]+)['"]\)/g))assert.ok(ids.includes(id),name+' missing '+id);
}
for(const file of fs.readdirSync('extension',{recursive:true}).filter(x=>x.endsWith('.js')))
 execFileSync(process.execPath,['--check','extension/'+file]);
assert.equal(read('LICENSE.txt'),fs.readFileSync('LICENSE','utf8'));
for(const file of ['RedCache-MIT','collection-organizing-MIT'])assert.ok(read('licenses/'+file+'.txt').includes('THE SOFTWARE IS PROVIDED'));
for(const file of ['test.mjs','test-library.mjs','测试合并.mjs'])execFileSync(process.execPath,[file],{stdio:'inherit'});
console.log('PASS: release resources, IDs, permissions, license and syntax');
