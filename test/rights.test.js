"use strict";
const assert=require("node:assert/strict");
process.env.DRY_RUN="1";
process.env.MEDIA_MODE="gallery";
process.env.PUBLISH="live";
process.env.BLOG_ID="offline";
process.env.GEMINI_KEYS="offline-placeholder";
process.env.PROVIDER_ORDER="gemini";
let calls=[];
global.fetch=async url=>{calls.push(String(url));throw new Error("Network disabled in offline rights tests");};
const B=require("../run.js");
const R=require("../lib/rights.js");
const html="<p>Haber metni</p><img src='https://wire.example/protected.jpg'><video src='https://wire.example/protected.mp4'>korumalı video</video>"+
  "&amp;lt;iframe src=&amp;quot;https://wire.example/embed&amp;quot;&amp;gt;x&amp;lt;/iframe&amp;gt;"+
  "&#60;img src='https://wire.example/encoded.png'&#62;<picture><source srcset='https://wire.example/large.png'><img src='https://wire.example/small.png'></picture>"+
  "<svg><image href='https://wire.example/svg.png'/></svg><figure><img src='https://wire.example/gallery.png'><figcaption>Görsel altyazısı</figcaption></figure>"+
  "<p style='background:url(https://wire.example/background.jpg)' onclick='bad()'>Metin <a href='https://wire.example/linked.mp4'>bağlantı</a></p>"+
  "<script>fetch('https://wire.example/script.js')</script><img srcset=https://wire.example/unquoted.png><object data=https://wire.example/object.mp4></object>";
const feed='<rss><channel><item><title>Örnek haber</title><link>https://source.example/news-1</link><description><![CDATA['+html+']]></description>'+
  '<enclosure url="https://wire.example/enclosure.jpg" type="image/jpeg"/><media:content url="https://wire.example/clip.mp4"/></item></channel></rss>';
const info={name:"Birinci Kaynak",id:"fixture",cat:"Gündem"};
const items=B.parseFeed(feed,info);
assert.equal(items.length,1);
assert.equal(items[0].rssImage,"");
assert.equal(items[0].video,undefined);
assert.ok(!/wire\.example|Görsel altyazısı|korumalı video/.test(items[0].desc));
assert.equal(B.parseFeed(feed,{...info,galleryIndex:true}).length,0);
assert.equal(B.parseFeed(feed,{...info,name:"TRT Haber Video"}).length,0);
assert.equal(B.parseFeed(feed,{...info,name:"Anadolu Ajansı"}).length,0);
assert.equal(B.parseFeed(feed.replace("https://source.example/news-1","https://www.aa.com.tr/news"),info).length,0);
assert.equal(B.parseFeed(feed.replace("Haber metni","Kaynak: AA"),info).length,0);
assert.equal(B.parseFeed(feed.replace("news-1","galeri/fixture"),info).length,0);
assert.ok(!/wire\.example|Görsel altyazısı/.test(B.mainText("<article>"+html+"</article>")));
assert.ok(!/wire\.example|Görsel altyazısı|<(?:img|video|iframe|svg|picture|object|script)|style=|onclick=/.test(R.cleanModelBody(html)));
assert.ok(!R.cleanModelBody("<p>Görsel: Uydurma kaynak</p><p>Haber.</p>").includes("Uydurma"));
assert.equal(R.cleanModelBody("&lt;img src=evil&gt;<p data-url=evil>Yazı</p>"),"<p>Yazı</p>");
assert.equal(R.articleUrl("https://wire.example/protected.mp4"),"");
const text="Birinci kaynak editöre ayrı bir açıklama ile haber olgularını bildiriyor. Kaynak metni içinde korunmuş açıklama ve olayın temel ayrıntıları bulunuyor.";
const sources=[
 {source:"Birinci Kaynak", title:"Olay hakkında açıklama",link:"https://source.example/news-1",text,verified:true,image:"https://wire.example/protected.jpg"},
 {source:"İkinci Kaynak", title:"Kurul haberi",link:"https://second.example/news-2",text,verified:true,media:{mp4:"https://wire.example/protected.mp4"}}
];
assert.equal(R.approvedImage(sources),null);
const approved={kind:"image",visualType:"photo",approved:true,embedPermission:true,commercialUse:true,photoRelevant:true,otherRightsChecked:true,relation:"archive",photoDate:"2020",contextEvidence:"Editör fotoğrafın aynı yerle ilişkisini belgeledi.",contextEvidenceUrl:"https://licensed.example/context",filePageUrl:"https://licensed.example/file-page",assetUrl:"https://licensed.example/cover.jpg",
 sourceUrl:sources[0].link,evidenceUrl:"https://licensed.example/rights",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",
 license:"CC-BY-4.0",author:"Örnek Eser Sahibi",alt:"Doğrulanmış örnek kapak",approvedBy:"Test Editörü",approvedDate:"2020-01-01"};
