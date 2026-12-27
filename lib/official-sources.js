"use strict";
const HB=require("./shared.js");
const Rights=require("./rights.js");
const XML=require("./feed-xml.js");
const {createHash}=require("node:crypto");
// News mode only: a 72-hour publication/update window; no automatic retroactive mode.
const MAX_AGE=72*3600e3,MAX_DOC=2*1024*1024;
const DEFINITIONS=[
 {id:"official-eurostat-atom",name:"Eurostat",cat:"Gündem",origin:"https://ec.europa.eu",
  url:"https://ec.europa.eu/eurostat/en/search?_estatsearchportlet_WAR_estatsearchportlet_collection=CAT_EURNEW&p_p_id=estatsearchportlet_WAR_estatsearchportlet&p_p_lifecycle=2&p_p_mode=view&p_p_resource_id=atom&p_p_state=maximized",
  scope:"eurostat-news-and-indicators",lineage:"eurostat",termsUrl:"https://ec.europa.eu/eurostat/help/copyright-notice",
  useNote:"Eurostat kamuya açık duyurusundan özgün Türkçe olgusal özet; Eurostat bu özeti hazırlamadı ve bundan sorumlu değildir. Özgün duyuru esas alınır.",
  conditions:"AB'ye ait içerikte atıf, değişiklik açıklaması; üçüncü taraf ve belirli ülke/ticaret verisi istisnaları, logo/fotoğraf hariç. Belge koşulları ayrıca incelenir."},
 {id:"official-ecb-stat",name:"Avrupa Merkez Bankası (ECB)",cat:"Ekonomi",origin:"https://www.ecb.europa.eu",
  url:"https://www.ecb.europa.eu/rss/statpress.html",scope:"ecb-statistical-press-releases",lineage:"ecb",
  termsUrl:"https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html",
  useNote:"ECB'nin kamuya açık istatistik duyurusundan özgün Türkçe olgusal özet; özgün kaynak ücretsizdir. Yatırım tavsiyesi değildir.",
  conditions:"Doğru aktarım ve ECB atfı; değişiklikler açıklanmalı; imzalı yazar çalışmaları ve logo/medya hariç; ücretli belgelerde ücretsiz kaynak bilgisi ayrıca gerekir."},
 {id:"official-ecb-press",name:"Avrupa Merkez Bankası (ECB)",cat:"Ekonomi",origin:"https://www.ecb.europa.eu",
  url:"https://www.ecb.europa.eu/rss/press.html",scope:"ecb-press-releases",lineage:"ecb",
  termsUrl:"https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html",
  useNote:"ECB'nin kamuya açık basın duyurusundan özgün Türkçe olgusal özet; özgün kaynak ücretsizdir. Yatırım tavsiyesi değildir.",
  conditions:"Yalnız basın duyurusu; röportaj, konuşma, imzalı yazar çalışması, logo/medya hariç; doğru aktarım ve ECB atfı."},
 {id:"official-govuk-turkiye",name:"Birleşik Krallık hükûmeti (GOV.UK)",cat:"Dünya",origin:"https://www.gov.uk",
  url:"https://www.gov.uk/search/news-and-communications.atom?world_locations%5B%5D=turkey",scope:"govuk-turkiye-news",lineage:"uk-government",
  termsUrl:"https://www.gov.uk/help/reuse-govuk-content",licenseUrl:"https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
  useNote:"Birleşik Krallık hükümetinin kamuya açık duyurusundan özgün Türkçe olgusal özet; GOV.UK kaynak ve Open Government Licence v3.0 bilgisi, varsa belge istisnası ayrıca kontrol edilir.",
  conditions:"OGL kaynak/atıf; aksi belirtilen üçüncü taraf içerikleri, kişisel veri, logo/arma ve onay izlenimi hariç. Yalnız Türkiye ile ilgili government/news duyurusu."}
].map(d=>Object.freeze(d));
const byId=id=>DEFINITIONS.find(d=>d.id===id);
function feeds(){return DEFINITIONS.map(d=>({id:d.id,name:d.name,cat:d.cat,url:d.url,officialSourceId:d.id}));}
function releaseCode(code){return /^ddn-\d{8}-\d{1,3}$/.test(code)||/^\d{1,2}-\d{8}-[a-z]{2}$/.test(code);}
function scopedUrl(id,value){
 const d=byId(id);if(!d)return "";
 try{
  const u=new URL(value);if(u.origin!==d.origin||u.username||u.password||u.hash)return "";
  if(id==="official-eurostat-atom"){
   if(u.pathname==="/eurostat/product"){
    const keys=[...u.searchParams.keys()],code=u.searchParams.get("code");
    if(keys.length!==1||keys[0]!=="code"||!releaseCode(code||""))return "";
    return d.origin+"/eurostat/product?code="+encodeURIComponent(code);
   }
   if(u.search)return "";
   const m=u.pathname.match(/^\/eurostat\/(?:en\/)?web\/products-(eurostat-news|euro-indicators)\/w\/([A-Za-z0-9-]+)$/);
   if(!m||!releaseCode(m[2])||(m[1]==="eurostat-news")!==m[2].startsWith("ddn-"))return "";
   return u.href;
  }
  if(u.search)return "";
  // Some ECB RSS items contain a same-host extra slash; normalize without permitting another host.
  const p=u.pathname.replace(/^\/+/,"/");
  if(id==="official-ecb-stat"&&!/^\/press\/stats\/[a-z0-9-]+\/(?:20\d{2}\/)?html\/ecb\.[a-z0-9._~-]+\.en\.html$/i.test(p))return "";
  if(id==="official-ecb-press"&&!/^\/press\/pr\/date\/20\d{2}\/html\/ecb\.[a-z0-9._~-]+\.en\.html$/i.test(p))return "";
  if(id==="official-govuk-turkiye"&&!/^\/government\/news\/[a-z0-9-]+$/.test(p))return "";
  return d.origin+p;
 }catch{return "";}
}
function releaseIdentity(id,url){
 const clean=scopedUrl(id,url);if(!clean)return "";
 const u=new URL(clean);
 if(id==="official-eurostat-atom")return u.pathname==="/eurostat/product"?u.searchParams.get("code"):u.pathname.split("/").pop();
 return u.pathname;
}
function sameRelease(id,x,y){const a=releaseIdentity(id,x),b=releaseIdentity(id,y);return !!a&&a===b;}
function candidateFeed(f){const d=byId(f?.officialSourceId);return !!d&&f.id===d.id&&f.url===d.url&&f.name===d.name;}
function candidateItem(item){return !!byId(item?.officialSourceId)&&item.feedId===item.officialSourceId&&!!scopedUrl(item.officialSourceId,item.link)&&!!item.sourceDate;}
const FOREIGN=/\b(?:United States|U\.S\.A?\.|USA|Japan|China|United Kingdom|Great Britain|Russia|Russian Federation|India|Brazil|Canada|Mexico|Australia|South Korea|Saudi Arabia|South Africa|Argentina|Indonesia|Liechtenstein|Switzerland)\b/i;
const THIRD_PARTY=/\b(?:guest (?:article|post|author)|opinion piece|interview with|speech by|external author|originally published (?:by|in)|syndicated (?:from|article)|joint statement|APOD|copyright (?:belongs to|held by)|(?:source|credit|byline)\s*[:–-]\s*(?:Reuters|AFP|Associated Press|AP|Anadolu Agency|Anadolu Ajansı|AA)\b)/i;
const RESTRICTED=/\b(?:all rights reserved|permission required|not for commercial use|non-commercial reuse only|third-party material|third party copyright)\b/i;
function blocked(d,title,text){
 const phrase=Rights.cleanText(title)+" "+Rights.cleanText(text);
 if(THIRD_PARTY.test(phrase)||RESTRICTED.test(phrase)||Rights.sourceTextBlocked(phrase))return true;
 if(d.lineage==="eurostat"&&(FOREIGN.test(phrase)||/\b(?:co-publication|commodity classifications|trade data originating from Austria)\b/i.test(phrase)))return true;
 if(d.lineage==="ecb"&&/\b(?:working paper|occasional paper|research bulletin|interview|speech|guest post)\b/i.test(title))return true;
 return false;
}
function publicationMs(value){
  const ms=Date.parse(value);if(!Number.isFinite(ms))return NaN;
  const m=String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(m&&new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).toISOString().slice(0,10)!==m[0])return NaN;
  return ms;
}
function parseOfficialFeed(xml,feed,now=Date.now()){
 if(!candidateFeed(feed))return [];
 const d=byId(feed.officialSourceId),out=[],seen=new Set();
 for(const e of XML.entries(xml,20)){
  const title=Rights.cleanText(XML.tagText(e.block,"title"));
  const desc=Rights.cleanText(XML.description(e.block)).slice(0,500);
  const date=XML.date(e.block),ms=publicationMs(date.value);
  const link=XML.links(e.block,e.format,d.url).map(x=>scopedUrl(d.id,x)).find(Boolean);
  if(!title||!link||!Number.isFinite(ms)||ms>now+5*60e3||now-ms>MAX_AGE||seen.has(releaseIdentity(d.id,link))||blocked(d,title,desc))continue;
  // Government feed accepts only official news stories with a Turkey nexus, not speeches/publications.
  // The article body itself must independently include the Turkey nexus before draft generation.
  seen.add(releaseIdentity(d.id,link));
  out.push({title,link,source:d.name,category:d.cat,feedId:d.id,officialSourceId:d.id,pubDate:date.value,
    sourceDate:new Date(ms).toISOString(),sourceDateKind:date.kind,ts:ms,desc,rssImage:""});
 }
 return out;
}
async function boundedText(response,max=MAX_DOC){
 if(Number(response.headers?.get?.("content-length"))>max){await response.body?.cancel?.().catch(()=>{});throw Error("official source response too large");}
 const reader=response.body?.getReader?.();if(!reader)throw Error("official source body missing");
 let size=0;const chunks=[];
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error("official source response too large");chunks.push(Buffer.from(value));}
  return Buffer.concat(chunks).toString("utf8");
 }finally{await reader.cancel().catch(()=>{});}
}
function officeHtmlText(html,extract){
 // No whole-page fallback for a privileged single primary source. Require structured article body or actual article/main area.
 for(const m of String(html||"").matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
  try{
   const j=JSON.parse(m[1]);const nodes=(Array.isArray(j)?j:[j]).flatMap(v=>v&&Array.isArray(v["@graph"])?v["@graph"]:[v]);
   const hit=nodes.find(v=>typeof v?.articleBody==="string"&&Rights.cleanText(v.articleBody).length>120);
   if(hit)return Rights.cleanText(hit.articleBody).slice(0,3500);
  }catch{}
 }
 const article=String(html||"").match(/<article(?=\s|>)[\s\S]*?<\/article>/i)?.[0];
 const main=String(html||"").match(/<main(?=\s|>)[\s\S]*?<\/main>/i)?.[0];
 const chosen=article&&Rights.cleanText(article).length>120?article:main;
 return chosen?extract(chosen).slice(0,3500):"";
}
function institutionalAuthor(d,name,type=""){
 if(String(type).toLowerCase()==="person")return false;
 const n=HB.norm(Rights.cleanText(name));
 if(!n)return type==="Organization";
 if(d.lineage==="eurostat")return ["eurostat","european commission"].includes(n);
 if(d.lineage==="ecb")return ["ecb","european central bank"].includes(n);
 return /^(?:gov uk|uk government|government digital service|foreign commonwealth (?:and )?development office|department for [a-z ]+|cabinet office|prime ministers office|british embassy (?:ankara|istanbul))$/.test(n.replace(/[^a-z0-9 ]/g," ").replace(/ +/g," ").trim());
}
function namedAuthorBlocked(d,html){
 const head=String(html||"").match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||"";
 for(const tag of head.matchAll(/<meta\b[^>]*>/gi)){
  const a=XML.attrs(tag[0]);
  if((a.name||"").toLowerCase()==="author"&&a.content&&!institutionalAuthor(d,a.content))return true;
 }
 for(const m of String(html||"").matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
  try{
   const j=JSON.parse(m[1]),nodes=(Array.isArray(j)?j:[j]).flatMap(v=>Array.isArray(v?.["@graph"])?v["@graph"]:[v]);
   for(const node of nodes){
    if(!node?.author)continue;
    for(const a of (Array.isArray(node.author)?node.author:[node.author]))
     if(!institutionalAuthor(d,typeof a==="string"?a:a?.name,a?.["@type"]||""))return true;
   }
  }catch{}
 }
 return false;
}
function pagePublicationMs(html){
 const head=String(html||"").match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||"";
 const dates=[];
 for(const tag of head.matchAll(/<meta\b[^>]*>/gi)){
  const a=XML.attrs(tag[0]);
  if(["article:published_time","govuk:first-published-at","publishing:published_at","datepublished"].includes((a.name||a.property||a.itemprop||"").toLowerCase()))dates.push(a.content);
 }
 for(const m of String(html||"").matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){
  try{const j=JSON.parse(m[1]);for(const node of (Array.isArray(j)?j:[j]).flatMap(v=>Array.isArray(v?.["@graph"])?v["@graph"]:[v]))if(node?.datePublished)dates.push(node.datePublished);}catch{}
 }
 const times=dates.map(publicationMs).filter(Number.isFinite);
 return times.length?Math.min(...times):NaN;
}
function verifyArticle(item,url,html,extract,now=Date.now()){
 if(!candidateItem(item)||!sameRelease(item.officialSourceId,item.link,url))return null;
 const d=byId(item.officialSourceId),dateMs=Date.parse(item.sourceDate);
 if(!Number.isFinite(dateMs)||dateMs>now+5*60e3||now-dateMs>MAX_AGE)return null;
 // Updating an old release does not turn it into new news. An update-only feed item must
 // carry a recent original publication date on the canonical article; conflicting older dates fail closed.
 const first=pagePublicationMs(html);
 if((item.sourceDateKind==="updated"&&!Number.isFinite(first))||(Number.isFinite(first)&&(now-first>MAX_AGE||first>now+5*60e3)))return null;
 const text=officeHtmlText(html,extract);
 if(text.length<=120||blocked(d,item.title,item.desc+" "+text))return null;
 if(d.lineage==="uk-government"&&!/\b(?:turkey|turkiye|turkish|ankara|istanbul)\b/i.test(HB.norm(item.title+" "+text)))return null;
 // Named individual article author metadata is not evidence of an institutional first-party release.
 if(namedAuthorBlocked(d,html))return null;
 const articleUrl=scopedUrl(d.id,url);
 // Bind an editor-approved exact release to the actual bounded text context used by the bot, not a whole feed.
 const releaseEvidenceSha256=createHash("sha256").update(JSON.stringify([d.id,articleUrl,item.sourceDate,item.sourceDateKind,Rights.cleanText(item.title),Rights.cleanText(item.desc||""),text])).digest("hex");
 return {text,verified:true,sourcePhotoCandidate:"",official:{id:d.id,scope:d.scope,lineage:d.lineage,feedUrl:d.url,termsUrl:d.termsUrl,licenseUrl:d.licenseUrl||"",useNote:d.useNote,sourceDate:item.sourceDate,sourceDateKind:item.sourceDateKind,accessDate:new Date(now).toISOString().slice(0,10),articleUrl,releaseEvidenceSha256}};
}
async function fetchArticle(item,request,extract){
 if(!candidateItem(item))return null;
 const id=item.officialSourceId,start=scopedUrl(id,item.link);let url=start;
 // Follow only same-origin same-release Location manually; never fetch an unapproved redirect.
 for(let i=0;i<3;i++){
  const r=await request(url,{redirect:"manual",headers:{Accept:"text/html, application/xhtml+xml"}},12000);
  if([301,302,303,307,308].includes(r.status)){
   let next="";
   try{next=new URL(r.headers?.get?.("location")||"",url).href;}catch{}
   if(!next||!sameRelease(id,start,next)||!scopedUrl(id,next)||i>=2){await r.body?.cancel?.().catch(()=>{});return null;}
   await r.body?.cancel?.().catch(()=>{});url=scopedUrl(id,next);continue;
  }
  if(!r.ok||r.url&&!sameRelease(id,start,r.url)){await r.body?.cancel?.().catch(()=>{});return null;}
  const html=await boundedText(r);
  return verifyArticle(item,r.url||url,html,extract);
 }
 return null;
}
function numericTokens(value){
 const body=Rights.cleanText(value).replace(/[\u00a0\u202f]/g," ");
 const matches=body.match(/\d+(?:[.,]\d+)*(?: \d{3}(?!\d))*/g)||[];
 // Only common 1-2 digit decimal comma/dot equivalence. Thousands separators aren't silently inferred.
 return matches.map(x=>/^\d+[.,]\d{1,2}$/.test(x)?x.replace(",","."):x);
}
function unmatchedNumericTokens(data,sources){
 if(!sources.some(s=>s.official))return [];
 const known=new Set(sources.flatMap(s=>numericTokens([s.title,s.text,s.official?.sourceDate||""].join(" "))));
 const produced=numericTokens([data.title,data.metaDescription,data.htmlBody].join(" "));
 return [...new Set(produced.filter(n=>!known.has(n)))];
}
module.exports={unmatchedNumericTokens,DEFINITIONS,feeds,candidateFeed,candidateItem,parseOfficialFeed,scopedUrl,releaseIdentity,sameRelease,verifyArticle,fetchArticle,boundedText};
