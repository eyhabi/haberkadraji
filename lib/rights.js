"use strict";
const HB = require("./shared.js");
const registry = require("../data/media-rights.json");
const reviewedSources = require("../data/source-rights.json");
const esc = HB.esc;
const tagPattern = /<[^<>]*>/g;
const safeTags = new Set(["p","h2","h3","h4","ul","ol","li","strong","em","b","i","blockquote","br","table","thead","tbody","tr","th","td"]);
const mediaTags = "script|style|iframe|object|embed|video|audio|picture|svg|canvas|figure|figcaption|noscript|template|form";
function decode(s) {
  s = String(s || "");
  for (let i=0;i<4;i++) {
    const next = HB.decodeEntities(s);
    if (next===s) break;
    s=next;
  }
  return s;
}
function withoutMedia(s) {
  // Feed and AI HTML are untrusted. Drop active media, scripts, captions and media fallbacks.
  return decode(s).replace(new RegExp("<("+mediaTags+")\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>","gi")," ")
    .replace(/<!--[\s\S]*?-->/g," ");
}
function noUrls(s) {
  return String(s).replace(/(?:https?:\/\/|www\.)[^\s<>"']+/gi," ").replace(/(?:data|blob):[^\s<>"']+/gi," ");
}
function cleanText(s) {
  return noUrls(withoutMedia(s).replace(tagPattern," ")).replace(/\s+/g," ").trim();
}
function cleanModelBody(input) {
  // Only plain editorial text and a short list of attribute-free formatting tags can survive.
  // Escaping text is critical: even malformed or multiply encoded tags cannot become markup.
  const body=withoutMedia(input).replace(/<(p|div|h[1-6])\b[^>]*>\s*(?:görsel|fotoğraf|video|galeri|lisans|telif|izin)\s*:\s*[\s\S]*?<\/\1\s*>/gi," "); let output="", start=0;
  for(const match of body.matchAll(tagPattern)){
    output+=esc(noUrls(body.slice(start,match.index)));
    const m=match[0].match(/^<\s*(\/?)\s*([a-z][a-z0-9]*)\b[^<>]*>$/i);
    let tag=m?.[2]?.toLowerCase();
    if(tag==="h1")tag="h2";
    if(safeTags.has(tag))output+="<"+(tag==="br"?"":m[1])+tag+">";
    start=match.index+match[0].length;
  }
  output+=esc(noUrls(body.slice(start)));
  return output.trim();
}
function httpsUrl(value) {
  if(typeof value!=="string" || value.length>2048) return "";
  try{
    const u=new URL(value);
    if(u.protocol!=="https:"||u.username||u.password||u.hash||!u.hostname.includes("."))return "";
    return u.href;
  }catch{return "";}
}
function articleUrl(value) {
  const url=httpsUrl(value);
  return url && !/\.(?:jpe?g|png|webp|gif|avif|svg|mp4|webm|mp3|wav|pdf|m3u8)(?:[?]|$)/i.test(url) ? url : "";
}
const licenses={
  "CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/",
  "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/",
  "CC-BY-SA-4.0":"https://creativecommons.org/licenses/by-sa/4.0/"
};
function approvedRecord(r) {
  if(!r||r.kind!=="image"||r.approved!==true||r.embedPermission!==true||r.commercialUse!==true)return null;
  const assetUrl=httpsUrl(r.assetUrl), sourceUrl=articleUrl(r.sourceUrl), evidenceUrl=httpsUrl(r.evidenceUrl), licenseUrl=httpsUrl(r.licenseUrl);
  if(!assetUrl||!sourceUrl||!evidenceUrl||!licenseUrl||!/\.(?:jpg|jpeg|png|webp|gif|avif)(?:[?]|$)/i.test(assetUrl))return null;
  if(r.license!=="written-permission" && licenses[r.license]!==licenseUrl)return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.approvedDate||"")||!Number.isFinite(Date.parse(r.approvedDate)) || Date.parse(r.approvedDate)>Date.now())return null;
  const author=cleanText(r.author), approvedBy=cleanText(r.approvedBy),alt=cleanText(r.alt);
  if(!author||!approvedBy||!alt||author.length>200||approvedBy.length>200||alt.length>200)return null;
  return {...r,assetUrl,sourceUrl,evidenceUrl,licenseUrl,author,approvedBy,alt};
}
function approvedImage(sources, records=registry) {
  const sourceUrls=new Set(sources.map(s=>articleUrl(s.link)).filter(Boolean));
  if(!Array.isArray(records))return null;
  for(const entry of records){
    const r=approvedRecord(entry);
    if(r&&sourceUrls.has(r.sourceUrl))return r;
  }
  return null;
}
function figureHtml(r){
  r=approvedRecord(r);
  if(!r)return "";
  // No ImgBB upload or remote media fetch. Credit is based on human-reviewed registry, never an AI assertion.
  return '<figure class="separator" style="clear:both;text-align:center"><img src="'+esc(r.assetUrl)+'" alt="'+esc(r.alt)+'" />'+
    '<figcaption style="font-size:13px;color:#6b7280">Görsel: '+esc(r.author)+' · <a href="'+esc(r.licenseUrl)+'" rel="noopener noreferrer nofollow">'+esc(r.license)+'</a> · <a href="'+esc(r.evidenceUrl)+'" rel="noopener noreferrer nofollow">İzin / lisans kaydı</a></figcaption></figure>';
}
function sourceBlocked(name,link="") {
  const host=(()=>{try{return new URL(link).hostname.toLowerCase();}catch{return "";}})();
  return /\banadolu\s+ajansi\b|^aa$/i.test(HB.norm(name))||host==="aa.com.tr"||host.endsWith(".aa.com.tr");
}
function sourceTextBlocked(text) {
  return /(?:kaynak|haber|fotoğraf|haber ajansı|byline)\s*[:–-]\s*(?:anadolu ajansı|AA)\b|\bAA muhabiri\b/i.test(cleanText(text));
}
function hasEvidence(s) {
  return !sourceBlocked(s.source,s.link)&&!sourceTextBlocked(s.text)&&!!cleanText(s.source)&&!!cleanText(s.title)&&!!articleUrl(s.link)&&cleanText(s.text).length>120;
}
function independentSources(sources){
  // Same provider repeated under different feeds is not independent. Agency syndication still requires editorial review.
  const names=new Set(sources.filter(hasEvidence).map(s=>HB.norm(s.source.replace(/^(TRT Haber|Ensonhaber) (Video|Galeri)$/,"$1"))));
  return names.size;
}
function reviewedSourceCount(sources,records=reviewedSources){
  if(!Array.isArray(records))return 0;
  const found=new Set();
  for(const s of sources.filter(s=>s.verified===true&&hasEvidence(s))){
    const origin=new URL(articleUrl(s.link)).origin;
    const name=HB.norm(s.source.replace(/^(TRT Haber|Ensonhaber) (Video|Galeri)$/,"$1"));
    if(records.some(r=>r?.approved===true&&r.factsOnly===true&&r.commercialEditorialUseChecked===true
      &&r.origin===origin&&HB.norm(r.sourceName)===name&&httpsUrl(r.evidenceUrl)&&cleanText(r.reviewedBy)
      &&/^\d{4}-\d{2}-\d{2}$/.test(r.reviewedDate||"")&&Number.isFinite(Date.parse(r.reviewedDate))&&Date.parse(r.reviewedDate)<=Date.now()))found.add(name);
  }
  return found.size;
}
function copiedRun(html,sources,n=12) {
  const words=HB.norm(cleanText(html)).split(" ").filter(Boolean);
  const corpus=sources.map(s=>HB.norm(cleanText(s.text)).split(" ").filter(Boolean));
  const blocks=new Set();
  for(const w of corpus)for(let i=0;i+n<=w.length;i++)blocks.add(w.slice(i,i+n).join(" "));
  for(let i=0;i+n<=words.length;i++)if(blocks.has(words.slice(i,i+n).join(" ")))return true;
  return false;
}
module.exports={cleanText,cleanModelBody,articleUrl,approvedRecord,approvedImage,figureHtml,hasEvidence,independentSources,reviewedSourceCount,sourceBlocked,sourceTextBlocked,copiedRun};
