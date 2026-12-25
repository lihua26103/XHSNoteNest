// Deterministic keyword classifier. Ported from backend/app/services/classifier.py.
import { CATEGORY_PRESETS, UNCATEGORIZED_SLUG } from "./categories.js";

// [{ name, keywords }] covering every built-in preset.
export const DEFAULT_CATEGORY_DEFS = CATEGORY_PRESETS.map((p) => ({
  name: p.slug,
  keywords: p.keywords,
}));

// Classify from the title only. Ties are broken by categoryDefs order.
export function classifyTitle(title, categoryDefs) {
  const defs = categoryDefs || DEFAULT_CATEGORY_DEFS;
  const haystack = String(title || "").trim().toLowerCase();
  let best = UNCATEGORIZED_SLUG;
  let bestScore = 0;
  for (const def of defs) {
    const keywords = def.keywords || [];
    let score = 0;
    for (const kw of keywords) {
      if (kw && haystack.includes(String(kw).toLowerCase())) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = def.name;
    }
  }
  return best;
}

export function parseTerms(text){
 const terms=new Map();
 for(const part of text.split(/[,，、;；\r\n]+/)){
 const word=part.trim(),key=word.toLowerCase();
 if(word&&!terms.has(key))terms.set(key,word);
 }
 return [...terms.values()]
}
export function classificationDefs(config){
 return activeCategories(config).filter(c=>c.slug!=='Uncategorized'&&c.keywords.length).map(c=>({name:c.slug,keywords:c.keywords}))
}
export function activeCategories(config){
 const none={slug:'Uncategorized',label_zh:'未分类',keywords:[]};
 if(Array.isArray(config?.libraryRules))return [...config.libraryRules,none];
 const selected=new Set(config?.selected_category_slugs||[]);
 const items=[...(config?.custom_categories||[]).map(c=>({slug:c.name,label_zh:c.name,keywords:c.keywords||[]})),...CATEGORY_PRESETS.filter(p=>selected.has(p.slug))];
 const extras={'赛事与求职':'面试,求职','IP 与文创':'盲盒','空间设计':'建筑设计','品牌与平面':'字体,平面设计','数字交互':'游戏设计','软件教程':'剪辑,视频教程,片头,photoshop','插画与风格':'绘画,画画,二分,细化,画风',Food:'蛋包饭,空气炸锅,寿司,料理,食谱',Pets:'猫咪,小咪,狗狗',Handcraft:'手作,缝纫,娃衣,编织',Work:'毕业,上班,失业'};
 return [...items.map(c=>({slug:c.slug,label_zh:c.label_zh,keywords:parseTerms([...c.keywords,extras[c.slug]||''].join(','))})),none]
}
