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
const gate={publish:"live",score:100,sensitive:false,sourceCount:2,reviewedCount:2,orig:0,copied:false};
assert.equal(B.liveCandidate({...gate,seoValid:false}),false);
assert.equal(B.liveCandidate({...gate,seoValid:true}),true);
const composed=B.composePost({title:"Örnek",metaDescription:good,htmlBody:"<p>"+good+"</p><p>Ayrıntı.</p>",primaryCategory:"Ekonomi"},[],null);
assert.equal(composed.match(/<p>Türkiye/g).length,1);
assert.ok(composed.startsWith("<p>")&&composed.includes('"articleSection":"Ekonomi"')&&!composed.includes("datePublished"));
assert.equal(B.findDup({items:[{title:"Yeni haber",link:"https://source.example/a"}]}, {items:[],pendingInsert:[{title:"Farklı başlık",links:["https://source.example/a"]}]},[]),"Blogger kaydı belirsiz: editör mutabakatı bekliyor");
console.log("P1 SEO: temiz tamamlanmış özet, tek fallback, içerik sınıfı, belirsizlik kapısı, tekil giriş ve şema.");
