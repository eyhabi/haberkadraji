"use strict";
// Read-only metadata discovery. Never imports/updates rights registry; never requests media bytes.
const fs=require("node:fs");
const {createHash}=require("node:crypto");
const HB=require("./shared.js");
const Rights=require("./rights.js");
const PhotoPolicy=require("./source-photo-policy.js");
const MAX_QUEUE=250,MAX_CACHE=30,MAX_REQUESTS=2,MAX_RESULTS=5,MAX_BYTES=512*1024;
const TTL=24*3600e3,ERROR_TTL=2*3600e3;
const UA="HaberKadraji/1.0 (https://github.com/eyhabi/haberkadraji)";
const LICENSES={
 "CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/",
 "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/",
 "CC-BY-SA-4.0":"https://creativecommons.org/licenses/by-sa/4.0/"
};
const SUBJECTS=[
 ["amasya","Amasya city historic architecture photograph",["amasya"],["amasya"]],
 ["cappadocia","Cappadocia landscape photograph",["kapadokya","goreme"],["cappadocia","kapadokya","goreme"]],
 ["istanbul-metrobus","Istanbul Metrobus photograph",["istanbul metrobus","metrobus"],["istanbul metrobus","metrobus"]],
 ["marmaray","Marmaray Istanbul railway photograph",["marmaray"],["marmaray"]],
 ["galata-tower","Galata Tower Istanbul photograph",["galata kulesi"],["galata tower","galata kulesi"]],
 ["gobeklitepe","Gobekli Tepe archaeological site photograph",["gobeklitepe","gobekli tepe"],["gobekli tepe","gobeklitepe"]],
 ["ev-charger","Electric vehicle charging station photograph",["elektrikli arac sarj","otomobil sarj istasyonu","arac sarj istasyonu"],["charging station","ev charging","electric vehicle charging"]],
 ["electric-car","Electric car photograph",["elektrikli otomobil","elektrikli otomobiller","elektrikli otomobillerin","elektrikli arac","elektrikli araclar","elektrikli araclarin"],["electric car","electric vehicle","battery electric"]],
 ["solar-panel","Photovoltaic solar panel photograph",["gunes paneli","gunes panelleri","fotovoltaik"],["solar panel","photovoltaic"]],
 ["wind-turbine","Wind turbine photograph",["ruzgar turbini","ruzgar turbinleri","ruzgar santrali"],["wind turbine","wind farm"]],
 ["coffee-farm","Coffee plantation photograph",["kahve uretimi","kahve plantasyonu","kahve yetistiriciligi"],["coffee plantation","coffee farm","coffee plant"]],
 ["tea-farm","Tea plantation photograph",["cay uretimi","cay plantasyonu","cay bahcesi"],["tea plantation","tea garden","tea farm"]],
 ["glacier","Glacier landscape photograph",["buzul","buzullar","buzulların"],["glacier","glacial"]],
 ["telescope","Astronomical telescope observatory photograph",["astronomik teleskop","gozlemevi"],["astronomical telescope","observatory"]],
 ["tram","Tram street transport photograph",["tramvay","tramvaylar"],["tram","streetcar"]],
 ["recycling","Recycling facility photograph",["geri donusum tesisi","atik geri donusum"],["recycling facility","recycling plant"]]
].map(([id,query,newsTerms,mediaTerms])=>({id,query,newsTerms,mediaTerms}));
const BLOCK=/\b(?:saldir\w*|patlama\w*|teror\w*|cinayet\w*|intihar\w*|tecavuz\w*|istismar\w*|gozalti\w*|mahkeme\w*|tutuk\w*|savas\w*|kaza\w*|yaralan\w*|olum\w*|oldu|oldugu|deprem\w*|yangin\w*|secim\w*|bakan\w*|cumhurbaskan\w*|belediye baskan\w*|salg[in]\w*|cenaze\w*|mac\w*|transfer\w*|protesto\w*|miting\w*|portre\w*|suc\w*|skandal\w*|operasyon\w*|tore[n]\w*)\b/i;
const UNSAFE_MEDIA=/\b(?:logo|logotype|portrait|headshot|mugshot|selfie|poster|flyer|advertisement|screenshot|diagram|chart|graph|infographic|document|manuscript|painting|drawing|cartoon|illustration|flag|map|portraiture|signature|stamp|stamp album|election|protest|parade|celebrit\w*|portrait of|person|people|man|woman|child|crowd|conference|president|celebration|press conference|event photo)\b/i;
const PHOTO_CONTEXT=/\b(?:photo\w*|image of|photograph\w*|view|landscape|street|station|city|architecture|camera|own work|panorama|photography|building|site|field|farm|plantation|turbine|panel|vehicle)\b/i;
function cleanPublic(v,max=220){
 return Rights.cleanText(v).replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,"").replace(/\s+/g," ").trim().slice(0,max);
}
function phrase(text,terms) {
 const n=" "+HB.norm(text)+" ";
 return terms.some(t=>n.includes(" "+HB.norm(t)+" "));
}
function safeArticle(s){
 const url=Rights.articleUrl(s?.link);
 if(!url||new URL(url).search||!s?.verified||!Rights.hasEvidence(s))return "";
 return url;
}
function plan(title,sources){
 const normalized=HB.norm(title);
 if(!normalized||BLOCK.test(normalized))return null;
 const eligible=sources.filter(s=>safeArticle(s)&&!BLOCK.test(HB.norm(s.title)));
 const matched=SUBJECTS.filter(spec=>phrase(normalized,spec.newsTerms)&&eligible.some(s=>phrase(s.title,spec.newsTerms)||phrase(s.text,spec.newsTerms)));
 if(!matched.length)return null;
 // More than one plausible subject is ambiguous; two related matches (EV/charger) choose the narrower equipment subject.
 const narrow=matched.length===2&&matched.some(s=>s.id==="ev-charger")&&matched.some(s=>s.id==="electric-car")?matched.find(s=>s.id==="ev-charger"):matched.length===1?matched[0]:null;
 if(!narrow)return null;
 const source=eligible.find(s=>phrase(s.title,narrow.newsTerms))||eligible.find(s=>phrase(s.text,narrow.newsTerms));
 return source?{id:narrow.id,query:narrow.query,mediaTerms:narrow.mediaTerms,sourceUrl:safeArticle(source),sourceName:cleanPublic(source.source),articleTitle:cleanPublic(source.title)}:null;
}
function meta(ext,key,max=500){return cleanPublic(ext?.[key]?.value,max);}
function canonicalLicense(ext){
 const short=meta(ext,"LicenseShortName",80).toLowerCase().replace(/\s+/g," ").trim();
 const v=String(ext?.LicenseUrl?.value||"").trim().replace(/^http:\/\//,"https://").replace(/\/?$/,"/");
 const id=short==="cc0"||short==="cc0 1.0"?"CC0-1.0":short==="cc by 4.0"?"CC-BY-4.0":short==="cc by-sa 4.0"?"CC-BY-SA-4.0":"";
 return id&&LICENSES[id]===v?{license:id,licenseUrl:v}:null;
}
function exactCommonsPage(pageTitle,filePageUrl){
 try{
  const p=new URL(filePageUrl);
  if(p.protocol!=="https:"||p.hostname!=="commons.wikimedia.org"||p.username||p.password||p.port||p.search||p.hash||!p.pathname.startsWith("/wiki/File:"))return "";
  const actual=decodeURIComponent(p.pathname.slice("/wiki/".length)).replace(/_/g," ");
  if(actual!==String(pageTitle||"").replace(/_/g," "))return "";
  return p.href;
 }catch{return "";}
}
function isoDate(value){
 // Only capture date if metadata contains an actual DateTimeOriginal date, not upload date.
 const m=String(value||"").trim().match(/^(\d{4})[-:](\d{2})[-:](\d{2})(?:\b|T)/);
 if(!m)return "";
 const date=m[1]+"-"+m[2]+"-"+m[3],ms=Date.parse(date);
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===date&&ms<=Date.now()?date:"";
}
function normalizeCommons(page,spec){
 if(page?.ns!==6||page.missing||!page.title?.startsWith("File:"))return null;
 const ii=Array.isArray(page.imageinfo)&&page.imageinfo[0],ext=ii?.extmetadata;
 if(!ii||!ext||ii.mediatype!=="BITMAP"||!["image/jpeg","image/png","image/webp"].includes(ii.mime))return null;
 const filePageUrl=exactCommonsPage(page.title,ii.descriptionurl),originalAssetUrl=Rights.publicImageUrl(ii.url),assetUrl=Rights.publicImageUrl(ii.thumburl);
 if(!filePageUrl||!assetUrl||!originalAssetUrl||!Rights.exactFileBinding(filePageUrl,assetUrl)||!Rights.exactFileBinding(filePageUrl,originalAssetUrl))return null;
 const ow=Number(ii.width),oh=Number(ii.height),w=Number(ii.thumbwidth),h=Number(ii.thumbheight),bytes=Number(ii.size);
 if(![ow,oh,w,h,bytes].every(Number.isSafeInteger)||ow<800||oh<450||w<600||h<300||w>1280||h>1280||w/h<0.9||w/h>2.8||bytes<=0||bytes>80*1024*1024)return null;
 const lic=canonicalLicense(ext);
 const author=meta(ext,"Artist",200),desc=meta(ext,"ImageDescription",500),categories=meta(ext,"Categories",700),object=meta(ext,"ObjectName",180),title=cleanPublic(page.title,180);
 const attribution=meta(ext,"Attribution",300),credit=meta(ext,"Credit",240),restrictions=meta(ext,"Restrictions",280);
 const usage=meta(ext,"UsageTerms",220),permission=meta(ext,"Permission",250),attributionRequired=meta(ext,"AttributionRequired",20).toLowerCase();
 if(!lic||!author||(!desc&&!categories)||meta(ext,"DeletionReason")||meta(ext,"NonFree"))return null;
 if(restrictions&&!/^(?:none|no known restrictions|no restrictions)$/i.test(restrictions))return null;
 if(/\b(?:non.?commercial|no derivatives|all rights reserved|fair use|cc by-nc|cc by-nd|permission required)\b/i.test(usage+" "+permission))return null;
 if(lic.license!=="CC0-1.0"&&attributionRequired!=="true")return null;
 if(lic.license==="CC0-1.0"&&attributionRequired==="true")return null;
 const evidence=title+" "+desc+" "+categories+" "+object;
 // Require independent file-title and metadata evidence, and reject ambiguous depictions and graphics.
 if(!phrase(title,spec.mediaTerms)||!phrase(desc+" "+categories+" "+object,spec.mediaTerms)||UNSAFE_MEDIA.test(HB.norm(evidence))||!PHOTO_CONTEXT.test(HB.norm(desc+" "+categories)))return null;
 return {filePageUrl,originalAssetUrl,assetUrl,fileTitle:title,author,...lic,mime:ii.mime,width:w,height:h,
  attributionRequired:attributionRequired==="true",attribution,credit,description:desc,categoryEvidence:categories,
  restrictionsStatus:restrictions?"no-restrictions-stated":"not-reported; human check required",photoDate:isoDate(ext.DateTimeOriginal?.value),
  dateSource:isoDate(ext.DateTimeOriginal?.value)?"DateTimeOriginal metadata; human verify":"unknown; do not use upload date",
  relevanceEvidence:"File title and descriptive metadata contain: "+spec.mediaTerms.join(" / "),
  relationSuggestion:"archive-or-representative",humanReviewRequired:true,approved:false};
}
function queryUrl(spec){
 const params=new URLSearchParams({action:"query",generator:"search",gsrnamespace:"6",gsrsearch:spec.query,gsrlimit:String(MAX_RESULTS),
 prop:"imageinfo",iiprop:"url|size|mime|mediatype|extmetadata",iiurlwidth:"1280",
 iiextmetadatafilter:"Artist|LicenseShortName|LicenseUrl|ImageDescription|Categories|ObjectName|Restrictions|AttributionRequired|Attribution|Credit|DateTimeOriginal|Permission|UsageTerms|DeletionReason|NonFree",
 iiextmetadatalanguage:"en",format:"json",formatversion:"2",maxlag:"5"});
 return "https://commons.wikimedia.org/w/api.php?"+params;
}
function emptyState(){return {version:1,candidates:[],cache:[],blockedUntil:0};}
function validState(s){
 return s?.version===1&&Array.isArray(s.candidates)&&s.candidates.length<=MAX_QUEUE&&Array.isArray(s.cache)&&s.cache.length<=MAX_CACHE&&
  Number.isFinite(s.blockedUntil)&&s.candidates.every(c=>c?.approved===false&&["review_pending","rejected","resolved"].includes(c.status)&&typeof c.id==="string"&&typeof c.foundAt==="string"&&typeof c.assetUrl==="string"&&typeof c.sourceUrl==="string"&&[1,2].includes(c.priority))&&
  s.cache.every(c=>c&&typeof c.id==="string"&&Number.isFinite(c.expiresAt)&&Array.isArray(c.results)&&c.results.length<=MAX_RESULTS);
}
function loadState(file){
 try{const s=JSON.parse(fs.readFileSync(file,"utf8"));return validState(s)?s:null;}catch{return null;}
}
function saveState(file,state){
 if(!validState(state))throw Error("Aday durumu geçersiz; mevcut kayıt korunuyor");
 const temp=file+".tmp";fs.writeFileSync(temp,JSON.stringify(state,null,2)+"\n");fs.renameSync(temp,file);
}
function context(state,request=fetch,clock=Date.now){
 if(!validState(state))return null;
 return {state,request,clock,calls:0,stopped:false,added:0,cacheHits:0};
}
function add(ctx,candidate){
 const id=createHash("sha256").update(candidate.origin+"\0"+candidate.sourceUrl+"\0"+candidate.assetUrl).digest("hex").slice(0,24);
 if(ctx.state.candidates.length>=MAX_QUEUE||ctx.state.candidates.some(c=>c.id===id))return false;
 ctx.state.candidates.push({...candidate,id,status:"review_pending",approved:false,foundAt:new Date(ctx.clock()).toISOString(),humanReviewRequired:true});
 ctx.added++;
 return true;
}
function sourceCandidates(ctx,sources,newsReference){
 let seen=0;
 for(const s of sources){
  if(seen>=2||ctx.state.candidates.length>=MAX_QUEUE)break;
  const sourceUrl=safeArticle(s),assetUrl=Rights.publicImageUrl(s.sourcePhotoCandidate);
  if(!sourceUrl||!assetUrl||!PhotoPolicy.sourceCandidateAllowed(s))continue;
  seen++;
  add(ctx,{origin:"source-photo",priority:1,sourceUrl,sourceName:cleanPublic(s.source),articleTitle:cleanPublic(s.title),assetUrl,
   newsReference,license:null,author:null,filePageUrl:null,permissionStatus:"unknown; article OG is not permission",sourcePhotoPolicy:PhotoPolicy.summary(s),relationSuggestion:"human-review-required"});
 }
}
function backoff(headers,now,status){
 const value=headers?.get?.("retry-after");
 let until=0;
 if(/^\d+$/.test(value||""))until=now+Number(value)*1000;
 else if(value)until=Date.parse(value)||0;
 return Math.max(now+(status===403?24:2)*3600e3,Number.isFinite(until)?until:0);
}
async function limitedJson(response){
 if(Number(response.headers?.get?.("content-length"))>MAX_BYTES){await response.body?.cancel?.().catch(()=>{});throw Error("metadata too large");}
 const reader=response.body?.getReader?.();
 if(!reader)throw Error("metadata stream unavailable");
 let size=0;const chunks=[];
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;if(size>MAX_BYTES)throw Error("metadata too large");
   chunks.push(Buffer.from(value));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
 }finally{await reader.cancel().catch(()=>{});}
}
function storeCache(ctx,id,results,ttl){
 const t=ctx.clock();
 ctx.state.cache=ctx.state.cache.filter(c=>c.id!==id&&Number(c.expiresAt)>t).slice(-(MAX_CACHE-1));
 ctx.state.cache.push({id,expiresAt:t+ttl,results});
}
function cachedMetadata(result){
 // Cache is review metadata only, never permission. Recheck the essential host/license/asset binding on reuse.
 return result?.approved===false&&result.humanReviewRequired===true&&LICENSES[result.license]===result.licenseUrl&&
  exactCommonsPage(result.fileTitle,result.filePageUrl)&&Rights.publicImageUrl(result.assetUrl)&&Rights.publicImageUrl(result.originalAssetUrl)&&
  Rights.exactFileBinding(result.filePageUrl,result.assetUrl)&&Rights.exactFileBinding(result.filePageUrl,result.originalAssetUrl);
}
async function discover(ctx,{title,sources,selectedTier="",newsReference=""}){
 if(!ctx||!validState(ctx.state)||ctx.state.candidates.length>=MAX_QUEUE||selectedTier==="source-photo")return {added:0,calls:0};
 const before=ctx.added,callBefore=ctx.calls;
 sourceCandidates(ctx,sources,newsReference);
 if(selectedTier==="licensed-alternative"||ctx.state.candidates.length>=MAX_QUEUE)return {added:ctx.added-before,calls:0};
 const spec=plan(title,sources);
 if(!spec)return {added:ctx.added-before,calls:0};
 const now=ctx.clock();
 let results=[];
 const cached=ctx.state.cache.find(c=>c.id===spec.id&&Number(c.expiresAt)>now&&Array.isArray(c.results));
 if(cached){results=cached.results.filter(cachedMetadata).slice(0,MAX_RESULTS);ctx.cacheHits++;}
 else if(ctx.stopped||ctx.calls>=MAX_REQUESTS||ctx.state.blockedUntil>now)return {added:ctx.added-before,calls:0};
 else{
  ctx.calls++;
  try{
   const response=await ctx.request(queryUrl(spec),{method:"GET",redirect:"error",headers:{"User-Agent":UA,Accept:"application/json"},signal:AbortSignal.timeout(6000)});
   if(!response.ok){
    await response.body?.cancel?.().catch(()=>{});
    if([403,429,503].includes(response.status)||response.headers?.get?.("retry-after")){
     ctx.stopped=true;ctx.state.blockedUntil=backoff(response.headers,now,response.status);
    }
    storeCache(ctx,spec.id,[],ERROR_TTL);
   }else{
    const json=await limitedJson(response);
    if(json?.error||json?.warnings||!Array.isArray(json?.query?.pages)){
     if(json?.error?.code==="maxlag"){ctx.stopped=true;ctx.state.blockedUntil=backoff(response.headers,now,503);}
     storeCache(ctx,spec.id,[],ERROR_TTL);
    }else{
     results=json.query.pages.slice(0,MAX_RESULTS).map(p=>normalizeCommons(p,spec)).filter(Boolean);
     storeCache(ctx,spec.id,results,TTL);
    }
   }
  }catch{storeCache(ctx,spec.id,[],ERROR_TTL);}
 }
 for(const meta of results){
  if(ctx.state.candidates.length>=MAX_QUEUE)break;
  add(ctx,{...meta,origin:"licensed-alternative",priority:2,sourceUrl:spec.sourceUrl,sourceName:spec.sourceName,articleTitle:spec.articleTitle,subject:spec.id,newsReference});
 }
 return {added:ctx.added-before,calls:ctx.calls-callBefore};
}
function newsReference(title,sources){
 return createHash("sha256").update(Rights.cleanText(title)+"\0"+sources.map(s=>safeArticle(s)).filter(Boolean).sort().join("\0")).digest("hex").slice(0,24);
}
function extractSourcePhoto(html){
 // Only an existing, public OG image address from the actual head. No media GET, unknown license by default.
 const head=String(html||"").match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
 if(!head)return "";
 const clean=head.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
 for(const tag of clean.matchAll(/<meta\b[^>]*>/gi)){
  const attr=Object.fromEntries([...tag[0].matchAll(/(?:^|\s)(property|name|content)\s*=\s*(["'])([\s\S]*?)\2/gi)].map(x=>[x[1].toLowerCase(),HB.decodeEntities(x[3])]));
  if((attr.property||attr.name||"").toLowerCase()==="og:image"){
   const url=Rights.publicImageUrl(attr.content);
   if(url)return url;
  }
 }
 return "";
}
module.exports={newsReference,extractSourcePhoto,emptyState,validState,loadState,saveState,context,discover,plan,normalizeCommons,queryUrl,canonicalLicense,MAX_QUEUE,MAX_REQUESTS,MAX_RESULTS};
