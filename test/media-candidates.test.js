"use strict";
const assert=require("node:assert/strict");
process.env.DRY_RUN="0";process.env.PUBLISH="live";process.env.BLOG_ID="offline";
process.env.GEMINI_KEYS="offline-placeholder";process.env.PROVIDER_ORDER="gemini";
const C=require("../lib/media-candidates.js");
const R=require("../lib/rights.js");
const B=require("../run.js");
let liveCalls=0;
global.fetch=async()=>{liveCalls++;throw Error("No real network allowed");};
const text="Amasya tarihi evlerine ilişkin örnek makale. Bu dosya, haberin kaynak bağlamı hakkında yalnız çevrimdışı test için yazılmış uzun bir metin içerir. Gerçek olay iddiası yoktur.";
const sources=[
 {source:"Kaynak 1",title:"Amasya şehir manzarası ve tarihi evler",text,link:"https://source.example/amasya-1",verified:true,sourcePhotoCandidate:"https://wire.example/known-og.jpg"},
 {source:"Kaynak 2",title:"Amasya tarihi evleri hakkında bilgi",text,link:"https://second.example/amasya-2",verified:true}
];
assert.equal(C.extractSourcePhoto("<head><meta content='https://wire.example/known-og.jpg' property='og:image'></head>"),sources[0].sourcePhotoCandidate);
for(const bad of [
 "<body><meta property='og:image' content='https://wire.example/body.jpg'></body>",
 "<head><script>var fake=\"<meta property='og:image' content='https://wire.example/fake.jpg'>\"</script></head>",
 "<head><meta data-property='og:image' content='https://wire.example/fake.jpg'></head>",
 "<head><meta property='og:image' content='https://wire.example/photo.jpg?token=secret'></head>",
 "<head><meta property='og:image' content='http://wire.example/photo.jpg'></head>",
 "<head><meta property='og:image' content='https://127.0.0.1/private.jpg'></head>"
])assert.equal(C.extractSourcePhoto(bad),"");
const spec=C.plan("Amasya tarihi evleri ve şehir manzarası",sources);
assert.equal(spec.id,"amasya");
assert.equal(C.plan("Amasya'da kaza",sources),null);
assert.equal(C.plan("Amasya ve Kapadokya manzaraları",sources.map(s=>({...s,title:s.title+" Kapadokya"}))),null);
assert.equal(C.plan("Bilinmeyen kişi hakkında haberde gelişme",sources),null);
assert.equal(C.plan("Amasya tarihi evleri",sources.map(s=>({...s,verified:false}))),null);
const entry={
 ns:6,title:"File:Fixture-Amasya-city.jpg",imageinfo:[{
  descriptionurl:"https://commons.wikimedia.org/wiki/File:Fixture-Amasya-city.jpg",
  url:"https://upload.wikimedia.org/wikipedia/commons/1/12/Fixture-Amasya-city.jpg",
  thumburl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Fixture-Amasya-city.jpg/1280px-Fixture-Amasya-city.jpg",
  mediatype:"BITMAP",mime:"image/jpeg",width:1600,height:1000,thumbwidth:1280,thumbheight:800,size:1200000,
  extmetadata:{LicenseShortName:{value:"CC BY-SA 4.0"},LicenseUrl:{value:"https://creativecommons.org/licenses/by-sa/4.0/"},
   Artist:{value:"<a href='https://example.org'>Test Creator</a>"},AttributionRequired:{value:"true"},
   Attribution:{value:"Test Creator (custom attribution; check exact file page)"},ImageDescription:{value:"Photograph of Amasya historic city landscape"},
   Categories:{value:"Photographs of Amasya"},DateTimeOriginal:{value:"2020:03:24 12:00:00"},Credit:{value:"Own work"}}
 }]
};
const meta=C.normalizeCommons(entry,spec);
assert.ok(meta);assert.equal(meta.approved,false);assert.equal(meta.humanReviewRequired,true);
assert.equal(meta.author,"Test Creator");assert.equal(meta.license,"CC-BY-SA-4.0");
assert.equal(meta.photoDate,"2020-03-24");assert.ok(meta.attribution.includes("custom"));
const mutate=(fn)=>{const p=structuredClone(entry);fn(p,p.imageinfo[0],p.imageinfo[0].extmetadata);return p;};
for(const bad of [
 mutate((p,i,e)=>delete e.LicenseShortName),
 mutate((p,i,e)=>{e.LicenseShortName.value="CC BY-NC 4.0";}),
 mutate((p,i,e)=>{e.LicenseShortName.value="CC BY-ND 4.0";}),
 mutate((p,i,e)=>{e.LicenseUrl.value="https://evil.example/licenses/by-sa/4.0/";}),
 mutate((p,i,e)=>delete e.Artist),
 mutate((p,i,e)=>{e.Restrictions={value:"Personality rights"};}),
 mutate((p,i,e)=>{e.DeletionReason={value:"Copyright violation"};}),
 mutate((p,i,e)=>{e.UsageTerms={value:"Non-commercial only"};}),
 mutate((p,i,e)=>{e.AttributionRequired.value="false";}),
 mutate((p,i)=>{i.thumburl=i.thumburl.replace("1280px-Fixture","1280px-Unrelated");}),
 mutate((p,i)=>{i.descriptionurl=i.descriptionurl.replace("Fixture","Other");}),
 mutate((p,i)=>{i.url="https://evil.example/Fixture-Amasya-city.jpg";}),
 mutate((p,i)=>{i.mime="image/svg+xml";}),
 mutate((p,i)=>{i.thumbwidth=100;}),
 mutate((p,i,e)=>{e.ImageDescription.value="Photograph of a different place";e.Categories.value="Other cities";}),
 mutate((p,i,e)=>{e.ImageDescription.value="Portrait of person in Amasya";}),
 mutate((p,i,e)=>{e.ImageDescription.value="Amasya map and diagram";}),
 mutate((p,i,e)=>{e.ImageDescription.value="Amasya painting";}),
])assert.equal(C.normalizeCommons(bad,spec),null);
const cc0=mutate((p,i,e)=>{e.LicenseShortName.value="CC0";e.LicenseUrl.value="http://creativecommons.org/publicdomain/zero/1.0";e.AttributionRequired.value="false";delete e.DateTimeOriginal;});
assert.equal(C.normalizeCommons(cc0,spec).photoDate,"");
assert.equal(C.normalizeCommons(cc0,spec).license,"CC0-1.0");
const licenseCandidate={kind:"image",visualType:"photo",approved:true,embedPermission:true,commercialUse:true,photoRelevant:true,otherRightsChecked:true,
 relation:"archive",photoDate:"2020",contextEvidence:"Editör bu fotoğrafı haberin yeri ile ilişkilendirdi.",contextEvidenceUrl:"https://licensed.example/context",
 filePageUrl:"https://licensed.example/file-page",evidenceUrl:"https://licensed.example/rights",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",
 license:"CC-BY-4.0",author:"Örnek Eser Sahibi",alt:"Arşivden uygun fotoğraf",approvedBy:"Test Editörü",approvedDate:"2020-01-01",sourceUrl:sources[0].link,assetUrl:sources[0].sourcePhotoCandidate,origin:"source-photo"};
