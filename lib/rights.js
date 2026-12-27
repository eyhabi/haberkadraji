"use strict";
const HB = require("./shared.js");
const registry = require("../data/media-rights.json");
const reviewedSources = require("../data/source-rights.json");
const PhotoPolicy = require("./source-photo-policy.js");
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
function publicImageUrl(value) {
  const url=httpsUrl(value);
  if(!url)return "";
  const u=new URL(url);
  // Candidate metadata must be a stable, public image URL, not a session/signed link or private address.
  if(u.search||u.port||/^\d+(?:\.\d+){3}$/.test(u.hostname)||u.hostname.includes(":")||/\.(?:local|internal|test|localhost)$/.test(u.hostname)||/token|session|secret|signature|apikey/i.test(u.pathname))return "";
  return /\.(?:jpg|jpeg|png|webp|avif)$/i.test(u.pathname)?u.href:"";
}
const licenses={
  "CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/",
  "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/",
  "CC-BY-SA-4.0":"https://creativecommons.org/licenses/by-sa/4.0/"
};
function validDate(value,allowYear=false) {
  if(allowYear&&/^\d{4}$/.test(value||""))return Number(value)>=1800&&Number(value)<=new Date().getUTCFullYear();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||""))return false;
  const ms=Date.parse(value);
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value&&ms<=Date.now();
}
function exactFileBinding(filePageUrl,assetUrl) {
  const page=new URL(filePageUrl),asset=new URL(assetUrl);
  if(page.hostname!=="commons.wikimedia.org")return true; // human review required for non-Commons publishers
  if(!page.pathname.startsWith("/wiki/File:")||page.search||!["upload.wikimedia.org","thumb.wikimedia.org"].includes(asset.hostname)||asset.search)return false;
  try{
    // Require the exact original file name in the media path, including thumbnail URLs.
    const name=decodeURIComponent(page.pathname.slice("/wiki/File:".length)).replace(/ /g,"_");
    const parts=asset.pathname.split("/").filter(Boolean).map(x=>decodeURIComponent(x).replace(/ /g,"_"));
    const last=parts[parts.length-1]||"";
    return !!name&&(last===name||(parts[parts.length-2]===name&&/^\d+px-/.test(last)&&last.replace(/^\d+px-/,"")===name));
  }catch{return false;}
}
function approvedRecord(r) {
  if(!r||r.kind!=="image"||r.visualType!=="photo"||r.approved!==true||r.embedPermission!==true||r.commercialUse!==true||
    r.photoRelevant!==true||r.otherRightsChecked!==true||!["current-event","archive","representative"].includes(r.relation))return null;
  const rawPage=httpsUrl(r.filePageUrl);
  const filePageUrl=rawPage&&(new URL(rawPage).hostname==="commons.wikimedia.org"?rawPage:articleUrl(rawPage));
  const assetUrl=httpsUrl(r.assetUrl),sourceUrl=articleUrl(r.sourceUrl),
    evidenceUrl=httpsUrl(r.evidenceUrl),licenseUrl=httpsUrl(r.licenseUrl),contextEvidenceUrl=httpsUrl(r.contextEvidenceUrl);
  if(!assetUrl||!sourceUrl||!filePageUrl||!evidenceUrl||!licenseUrl||!contextEvidenceUrl||!/\.(?:jpg|jpeg|png|webp|gif|avif)(?:[?]|$)/i.test(assetUrl)||!exactFileBinding(filePageUrl,assetUrl))return null;
  if(r.license!=="written-permission"&&licenses[r.license]!==licenseUrl)return null;
  if(!validDate(r.approvedDate))return null;
  const photoDate=r.photoDate||"";
  if(photoDate&&!validDate(photoDate,true))return null;
  // Current-event claims are strictly tied to a known capture day, a checked event date and explicit relevance evidence.
  if(r.relation==="current-event"&&(!validDate(photoDate)||!validDate(r.eventDate)||r.eventDate!==photoDate))return null;
  const author=cleanText(r.author),approvedBy=cleanText(r.approvedBy),alt=cleanText(r.alt),contextEvidence=cleanText(r.contextEvidence);
  const attributionText=cleanText(r.attributionText),attributionLink=r.attributionLink?httpsUrl(r.attributionLink):"";
  // P0-approved legacy exact records remain valid; newly approved candidate records must explicitly review attribution.
  if(r.candidateId&&(!/^[a-f0-9]{24}$/.test(r.candidateId)||r.attributionReviewed!==true||(r.specialAttributionRequired===true&&!attributionText)))return null;
  if(attributionText.length>500||(r.attributionLink&&!attributionLink))return null;
  if(!author||!approvedBy||!alt||contextEvidence.length<12||author.length>200||approvedBy.length>200||alt.length>200||contextEvidence.length>500)return null;
  return {...r,assetUrl,sourceUrl,filePageUrl,evidenceUrl,licenseUrl,contextEvidenceUrl,author,approvedBy,alt,contextEvidence,photoDate,attributionText,attributionLink};
}
function approvedImageDetails(sources, records=registry) {
  const checked=sources.filter(s=>s.verified===true&&hasEvidence(s));
  const sourceUrls=new Set(checked.map(s=>articleUrl(s.link)).filter(Boolean));
  const observed=new Map(checked.map(s=>[articleUrl(s.link),publicImageUrl(s.sourcePhotoCandidate)]));
  const sourceByUrl=new Map(checked.map(s=>[articleUrl(s.link),s]));
  if(!Array.isArray(records))return null;
  const eligible=[];
  for(const entry of records){
    const r=approvedRecord(entry);
    if(!r||!sourceUrls.has(r.sourceUrl))continue;
    const exactSource=!!observed.get(r.sourceUrl)&&observed.get(r.sourceUrl)===r.assetUrl;
    // A specifically approved source photo cannot silently be used as a different photo if OG changed.
    if(r.origin==="source-photo"&&!exactSource)continue;
    if(exactSource&&!PhotoPolicy.recordAllowsExactPhoto(r,sourceByUrl.get(r.sourceUrl)))continue;
    eligible.push({record:r,tier:exactSource?"source-photo":"licensed-alternative"});
  }
  for(const tier of ["source-photo","licensed-alternative"])
    for(const relation of ["current-event","archive","representative"]){
      const choice=eligible.find(x=>x.tier===tier&&x.record.relation===relation);
      if(choice)return choice;
    }
  return null;
}
function approvedImage(sources,records=registry) {
  return approvedImageDetails(sources,records)?.record||null;
}
function photoTypeLabel(r){
  const labels={"current-event":"Olay fotoğrafı","archive":"Arşiv fotoğrafı","representative":"Temsili fotoğraf"};
  return labels[r.relation]+(r.photoDate?" · Çekim: "+r.photoDate:" · Çekim tarihi belirtilmedi");
}
function figureHtml(r){
  r=approvedRecord(r);
  if(!r)return "";
  const context=photoTypeLabel(r);
  const extraAttribution=(r.attributionText?" · "+esc(r.attributionText):"")+(r.attributionLink?' · <a href="'+esc(r.attributionLink)+'" rel="noopener noreferrer nofollow">Atıf bağlantısı</a>':"");
  // No re-upload or raw source media. Caption and alt distinguish archive/representative material.
  return '<figure class="separator" style="clear:both;text-align:center"><img src="'+esc(r.assetUrl)+'" alt="'+esc(context+" · "+r.alt)+'" style="max-width:100%;height:auto" />'+
    '<figcaption style="font-size:13px;color:#6b7280">'+esc(context)+' · Görsel: '+esc(r.author)+extraAttribution+' · <a href="'+esc(r.filePageUrl)+'" rel="noopener noreferrer nofollow">Özgün dosya sayfası</a> · <a href="'+esc(r.licenseUrl)+'" rel="noopener noreferrer nofollow">'+esc(r.license)+'</a> · <a href="'+esc(r.evidenceUrl)+'" rel="noopener noreferrer nofollow">İzin / lisans kaydı</a></figcaption></figure>';
}
function sourceBlocked(name,link="") {
  const host=(()=>{try{return new URL(link).hostname.toLowerCase();}catch{return "";}})();
  return /\banadolu\s+ajansi\b|^aa$/i.test(HB.norm(name))||host==="aa.com.tr"||host.endsWith(".aa.com.tr");
}
function sourceTextBlocked(text) {
  return /(?:kaynak|haber|fotoğraf|haber ajansı|byline)\s*[:–-]\s*(?:anadolu ajansı|AA|Reuters|AFP|Associated Press|AP)\b|\bAA muhabiri\b|\b(?:syndicated from|originally published by)\s+(?:Reuters|AFP|Associated Press)\b/i.test(cleanText(text));
}
function hasEvidence(s) {
  return !sourceBlocked(s.source,s.link)&&!sourceTextBlocked(s.text)&&!!cleanText(s.source)&&!!cleanText(s.title)&&!!articleUrl(s.link)&&cleanText(s.text).length>120;
}
function lineageKeys(s){
  const url=new URL(articleUrl(s.link)),parts=url.hostname.toLowerCase().replace(/^www\./,"").split(".");
  const suffix=parts.slice(-2).join("."),group=/^(?:com|co|org|net|gov|edu)\.(?:tr|uk|au|nz|jp|za|in)$/.test(suffix)?parts.slice(-3).join("."):suffix;
  const keys=new Set(["domain:"+group,"name:"+HB.norm(s.source.replace(/^(TRT Haber|Ensonhaber) (Video|Galeri)$/,"$1"))]);
  const t=HB.norm(s.title+" "+s.text+" "+s.source);
  if(s.official?.lineage)keys.add("lineage:"+s.official.lineage);
  // Common primary release/agency named in both stories is conservatively not independent corroboration.
  if(/\beurostat\b/.test(t))keys.add("lineage:eurostat");
  if(/\b(?:ecb|european central bank|avrupa merkez bankasi)\b/.test(t))keys.add("lineage:ecb");
  if(/\b(?:gov uk|uk government|british government|birlesik krallik hukumeti)\b/.test(t))keys.add("lineage:uk-government");
  if(/\b(?:reuters|associated press|afp|anadolu ajansi)\b/.test(t)){
    for(const name of ["reuters","associated press","afp","anadolu ajansi"])if((" "+t+" ").includes(" "+name+" "))keys.add("agency:"+name);
  }
  return keys;
}
function independentSources(sources){
  // Verified evidence, not simply different labels. Same owner/domain or shared visible primary lineage collapses.
  const groups=[];
  for(const s of sources.filter(s=>s.verified===true&&hasEvidence(s))){
    const keys=lineageKeys(s);
    let match;
    while((match=groups.findIndex(g=>[...g].some(k=>keys.has(k))))>=0){for(const k of groups[match])keys.add(k);groups.splice(match,1);}
    groups.push(keys);
  }
  return groups.length;
}
function reviewedSourceCount(sources,records=reviewedSources){
  if(!Array.isArray(records))return 0;
  const approved=[];
  for(const s of sources.filter(s=>s.verified===true&&hasEvidence(s))){
    const origin=new URL(articleUrl(s.link)).origin;
    const name=HB.norm(s.source.replace(/^(TRT Haber|Ensonhaber) (Video|Galeri)$/,"$1"));
    if(records.some(r=>r?.approved===true&&r.factsOnly===true&&r.commercialEditorialUseChecked===true
      &&r.origin===origin&&HB.norm(r.sourceName)===name&&httpsUrl(r.evidenceUrl)&&cleanText(r.reviewedBy)&&validDate(r.reviewedDate)
      &&(!s.official?!r.officialSourceId:(r.officialSourceId===s.official.id&&r.feedUrl===s.official.feedUrl&&r.scope===s.official.scope&&r.evidenceUrl===s.official.termsUrl
        &&r.individualExceptionsChecked===true&&r.dataScopeChecked===true&&r.releaseUrl===s.official.articleUrl
        &&r.releaseSourceDate===s.official.sourceDate&&/^[a-f0-9]{64}$/.test(r.releaseEvidenceSha256||"")&&/^[a-f0-9]{64}$/.test(s.official.releaseEvidenceSha256||"")
        &&r.releaseEvidenceSha256===s.official.releaseEvidenceSha256))))approved.push(s);
  }
  return independentSources(approved);
}
function copiedRun(html,sources,n=12) {
  const words=HB.norm(cleanText(html)).split(" ").filter(Boolean);
  const corpus=sources.map(s=>HB.norm(cleanText(s.text)).split(" ").filter(Boolean));
  const blocks=new Set();
  for(const w of corpus)for(let i=0;i+n<=w.length;i++)blocks.add(w.slice(i,i+n).join(" "));
  for(let i=0;i+n<=words.length;i++)if(blocks.has(words.slice(i,i+n).join(" ")))return true;
  return false;
}
module.exports={cleanText,cleanModelBody,articleUrl,publicImageUrl,exactFileBinding,approvedRecord,approvedImage,approvedImageDetails,figureHtml,hasEvidence,independentSources,reviewedSourceCount,sourceBlocked,sourceTextBlocked,copiedRun};
