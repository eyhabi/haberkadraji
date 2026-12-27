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
const FALLBACK_ROOT="https://raw.githubusercontent.com/eyhabi/haberkadraji/f324ac2ad1e6cb99858f834069e087e8b0ab6d01/assets/editorial-fallback/";
const FALLBACK={
  "Gündem": [
    "gundem",
    "f1ce7840ea79ba3627e0f26b39dcea401f3293b872b8c5e093ea3bac42012dc4"
  ],
  "Ekonomi": [
    "ekonomi",
    "50d5d115b918fdbd664d559e45627ea6764da4a2f0d95d315422970e647ae246"
  ],
  "Spor": [
    "spor",
    "5b4b97be4df6b29263d0e310eceb86488b20453d016233d95abc84d2c08b85e0"
  ],
  "Teknoloji": [
    "teknoloji",
    "5b6a7e9b182d97a91225e7204fb925a0439dc4e96966c773cdc060bb1b7a043c"
  ],
  "Dünya": [
    "dunya",
    "42bb8379404e62adbe9d233ab13e3035cfc24cc449bf9d18332383eb415f7799"
  ],
  "Sağlık": [
    "saglik",
    "96b84b1c49bf2bf965e4a68521d23b6e0e95f557c41558b85d811eecb0b6f8b3"
  ],
  "Kültür-Sanat": [
    "kultur-sanat",
    "9559fcb3762fb9b7041b2dc81c109d0727a8daafaad89682f766bddbc52be199"
  ],
  "Magazin": [
    "magazin",
    "93615b2da35be70bfc42a07c0a905e04f52976bd8b862a89fe13db3b0fb10485"
  ],
  "Yaşam": [
    "yasam",
    "bf5182078286330e9c69661ba809196f04eadb5c61ac72948f25fb734609f48d"
  ],
  "Amasya": [
    "amasya",
    "ff828f674d840125626199e2790b3231a2546c2ccf23a4e3e512a3dd2dde96c2"
  ],
  "Haber": [
    "haber",
    "50a2fe540832cf33ad10da420ab26577feb0d365f85d6bf9c3417120464ecde9"
  ]
};
const staticCache=new Map();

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
async function createEditorialCover({title,category},key,request=fetch,diagnostic=()=>{}){
  // The only network payload is the bytes produced by our own local renderer. URL input is impossible.
  // DRY_RUN is an independent guard; a caller cannot accidentally upload a dry-run card.
  if(process.env.DRY_RUN==="1"||!key||typeof key!=="string")return null;
  const safeTitle=Rights.cleanText(title),safeCategory=Rights.cleanText(category);
  const bytes=renderCard(safeTitle,safeCategory);
  if(!bytes){diagnostic("renderer_invalid");return null;}
  const digest=createHash("sha256").update(bytes).digest("hex");
  const form=new FormData();
  form.set("key",key);
  form.set("image",bytes.toString("base64"));
  form.set("name","hk-original-"+digest.slice(0,20));
  try{
    const r=await request("https://api.imgbb.com/1/upload",{method:"POST",body:form,redirect:"error",signal:AbortSignal.timeout(20000)});
    if(!r.ok){diagnostic("imgbb_http_"+r.status);return null;}
    const j=await r.json();
    const assetUrl=validHostedUrl(j?.data?.url);
    if(j?.success!==true||Number(j.status)!==200||!assetUrl||Number(j.data.width)!==W||Number(j.data.height)!==H||
      (j.data.image?.mime&&j.data.image.mime!=="image/png")||
      (j.data.expiration!==undefined&&String(j.data.expiration)!=="0")){diagnostic("imgbb_response_invalid");return null;}
    const cover=Object.freeze({kind:"original-editorial-card",assetUrl,alt:"Temsili görsel · "+(safeCategory||"Haber")+" kategorisi için özgün soyut illüstrasyon; olay fotoğrafı değildir.",width:W,height:H,digest});
    trusted.add(cover);return cover;
  }catch{diagnostic("imgbb_network_or_json");return null;}
}
async function createStaticCover(category,request=fetch){
  if(process.env.DRY_RUN==="1")return null;
  const cat=Object.hasOwn(FALLBACK,category)?category:"Haber";
  const [slug,digest]=FALLBACK[cat],assetUrl=FALLBACK_ROOT+slug+".png";
  if(staticCache.has(assetUrl))return staticCache.get(assetUrl);
  try{
    const r=await request(assetUrl,{method:"GET",redirect:"error",signal:AbortSignal.timeout(10000)});
    if(!r.ok||!/^image\/png(?:;|$)/i.test(r.headers.get("content-type")||""))return null;
    const declared=Number(r.headers.get("content-length")||0);
    if(declared>650000)return null;
    const bytes=Buffer.from(await r.arrayBuffer());
    if(bytes.length<64||bytes.length>650000||!bytes.subarray(0,8).equals(HEADER)||
       bytes.readUInt32BE(16)!==W||bytes.readUInt32BE(20)!==H||
       createHash("sha256").update(bytes).digest("hex")!==digest)return null;
    const cover=Object.freeze({kind:"original-editorial-card",assetUrl,alt:"Temsili görsel · "+cat+" kategorisi için özgün soyut illüstrasyon; olay fotoğrafı değildir.",width:W,height:H,digest});
    trusted.add(cover);staticCache.set(assetUrl,cover);return cover;
  }catch{return null;}
}
function isGeneratedCover(value){
  return !!value&&trusted.has(value)&&(
    !!validHostedUrl(value.assetUrl)||Object.values(FALLBACK).some(([slug,digest])=>value.assetUrl===FALLBACK_ROOT+slug+".png"&&value.digest===digest));
}
function figureHTML(cover){
  if(!isGeneratedCover(cover))return "";
  return '<figure class="separator hk-editorial-card" style="clear:both;text-align:center"><img src="'+HB.esc(cover.assetUrl)+'" alt="'+HB.esc(cover.alt)+'" width="1200" height="630" style="max-width:100%;height:auto" />'+
    '<figcaption style="font-size:13px;color:#6b7280">Görsel: Haber Kadrajı · Temsili, özgün illüstrasyon (olay veya kaynak fotoğrafı değildir)</figcaption></figure>';
}
module.exports={renderCard,createEditorialCover,createStaticCover,isGeneratedCover,figureHTML};

