"use strict";
const {spawnSync}=require("node:child_process");
const path=require("node:path");
const {createHash}=require("node:crypto");
const HB=require("./shared.js");
const Rights=require("./rights.js");
const trusted=new WeakSet();
const renderPath=path.join(__dirname,"editorial_card.py");
const HEADER=Buffer.from([137,80,78,71,13,10,26,10]);
const W=1200,H=630;
function renderCard(title,category){
  title=Rights.cleanText(title);category=Rights.cleanText(category);
  if(!title||title.length>180||category.length>32)return null;
  const env={PATH:process.env.PATH||"/usr/bin:/bin",LANG:"C.UTF-8",PYTHONDONTWRITEBYTECODE:"1",PYTHONNOUSERSITE:"1"};
  if(process.env.PYTHONPATH)env.PYTHONPATH=process.env.PYTHONPATH;
  const r=spawnSync("python3",[renderPath],{input:JSON.stringify({title,category}),encoding:null,env,timeout:10000,maxBuffer:700000,windowsHide:true});
  const bytes=r.stdout;
  if(r.error||r.status!==0||!Buffer.isBuffer(bytes)||bytes.length<64||bytes.length>650000||
      !bytes.subarray(0,8).equals(HEADER)||bytes.readUInt32BE(16)!==W||bytes.readUInt32BE(20)!==H)return null;
  return bytes;
}
function validHostedUrl(s){
  try{
    const u=new URL(s);
    return u.protocol==="https:"&&u.hostname==="i.ibb.co"&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&
      /^\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.png$/i.test(u.pathname)?u.href:"";
  }catch{return "";}
}
async function createEditorialCover({title,category},key,request=fetch){
  // The only network payload is the bytes produced by our own local renderer. URL input is impossible.
  // DRY_RUN is an independent guard; a caller cannot accidentally upload a dry-run card.
  if(process.env.DRY_RUN==="1"||!key||typeof key!=="string")return null;
  const safeTitle=Rights.cleanText(title),safeCategory=Rights.cleanText(category);
  const bytes=renderCard(safeTitle,safeCategory);
  if(!bytes)return null;
  const digest=createHash("sha256").update(bytes).digest("hex");
  const form=new FormData();
  form.set("key",key);
  form.set("image",bytes.toString("base64"));
  form.set("name","hk-original-"+digest.slice(0,20));
  try{
    const r=await request("https://api.imgbb.com/1/upload",{method:"POST",body:form,redirect:"error",signal:AbortSignal.timeout(20000)});
    if(!r.ok)return null;
    const j=await r.json();
    const assetUrl=validHostedUrl(j?.data?.url);
    if(j?.success!==true||Number(j.status)!==200||!assetUrl||Number(j.data.width)!==W||Number(j.data.height)!==H||
      (j.data.image?.mime&&j.data.image.mime!=="image/png")||
      (j.data.expiration!==undefined&&String(j.data.expiration)!=="0"))return null;
    const cover=Object.freeze({kind:"original-editorial-card",assetUrl,alt:"Temsili görsel · "+(safeCategory||"Haber")+" kategorisi için özgün soyut illüstrasyon; olay fotoğrafı değildir.",width:W,height:H,digest});
    trusted.add(cover);return cover;
  }catch{return null;}
}
function isGeneratedCover(value){return !!value&&trusted.has(value)&&!!validHostedUrl(value.assetUrl);}
function figureHTML(cover){
  if(!isGeneratedCover(cover))return "";
  return '<figure class="separator hk-editorial-card" style="clear:both;text-align:center"><img src="'+HB.esc(cover.assetUrl)+'" alt="'+HB.esc(cover.alt)+'" width="1200" height="630" style="max-width:100%;height:auto" />'+
    '<figcaption style="font-size:13px;color:#6b7280">Görsel: Haber Kadrajı · Temsili, özgün illüstrasyon (olay veya kaynak fotoğrafı değildir)</figcaption></figure>';
}
module.exports={renderCard,createEditorialCover,isGeneratedCover,figureHTML};
