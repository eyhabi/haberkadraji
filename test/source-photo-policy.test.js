"use strict";
const assert=require("node:assert/strict"),HB=require("../lib/shared.js"),P=require("../lib/source-photo-policy.js"),R=require("../lib/rights.js"),C=require("../lib/media-candidates.js");
let network=0;global.fetch=async()=>{network++;throw Error("No real network");};
const cv=P.coverage();
assert.deepEqual(cv,{feeds:80,publishers:22,missing:[],duplicate:[],extraneous:[],counts:{permitted:0,restricted:17,unknown:5}});
for(const f of HB.FEEDS){assert.ok(P.bySource(f));assert.ok(P.bySource(f).feedIds.includes(f.id));}
assert.equal(P.summary({source:"TRT Haber Galeri",feedId:"hk-trtg"}).status,"restricted");
assert.equal(P.summary({source:"Webtekno",feedId:"webtekno"}).status,"unknown");
assert.equal(P.summary({source:"unknown",link:"https://notknown.example/story"}).status,"unknown");
assert.equal(P.summary({source:"Webtekno",feedId:"esh-ensonhaber",link:"https://www.ensonhaber.com/story"}).status,"restricted");
const text="Amasya hakkında örnek haber. Bu test verisindeki uzun açıklama yalnız politika kapısını çevrimdışı doğrulamak içindir, gerçek bir olay iddiası taşımaz.";
const source={source:"Ensonhaber",feedId:"esh-ensonhaber",title:"Amasya tarihi evleri",text,link:"https://www.ensonhaber.com/fixture",verified:true,sourcePhotoCandidate:"https://fixture.example/cover.jpg"};
const unknown={...source,source:"Webtekno",feedId:"webtekno",link:"https://www.webtekno.com/fixture"};
const approved={kind:"image",visualType:"photo",origin:"source-photo",approved:true,embedPermission:true,commercialUse:true,photoRelevant:true,otherRightsChecked:true,relation:"archive",photoDate:"2020",contextEvidence:"Editör fotoğrafın aynı yerle ilişkisini belgeledi.",contextEvidenceUrl:"https://fixture.example/context",filePageUrl:"https://fixture.example/file-page",assetUrl:source.sourcePhotoCandidate,sourceUrl:source.link,evidenceUrl:"https://fixture.example/rights",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",license:"CC-BY-4.0",author:"Test Eser Sahibi",alt:"Arşivden uygun fotoğraf",approvedBy:"Test Editörü",approvedDate:"2020-01-01"};
assert.ok(R.approvedRecord(approved));
assert.equal(R.approvedImageDetails([source],[approved]),null,"restricted source needs separate per-file proof");
assert.equal(R.approvedImageDetails([unknown],[{...approved,sourceUrl:unknown.link}]).tier,"source-photo","existing exact record remains valid for unknown general policy");
const granted={...approved,assetRightsScope:"exact-file",assetOwnershipVerified:true,specificPhotoGrantVerified:true,thirdPartyRightsExcluded:true,deliveryPermissionChecked:true,attributionReviewed:true};
assert.equal(R.approvedImageDetails([source],[granted]).tier,"source-photo");
for(const bad of [{assetOwnershipVerified:false},{specificPhotoGrantVerified:false},{thirdPartyRightsExcluded:false},{deliveryPermissionChecked:false},{evidenceUrl:"https://www.ensonhaber.com/gizlilik-sozlesmesi"},{assetRightsScope:"domain"},{attributionReviewed:false}])assert.equal(R.approvedImageDetails([source],[{...granted,...bad}]),null);
const alt={...approved,origin:"commons",assetUrl:"https://fixture.example/alternate.jpg",filePageUrl:"https://fixture.example/alternate-page"};
assert.equal(R.approvedImageDetails([source],[approved,alt]).tier,"licensed-alternative");
assert.equal(R.approvedImageDetails([source],[granted,alt]).tier,"source-photo");
assert.equal(R.approvedImageDetails([source],[]),null);
async function test(){
 const state=C.emptyState(),ctx=C.context(state,async()=>{throw Error("no Commons here")});
 await C.discover(ctx,{title:"Belirsiz örnek",sources:[source],newsReference:"fixture"});
 assert.equal(state.candidates.length,0);
 await C.discover(ctx,{title:"Belirsiz örnek",sources:[unknown],newsReference:"fixture"});
 assert.equal(state.candidates.length,1);assert.equal(state.candidates[0].approved,false);
 assert.equal(state.candidates[0].sourcePhotoPolicy.status,"unknown");assert.equal(state.candidates[0].license,null);
 assert.equal(ctx.calls,0);assert.equal(network,0);
 console.log("Fotoğraf politikası: 80/22 kapsam, 17 kısıtlı/5 belirsiz, tam fotoğraf izni, alternatif öncelik, kapalı ağ.");
}
test().catch(e=>{console.error(e);process.exitCode=1});