assert.equal(R.approvedImage(sources,[approved]).assetUrl,approved.assetUrl);
for(const bad of [{...approved,approved:false},{...approved,commercialUse:false},{...approved,embedPermission:false},{...approved,author:""},
 {...approved,sourceUrl:"https://unrelated.example/news"},{...approved,license:"CC-BY-NC-4.0"},{...approved,licenseUrl:"http://invalid.example"},{...approved,assetUrl:"https://wire.example/protected.mp4"},
 {...approved,photoRelevant:false},{...approved,otherRightsChecked:false},{...approved,visualType:"illustration"},{...approved,relation:"current-event"},
 {...approved,contextEvidence:""},{...approved,contextEvidenceUrl:""},{...approved,filePageUrl:""},{...approved,photoDate:"2020-02-31"}]){
 assert.equal(R.approvedImage(sources,[bad]),null);
}
assert.equal(R.approvedImage(sources.map(s=>({...s,verified:false})),[approved]),null);
const commons={...approved,filePageUrl:"https://commons.wikimedia.org/wiki/File:Sample-city.jpg",
 assetUrl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Sample-city.jpg/1280px-Sample-city.jpg",
 evidenceUrl:"https://commons.wikimedia.org/wiki/File:Sample-city.jpg",
 license:"CC0-1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"};
