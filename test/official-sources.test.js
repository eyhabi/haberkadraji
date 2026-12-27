"use strict";
const assert=require("node:assert/strict");
process.env.DRY_RUN="1";process.env.PUBLISH="live";process.env.MULTI_SOURCE_ONLY="1";
process.env.BLOG_ID="offline";process.env.GEMINI_KEYS="offline-placeholder";process.env.PROVIDER_ORDER="gemini";
const O=require("../lib/official-sources.js"),X=require("../lib/feed-xml.js"),R=require("../lib/rights.js"),B=require("../run.js"),HB=require("../lib/shared.js");
const manifest=require("../data/official-source-candidates.json");
let trueNetwork=0;global.fetch=async()=>{trueNetwork++;throw Error("Network disabled");};
const e=O.feeds().find(f=>f.id==="official-eurostat-atom"),ecb=O.feeds().find(f=>f.id==="official-ecb-stat"),pr=O.feeds().find(f=>f.id==="official-ecb-press"),gov=O.feeds().find(f=>f.id==="official-govuk-turkiye");
assert.equal(manifest.candidates.length,4);
for(const def of O.DEFINITIONS){
 const c=manifest.candidates.find(x=>x.officialSourceId===def.id);
 assert.ok(c&&c.feedUrl===def.url&&c.scope===def.scope&&c.termsUrl===def.termsUrl&&c.approved===false&&c.status==="review_pending");
}
const date=new Date(Date.now()-3600000).toISOString();
const EuroLink="https://ec.europa.eu/eurostat/product?code=ddn-20261223-3",EuroCanonical="https://ec.europa.eu/eurostat/en/web/products-eurostat-news/w/ddn-20261223-3",
 EcbRaw="https://www.ecb.europa.eu//press/stats/bop/2026/html/ecb.bp261218~1f96d514d0.en.html",
 EcbCanonical="https://www.ecb.europa.eu/press/stats/bop/2026/html/ecb.bp261218~1f96d514d0.en.html",
 Press="https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr261218~fixture.en.html",
 Gov="https://www.gov.uk/government/news/uk-and-turkey-fixture-news";
