#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const {createHash,randomBytes}=require("node:crypto");
const path=require("node:path");
const Card=require("./lib/editorial-cover.js");
const {SENSITIVE_RE}=require("./run.js");
const HISTORY=path.join(__dirname,"data","history.json");
const LIMIT=12, MAX_PAGES=5, MAX_DAYS=30;
const CATEGORIES=new Set(["Gündem","Son Dakika","Ekonomi","Spor","Teknoloji","Dünya","Sağlık","Kültür-Sanat","Magazin","Yaşam","Amasya"]);
const SENSITIVE_EXTRA=/\b(?:şiddet|işkence|katliam|kaçırıl|kayıp çocuk|cinsel saldırı|savaş|çatışma|yaralı|yas|cenaze|suçlama|gözaltı|tutukla)\w*/iu;
const MEDIA=/<\s*(?:img|picture|svg|image|video|audio|iframe|embed|object|canvas|source|figure)\b|\bsrcset\s*=|background(?:-image)?\s*:\s*url\s*\(|"image"\s*:|\bdata:image\/|\.(?:jpe?g|png|gif|webp|avif|svg)(?:[?#"'\s<]|$)/i;

function recentRows(history,now=Date.now()){
  const entries=Array.isArray(history?.items)?history.items:[];
  const counts=new Map();
  for(const h of entries)if(typeof h?.title==="string")counts.set(h.title,(counts.get(h.title)||0)+1);
  return entries.filter(h=>h.draft===true&&h.visualTier==="text-only"&&typeof h.title==="string"&&h.title.length>0&&counts.get(h.title)===1&&Number.isFinite(h.ts)&&h.ts<=now&&h.ts>=now-MAX_DAYS*86400000)
    .sort((a,b)=>b.ts-a.ts);
}
function candidate(post,row,blogId){
  if(!post||post.status!=="DRAFT"||String(post.blog?.id)!==blogId||typeof post.id!=="string"||!post.id||post.title!==row.title||typeof post.content!=="string"||!post.content.trim()||post.content.length>500000||!Number.isFinite(Date.parse(post.updated)))return false;
  if((Array.isArray(post.images)&&post.images.length)||MEDIA.test(post.content))return false;
  return !SENSITIVE_RE.test([post.title,post.content,...(Array.isArray(row.srcTitles)?row.srcTitles:[])].join(" "))&&!SENSITIVE_EXTRA.test([post.title,post.content].join(" "));
}
function etag(response,post){return [response.headers.get("etag"),post?.etag].find(e=>typeof e==="string"&&/^"[^"\r\n]{1,256}"$/.test(e))||"";}
function selector(post,tag){
  return createHash("sha256").update(JSON.stringify([post.id,post.title,post.updated,post.content,tag])).digest("hex").slice(0,32);
}
function category(row){return CATEGORIES.has(row.category)?row.category:"Gündem";}
function withFigure(content,figure){
  if(!figure||MEDIA.test(content))return null;
  const lead=content.match(/^\s*<p(?:\s[^>]*)?>[\s\S]*?<\/p\s*>/i);
  if(!lead)return null; // Do not guess a placement in unknown/editor-modified HTML.
  return content.slice(0,lead[0].length)+figure+content.slice(lead[0].length);
}
function parseSelection(raw){
  const values=String(raw||"").split(/[\s,]+/).filter(Boolean);
  if(!values.length||values.length>LIMIT||values.some(v=>!/^[a-f0-9]{32}$/.test(v))||new Set(values).size!==values.length)throw new Error("Geçersiz seçim.");
  return new Set(values);
}
async function requestJson(request,url,opts={}){
  const r=await request(url,{...opts,redirect:"error",signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw new Error("HTTP "+r.status);
  return {r,j:await r.json()};
}
async function auth(env,request){
  const form=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:env.GOOGLE_REFRESH_TOKEN,grant_type:"refresh_token"});
  const {j}=await requestJson(request,"https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
  if(typeof j.access_token!=="string"||!j.access_token)throw new Error("OAuth");
  return j.access_token;
}
async function backfill({env=process.env,history,request=fetch,cover=Card.createEditorialCover,log=console.log,now=Date.now()}={}){
  const mode=env.BACKFILL_MODE||"inspect";
  if(!["inspect","apply"].includes(mode))throw new Error("Geçersiz mod.");
  if(mode==="apply"&&(env.DRY_RUN==="1"||env.BACKFILL_CONFIRM!=="DRAFT_IMAGE_ONLY"||!env.IMGBB_KEY))throw new Error("Uygulama için açık onay, anahtar ve etkin mod gerekli.");
  const chosen=mode==="apply"?parseSelection(env.BACKFILL_SELECTION):null;
  for(const name of ["BLOG_ID","GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","GOOGLE_REFRESH_TOKEN"])if(!env[name])throw new Error("Kimlik doğrulama ayarı eksik.");
  const blogId=String(env.BLOG_ID),rows=recentRows(history??JSON.parse(fs.readFileSync(HISTORY,"utf8")),now);
  const byTitle=new Map(rows.map(r=>[r.title,r]));
  const result={scanned:0,eligible:0,withImage:0,deferred:0,selected:0,uploaded:0,updated:0,uncertain:0};
  if(!rows.length){log("Uygun geçmiş kaydı yok.");return result;}
  const token=await auth(env,request);
  const headers={Authorization:"Bearer "+token};
  const root="https://www.googleapis.com/blogger/v3/blogs/"+encodeURIComponent(blogId)+"/posts";
  const matches=new Map();
  let next="";
  for(let page=0;page<MAX_PAGES;page++){
    const q=new URLSearchParams({status:"draft",view:"ADMIN",fetchBodies:"false",fetchImages:"false",maxResults:"50"});
    if(next)q.set("pageToken",next);
    const {j}=await requestJson(request,root+"?"+q,{headers});
    if(j.items!==undefined&&!Array.isArray(j.items))throw new Error("Liste biçimi.");
    for(const p of j.items||[]){
      result.scanned++;
      if(p.status!=="DRAFT"||String(p.blog?.id)!==blogId||!byTitle.has(p.title)||typeof p.id!=="string")continue;
      const set=matches.get(p.title)||[];set.push(p.id);matches.set(p.title,set);
    }
    next=typeof j.nextPageToken==="string"?j.nextPageToken:"";
    if(!next)break;
  }
  if(next)throw new Error("Taslak liste sınırı aşıldı; hiçbir değişiklik yapılmadı.");
  const read=async id=>{
    const url=root+"/"+encodeURIComponent(id);
    const {r,j}=await requestJson(request,url+"?view=ADMIN",{headers});
    return {post:j,tag:etag(r,j),url};
  };
  const candidates=[];
  for(const row of rows){
    if(candidates.length>=LIMIT)break;
    const ids=matches.get(row.title)||[];
    if(ids.length!==1){result.deferred++;continue;}
    const x=await read(ids[0]);
    if(x.post.id!==ids[0]){result.deferred++;continue;}
    if((Array.isArray(x.post.images)&&x.post.images.length)||MEDIA.test(String(x.post.content||""))){result.withImage++;continue;}
    if(!candidate(x.post,row,blogId)||!x.tag||!withFigure(x.post.content,"<figure>örnek</figure>")){result.deferred++;continue;}
    const code=selector(x.post,x.tag);
    candidates.push({row,...x,code});
  }
  result.eligible=candidates.length;
  if(mode==="inspect"){
    for(const c of candidates)log("Seçim kodu: "+c.code+" | Kategori: "+category(c.row));
    log("İnceleme (yükleme/yama yok): "+JSON.stringify(result));
    return result;
  }
  // Fail the whole selection before uploads when any reviewed version has changed.
  if([...chosen].some(code=>!candidates.some(c=>c.code===code)))throw new Error("Seçilen taslak değişti veya uygun değil; yeniden inceleme gerekli.");
  const targets=candidates.filter(c=>chosen.has(c.code));
  result.selected=targets.length;
  for(const c of targets){
    const a=await read(c.post.id);
    if(!candidate(a.post,c.row,blogId)||a.post.id!==c.post.id||!a.tag||selector(a.post,a.tag)!==c.code){result.deferred++;continue;}
    // Locally generated independent seed; no headline, post ID, text or source data leaves Blogger.
    const image=await cover({title:"Haber Kadrajı "+randomBytes(16).toString("hex"),category:category(c.row)},env.IMGBB_KEY,request);
    if(!Card.isGeneratedCover(image)){result.deferred++;continue;}
    result.uploaded++;
    const b=await read(c.post.id);
    if(!candidate(b.post,c.row,blogId)||b.post.id!==c.post.id||!b.tag||selector(b.post,b.tag)!==c.code){result.deferred++;continue;}
    const content=withFigure(b.post.content,Card.figureHTML(image));
    if(!content){result.deferred++;continue;}
    try{
      const {j}=await requestJson(request,b.url,{method:"PATCH",headers:{...headers,"Content-Type":"application/json","If-Match":b.tag},body:JSON.stringify({content})});
      if((j.status!==undefined&&j.status!=="DRAFT")||j.id!==b.post.id)throw new Error("Yama sonucu belirsiz.");
      const check=await read(b.post.id);
      if(check.post.status!=="DRAFT"||check.post.id!==b.post.id||check.post.title!==b.post.title||check.post.content!==content)throw new Error("Yama doğrulanamadı.");
      result.updated++;
    }catch{
      result.uncertain++;
      log("Yama reddedildi veya doğrulanamadı; tekrar denemeden çalışma durduruldu.");
      break;
    }
  }
  log("Uygulama özeti: "+JSON.stringify(result));
  return result;
}
if(require.main===module)backfill().then(r=>{if(r.uncertain)process.exitCode=1;}).catch(()=>{console.error("Taslak görsel işlemi güvenlik kapısında durdu; kimlik/içerik ayrıntısı kaydedilmedi.");process.exitCode=1;});
module.exports={backfill,recentRows,candidate,selector,withFigure,parseSelection};