const alternative={...licenseCandidate,origin:"licensed-alternative",assetUrl:meta.assetUrl,filePageUrl:meta.filePageUrl,evidenceUrl:meta.filePageUrl,license:meta.license,licenseUrl:meta.licenseUrl,relation:"current-event",photoDate:"2020-03-24",eventDate:"2020-03-24"};
assert.equal(R.approvedImageDetails(sources,[alternative,licenseCandidate]).tier,"source-photo");
assert.equal(R.approvedImageDetails(sources,[alternative,{...licenseCandidate,approved:false}]).tier,"licensed-alternative");
assert.equal(R.approvedImageDetails(sources,[{...licenseCandidate,assetUrl:"https://wire.example/changed.jpg"},alternative]).tier,"licensed-alternative");
assert.equal(R.approvedImageDetails(sources,[{...licenseCandidate,assetUrl:"https://wire.example/changed.jpg"}]),null);
assert.equal(R.approvedImageDetails(sources,[{...licenseCandidate,origin:undefined}]).tier,"source-photo","önceki insan onaylı kayıt bozulmaz");
assert.equal(R.approvedImageDetails(sources,[meta]),null,"aday metadata izin değildir");
const special={...alternative,candidateId:"abcdef123456abcdef123456",specialAttributionRequired:true,attributionReviewed:true,attributionText:"Eser sahibinin istediği özel atıf",attributionLink:"https://licensed.example/attribution"};
assert.equal(R.approvedRecord({...special,attributionReviewed:false}),null);
assert.equal(R.approvedRecord({...special,attributionText:""}),null);
assert.ok(R.figureHtml(special).includes(special.attributionText)&&R.figureHtml(special).includes(special.attributionLink));
const content=B.composePost({title:"Örnek",htmlBody:"<p>Haber.</p>"},sources,meta);
assert.ok(!content.includes(meta.assetUrl)&&!content.includes(sources[0].sourcePhotoCandidate));
const mockedResponse=()=>Response.json({query:{pages:[entry]}});
let mockCalls=0;const request=async(url,options)=>{
 mockCalls++;
 const u=new URL(url);
 assert.equal(u.origin,"https://commons.wikimedia.org");assert.equal(u.pathname,"/w/api.php");
 assert.equal(u.searchParams.get("gsrlimit"),"5");assert.equal(u.searchParams.get("generator"),"search");
 assert.equal(u.searchParams.get("gsrnamespace"),"6");
 assert.ok(u.searchParams.get("iiprop").includes("extmetadata"));
 assert.equal(options.redirect,"error");assert.ok(options.headers["User-Agent"].includes("github.com/eyhabi/haberkadraji"));
 return mockedResponse();
};
async function test(){
 const now=Date.parse("2026-12-27T15:00:00Z"),state=C.emptyState(),ctx=C.context(state,request,()=>now);
 const ref=C.newsReference("Amasya tarihi evleri",sources);
 const res=await C.discover(ctx,{title:"Amasya tarihi evleri",sources,newsReference:ref});
 assert.equal(res.added,2);assert.equal(res.calls,1);
 assert.equal(state.candidates[0].priority,1);assert.equal(state.candidates[1].priority,2);
 assert.ok(state.candidates.every(x=>x.approved===false&&x.status==="review_pending"&&x.newsReference===ref));
 assert.equal(state.candidates[0].license,null);
 assert.equal(R.approvedImage(sources,state.candidates),null,"inceleme kuyruğu hak sicili değildir");
 assert.equal(await C.discover(ctx,{title:"Amasya tarihi evleri",sources,newsReference:ref}).then(x=>x.added),0);
 assert.equal(mockCalls,1);
 const newSource=sources.map((s,i)=>({...s,link:"https://new.example/story-"+i,sourcePhotoCandidate:""}));
 assert.equal(await C.discover(ctx,{title:"Amasya tarihi evleri",sources:newSource}).then(x=>x.calls),0);
 assert.equal(state.candidates.length,3);assert.equal(mockCalls,1,"cache across source URLs, candidates rebound but never approved");
 const other=sources.map(s=>({...s,title:"Bilinmeyen olaya ilişkin kişisel haber",sourcePhotoCandidate:"",text:text+" Bilinmeyen konu."}));
 assert.equal(await C.discover(ctx,{title:"Bilinmeyen olay",sources:other}).then(x=>x.calls),0);
 assert.equal(await C.discover(ctx,{title:"Amasya tarihi evleri",sources,selectedTier:"source-photo"}).then(x=>x.calls),0);
 assert.equal(await C.discover(ctx,{title:"Amasya tarihi evleri",sources,selectedTier:"licensed-alternative"}).then(x=>x.calls),0);
 const rate=C.emptyState();let rateCalls=0;
 const limited=C.context(rate,async()=>{rateCalls++;return new Response("",{status:429,headers:{"Retry-After":"10800"}});},()=>now);
 await C.discover(limited,{title:"Amasya tarihi evleri",sources});
 const sun=sources.map(s=>({...s,title:"Güneş paneli üretimi",text:"Güneş paneli "+text,sourcePhotoCandidate:""}));
 await C.discover(limited,{title:"Güneş paneli üretimi",sources:sun});
 assert.equal(rateCalls,1);assert.ok(rate.blockedUntil>=now+10800e3);
 const next=C.context(rate,async()=>{throw Error("should not query during Retry-After");},()=>now+3600e3);
 assert.equal((await C.discover(next,{title:"Güneş paneli üretimi",sources:sun})).calls,0);
 const bounded=C.context(C.emptyState(),request,()=>now);
 await C.discover(bounded,{title:"Amasya tarihi evleri",sources});
 await C.discover(bounded,{title:"Güneş paneli üretimi",sources:sun});
 const tram=sources.map(s=>({...s,title:"Tramvay işletmesi",text:"Tramvay "+text,sourcePhotoCandidate:""}));
 assert.equal((await C.discover(bounded,{title:"Tramvay işletmesi",sources:tram})).calls,0);
 assert.equal(bounded.calls,2);
 // Actual processCluster entry: source and AI are mocked, Commons metadata mocked,
 // Blogger receives a draft with no candidate image, no ImgBB or image byte request.
 let calls=[];
 const article="<html><head><meta property='og:image' content='"+sources[0].sourcePhotoCandidate+"'></head><body><article><p>"+text+"</p></article></body></html>";
 const paragraphs="<p>Amasya tarihi evleri şehir dokusunun önemli bir parçasıdır. "+("Yapıların genel görünümü yerleşimin kültürel karakterini yansıtır. "+"Okurlar bölgenin yerel mimari özelliklerini farklı kaynaklarla inceleyebilir. ").repeat(16)+"</p><h2>Şehir dokusu</h2><p>Yerel yapıların görünümü çeşitlilik taşır.</p><h2>Kültürel bağlam</h2><p>Bilgilendirme amaçlı örnek metin.</p>";
 global.fetch=async(url,options)=>{
  const u=String(url);calls.push(u);
  if(u===sources[0].link||u===sources[1].link)return {ok:true,url:u,text:async()=>article};
  if(u.startsWith("https://generativelanguage.googleapis.com/")){
   assert.ok(!JSON.stringify(options).includes("wire.example"));
   return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:"Amasya tarihi evleri ve şehir dokusunun genel görünümü",focusKeyword:"Amasya tarihi evleri",metaDescription:"Amasya tarihi evleri ve şehir dokusu üzerine örnek bir haber. Bölgenin mimari görünümü farklı kaynakların bilgileriyle ele alınıyor.",htmlBody:paragraphs,labels:["Gündem","Amasya"]})}]}}]});
  }
  if(u.startsWith("https://commons.wikimedia.org/w/api.php?"))return mockedResponse();
  if(u.startsWith("https://www.googleapis.com/blogger/")){
   assert.ok(u.endsWith("isDraft=true"));
   const data=JSON.parse(options.body);
   assert.ok(!data.content.includes("wire.example")&&!data.content.includes("commons.wikimedia.org/wiki/File:"));
   return Response.json({id:"offline-draft",url:"https://haberkadraji.blogspot.com/",labels:data.labels});
  }
  throw Error("Unexpected URL "+u);
 };
 const h={items:[]},stats={skip:[],draft:0,live:0};
 const cctx=C.context(C.emptyState(),global.fetch,()=>now);
 const cluster={title:"Amasya tarihi evleri",category:"Gündem",items:sources.map(s=>({title:s.title,link:s.link,source:s.source,desc:text}))};
 assert.equal(await B.processCluster(cluster,h,"fake",stats,[],cctx),true);
 assert.equal(stats.draft,1);assert.equal(stats.live,0);assert.equal(h.items[0].visualTier,"text-only");
 assert.ok(cctx.state.candidates.every(c=>c.approved===false&&c.newsReference===h.items[0].newsReference));
 assert.ok(calls.every(u=>u===sources[0].link||u===sources[1].link||u.startsWith("https://generativelanguage.googleapis.com/")||u.startsWith("https://commons.wikimedia.org/w/api.php?")||u.startsWith("https://www.googleapis.com/blogger/")||u.startsWith("https://raw.githubusercontent.com/eyhabi/haberkadraji/f324ac2ad1e6cb99858f834069e087e8b0ab6d01/assets/editorial-fallback/")));
 assert.equal(cctx.calls,1);
 assert.equal(liveCalls,0);
 console.log("P0c: kaynak fotoğrafı / onaylı alternatif / B kapısı, strict Commons metadata, aday kuyruğu, cache/dedup, Retry-After, taslak ilişki ve mock end-to-end geçti.");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