const xmlQuote="Turkey and EU statistical data fixture. The release provides a period of measurement, the unit of account and a publicly available statement from the official institution. These are synthetic facts.";
function atom(title,url,dt=date,kind="published"){
 return '<atom:feed xmlns:atom="http://www.w3.org/2005/Atom"><atom:entry><atom:title>'+title+'</atom:title>'+
 '<atom:link rel="self" href="https://evil.example/incorrect"/><atom:link type="image/jpeg" href="https://evil.example/media.jpg" rel="enclosure"/>'+
 '<atom:link rel="alternate" href="https://evil.example/other" hreflang="de"/><atom:link href="'+url.replace(/&/g,"&amp;")+'" type="text/html" hreflang="en" rel="alternate"/>'+
 '<atom:'+kind+'>'+dt+'</atom:'+kind+'><atom:summary><![CDATA[<p>'+xmlQuote+'</p><img src="https://evil.example/photo.jpg">]]></atom:summary></atom:entry></atom:feed>';
}
function rss(title,url,dt=date){
 return '<rss><channel><item><title>'+title+'</title><link>'+url+'</link><pubDate>'+dt+'</pubDate><description><![CDATA[<p>'+xmlQuote+'</p>]]></description><enclosure url="https://evil.example/image.jpg"/></item></channel></rss>';
}
const a=O.parseOfficialFeed(atom("Turkey statistical update",EuroLink),e);
assert.equal(a.length,1);assert.equal(a[0].link,EuroLink);assert.equal(a[0].sourceDate,date);
assert.equal(a[0].sourceDateKind,"published");assert.ok(!a[0].desc.includes("evil.example"));
assert.equal(O.parseOfficialFeed(atom("Turkey statistical update",EuroLink,date,"updated"),e)[0].sourceDateKind,"updated");
assert.equal(O.parseOfficialFeed(atom("wrong scope","https://ec.europa.eu/eurostat/other/path"),e).length,0);
assert.equal(O.parseOfficialFeed(atom("wrong query",EuroLink+"&token=private"),e).length,0);
assert.equal(O.parseOfficialFeed(atom("old data",EuroLink,"2020-01-01T00:00:00Z"),e).length,0);
assert.equal(O.parseOfficialFeed(atom("future date",EuroLink,"2099-01-01T00:00:00Z"),e).length,0);
assert.equal(O.parseOfficialFeed("<!DOCTYPE malicious>"+atom("bad",EuroLink),e).length,0);
assert.equal(O.parseOfficialFeed(atom("USA statistics",EuroLink),e).length,0);
assert.ok(O.sameRelease(e.id,EuroLink,EuroCanonical));assert.ok(!O.sameRelease(e.id,EuroLink,EuroCanonical.replace("-3","-4")));
assert.ok(O.sameRelease(e.id,"https://ec.europa.eu/eurostat/product?code=4-18122026-ap","https://ec.europa.eu/eurostat/en/web/products-euro-indicators/w/4-18122026-ap"));
const stat=O.parseOfficialFeed(rss("ECB balance of payments release",EcbRaw),ecb);
assert.equal(stat.length,1);assert.equal(stat[0].link,EcbCanonical);
assert.equal(O.parseOfficialFeed(rss("ECB working paper",EcbRaw),ecb).length,0);
assert.equal(O.parseOfficialFeed(rss("Interview","https://www.ecb.europa.eu/press/inter/date/2026/html/ecb.in~1.en.html"),ecb).length,0);
assert.equal(O.parseOfficialFeed(rss("ECB press release",Press),pr).length,1);
const g=O.parseOfficialFeed(atom("Turkey cooperation announcement",Gov),gov);
assert.equal(g.length,1);
assert.equal(O.parseOfficialFeed(atom("Turkey speech","https://www.gov.uk/government/speeches/turkey-speech"),gov).length,0);
const badFeed={...e,url:"https://evil.example/feed"};
assert.equal(O.parseOfficialFeed(atom("Turkey statistical update",EuroLink),badFeed).length,0);
assert.equal(B.eligibleCluster({sourceCount:1,items:a},true),true);
assert.equal(B.eligibleCluster({sourceCount:1,items:[{title:"Generic single source",link:"https://news.example/item"}]},true),false);
const regular={sourceCount:3,items:[],ts:Date.now()}, gcl={sourceCount:1,items:g,ts:Date.now()},ecl={sourceCount:1,items:a,ts:Date.now()-1000};
assert.equal(B.prioritizeOfficial([regular,gcl,ecl])[0],regular);
assert.equal(B.prioritizeOfficial([regular,gcl,ecl])[1],gcl);
assert.equal(B.prioritizeOfficial([regular,gcl,ecl],{items:[{primaryOnly:true,officialSources:[{id:gov.id}]}]})[1],ecl);
const testNow=Date.parse("2026-12-27T18:30:00Z");
assert.equal(O.parseOfficialFeed(rss("ECB press release",Press,"2026-12-21T11:00:00Z"),pr,testNow).length,0);
assert.equal(O.parseOfficialFeed(rss("ECB press release",Press,"2026-12-24T18:30:00Z"),pr,testNow).length,1);
assert.equal(O.parseOfficialFeed(rss("ECB press release",Press,"2026-12-24T18:29:59Z"),pr,testNow).length,0);
const sourceText="The official release describes Turkey and European statistical data for a defined measurement period. The published value is presented in percentage points and the text states the exact measurement period. This synthetic fixture is not an actual statistic and is only used to test a factual draft.";
const html="<html><head><meta property='og:image' content='https://evil.example/forbidden.jpg'></head><body><main><article><p>"+sourceText+"</p></article></main></body></html>";
const accepted=O.verifyArticle(a[0],EuroCanonical,html,B.mainText);
const updated={...a[0],sourceDateKind:"updated"};
assert.equal(O.verifyArticle(updated,EuroCanonical,html,B.mainText),null);
assert.equal(O.verifyArticle(updated,EuroCanonical,html.replace("<head>","<head><meta property='article:published_time' content='2020-01-01'>"),B.mainText),null);
assert.ok(O.verifyArticle(updated,EuroCanonical,html.replace("<head>","<head><meta property='article:published_time' content='"+date+"'>"),B.mainText));
assert.ok(accepted.verified&&accepted.official);
assert.equal(accepted.sourcePhotoCandidate,"");
assert.equal(accepted.official.termsUrl,O.DEFINITIONS[0].termsUrl);
assert.equal(accepted.official.articleUrl,EuroCanonical);
assert.equal(O.verifyArticle(a[0],"https://evil.example/copy",html,B.mainText),null);
assert.equal(O.verifyArticle(a[0],EuroCanonical,"<body>"+sourceText+"</body>",B.mainText),null);
assert.equal(O.verifyArticle(a[0],EuroCanonical,html.replace("Turkey and","China and"),B.mainText),null);
assert.equal(O.verifyArticle(a[0],EuroCanonical,html.replace("The official release","Source: Reuters. The official release"),B.mainText),null);
assert.equal(O.verifyArticle(stat[0],EcbCanonical,html.replace("<head>","<head><meta content='Named private author' name='author'>"),B.mainText),null);
assert.ok(O.verifyArticle(stat[0],EcbCanonical,html.replace("<head>","<head><meta name='author' content='European Central Bank'>"),B.mainText));
assert.equal(O.verifyArticle(stat[0],EcbCanonical,html.replace("<head>","<head><meta name='author' content='European Central Bank private author'>"),B.mainText),null);
assert.equal(O.verifyArticle(stat[0],EcbCanonical,html.replace("<head>",`<head><script type="application/ld+json">{"@type":"NewsArticle","author":{"@type":"Person","name":"ECB"}}</script>`),B.mainText),null);
assert.equal(O.verifyArticle(g[0],Gov,html.replace("<head>","<head><meta name='author' content='Named private author'>"),B.mainText),null);
assert.equal(O.verifyArticle(g[0],Gov,html.replace(/Turkey/g,"France"),B.mainText)!==null,true,"actual article title supplies Turkey nexus");
const noTurkey={...g[0],title:"Foreign cooperation statement"};
assert.equal(O.verifyArticle(noTurkey,Gov,html.replace(/Turkey/g,"France"),B.mainText),null);
const s1={source:e.name,title:a[0].title,link:EuroLink,text:accepted.text,verified:true,official:accepted.official};
const sameDomain={...s1,source:"Different eurostat label",link:"https://other.europa.eu/another"};
const reporting={source:"Independent named publisher",title:"Eurostat data report",link:"https://news.example/article",text:"Eurostat data report. "+sourceText,verified:true};
const other={source:"Independent research office",title:"Own independent release",link:"https://another.example/article",text:sourceText,verified:true};
assert.equal(R.independentSources([s1,sameDomain]),1);
assert.equal(R.independentSources([s1,reporting]),1);
assert.equal(R.independentSources([s1,other]),2);
const reviewed={approved:true,factsOnly:true,commercialEditorialUseChecked:true,origin:e.origin||"https://ec.europa.eu",sourceName:e.name,evidenceUrl:accepted.official.termsUrl,reviewedBy:"Fixture Editor",reviewedDate:"2020-01-01",
 officialSourceId:e.id,feedUrl:e.url,scope:accepted.official.scope,individualExceptionsChecked:true,dataScopeChecked:true};
