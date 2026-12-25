// IndexedDB-backed store for the pure extension. Mirrors the fields the React
// UI reads from the backend's Post/AppConfig, so the UI works unchanged.
import { ALL_PRESET_SLUGS } from "./categories.js";

const DB_NAME = "redcache";
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("posts")) {
        const posts = db.createObjectStore("posts", { keyPath: "id", autoIncrement: true });
        posts.createIndex("note_id", "note_id", { unique: true });
        posts.createIndex("review_status", "review_status", { unique: false });
        posts.createIndex("category", "category", { unique: false });
      }
      if (!db.objectStoreNames.contains("config")) {
        db.createObjectStore("config", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("windows")) {
        db.createObjectStore("windows", { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db, store, mode) {
  return db.transaction(store, mode).objectStore(store);
}

function reqToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function allPosts() {
  const db = await openDb();
  return reqToPromise(tx(db, "posts", "readonly").getAll());
}

export async function getPost(id) {
  const db = await openDb();
  return reqToPromise(tx(db, "posts", "readonly").get(Number(id)));
}

export async function getPostByNoteId(noteId) {
  const db = await openDb();
  const idx = tx(db, "posts", "readonly").index("note_id");
  return reqToPromise(idx.get(noteId));
}

export async function putPost(post) {
  const db = await openDb();
  return reqToPromise(tx(db, "posts", "readwrite").put(post));
}

export async function putPosts(posts) {
  const db = await openDb();
  const store = tx(db, "posts", "readwrite");
  await Promise.all(posts.map((p) => reqToPromise(store.put(p))));
}

export async function updatePost(id, patch) {
  const post = await getPost(id);
  if (!post) return null;
  const updated = { ...post, ...patch, updated_at: new Date().toISOString() };
  await putPost(updated);
  return updated;
}

const DEFAULT_CONFIG = {
  id: 1,
  site_mode: "rednote",
  favorites_url: null,
  selected_category_slugs: ALL_PRESET_SLUGS,
  custom_categories: [],
  onboarding_completed: false,
  locale: "zh",
};

export async function getConfig() {
  const db = await openDb();
  const existing = await reqToPromise(tx(db, "config", "readonly").get(1));
  if (existing) return existing;
  await reqToPromise(tx(db, "config", "readwrite").put(DEFAULT_CONFIG));
  return { ...DEFAULT_CONFIG };
}

export async function patchConfig(patch) {
  const current = await getConfig();
  const next = { ...current, ...patch, id: 1 };
  const db = await openDb();
  await reqToPromise(tx(db, "config", "readwrite").put(next));
  return next;
}

export async function latestWindow() {
  const db = await openDb();
  const all = await reqToPromise(tx(db, "windows", "readonly").getAll());
  return all.sort((a, b) => new Date(b.ended_at) - new Date(a.ended_at))[0] || null;
}

export async function addWindow(win) {
  const db = await openDb();
  return reqToPromise(tx(db, "windows", "readwrite").add(win));
}
export async function changePosts(ids,change){
 const conn=await openDb();
 return new Promise((resolve,reject)=>{
 const t=conn.transaction('posts','readwrite'),store=t.objectStore('posts');
 let n=0;
 t.oncomplete=()=>{conn.close();resolve(n)};
 t.onabort=()=>{conn.close();reject(t.error||Error('操作已取消'))};
 for(const id of new Set(ids)){
 const req=store.get(id);
 req.onsuccess=()=>{
 const p=req.result;if(!p)return;
 const patch=change(p);if(!patch)return;
 if(patch==='purge')store.delete(id);
 else store.put({...p,...patch,updated_at:new Date().toISOString()});
 n++
 }
 }
 })
}
// Combine legacy fields only in memory until the user saves this note.
function unifiedNote({draft,idea,practice,multi,...row}){
 return {...row,raw:[row.raw,draft,idea,practice].filter(Boolean).join('\n\n')}
}
export async function knowledgeRows(){
 const conn=await openDb();
 try{return (await reqToPromise(tx(conn,'config','readonly').getAll())).filter(r=>r.type==='knowledge').map(unifiedNote)}finally{conn.close()}
}
export async function writeKnowledge(rows,addOnly=false){
 const conn=await openDb();
 return new Promise((resolve,reject)=>{
 const t=conn.transaction('config','readwrite'),store=t.objectStore('config');
 let conflict=false,n=0;
 t.oncomplete=()=>{conn.close();resolve(n)};
 t.onabort=()=>{conn.close();reject(Error(conflict?'另一页面已更新此笔记。请先复制你的编辑内容，关闭后重新打开。':'本地保存失败，请检查浏览器空间。'))};
 for(const row of rows){
 const req=store.get(row.id);
 req.onsuccess=()=>{
 const old=req.result;
 if(old&&addOnly)return;
 if(!String(row.id).startsWith('learn:')||(old?.rev||0)!==(row.rev||0)){conflict=true;t.abort();return}
 store.put({...row,type:'knowledge',rev:(row.rev||0)+1,updated:Date.now()});n++
 }
 }
 })
}

export async function tidyPosts(plan){
 const conn=await openDb();
 return new Promise((resolve,reject)=>{
 const t=conn.transaction('posts','readwrite'),store=t.objectStore('posts'),req=store.getAll();
 let count=0;
 t.oncomplete=()=>{conn.close();resolve(count)};
 t.onabort=()=>{conn.close();reject(Error('去重未完成，请刷新重试。'))};
 req.onsuccess=()=>{
 const changes=plan(req.result);
 for(const row of changes)store.put(row);
 count=changes.filter(r=>r.deleted_at).length
 }
 })
}
