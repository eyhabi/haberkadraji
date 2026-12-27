"use strict";
const HB=require("./shared.js");
const MAX_XML=2*1024*1024;
function escapeRe(s){return s.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");}
function tagText(block,tag){
 const name=tag.includes(":")?escapeRe(tag):"(?:atom:|rss:)?"+escapeRe(tag);
 const m=String(block||"").match(new RegExp("<"+name+"(?=\\s|>)(?![^>]*\\/\\s*>)[^>]*>([\\s\\S]*?)<\\/"+name+"\\s*>","i"));
 if(!m)return "";
 return m[1].trim().replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i,"$1");
}
function attrs(tag){
 const out={};
 for(const m of String(tag||"").matchAll(/(?:^|\s)([A-Za-z_][\w:.-]*)\s*=\s*(["'])([\s\S]*?)\2/g))out[m[1].toLowerCase()]=HB.decodeEntities(m[3]);
 return out;
}
function entries(xml,limit=25){
 xml=String(xml||"");
 if(Buffer.byteLength(xml)>MAX_XML||/<!DOCTYPE\b|<!ENTITY\b/i.test(xml))return [];
 const atom=xml.match(/<(?:atom:)?entry(?=\s|>)[^>]*>[\s\S]*?<\/(?:atom:)?entry\s*>/gi)||[];
 if(/<(?:atom:)?feed(?=\s|>)/i.test(xml)&&atom.length)return atom.slice(0,limit).map(block=>({block,format:"atom"}));
 const rss=xml.match(/<(?:rss:)?item(?=\s|>)[^>]*>[\s\S]*?<\/(?:rss:)?item\s*>/gi);
 if(rss?.length)return rss.slice(0,limit).map(block=>({block,format:"rss"}));
 return atom.slice(0,limit).map(block=>({block,format:"atom"}));
}
function links(block,format,base){
 const out=[];
 const add=raw=>{try{const u=new URL(HB.decodeEntities(raw||"").trim(),base);if(u.protocol==="https:"&&!u.username&&!u.password&&!u.hash&&u.hostname.includes("."))out.push(u.href);}catch{}};
 if(format==="rss"){
  const direct=tagText(block,"link");
  // Do not resolve an empty string or arbitrary HTML against feed URL.
  if(direct&&/^(?:https:\/\/|\/[^/])/i.test(direct.trim()))add(direct);
 }
 const alternates=[];
 for(const t of block.matchAll(/<(?:[A-Za-z_][\w.-]*:)?link(?=\s|\/?>)([^>]*)>/gi)){
  const a=attrs(t[1]),rel=(a.rel||"alternate").toLowerCase();
  if(!a.href||rel!=="alternate"||a.type&&!/^(?:text\/html|application\/xhtml\+xml)(?:;|$)/i.test(a.type))continue;
  if(!/^(?:https:\/\/|\/[^/])/i.test(a.href.trim()))continue;
  alternates.push(a);
 }
 alternates.sort((a,b)=>Number(/^en(?:-|$)/i.test(b.hreflang||""))-Number(/^en(?:-|$)/i.test(a.hreflang||"")));
 for(const a of alternates)add(a.href);
 return [...new Set(out)];
}
function date(block){
 for(const name of ["published","pubDate","dc:date","updated"]){
  const value=HB.decodeEntities(tagText(block,name));
  if(value)return {value,kind:name==="updated"?"updated":"published"};
 }
 return {value:"",kind:"unknown"};
}
function description(block){
 return tagText(block,"description")||tagText(block,"summary")||tagText(block,"content:encoded")||tagText(block,"content");
}
module.exports={tagText,attrs,entries,links,date,description,MAX_XML};