assert.equal(R.reviewedSourceCount([s1],[reviewed]),0,"feed-level flags alone cannot grant exact release use");
Object.assign(reviewed,{releaseUrl:accepted.official.articleUrl,releaseSourceDate:accepted.official.sourceDate,releaseEvidenceSha256:accepted.official.releaseEvidenceSha256});
assert.match(reviewed.releaseEvidenceSha256,/^[a-f0-9]{64}$/);
assert.equal(R.reviewedSourceCount([s1],[reviewed]),1);
assert.equal(R.reviewedSourceCount([s1],[{...reviewed,releaseUrl:EuroLink}]),0);
assert.equal(R.reviewedSourceCount([s1],[{...reviewed,releaseSourceDate:"2026-12-25T00:00:00.000Z"}]),0);
const modified=O.verifyArticle(a[0],EuroCanonical,html.replace("synthetic fixture","modified fixture"),B.mainText);
assert.notEqual(modified.official.releaseEvidenceSha256,accepted.official.releaseEvidenceSha256);
assert.equal(R.reviewedSourceCount([{...s1,official:modified.official}],[reviewed]),0);
assert.equal(R.reviewedSourceCount([s1],[{...reviewed,scope:"all eurostat"}]),0);
assert.equal(R.reviewedSourceCount([s1],[{...reviewed,individualExceptionsChecked:false}]),0);
assert.equal(R.reviewedSourceCount([s1],[]),0);
assert.deepEqual(O.unmatchedNumericTokens({title:s1.official.sourceDate.slice(0,4),htmlBody:"<p>1,2</p>"},[{...s1,text:s1.text+" The value is 1.2."}]),[]);
assert.deepEqual(O.unmatchedNumericTokens({title:"999999",htmlBody:"<p>99</p>"},[s1]),["999999","99"]);
const prompt=B.buildPrompt({category:"Gündem"},[s1]);
assert.ok(prompt.includes("RESMİ BİRİNCİL DUYURU")&&prompt.includes(date)&&prompt.includes("istatistik dönemi değildir")&&prompt.includes("yüzde puan"));
const composed=B.composePost({title:"Örnek",metaDescription:"Özet",htmlBody:"<p>Örnek olgu.</p>"},[s1],null);
assert.ok(composed.includes(EuroCanonical)&&composed.includes(accepted.official.termsUrl)&&composed.includes("Akış yayın tarihi")&&composed.includes("Erişim:")&&!composed.includes("evil.example"));
async function test(){
 let redirects=0;
 let ctx=await O.fetchArticle(a[0],async(url,opts)=>{redirects++;assert.equal(opts.redirect,"manual");
  if(url===EuroLink)return new Response("",{status:302,headers:{location:EuroCanonical}});
  assert.equal(url,EuroCanonical);return new Response(html,{status:200});
 },B.mainText);
 assert.equal(redirects,2);assert.ok(ctx?.verified&&ctx.official);
 redirects=0;
 for(const target of ["https://evil.example/stolen",EuroCanonical.replace("-3","-4")]){
  const v=await O.fetchArticle(a[0],async(url)=>{redirects++;assert.equal(url,EuroLink);return new Response("",{status:302,headers:{location:target}});},B.mainText);
  assert.equal(v,null);
 }
 assert.equal(redirects,2,"invalid redirect never fetched");
 // Exact main entry: official feed fixture, same-release redirect, model fixture. Dry-run never calls Blogger, ImgBB, Commons or history writes.
 const visited=[];
 const body="<p>Türkiye ve Avrupa istatistik verileri resmî duyuruda ele alındı. "+("Duyuru kapsamında ölçüm döneminin doğru aktarılması önem taşıyor. "+"Okurlar kurumun yayımladığı açıklamayı kaynak bilgisi ile birlikte inceleyebilir. ").repeat(16)+"</p><h2>Veri kapsamı</h2><p>Özgün açıklama temel alınmıştır.</p><h2>Kaynak bağlamı</h2><p>Bu bir test özeti.</p>";
 global.fetch=async(url,options)=>{
  const u=String(url);visited.push(u);
  if(u===e.url)return new Response(atom("Turkey statistical update",EuroLink));
  if(u===pr.url)return new Response(rss("ECB banking sector fixture second event",Press,new Date(Date.parse(date)-1000).toISOString()));
  if(u===ecb.url||u===gov.url||HB.FEEDS.some(f=>f.url===u))return new Response("<rss><channel></channel></rss>");
  if(u===EuroLink)return new Response("",{status:302,headers:{location:EuroCanonical}});
  if(u===EuroCanonical)return new Response(html);
  if(u.startsWith("https://generativelanguage.googleapis.com/")){
   const p=JSON.stringify(options);assert.ok(p.includes("RESMİ BİRİNCİL DUYURU")&&p.includes("yüzde puan")&&!p.includes("evil.example/forbidden.jpg"));
   return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:"Türkiye ve Avrupa istatistik verileri resmî duyuruda",focusKeyword:"Türkiye ve Avrupa",metaDescription:"Türkiye ve Avrupa istatistik verileri resmî duyuru ile gündeme geldi. Ölçüm dönemine ve kaynak bağlamına ilişkin örnek bilgiler aktarıldı.",htmlBody:body,labels:["Gündem","Türkiye"]})}]}}]});
  }
  throw Error("Unexpected URL "+u);
 };
 const hist={items:[]};
 const stats=await B.main({history:hist,blogRows:[]});
 assert.equal(stats.draft,1);assert.equal(stats.live,0);assert.equal(hist.items[0].draft,true);
 assert.equal(hist.items[0].primaryOnly,true);
 assert.equal(hist.items[0].officialSources[0].articleUrl,EuroCanonical);
 assert.match(hist.items[0].officialSources[0].releaseEvidenceSha256,/^[a-f0-9]{64}$/);
 assert.ok(hist.items[0].links.includes(EuroLink)&&hist.items[0].links.includes(EuroCanonical));
 assert.ok(hist.items[0].officialReleaseKeys.length===1);
 assert.equal(visited.filter(u=>u===EuroCanonical).length,1);
 assert.equal(stats.primaryAttempts,1);
 assert.ok(stats.skip.includes("tek resmî kaynak çalışma sınırı"));
 assert.ok(!visited.includes(Press),"second single official skipped before article fetch");
 assert.ok(!visited.some(u=>/imgbb|commons\.wikimedia|blogger|api\.telegram/.test(u)));
 // Exact processCluster regression: observed misleading appointment wording stops before Blogger/history.
 const appointUrl="https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr261214_1~0cab69b29f.en.html";
 const appointItems=O.parseOfficialFeed(rss("ECB adopts opinions on appointment of its future President and two Executive Board members",appointUrl,date),pr);
 let modelCalls=0;
 global.fetch=async(url,options)=>{
  const u=String(url);
  if(u===appointUrl)return new Response("<html><main><article>The Governing Council had no objection to the proposed candidates. The European Council will appoint the President and members after the opinions. This test reproduces the modality only, without historical or private information.</article></main></html>");
  if(u.startsWith("https://generativelanguage.googleapis.com/")){modelCalls++;return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({title:"ECB yeni başkanı ve Yönetim Kurulu üyeleri için onay verdi",focusKeyword:"ECB",metaDescription:"ECB Yönetim Konseyi, adayların atanması konusunda olumsuz görüş bildirmedi ve önerilen adayların değerlendirilmesine ilişkin kararını duyurdu.",htmlBody:"<p>ECB adaylara itiraz etmedi. Avrupa Konseyi atamaları daha sonra yapacak.</p><h2>Görüş</h2><p>Kurul adaylara itiraz etmedi.</p>",labels:["Ekonomi","ECB"]})}]}}]});}
  throw Error("Unexpected URL "+u);
 };
 const modalHist={items:[]},modalStats={draft:0,live:0,skip:[]};
 assert.equal(await B.processCluster(HB.clusterItems(appointItems)[0],modalHist,"",modalStats,[],null),false);
 assert.equal(modelCalls,1);assert.equal(modalHist.items.length,0);
 assert.ok(modalStats.skip.includes("resmî beyan: kesinlik/sınırlama uyuşmazlığı"));
 assert.equal(trueNetwork,0);
 console.log("P0d/P1: gerçek resmî URL kapsamı, Atom/RSS, redirect, güncellik, dengeli sıralama, tek birincil taslak ve yanlış kesinlik reddi geçti.");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