assert.ok(R.approvedRecord(commons));
assert.equal(R.approvedRecord({...commons,assetUrl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Other.jpg/1280px-Other.jpg"}),null);
assert.equal(R.approvedRecord({...commons,assetUrl:"https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Sample-city.jpg/1280px-Other.jpg"}),null);
assert.equal(R.approvedRecord({...commons,assetUrl:"https://not-wikimedia.example/Sample-city.jpg"}),null);
const current={...approved,relation:"current-event",photoDate:"2020-01-01",eventDate:"2020-01-01"};
assert.equal(R.approvedImage(sources,[approved,current]).relation,"current-event");
assert.equal(R.approvedRecord({...current,eventDate:"2020-01-02"}),null);
const credit=R.figureHtml(approved);
assert.ok(credit.includes(approved.author)&&credit.includes(approved.licenseUrl)&&credit.includes(approved.evidenceUrl)&&credit.includes(approved.filePageUrl));
assert.ok(credit.includes("Arşiv fotoğrafı")&&credit.includes("Çekim: 2020"));
assert.ok(R.figureHtml({...approved,relation:"representative",photoDate:""}).includes("Temsili fotoğraf · Çekim tarihi belirtilmedi"));
const body=B.composePost({title:"Örnek",metaDescription:"Özet",htmlBody:html},sources,approved,[],html,html,html);
assert.ok(!/wire\.example|licensed\.example|<(?:img|video|iframe|svg|picture|object)|"image":/.test(body));
assert.ok(body.includes(sources[0].link)&&body.includes(sources[1].link)&&body.includes("Kaynaklar"));
assert.ok(!body.includes("Görsel:"));
assert.ok(R.copiedRun("<p>"+text+"</p>",sources));
assert.equal(R.copiedRun("<p>Burada yeni bir özgün cümle var.</p>",sources),false);
assert.equal(R.independentSources(sources),2);
const reviews=sources.map(s=>({approved:true,factsOnly:true,commercialEditorialUseChecked:true,sourceName:s.source,origin:new URL(s.link).origin,evidenceUrl:s.link,reviewedBy:"Test Editörü",reviewedDate:"2020-01-01"}));
assert.equal(R.reviewedSourceCount(sources),0);
assert.equal(R.reviewedSourceCount(sources,reviews),2);
assert.equal(R.reviewedSourceCount([{...sources[0],verified:false},sources[1]],reviews),1);
assert.equal(R.reviewedSourceCount(sources,reviews.map(r=>({...r,factsOnly:false}))),0);
const gate={seoValid:true,publish:"live",score:100,sensitive:false,sourceCount:2,reviewedCount:2,orig:0.02,copied:false,image:approved};
assert.equal(B.liveAllowed(gate),true);
for(const bad of [{image:null},{reviewedCount:0},{sourceCount:1},{copied:true},{sensitive:true},{publish:"draft"},{orig:0.2},{score:80}]){
 assert.equal(B.liveAllowed({...gate,...bad}),false);
}
async function test(){
 await B.main(); // actual gallery/video entry point must return before any API or media requests
 assert.equal(calls.length,0);
 global.fetch=async url=>{calls.push(String(url));assert.equal(url,"https://source.example/news-1");return {ok:true,url,text:async()=>"<article>"+html+"</article>"};};
 assert.ok(!/wire\.example/.test((await B.articleContext(items[0])).text));
 assert.equal(calls.length,1);  // one mocked article fetch; no media fetch
 // End-to-end dry-run: only article and fake model responses are permitted; Blogger/ImgBB/others never called.
 calls=[];
 const article="Belediye komisyonu bu hafta halka açıklama yaptı. Görüşülen öneriler ve farklı değerlendirmeler kamuoyu ile paylaşıldı. Kararların ayrıntılarını daha sonra yayımlayacağını belirtti.";
 const paragraphs="<p>Kent meclisi kamuoyuna bir duyuru sundu. "+("Yönetim gelecek toplantıda gündemi ayrıntılı olarak değerlendirecek. "+"Konu kamu hizmetlerinin daha düzenli ele alınmasına ilişkin bir çalışmadır. ").repeat(16)+"</p><h2>Açıklamanın içeriği</h2><p>Bilgilendirme yapıldı.</p><h2>Süreç</h2><p>Gündem değerlendirilecek.</p>";
 global.fetch=async(url,options)=>{
   calls.push(String(url));
   if(url===sources[0].link||url===sources[1].link)return {ok:true,url,text:async()=>"<article><p>"+article+"</p><img src='https://wire.example/hidden.jpg'></article>"};
   if(String(url).startsWith("https://generativelanguage.googleapis.com/")){
     assert.ok(!JSON.stringify(options).includes("wire.example"));
     return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:"Kent meclisi duyurusu hakkında kamuoyuna açıklama yapıldı",focusKeyword:"Kent meclisi",metaDescription:"Kent meclisi kamuoyuna yeni açıklamasını iletti. Duyuru kapsamında gündemin değerlendirilme aşamasının ilerleyen günlerde süreceği belirtildi.",htmlBody:paragraphs+"<img src='https://wire.example/model.jpg'>",labels:["Gündem","Yerel Yönetim"]})}]}}]});
   }
   throw Error("Unexpected URL "+url);
 };
 const cluster={title:"Geçici fixture",category:"Gündem",items:sources.map(s=>({source:s.source,title:s.title,link:s.link,desc:article}))};
 const hist={items:[]},stats={skip:[],draft:0,live:0};
 assert.equal(await B.processCluster(cluster,hist,"offline",stats,[]),true);
 assert.equal(stats.draft,1);assert.equal(stats.live,0);assert.equal(hist.items[0].draft,true);
 assert.equal(calls.length,3);assert.ok(calls.every(u=>u===sources[0].link||u===sources[1].link||u.startsWith("https://generativelanguage.googleapis.com/")));
 console.log("P0 telif kapısı: RSS, model HTML, medya sicili, kaynak sicili, taslak ve sıfır gerçek ağ çağrısı testleri geçti.");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
