"use strict";
const fs=require("node:fs");
function merge(current, local, base={items:[]}) {
  if (![current,local,base].every(x=>Array.isArray(x.items)))throw Error("Geçmiş biçimi geçersiz");
  const key=x=>JSON.stringify([x.ts,x.title]);
  const seen=new Set([...base.items,...current.items].map(key));
  const items=current.items.slice();
  for(const item of local.items)if(!seen.has(key(item))){items.push(item);seen.add(key(item))}
  return {...current,items:items.sort((a,b)=>a.ts-b.ts).slice(-600)};
}
if(require.main===module){
  const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
  const [remote,local,base]=process.argv.slice(2);
  fs.writeFileSync(remote,JSON.stringify(merge(read(remote),read(local),read(base)),null,2));
}
module.exports=merge;