"use strict";
const HB=require("./shared.js"), R=require("./rights.js"), O=require("./official-sources.js");
const PRIMARY=HB.CATS.filter(c=>c!=="Son Dakika");
const bad=/(?:https?\s*:|www\.|(?:data|blob|javascript):|[<>]|\{\{|\}\}|\[[^\]]*\]|[\x00-\x1f\u200b-\u200f\u202a-\u202e\ufeff]|(?:görsel|fotoğraf|video|galeri|lisans|telif|kaynak|alt metin)\s*:|(?<![\p{L}\p{N}])(?:lorem ipsum|rss özeti|as an ai|yapay zekâ olarak|örnek metin|placeholder)\b|(?:wikimedia|imgbb|stock photo|cc[\s-]?by|cc0)\b)/iu;
function plain(v) {
 if(typeof v!=="string")return "";
 let t=v.normalize("NFC").trim();
 for(let i=0;i<4;i++){const next=HB.decodeEntities(t);if(next===t)break;t=next;}
 if(bad.test(t)||/&(?:#\w+|\w+);/.test(t))return "";
 return t.replace(/\s+/g," ").trim();
}
function validDescription(value,kw=""){
 const t=plain(value);
 return t.length>=115&&t.length<=160&&/[.!?]$/.test(t)&&!/(?:\.{2,}|…)$/u.test(t)&&!/(?:(?<![\p{L}\p{N}])(?:ve|ile|veya|bir|bu|için|olarak|gibi|da|de))\.$/iu.test(t)&&(!kw||HB.containsKw(t,kw))?t:"";
}
function leadingParagraph(body){
 const m=String(body).match(/^\s*<p>([\s\S]*?)<\/p>/i);
 if(!m)return null;
 const t=plain(R.cleanText(m[1]));
 return t&&/[.!?]$/.test(t)&&!/(?:\.{2,}|…)$/u.test(t)?{html:m[0].trim(),text:t,rest:body.slice(m[0].length)}:null;
}
function fromLead(lead,kw){
 if(!lead)return "";
 // One bounded fallback: only existing complete lead sentences, no generated filler/truncation.
 const endings=[...lead.text.matchAll(/[.!?](?=\s|$)/g)].map(m=>m.index+1);
 let best="";
 for(const end of endings){if(end>160)break;const result=validDescription(lead.text.slice(0,end),kw);if(result)best=result;}
 return best;
}
const rules={
 "Dünya":/(?<![\p{L}\p{N}])(?:putin|zelenski|kremlin|beyaz saray|rusya|ukrayna|israil|filistin|gazze|nato|birleşmiş milletler|diplomasi|ab zirvesi|abd başkanı|uluslararası ilişkiler)(?![\p{L}\p{N}])/iu,
 "Spor":/(?<![\p{L}\p{N}])(?:fenerbahçe|galatasaray|beşiktaş|trabzonspor|futbol|basketbol|voleybol|süper lig|şampiyonlar ligi|maç|sporcu|olimpiyat|transfer|hakem)(?![\p{L}\p{N}])/iu,
 "Ekonomi":/(?<![\p{L}\p{N}])(?:enflasyon|faiz|merkez bankası|borsa|döviz|asgari ücret|ihracat|ithalat|ekonomi|ekonomik büyüme|tüketici fiyat|cari açık|cari işlemler|ödemeler dengesi|ücret takipçi(?:si|sinin)?|ücret sözleşmeleri|sermaye tampon(?:u|ları)?|işsizlik|ecb|eurostat)(?![\p{L}\p{N}])/iu,
 "Teknoloji":/(?<![\p{L}\p{N}])(?:yapay zek[aâ]|yazılım|akıllı telefon|siber güvenlik|çip|robot|teknoloji|openai|chatgpt|işlemci|elektrikli otomobil)(?![\p{L}\p{N}])/iu,
 "Sağlık":/(?<![\p{L}\p{N}])(?:hastane|hekim|hastalık|sağlık|tedavi|aşı|salgın|ameliyat)(?![\p{L}\p{N}])/iu,
 "Magazin":/(?<![\p{L}\p{N}])(?:magazin|ünlü oyuncu|şarkıcı|kırmızı halı|dizi oyuncusu)(?![\p{L}\p{N}])/iu,
 "Kültür-Sanat":/(?<![\p{L}\p{N}])(?:müze|sergi|tiyatro|opera|konser|arkeoloji|edebiyat|film festivali|kültür sanat)(?![\p{L}\p{N}])/iu,
 "Eğitim":/(?<![\p{L}\p{N}])(?:eğitim|okul|öğretmen|müfredat|sınav|üniversite|öğrenci|yks)(?![\p{L}\p{N}])/iu,
 "Yaşam":/(?<![\p{L}\p{N}])(?:yaşam|seyahat|gezi|yemek tarifi|mutfak|bahçe|ev dekorasyonu)(?![\p{L}\p{N}])/iu,
 "Gündem":/(?<![\p{L}\p{N}])(?:yağış|meteoroloji|sel|deprem|belediye|kent meclisi|valilik|tbmm|asayiş|trafik|kar yağışı|hava durumu|yerel yönetim)(?![\p{L}\p{N}])/iu
};
function hits(t){return PRIMARY.filter(c=>rules[c]?.test(t));}
function authority(s){
 if(s?.verified!==true||!s.official)return null;
 const d=O.DEFINITIONS.find(x=>x.id===s.official.id&&x.scope===s.official.scope);
 return d&&O.scopedUrl(d.id,s.official.articleUrl)&&O.sameRelease(d.id,s.link,s.official.articleUrl)?d:null;
}
function sourceHits(s){
 const h=hits(plain(s.title)), d=authority(s);
 // Verified central bank statistical release or press subject, not an arbitrary feed label.
 // English source title supplies specific semantic evidence for Turkish economics headline.
 if(d?.lineage==="ecb"&&(/\b(?:balance of payments|monetary policy|interest rates?|wage tracker|banking sector|macroprudential|executive board|(?:appointment|candidate).{0,50}president|president.{0,50}(?:appointment|candidate))\b/i.test(s.title)||d.id==="official-ecb-stat"&&/\b(?:statistics|statistical|bank interest|monetary developments|financial account|current account|financial markets)\b/i.test(s.title)))return [...new Set([...h,"Ekonomi"])];
 return h;
}
function category(data,sources,lead){
 const verified=(sources||[]).filter(s=>s.verified===true&&plain(s.title));
 const headline=plain(data.title);
 const t=hits(headline), l=hits(lead?.text||""), src=[...new Set(verified.flatMap(sourceHits))];
 // Turkish inflection/case normalization only for a clearly scoped ECB economics source.
 if(verified.some(s=>authority(s)?.lineage==="ecb"&&sourceHits(s).includes("Ekonomi"))&&/\b(?:avrupa merkez bankasi|ecb|odemeler dengesi|cari islemler|faiz oranlar\w*|ucret takipci\w*|sermaye tampon\w*)\b/.test(HB.norm(headline))&&!t.includes("Ekonomi"))t.push("Ekonomi");
 const supported=t.filter(c=>src.includes(c)||l.includes(c)&&src.length===0);
 // Headline must agree with evidence in verified source titles; lead alone is not independent proof.
 const match=supported.length===1&&src.includes(supported[0])?supported[0]:null;
 const competing=t.filter(c=>c!==match);
 return match&&competing.length===0&&src.filter(c=>c!==match).length===0?{primary:match,valid:true}:{primary:null,valid:false};
}
// Conservative high-precision guard. Source title/context triggers a constraint; it is not general fact checking.
function modalityIssues(data,sources){
 const out=[];
 const title=HB.norm(data.title), meta=HB.norm(data.metaDescription), body=HB.norm(R.cleanText(data.htmlBody)), all=title+" "+meta+" "+body;
 const qualified=(pattern)=>pattern.test(title)&&(!meta||pattern.test(meta))&&pattern.test(body);
 for(const s of sources||[]){
  const d=authority(s);if(!d)continue;
  const st=String(s.title||"").toLowerCase(), context=String(s.text||"").toLowerCase();
  const first=st+" "+context.slice(0,1000);
  if(d.lineage==="ecb"&&/\b(?:appointment|appointing|appointments|candidates?)\b/.test(st)&&/\bno objection\b/.test(first)){
   const stronger=/\b(?:onay verdi|onayladi|onaylandi|onaylanmistir|atadi|atandi|atanmistir|secildi|secti|kesinlesti|goreve basladi|baskan oldu|baskanligina getirildi|uyeligine getirildi)\b/;
   const qualifier=/\b(?:itiraz etmedi|itirazi olmadi|itirazinin olmadigini|itirazinin bulunmadigini|itirazda bulunmadi|olumsuz gorus (?:bildirmedi|sunmadi|vermedi)|olumsuz gorusu olmadigini)\b/;
   if(stronger.test(all)||!(qualifier.test(title)&&(!meta||qualifier.test(meta))&&qualifier.test(body)))out.push("atama-adaylik-gorusu");
  }
  if(d.lineage==="ecb"&&/\bwage tracker\b/.test(st)){
   // The indicator covers active negotiated agreements, not actual/future universal wage growth.
   const stronger=/\b(?:ongorulen ucret artis\w*|tahmini ucret artis\w*|beklenen ucret artis\w*|ucret artis\w* (?:bekleniyor|ongoruluyor|gercekleyecek|gerceklesecek)|ucretler (?:artacak|artiyor|artti)|maaslar (?:artacak|artiyor|artti)|ucret artis tahmini|ucret artis\w* tahmin edildi)\b/;
   const scope=/\b(?:toplu (?:ucret|is) (?:anlasma\w*|sozlesme\w*)|mevcut (?:ucret )?(?:anlasma\w*|sozlesme\w*)|muzakere edilen ucret\w*)\b/;
   const indicator=/\b(?:takipci\w*|gosterge\w*)\b/;
   const caveat=/\b(?:tahmin (?:degil\w*|olarak (?:yorumlanmamali|degerlendirilmemeli))|yalnizca mevcut|sadece mevcut)\b/;
   if(stronger.test(all)||!indicator.test(title)||!scope.test(meta+" "+body)||!scope.test(body)||!caveat.test(body)||!indicator.test(meta||title))out.push("ucret-takipcisi-tahmin-degil");
  }
  // Explicit modality in canonical headline must survive in headline and body; omission is ambiguous.
  const modes=[
   [/\b(?:proposal|proposes?|proposed|recommendations?)\b/,/\b(?:oneri\w*|onerdi|teklif\w*|tavsiye\w*|aday\w*)\b/,"oneri",/\b(?:kabul edildi|onaylandi|yururluge girdi|kesinlesti)\b/],
   [/\b(?:draft|consultation)\b/,/\b(?:taslak\w*|istisare\w*|gorus alma\w*)\b/,"taslak",/\b(?:yururluge girdi|kesinlesti|yasalasti|kanunlasti)\b/],
   [/\b(?:claims? that|alleges?|allegations?)\b/,/\b(?:iddia\w*|one sur\w*|beyan\w*)\b/,"iddia",/\b(?:iddia\w* dogrulandi|kesinlesti|kanitlandi)\b/],
   [/\b(?:forecast|forecasts|projection|projections|estimate|estimates|estimated)\b/,/\b(?:tahmin\w*|ongoru\w*|projeksiyon\w*|gecici|ilk hesaplama\w*)\b/,"tahmin",/\b(?:kesinlesti|gerceklesen sonuc)\b/]
  ];
  for(const [trigger,qualifier,label,contradiction] of modes)if(trigger.test(st)&&(!qualified(qualifier)||contradiction.test(title+" "+meta)))out.push(label+"-niteleme");
 }
 return [...new Set(out)];
}
const aliases=new Set([...HB.CATS,"Dünya Haberleri","Siyaset","Asayiş","Bilim ve Teknoloji","Gundem","Dunya"].map(HB.norm));
function labels(raw,primary){
 const input=[raw].flat().filter(v=>typeof v==="string").flatMap(v=>v.split(/[,;\n]+/)).filter(v=>!aliases.has(HB.norm(v)));
 const list=HB.normalizeLabels(input,primary||"Gündem").filter(x=>!aliases.has(HB.norm(x))&&plain(x)&&!/video|galeri|fotoğraf galerisi/i.test(x));
 return [...(primary?[primary]:[]),...list].slice(0,5);
}
function prepare(data,sources){
 const body=R.cleanModelBody(data.htmlBody), lead=leadingParagraph(body);
 const kw=plain(data.focusKeyword), supplied=validDescription(data.metaDescription,kw);
 const fallback=supplied?"":fromLead(lead,kw), meta=supplied||fallback;
 const cat=category(data,sources,lead);
 return {body,lead,meta,kw,primary:cat.primary,labels:labels(data.labels,cat.primary),
   descriptionSource:supplied?"generated":fallback?"lead":"missing",
   valid:!!(kw&&meta&&lead&&HB.containsKw(lead.text,kw)&&cat.valid),
   categoryState:cat.valid?"matched":"review_pending"};
}
module.exports={plain,validDescription,leadingParagraph,fromLead,category,labels,prepare,modalityIssues};
