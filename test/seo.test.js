"use strict";
const assert=require("node:assert/strict");
const S=require("../lib/seo.js"), B=require("../run.js");
const good="Türkiye ve Avrupa istatistik verileri resmî duyuru ile gündeme geldi. Ölçüm dönemine ve kaynak bağlamına ilişkin örnek bilgiler aktarıldı.";
assert.equal(S.validDescription(good,"Türkiye ve Avrupa"),good);
for(const bad of ["<p>"+good+"</p>","&lt;p&gt;"+good+"&lt;/p&gt;",good.replace(/\.$/,""),good+" ...","Görsel: "+good,good+" https://example.com",good.replace("Türkiye","{{Türkiye}}"),good.replace("Türkiye","Türkiye\u200b"),"a".repeat(169)+"."]){assert.equal(S.validDescription(bad),"",bad);}
const lead=S.leadingParagraph("<p>"+good+"</p><h2>Başlık</h2>");
assert.equal(S.fromLead(lead,"Türkiye ve Avrupa"),good);
assert.equal(S.fromLead(S.leadingParagraph("<p>"+("uzun ".repeat(40))+"cümle.</p>"),""),"");
for (const [title,primary] of [["Putin yeni açıklama yaptı","Dünya"],["Fenerbahçe yeni maç hazırlığında","Spor"],["Antalya yağış nedeniyle alarma geçti","Gündem"]]){
 const p=S.prepare({title,htmlBody:"<p>"+good+"</p>",metaDescription:good,focusKeyword:"Türkiye ve Avrupa",labels:["Gündem","Ekonomi","Son Dakika","Dünya Haberleri","Spor","Teknoloji","Yerel"]},[{title,verified:true}]);
 assert.equal(p.primary,primary);assert.deepEqual(p.labels,[primary,"Yerel"]);
}
assert.equal(S.category({title:"Putin ve Fenerbahçe"},[{title:"Putin ve Fenerbahçe",verified:true}],lead).valid,false);
assert.equal(S.category({title:"Putin açıklama yaptı"},[{title:"Belediye duyurusu",verified:true}],lead).primary,null);
assert.equal(S.category({title:"Putin açıklama yaptı"},[{title:"Putin açıklama yaptı",verified:false}],lead).primary,null);
// Regression fixtures based on the public ECB pages observed in run 52152781608.
function ecb(id,scope,url,title,text){
 return {title,text,link:url,source:"Avrupa Merkez Bankası (ECB)",verified:true,official:{id,scope,articleUrl:url}};
}
const statUrl="https://www.ecb.europa.eu/press/stats/bop/2026/html/ecb.bp261218~1f96d514d0.en.html", rateUrl="https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp261217~97b834c192.en.html";
const stat=ecb("official-ecb-stat","ecb-statistical-press-releases",statUrl,"Euro area monthly balance of payments: October 2026","The euro area current account recorded a surplus.");
const rate=ecb("official-ecb-press","ecb-press-releases",rateUrl,"Monetary policy decisions", "The governing council decided to raise key rates.");
assert.equal(S.category({title:"Avrupa Merkez Bankası Ekim 2026 ödemeler dengesi verilerini duyurdu"},[stat],lead).primary,"Ekonomi");
assert.equal(S.category({title:"Avrupa Merkez Bankası faiz oranlarını artırdı"},[rate],lead).primary,"Ekonomi");
assert.equal(S.category({title:"Avrupa Merkez Bankası faiz oranlarını artırdı"},[{...rate,official:{...rate.official,articleUrl:"https://evil.example/"}}],lead).primary,null);
assert.equal(S.category({title:"Avrupa Merkez Bankası faiz oranlarını artırdı ve futbol gündemi"},[rate],lead).primary,null);
const aUrl="https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr261214_1~0cab69b29f.en.html";
const appoint=ecb("official-ecb-press","ecb-press-releases",aUrl,"ECB adopts opinions on appointment of its future President and two Executive Board members","The Governing Council has no objection to proposed candidates. The European Council will appoint the members after the opinions.");
const aGood={title:"ECB başkan ve kurul üyesi adaylarına itiraz etmedi",metaDescription:"ECB Yönetim Konseyi önerilen adaylara itiraz etmedi.",htmlBody:"<p>ECB adaylara itiraz etmedi. Atama süreci henüz tamamlanmadı.</p>"};
assert.deepEqual(S.modalityIssues(aGood,[appoint]),[]);
assert.ok(S.modalityIssues({...aGood,title:"ECB yeni başkanı ve Yönetim Kurulu üyeleri için onay verdi"},[appoint]).length);
assert.ok(S.modalityIssues({...aGood,htmlBody:"<p>ECB adaylara itiraz etmedi. Kurul yeni başkanı atadı.</p>"},[appoint]).length);
const wUrl="https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr261218~93a5f27344.en.html",wage=ecb("official-ecb-press","ecb-press-releases",wUrl,"ECB wage tracker at 2.7% in 2027","The indicator covers active collective bargaining agreements. It should not be interpreted as a forecast.");
const wGood={title:"ECB ücret takipçisi 2027 verilerini açıkladı",metaDescription:"ECB ücret takipçisi mevcut toplu ücret sözleşmelerini yansıtıyor.",htmlBody:"<p>Gösterge mevcut toplu ücret sözleşmelerine dayanıyor. Bir tahmin değildir.</p>"};
assert.deepEqual(S.modalityIssues(wGood,[wage]),[]);
assert.ok(S.modalityIssues({...wGood,metaDescription:"Avrupa Merkez Bankası 2027 yılı ücret takipçisi verilerini yayımladı. 2027 yılı öngörülen ücret artışı yüzde 2,7 olarak açıklandı."},[wage]).length);
assert.ok(S.modalityIssues({...wGood,title:"ECB: Ücretler artacak"},[wage]).length);
const proposed={...rate,title:"ECB proposes revised banking sector rules"};
assert.ok(S.modalityIssues({title:"Yeni kurallar kabul edildi",metaDescription:"Kurallar yürürlüğe girdi.",htmlBody:"<p>Kurallar kesinleşti.</p>"},[proposed]).length);
assert.deepEqual(S.modalityIssues({title:"ECB yeni bankacılık kuralı önerdi",metaDescription:"ECB öneri sundu.",htmlBody:"<p>Öneri açıklandı.</p>"},[proposed]),[]);
const gate={publish:"live",score:100,sensitive:false,sourceCount:2,reviewedCount:2,orig:0,copied:false};
assert.equal(B.liveCandidate({...gate,seoValid:false}),false);
assert.equal(B.liveCandidate({...gate,seoValid:true}),true);
const composed=B.composePost({title:"Örnek",metaDescription:good,htmlBody:"<p>"+good+"</p><p>Ayrıntı.</p>",primaryCategory:"Ekonomi"},[],null);
assert.equal(composed.match(/<p>Türkiye/g).length,1);
assert.ok(composed.startsWith("<p>")&&composed.includes('"articleSection":"Ekonomi"')&&!composed.includes("datePublished"));
assert.equal(B.findDup({items:[{title:"Yeni haber",link:"https://source.example/a"}]}, {items:[],pendingInsert:[{title:"Farklı başlık",links:["https://source.example/a"]}]},[]),"Blogger kaydı belirsiz: editör mutabakatı bekliyor");
console.log("P1 SEO: temiz tamamlanmış özet, tek fallback, içerik sınıfı, belirsizlik kapısı, tekil giriş ve şema.");
