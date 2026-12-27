"use strict";
const HB=require("./shared.js"), R=require("./rights.js");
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
 "Ekonomi":/(?<![\p{L}\p{N}])(?:enflasyon|faiz|merkez bankası|borsa|döviz|asgari ücret|ihracat|ithalat|ekonomi|ekonomik büyüme|tüketici fiyat|cari açık|işsizlik|ecb|eurostat)(?![\p{L}\p{N}])/iu,
 "Teknoloji":/(?<![\p{L}\p{N}])(?:yapay zek[aâ]|yazılım|akıllı telefon|siber güvenlik|çip|robot|teknoloji|openai|chatgpt|işlemci|elektrikli otomobil)(?![\p{L}\p{N}])/iu,
 "Sağlık":/(?<![\p{L}\p{N}])(?:hastane|hekim|hastalık|sağlık|tedavi|aşı|salgın|ameliyat)(?![\p{L}\p{N}])/iu,
 "Magazin":/(?<![\p{L}\p{N}])(?:magazin|ünlü oyuncu|şarkıcı|kırmızı halı|dizi oyuncusu)(?![\p{L}\p{N}])/iu,
 "Kültür-Sanat":/(?<![\p{L}\p{N}])(?:müze|sergi|tiyatro|opera|konser|arkeoloji|edebiyat|film festivali|kültür sanat)(?![\p{L}\p{N}])/iu,
 "Eğitim":/(?<![\p{L}\p{N}])(?:eğitim|okul|öğretmen|müfredat|sınav|üniversite|öğrenci|yks)(?![\p{L}\p{N}])/iu,
 "Yaşam":/(?<![\p{L}\p{N}])(?:yaşam|seyahat|gezi|yemek tarifi|mutfak|bahçe|ev dekorasyonu)(?![\p{L}\p{N}])/iu,
 "Gündem":/(?<![\p{L}\p{N}])(?:yağış|meteoroloji|sel|deprem|belediye|kent meclisi|valilik|tbmm|asayiş|trafik|kar yağışı|hava durumu|yerel yönetim)(?![\p{L}\p{N}])/iu
};
function hits(t){return PRIMARY.filter(c=>rules[c]?.test(t));}
function category(data,sources,lead){
 const titles=(sources||[]).filter(s=>s.verified===true).map(s=>plain(s.title)).filter(Boolean);
 const t=hits(plain(data.title)), l=hits(lead?.text||""), src=hits(titles.join(" "));
 const supported=t.filter(c=>src.includes(c)||l.includes(c)&&src.length===0);
 // Headline must agree with evidence in verified source titles; lead alone is not independent proof.
 const match=supported.length===1&&src.includes(supported[0])?supported[0]:null;
 const competing=t.filter(c=>c!==match);
 return match&&competing.length===0&&src.filter(c=>c!==match).length===0?{primary:match,valid:true}:{primary:null,valid:false};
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
module.exports={plain,validDescription,leadingParagraph,fromLead,category,labels,prepare};
