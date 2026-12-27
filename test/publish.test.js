"use strict";
const assert=require("node:assert/strict");
process.env.BLOG_URL="https://haberkadraji.blogspot.com/";
process.env.SITE_NAME="n8nhaber";
process.env.BLOG_ID="offline";
const B=require("../run.js"), HB=require("../lib/shared.js");
const {chooseImage,width}=require("../lib/image-width.js");
async function test(){
 const sources=[640,1280].map(w=>({title:"T",source:"Test",link:"https://example.org/",image:"https://example.org/"+w}));
 const request=async url=>{
   const b=Buffer.alloc(24);
   b.writeUInt32BE(0x89504e47); b.write("IHDR",12); b.writeUInt32BE(Number(url.split("/").pop()),16);
   return new Response(b);
 };
 assert.equal(width(Buffer.from("ffd8ffc00011080400050003012200021101031101000000","hex")),1280);
 assert.equal(await chooseImage(sources,request),sources[1]);
 assert.equal(await chooseImage(sources,async()=>{throw Error("Timeout")}),sources[0]);
 const labels=HB.normalizeLabels(["teknoloji","abd","ABD","yapay_zeka"],"Teknoloji");
 const content=B.composePost({title:"Deneme",metaDescription:"Özet",htmlBody:"<p>Yazı</p>"},sources,null);
 assert.equal(content.match(/application\/ld\+json/g).length,1);
 assert.ok(content.includes('"name":"Haber Kadrajı"'));
 assert.ok(!/<img\b|"image":/.test(content));
 const post={title:"Deneme",content,labels,isDraft:true,metaDescription:"Türkiye ve Avrupa istatistik verileri resmî duyuru ile gündeme geldi. Ölçüm dönemine ve kaynak bağlamına ilişkin örnek bilgiler aktarıldı."};
 let calls=0;
 global.fetch=async(url,options)=>{
   assert.ok(url.endsWith("isDraft=true"));
   const body=JSON.parse(options.body);
   assert.deepEqual(body.labels,["Teknoloji","ABD","Yapay Zeka"]);
   calls++;
   if(body.customMetaData)return Response.json({error:{message:"Unknown customMetaData"}},{status:400});
   return Response.json({id:"ok",labels});
 };
 assert.equal((await B.bloggerInsert("offline",post)).seoMetaState,"api_unsupported_editor_pending");
 assert.equal(calls,2);
 for(const status of [403,500,0]){
   calls=0;
   global.fetch=async()=>{calls++;if(!status)throw Error("Timeout");return Response.json({error:{}},{status})};
   await assert.rejects(B.bloggerInsert("offline",post));assert.equal(calls,1);
 }
 calls=0;
 global.fetch=async()=>{calls++;return Response.json({id:"ok",labels:[]})};
 assert.equal((await B.bloggerInsert("offline",post)).seoMetaState,"api_accepted_editor_unverified");assert.equal(calls,1);
 calls=0;global.fetch=async()=>{calls++;return Response.json({error:{message:"customMetaData invalid value"}},{status:400})};
 await assert.rejects(B.bloggerInsert("offline",post));assert.equal(calls,1);
 calls=0;global.fetch=async()=>{calls++;return Response.json({})};await assert.rejects(B.bloggerInsert("offline",post));assert.equal(calls,1);
 console.log("Çevrimdışı görsel, şema ve Blogger aktarım testleri geçti.");
}
test().catch(e=>{console.error(e);process.exitCode=1});
