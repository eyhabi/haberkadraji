"use strict";
const registry=require("../data/source-photo-policy.json");
const HB=require("./shared.js");
const categories=["permitted","restricted","unknown"];
function validRow(row){
 return row&&typeof row.publisher==="string"&&Array.isArray(row.aliases)&&Array.isArray(row.feedIds)&&Array.isArray(row.feedHosts)&&categories.includes(row.status)&&
  /^\d{4}-\d{2}-\d{2}$/.test(row.checkedDate||"")&&typeof row.scope==="string"&&row.scope.length>10&&Array.isArray(row.evidence)&&
  row.evidence.every(x=>typeof x==="string"&&/^https:\/\//.test(x))&&(row.status==="unknown"||row.evidence.length>0);
}
function bySource(source,rows=registry.publishers){
 if(!Array.isArray(rows))return null;
 const name=HB.norm(source?.source||source?.name||""),id=source?.feedId||source?.id;
 let hostname="";
 try{hostname=new URL(source?.link||source?.url||"").hostname.toLowerCase().replace(/^www\./,"");}catch{}
 const matched=rows.filter(validRow).filter(r=>r.aliases.some(a=>HB.norm(a)===name)||r.feedIds.includes(id)||r.feedHosts.some(h=>h.replace(/^www\./,"")===hostname));
 // Any conflicting or unknown identity remains fail closed; explicit restrictions take precedence.
 const restricted=matched.find(r=>r.status==="restricted");
 return restricted|| (matched.length===1?matched[0]:null);
}
function summary(s,rows=registry.publishers){
 const r=bySource(s,rows);
 return r?{publisher:r.publisher,status:r.status,checkedDate:r.checkedDate,evidence:r.evidence,scope:r.scope}:{publisher:null,status:"unknown",checkedDate:null,evidence:[],scope:"Kaynak kimliği/koşulları doğrulanmadı."};
}
function sourceCandidateAllowed(s,rows=registry.publishers){return summary(s,rows).status!=="restricted";}
function recordAllowsExactPhoto(r,s,rows=registry.publishers){
 const p=bySource(s,rows);
 // Old human-reviewed exact records remain valid for unknown general terms; a restricted/conditional
 // publisher requires separately proved asset-specific rights. A policy row never confers permission.
 if(!p||p.status==="unknown")return true;
 if(!r||r.assetRightsScope!=="exact-file"||r.assetOwnershipVerified!==true||r.specificPhotoGrantVerified!==true||
    r.thirdPartyRightsExcluded!==true||r.deliveryPermissionChecked!==true||r.attributionReviewed!==true)return false;
 // This cannot be a generic conditions URL. Existing approvedRecord() verifies source+asset binding, date, commercial,
 // embed, author, license and context. The grant evidence must identify the exact file or written permission.
 if(p.evidence.includes(r.evidenceUrl)||p.evidence.includes(r.filePageUrl))return false;
 return /^https:\/\//.test(r.evidenceUrl||"")&&/^https:\/\//.test(r.filePageUrl||"");
}
function coverage(feeds=HB.FEEDS,rows=registry.publishers){
 const missing=[],duplicate=[],extraneous=[];
 for(const f of feeds){
  const matches=rows.filter(validRow).filter(r=>r.feedIds.includes(f.id)&&r.aliases.includes(f.name));
  if(matches.length===0)missing.push(f.id);else if(matches.length!==1)duplicate.push(f.id);
 }
 for(const r of rows)for(const id of r.feedIds)if(!feeds.some(f=>f.id===id))extraneous.push(id);
 return {feeds:feeds.length,publishers:rows.length,missing,duplicate,extraneous,counts:Object.fromEntries(categories.map(c=>[c,rows.filter(r=>r.status===c).length]))};
}
module.exports={bySource,summary,sourceCandidateAllowed,recordAllowsExactPhoto,coverage,validRow};
