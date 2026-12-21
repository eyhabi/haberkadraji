const assert=require("node:assert/strict");
const {plan}=require("../run");
const items=["foto-galeri/a","videolar/b","haber/c"].map((path,i)=>({
 link:"https://www.trthaber.com/"+path,source:"TRT",category:"Yaşam",title:["Ilgaz ormanları karla kaplandı","Bursa kent merkezinde yağmur","Yeni araştırma sonuçları"][i],video:i===1?"https://example.org/f.mp4":""
}));
const modes=(h=[],m="",multi=false)=>plan(items,h,m,multi).map(x=>x.mode);
assert.deepEqual(modes(),["gallery","video",""]);
assert.deepEqual(modes([], "",true),["gallery","video"]);
assert.deepEqual(modes([], "gallery"),["gallery"]);
assert.deepEqual(modes([], "video"),["video"]);
const recent=[{ts:Date.now(),links:items.slice(0,2).map(x=>x.link)}];
assert.deepEqual(modes(recent),[""]);
assert.deepEqual(modes([{ts:Date.now(),media:["Foto Galeri"]}]),["video",""]);
assert.deepEqual(modes([{ts:Date.now()-86400001,media:["Foto Galeri"]}]),modes());
console.log("Medya sırası, filtreler ve 24 saat kontrolü geçti.");
const combine=require("../lib/history-merge");
const rows=[1,2,3].map(ts=>({ts,title:String(ts)}));
const combined=combine({items:[rows[0],rows[2]]},{items:rows.slice(0,2)},{items:[rows[0]]});
assert.deepEqual(combined.items,rows);
assert.deepEqual(combine(combined,combined),combined);
assert.throws(()=>combine({},combined));
console.log("Geçmiş çakışması ve tekrarlı kayıt testleri geçti.");