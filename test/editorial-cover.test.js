"use strict";
const assert=require("node:assert/strict");
const Card=require("../lib/editorial-cover.js");
const B=require("../run.js");
const title="Türkiye’de elektrikli otomobil satışlarının görünümü";
const category="Ekonomi";
const png=Card.renderCard(title,category);
assert.ok(Buffer.isBuffer(png)&&png.length>1000&&png.length<650000);
assert.equal(png.readUInt32BE(16),1200);
assert.equal(png.readUInt32BE(20),630);
assert.ok(png.equals(Card.renderCard(title,category)),"aynı giriş aynı PNG");
const sources=[{source:"Birinci Kaynak",title:"Örnek",link:"https://source.example/one",text:"Örnek kaynak açıklaması",image:"https://wire.example/protected.jpg"}];
const fake=Object.freeze({kind:"original-editorial-card",assetUrl:"https://i.ibb.co/test/forged.png",alt:"sahte"});
assert.equal(Card.isGeneratedCover(fake),false);
assert.equal(Card.figureHTML(fake),"");
const input={seoValid:true,publish:"live",score:100,sensitive:false,sourceCount:2,reviewedCount:2,orig:0.02,copied:false,image:fake};
assert.equal(B.liveAllowed(input),false);
assert.equal(B.liveCandidate({...input,reviewedCount:0}),false);
global.fetch=()=>{throw Error("No real network permitted")};
let calls=0;
const mock=async(url,opts)=>{
  calls++;
  assert.equal(url,"https://api.imgbb.com/1/upload");
  assert.equal(opts.method,"POST");assert.equal(opts.redirect,"error");
  assert.equal(opts.body.get("key"),"offline-not-real");
  const uploaded=opts.body.get("image");
  assert.ok(Buffer.from(uploaded,"base64").equals(png));
  assert.ok(!uploaded.includes("https://")&&!uploaded.includes("wire.example"));
  assert.match(opts.body.get("name"),/^hk-original-[a-f0-9]{20}$/);
  return Response.json({success:true,status:200,data:{url:"https://i.ibb.co/demo/hk-original-test.png",width:"1200",height:"630",expiration:"0",image:{mime:"image/png"}}});
};
async function test(){
  assert.equal(await Card.createEditorialCover({title,category},"",mock),null);
  process.env.DRY_RUN="1";
  assert.equal(await Card.createEditorialCover({title,category},"offline-not-real",mock),null);
  assert.equal(calls,0);
  delete process.env.DRY_RUN;
  const cover=await Card.createEditorialCover({title,category},"offline-not-real",mock);
  assert.ok(Card.isGeneratedCover(cover));
  assert.equal(calls,1);
  assert.equal(B.liveAllowed({...input,image:cover}),true);
  for(const v of [{reviewedCount:0},{reviewedCount:1},{sourceCount:1},{score:80},{sensitive:true},{copied:true},{orig:0.2},{publish:"draft"}])
    assert.equal(B.liveAllowed({...input,image:cover,...v}),false);
  const rendered=B.composePost({title,metaDescription:"Özet",htmlBody:"<p>Haber.</p><img src='https://wire.example/protected.jpg'>"},sources,cover);
  assert.ok(rendered.startsWith("<p>Haber.</p><figure")&&rendered.includes(cover.assetUrl)&&rendered.includes("Temsili, özgün illüstrasyon")&&!rendered.includes("wire.example"));
  assert.ok(!B.composePost({title,htmlBody:"<p>Haber</p>"},sources,fake).includes("forged.png"));
  for(const bad of [
    {url:"https://wire.example/protected.png",width:"1200",height:"630"},
    {url:"https://i.ibb.co.evil/demo/file.png",width:"1200",height:"630"},
    {url:"https://i.ibb.co/demo/file.png",width:"600",height:"315"},
    {url:"https://i.ibb.co/demo/file.png",width:"1200",height:"630",expiration:"10"},
    {url:"https://i.ibb.co/demo/file.png",width:"1200",height:"630",image:{mime:"image/jpeg"}}
  ]){
    assert.equal(await Card.createEditorialCover({title,category},"offline-not-real",async()=>Response.json({success:true,status:200,data:bad})),null);
  }
  assert.equal(await Card.createEditorialCover({title,category},"offline-not-real",async()=>{throw Error("offline")}),null);
  console.log("P0b kart entegrasyonu: yerel PNG, yalnız base64, ImgBB sahte yanıt/yanlış alan reddi, P0 yayın kapısı ve dry-run doğrulandı.");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
