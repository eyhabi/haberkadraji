"use strict";
// Read-only decision aid. No API, no writing rights or candidate records, no publishing.
const path=require("node:path");
const C=require("./lib/media-candidates.js");
const P=require("./lib/source-photo-policy.js");
const policy=c=>P.summary({source:c.sourceName,link:c.sourceUrl});
const s=C.loadState(path.join(__dirname,"data","media-candidates.json"));
if(!s){console.error("İnceleme kuyruğu okunamadı.");process.exitCode=1;}
else{
 const pending=s.candidates.filter(c=>c.status==="review_pending");
 const id=process.argv[2];
 if(id){
  const c=pending.find(x=>x.id===id);
  if(!c){console.error("Bekleyen aday bulunamadı.");process.exitCode=1;}
  else{
   if(!process.argv.includes("--json")){
    console.log("ADAY "+c.id+" | İNCELEME BEKLİYOR — ONAY DEĞİL");
    console.log("Öncelik: "+c.priority+" ("+c.origin+")");
    console.log("Kaynak haber: "+c.articleTitle+"\nMakale: "+c.sourceUrl);
    console.log("Görsel adresi: "+c.assetUrl+"\nDosya sayfası: "+(c.filePageUrl||"Bilinmiyor; izin/sahiplik belgesi gerekli"));
    if(c.origin==="source-photo"){const p=policy(c);console.log("Yayıncı fotoğraf politikası: "+p.status+" · "+p.scope+" · "+p.evidence.join(" "));}
    console.log("Lisans: "+(c.license||"Bilinmiyor")+(c.licenseUrl?" · "+c.licenseUrl:""));
    console.log("Eser sahibi: "+(c.author||"Bilinmiyor"));
    console.log("Atıf: "+(c.attribution||c.credit||"Özgün dosya sayfasında kontrol et"));
    console.log("Çekim: "+(c.photoDate||"Tarih bilinmiyor; güncel olay fotoğrafı sayma"));
    console.log("Bağlam kanıtı: "+(c.relevanceEvidence||"İnsan doğrulaması zorunlu"));
    console.log("Ek haklar: "+(c.restrictionsStatus||"Bilinmiyor; insan doğrulaması zorunlu"));
    console.log("Haber ref: "+(c.newsReference||"-")+"\nBu çıktı izni onaylamaz; gerçek fotoğraf ve lisans/bağlam koşullarını incele.");
   }else console.log(JSON.stringify({candidate:c,approvalDraft:{
    kind:"image",visualType:"photo",origin:c.origin,candidateId:c.id,approved:false,embedPermission:false,commercialUse:false,
    assetRightsScope:"",assetOwnershipVerified:false,specificPhotoGrantVerified:false,thirdPartyRightsExcluded:false,deliveryPermissionChecked:false,
    attributionReviewed:false,specialAttributionRequired:!!c.attribution,attributionText:c.attribution||c.credit||"",attributionLink:"",
    photoRelevant:false,otherRightsChecked:false,relation:"",photoDate:c.photoDate||"",eventDate:"",
    assetUrl:c.assetUrl,sourceUrl:c.sourceUrl,filePageUrl:c.filePageUrl||"",evidenceUrl:"",contextEvidenceUrl:"",contextEvidence:"",
    license:c.license||"",licenseUrl:c.licenseUrl||"",author:c.author||"",alt:"",approvedBy:"",approvedDate:""
   },note:"Bu taslak izin değildir. Hak/bağlam alanlarını gerçek kanıtla insan doldurmalı; otomatik olarak yazılmaz."},null,2));
  }
 }else{
  console.log("Bekleyen aday:",pending.length);
  for(const c of pending.slice().sort((a,b)=>a.priority-b.priority||a.foundAt.localeCompare(b.foundAt))){
   console.log("["+c.priority+"] "+c.id+" | "+c.origin+" | "+c.articleTitle+" | "+(c.license||"İzin bilinmiyor")+" | "+(c.filePageUrl||c.sourceUrl)+(c.origin==="source-photo"?" | Yayıncı politikası: "+policy(c).status:"")+" | Haber ref: "+(c.newsReference||"-"));
  }
 }
}
