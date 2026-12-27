"use strict";
const assert=require("node:assert/strict");
const {backfill,parseSelection,withFigure}=require("../backfill-draft-covers.js");
const now=Date.UTC(2026,11,27),env={BLOG_ID:"offline-blog",GOOGLE_CLIENT_ID:"offline",GOOGLE_CLIENT_SECRET:"offline",GOOGLE_REFRESH_TOKEN:"offline",IMGBB_KEY:"offline"};
const names=["Uygun kaynaklı haber","Resimli taslak","Hassas saldırı haberi","Etagsiz taslak","Aynı başlık","Yayındaki haber","Geçmişsiz","Değişmiş sürüm"];
const entries=names.filter(x=>x!=="Geçmişsiz").map((title,i)=>({title,draft:true,visualTier:"text-only",ts:now-i*60000,category:i===0?null:"Ekonomi"}));
const history={items:[...entries,{title:"Aynı başlık",draft:true,visualTier:"text-only",ts:now-90000}]};
const p=(title,i)=>({id:"offline"+i,title,blog:{id:env.BLOG_ID},status:i===5?"LIVE":"DRAFT",content:"<p>Kaynaklı metin ve açıklamalar.</p><p>İkinci bölüm.</p>".replace("bölüm","metin"),updated:"2026-12-27T00:00:00Z"});
function fixture({patchFailure=false,changeAfterUpload=false}={}){
 const posts=names.map(p);posts[1].content="<p>Resim</p><img src='https://example.invalid/image.png'/>";posts[3].noTag=true;
 let uploads=0,patches=0,reads=0,logs=[],patchContent;
 const request=async(url,opts={})=>{
   const u=new URL(url);
   if(u.hostname==="oauth2.googleapis.com"){assert.equal(opts.method,"POST");return Response.json({access_token:"mock"});}
   if(u.hostname==="api.imgbb.com"){uploads++;const form=opts.body;assert.equal(form.get("key"),"offline");assert.match(form.get("name"),/^hk-original-[a-f0-9]{20}$/);assert.ok(form.get("image").length>1000);assert.ok(!form.has("title"));if(changeAfterUpload)posts[0].updated="2026-12-27T01:00:00Z";return Response.json({success:true,status:200,data:{url:"https://i.ibb.co/mock/card.png",width:"1200",height:"630",expiration:"0"}});
   }
   assert.equal(u.hostname,"www.googleapis.com");assert.equal(opts.headers.Authorization,"Bearer mock");assert(!u.pathname.includes("publish"));
   if(u.pathname.endsWith("/posts")){assert.equal(u.searchParams.get("status"),"draft");assert.equal(u.searchParams.get("view"),"ADMIN");assert.equal(u.searchParams.get("fetchBodies"),"false");return Response.json({items:posts.map(({content,...x})=>x)});}
   const post=posts.find(x=>u.pathname.endsWith("/"+x.id));assert(post);assert.equal(u.searchParams.get("view"),opts.method==="PATCH"?null:"ADMIN");
   if(opts.method==="PATCH"){
    patches++;assert.equal(post.status,"DRAFT");assert.equal(opts.headers["If-Match"],'"v1"');const body=JSON.parse(opts.body);assert.deepEqual(Object.keys(body),["content"]);patchContent=body.content;assert.ok(body.content.includes('https://i.ibb.co/mock/card.png'));assert.ok(body.content.includes("Temsili, özgün illüstrasyon"));if(patchFailure)return Response.json({}, {status:412});
    post.content=body.content;return Response.json(post);
   }
   reads++;return Response.json(post,{headers:post.noTag?{}:{etag:'"v1"'}});
 };
 return {posts,request,log:x=>logs.push(x),stats:()=>({uploads,patches,reads,logs,patchContent})};
}
async function test(){
 const f=fixture();
 const inspect=await backfill({env,history,request:f.request,log:f.log,now});assert.equal(inspect.eligible,2);assert.equal(f.stats().uploads,0);assert.equal(f.stats().patches,0);assert.equal(inspect.withImage,1);
 const lines=f.stats().logs.filter(l=>l.startsWith("Seçim kodu:"));assert.equal(lines.length,2);assert.match(lines[0],/Kategori: Gündem/);
 const c=lines[0].match(/[a-f0-9]{32}/)[0];
 for(const forbidden of [...names,...f.posts.map(p=>p.id),"Kaynaklı metin","mock/card.png"])assert.ok(!f.stats().logs.join("\n").includes(forbidden),"log must not disclose private content");
 const apply={...env,BACKFILL_MODE:"apply",BACKFILL_SELECTION:c,BACKFILL_CONFIRM:"DRAFT_IMAGE_ONLY"};
 const before=f.posts[0].content;
 const applied=await backfill({env:apply,history,request:f.request,log:f.log,now});assert.equal(applied.updated,1);assert.equal(f.stats().uploads,1);assert.equal(f.stats().patches,1);assert.equal(f.posts[0].status,"DRAFT");
 assert.equal(f.posts[0].content.replace(/<figure[\s\S]*?<\/figure>/,""),before);
 await assert.rejects(backfill({env:apply,history,request:f.request,log:f.log,now}));assert.equal(f.stats().patches,1);
 await assert.rejects(backfill({env:{...apply,BACKFILL_CONFIRM:""},history,request:f.request,now}));assert.equal(f.stats().patches,1);
 await assert.rejects(backfill({env:{...apply,DRY_RUN:"1"},history,request:f.request,now}));
 for(const opts of [{patchFailure:true},{changeAfterUpload:true}]){
  const g=fixture(opts);
  const r=await backfill({env:apply,history,request:g.request,log:g.log,now});
  assert.equal(r.updated,0);assert.equal(g.stats().patches,opts.patchFailure?1:0);assert.equal(r.uncertain,opts.patchFailure?1:0);
 }
 assert.throws(()=>parseSelection("unknown"));assert.throws(()=>parseSelection(c+","+c));assert.equal(withFigure("<p><img src='x'></p>","<figure>test</figure>"),null);
 console.log("Taslak görsel çevrimdışı: salt okunur seçim, onay, ETag, tarih ve medya kapıları, DRAFT, content-only PATCH, tekrar yok.");
}
test().catch(e=>{console.error(e);process.exitCode=1});
