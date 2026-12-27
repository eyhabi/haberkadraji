#!/usr/bin/env node
"use strict";
const fs=require("node:fs"),path=require("node:path"),O=require("./lib/official-sources.js");
function reviewRows(hist){
 const out=[],seen=new Set();
 for(const h of (Array.isArray(hist?.items)?hist.items:[]).slice(-30).reverse()){
  for(const x of (Array.isArray(h?.officialSources)?h.officialSources:[])){
   const d=O.DEFINITIONS.find(r=>r.id===x?.id);
   const verifiedUrl=d?O.scopedUrl(d.id,x.articleUrl):"";
   const date=typeof x?.sourceDate==="string"?new Date(x.sourceDate):null;
   if(!d||!verifiedUrl||verifiedUrl!==x.articleUrl||x.scope!==d.scope||x.termsUrl!==d.termsUrl||!date||!Number.isFinite(date.getTime())||date.toISOString()!==x.sourceDate||!/^[a-f0-9]{64}$/.test(x.releaseEvidenceSha256||""))continue;
   const key=d.id+"\0"+verifiedUrl+"\0"+x.sourceDate+"\0"+x.releaseEvidenceSha256;
   if(seen.has(key))continue;seen.add(key);
   out.push({note:"Sadece inceleme şablonu: ilgili tekil resmî sayfayı ve koşullarını doğrula. Medya hakkı veya canlı yayın yetkisi değildir.",candidate:{officialSourceId:d.id,origin:d.origin,sourceName:d.name,scope:d.scope,feedUrl:d.url,evidenceUrl:d.termsUrl,releaseUrl:verifiedUrl,releaseSourceDate:x.sourceDate,releaseEvidenceSha256:x.releaseEvidenceSha256,approved:false,factsOnly:false,commercialEditorialUseChecked:false,individualExceptionsChecked:false,dataScopeChecked:false,reviewedBy:"",reviewedDate:""}});
   if(out.length>=20)return out;
  }
 }
 return out;
}
if(require.main===module){
 try{const rows=reviewRows(JSON.parse(fs.readFileSync(path.join(__dirname,"data","history.json"),"utf8")));console.log(JSON.stringify({reviewOnly:true,rows},null,2));}catch(e){console.error("Resmî kaynak inceleme kayıtları okunamadı.");process.exitCode=1;}
}
module.exports={reviewRows};
