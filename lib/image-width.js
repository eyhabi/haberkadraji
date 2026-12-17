"use strict";
// Yalnızca ilk 64 KiB içindeki boyut alanlarını oku. Bilinmeyen biçimlerde seçim sırasını koru.
function width(b) {
  if (b.length < 24) return 0;
  if (b.readUInt32BE(0) === 0x89504e47 && b.toString("ascii",12,16)==="IHDR") return b.readUInt32BE(16);
  if (b.toString("ascii",0,3)==="GIF") return b.readUInt16LE(6);
  if (b.toString("ascii",8,12)==="WEBP" && b.length>=30) {
    const type=b.toString("ascii",12,16);
    if(type==="VP8X") return 1+b.readUIntLE(24,3);
    if(type==="VP8 ") return b.readUInt16LE(26)&16383;
    if(type==="VP8L") return 1+(b.readUInt16LE(21)&16383);
  }
  if(b.readUInt16BE(0)!==0xffd8) return 0;
  for(let i=2;i+9<=b.length && b[i]===255;) {
    const tag=b[i+1], size=b.readUInt16BE(i+2);
    if(size<2 || tag===218) break;
    if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(tag)) return b.readUInt16BE(i+7);
    i+=size+2;
  }
  return 0;
}
async function chooseImage(sources, request) {
  const options=sources.filter(s=>s.image);
  if(options.length<2) return options[0];
  const sizes=await Promise.all(options.map(async s=>{
    let reader;
    try {
      if(!/^https:\/\//i.test(s.image)) return 0;
      const res=await request(s.image,{headers:{Range:"bytes=0-65535"},redirect:"error"},4000);
      reader=res.body?.getReader();
      if(!res.ok||!reader)return 0;
      let b=Buffer.alloc(0);
      while(b.length<65536){
        const {done,value}=await reader.read();
        if(done)break;
        b=Buffer.concat([b,value.subarray(0,65536-b.length)]);
        const w=width(b);
        if(w)return w;
      }
    }catch{}finally{if(reader)reader.cancel().catch(()=>{});}
    return 0;
  }));
  return options[sizes.findIndex(w=>w>=1200)] || options[0];
}
module.exports={width,chooseImage};
