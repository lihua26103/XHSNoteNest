export function postKey(id){
 return /^[a-f0-9]{24}$/i.test(id)?id.toLowerCase():id
}
export function noteLink(raw,expected){
 try{
 const u=new URL(raw);
 if(u.origin!=='https://www.xiaohongshu.com'||u.username||u.password)return null;
 const m=u.pathname.match(/^\/(?:explore|discovery\/item|search_result|user\/profile\/[^/]+)\/([a-z0-9_-]{8,64})\/?$/i);
 if(!m||(expected&&postKey(expected)!==postKey(m[1])))return null;
 const source=u.origin+'/explore/'+postKey(m[1]);
 const target=new URL(u.pathname,u.origin);
 const params=u.search.slice(1).split('&').filter(s=>/^(xsec_token|xsec_source)=.+/.test(s));
 if(u.searchParams.get('xsec_token')) target.search=params.join('&');
 return {href:source,open_url:target.href,hasParams:!!target.searchParams.get('xsec_token')};
 }catch{return null}
}

export function appendExcerpt(raw,text){
 const normal=s=>s.replace(/\s+/g,' ').trim();
 if(!normal(text)||normal(raw).includes(normal(text)))return raw;
 const fresh=text.split(/\n\s*\n/).filter(p=>normal(p)&&!normal(raw).includes(normal(p)));
 return [raw,...fresh].filter(Boolean).join('\n\n')
}
export function recordKey(p){
 const ids=[p.source_url,p.open_url].map(x=>noteLink(x)?.href.split('/').pop()).filter(Boolean);
 if(p.note_id&&!/^url_[a-f0-9]{8}$/i.test(p.note_id))ids.push(postKey(p.note_id));
 return ids.length&&new Set(ids).size===1?ids[0]:null
}
