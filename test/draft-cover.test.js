"use strict";
const assert=require("node:assert/strict");
process.env.PUBLISH="live";process.env.MULTI_SOURCE_ONLY="1";delete process.env.DRY_RUN;
process.env.BLOG_ID="offline";process.env.GEMINI_KEYS="offline-placeholder";process.env.PROVIDER_ORDER="gemini";process.env.IMGBB_KEY="offline-not-real";
const O=require("../lib/official-sources.js"),B=require("../run.js"),HB=require("../lib/shared.js"),Card=require("../lib/editorial-cover.js");
const feed=O.feeds().find(f=>f.id==="official-ecb-stat");
const url="https://www.ecb.europa.eu/press/stats/bop/2026/html/ecb.bp261218~1f96d514d0.en.html";
const date=new Date(Date.now()-3600000).toISOString();
const evidence="The official release describes the monthly balance of payments of the euro area and explains measurement coverage. This synthetic fixture is not an actual statistic; it is used to test the protection of a draft.";
const rss='<rss><channel><item><title>Euro area monthly balance of payments</title><link>'+url+'</link><pubDate>'+date+'</pubDate><description>'+evidence+'</description></item></channel></rss>';
const items=O.parseOfficialFeed(rss,feed);
assert.equal(items.length,1);
const draft={title:"Avrupa Merkez Bankası ödemeler dengesi verilerini duyurdu",focusKeyword:"Avrupa Merkez Bankası",metaDescription:"Avrupa Merkez Bankası ödemeler dengesi verilerini duyurdu. Açıklamada ölçüm kapsamı ve verilerin hangi amaçla kullanıldığı ele alındı.",htmlBody:"<p>Avrupa Merkez Bankası ödemeler dengesi hakkında bir açıklama yayımladı. "+("Duyuru kapsamında ölçüm döneminin doğru aktarılması önem taşıyor. Okurlar kurumun yayımladığı açıklamayı kaynak bilgisi ile birlikte inceleyebilir. ").repeat(16)+"</p><h2>Veri kapsamı</h2><p>Özgün açıklama temel alınmıştır.</p><h2>Kaynak bağlamı</h2><p>Bu bir test özeti.</p>",labels:["Ekonomi","ECB"]};
let uploads=0,writes=0,privatePayloads=0;
global.fetch=async(u,opts)=>{
 const urlString=String(u);
 if(urlString===url)return new Response("<html><head><meta property='og:image' content='https://unapproved.example/protected.jpg'></head><body><main><article><p>"+evidence+"</p></article></main></body></html>");
 if(urlString.startsWith("https://generativelanguage.googleapis.com/"))return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(draft)}]}}]});
 if(urlString==="https://api.imgbb.com/1/upload"){
  uploads++;assert.equal(opts.body.get("key"),"offline-not-real");
  assert.match(opts.body.get("name"),/^hk-original-[a-f0-9]{20}$/);
  const png=Buffer.from(opts.body.get("image"),"base64");
  assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);
  assert.ok(!png.includes(Buffer.from(draft.title))&&!png.includes(Buffer.from("unapproved.example")));
  return Response.json({success:true,status:200,data:{url:"https://i.ibb.co/demo/hk-original-test.png",width:"1200",height:"630",expiration:"0",image:{mime:"image/png"}}});
 }
 if(urlString.startsWith("https://www.googleapis.com/blogger/")){
  writes++;assert.ok(urlString.endsWith("isDraft=true"));const out=JSON.parse(opts.body);
  assert.ok(out.content.includes("https://i.ibb.co/demo/hk-original-test.png"));
  assert.ok(out.content.includes("Temsili, özgün illüstrasyon"));
  assert.ok(!out.content.includes("unapproved.example"));
  return Response.json({id:"offline",labels:out.labels});
 }
 privatePayloads++;throw Error("Unexpected network target");
};
async function test(){
 const hist={items:[]},stats={draft:0,live:0,skip:[]};
 assert.equal(await B.processCluster(HB.clusterItems(items)[0],hist,"offline",stats,[],null),true);
 assert.equal(stats.draft,1);assert.equal(stats.live,0);assert.equal(uploads,1);assert.equal(writes,1);assert.equal(privatePayloads,0);
 assert.equal(hist.items[0].visualTier,"B-original");assert.equal(hist.items[0].draft,true);
 // A duplicate, even with a new stats context, is blocked before any second card upload.
 assert.equal(await B.processCluster(HB.clusterItems(items)[0],hist,"offline",{draft:0,live:0,skip:[]},[],null),false);
 assert.equal(uploads,1);assert.equal(writes,1);
 // Budget counts attempts, including hosting errors, and never calls the uploader for dry,
 // below quality, already covered, or missing key cases.
 let attempts=0;const budget={};
 const input={image:null,expectedScore:90,sensitive:false,category:"Ekonomi",stats:budget,key:"offline",dry:false,fallback:async()=>null,create:async(d,k)=>{
  attempts++;assert.equal(d.category,"Ekonomi");assert.match(d.title,/^Haber Kadrajı [a-f0-9]{32}$/);assert.equal(k,"offline");return null;
 }};
 for(const v of [{dry:true},{expectedScore:0},{key:""},{image:{already:true}}])await B.maybeCreateCover({...input,...v});
 assert.equal(attempts,0);
 for(let i=0;i<8;i++)await B.maybeCreateCover(input);
 assert.equal(attempts,1);assert.equal(budget.coverAttempts,1);assert.equal(budget.coverUploadDisabled,true);
 assert.equal(await B.maybeCreateCover({...input,stats:{},category:null,create:async(d)=>{assert.equal(d.category,"Haber");return null;}}),null);
 assert.equal(await B.maybeCreateCover({...input,stats:{},sensitive:true,create:async(d)=>{assert.equal(d.category,"Haber");return null;}}),null);
 assert.equal(B.liveAllowed({seoValid:true,publish:"live",score:100,sensitive:false,sourceCount:1,reviewedCount:0,orig:0,copied:false,image:{kind:"original-editorial-card"}}),false);
 console.log("Taslak B görseli, tek resmî kaynak taslakta kalır; mükerrer, güvenli kategori, deneme üst sınırı ve yayın kapısı geçti.");
}
test().catch(e=>{console.error(e);process.exitCode=1;});

