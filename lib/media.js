const HKMedia = (() => {
  const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
  function safe(s,base) {
    if (!s) return '';
    try {
      const u=new URL(s.replaceAll('&amp;','&'),base);
      return u.protocol==='https:' && !u.username && !u.password ? u.href : '';
    } catch {return ''}
  }
  const attr=(s,k)=>s.match(new RegExp('\\s'+k+'\\s*=\\s*["\']([^"\']+)','i'))?.[1]||'';
  const src=t=>attr(t,'data-src')||attr(t,'data-original')||attr(t,'src');
  function index(html,feed) {
    let items=new Map();
    for (const [a,body] of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)){
      const link=safe(attr(a,'href'),feed.url);
      if(!/^https:\/\/www\.(ensonhaber\.com\/galeri|trthaber\.com\/foto-galeri)\/[^?#]+$/.test(link)) continue;
      const title=(attr(a.split('>')[0],'title')||attr(body,'alt')||body.replace(/<[^>]*>/g,' ')).trim().replace(/\s+/g,' ').replaceAll('&amp;','&');
      const image=safe(src(body),link);
      if(items.has(link)){if(image)items.get(link).rssImage=image;continue;}
      if(title.length<10)continue;
      items.set(link,{title,link,source:feed.name,category:feed.cat,feedId:feed.id,ts:0,pubDate:'',desc:'',rssImage:image});
    }
    return [...items.values()].slice(0,8);
  }
  function extract(html,url) {
    const article=html.match(/<article\b[^>]*>[\s\S]*?<\/article>/i)?.[0];
    const scope=(article||html).split(/<footer\b|class="related-news/i)[0].replace(/<(aside|nav|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
    const pics=new Map();
    const gallery=/\/(?:foto-?)?galeri\//i.test(url);
    for(const [tag] of scope.matchAll(/<img\b[^>]+>/gi)){
      if(!/gallery-photo|gallery-image|galeri-resim/i.test(tag)&&!(gallery&&article)) continue;
      const u=safe(src(tag),url);
      if(!u||/logo|avatar|placeholder|banner|reklam/i.test(u)||!/\.(png|webp|jpe?g|avif)([?#]|$)/i.test(u))continue;
      pics.set(u.split('?')[0],u);
    }
    const mp4=videoUrl(scope);
    const id=scope.match(/<iframe[^>]+src=["']https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})\b/i)?.[1];
    const captions=[...scope.matchAll(/<div class="(?:main-photo-description|description)">([^<]+)<\/div>/gi)].map(m=>m[1].trim()).filter(Boolean).slice(0,20).join(' ');
    return {captions,photos:[...pics.values()].slice(0,20),mp4,id};
  }
  function videoUrl(html) {
    for(const [tag] of html.matchAll(/<(?:media:content|enclosure|video|source)\b[^>]+>/gi)){
      const u=safe(attr(tag,'url')||src(tag));
      if(/\.mp4(?:[?#]|$)/i.test(u))return u;
    }
    return '';
  }
  function render(sources) {
    const s=sources.find(x=>x.media?.photos?.length>1);
    const v=sources.find(x=>x.media?.mp4||x.media?.id)?.media;
    let html='',labels=[];
    if(v){
      labels.push('Video Haber');
      html+=v.mp4?'<video class="hk-video" controls playsinline preload="metadata" style="width:100%" src="'+esc(v.mp4)+'"></video>':'<iframe class="hk-video" title="Haber videosu" style="width:100%;aspect-ratio:16/9;border:0" allowfullscreen loading="lazy" src="https://www.youtube-nocookie.com/embed/'+esc(v.id)+'"></iframe>';
    }
    if(s){
      labels.push('Foto Galeri');
      html+='<section class="hk-gallery" aria-label="Foto galeri">'+s.media.photos.map((u,i)=>'<figure style="margin:12px 0"><img loading="lazy" style="width:100%;height:auto" src="'+esc(u)+'" alt="'+esc(s.title)+' — '+(i+1)+'"><figcaption>'+esc(s.source)+' · '+(i+1)+' / '+s.media.photos.length+'</figcaption></figure>').join('')+'</section>';
    }
    return {html,labels};
  }
  async function places(body,title){
    if(!/gezilecek|görülmesi|gezi|seyahat|rota|turistik|ziyaret edilecek/i.test(title))return body;
    const entries=[...body.matchAll(/<h2\b[^>]*>\s*\d+[.)-]\s*([^<]{3,85})<\/h2>/gi)].slice(0,20);
    const used=new Set(), changes=[];
    for(let i=0;i<entries.length;i+=3){
      await Promise.all(entries.slice(i,i+3).map(async ([tag,name])=>{
        try{
          name=name.split(/\s*[–:]\s*/)[0].trim();
          if(name.split(' ').length<2)return;
          name=({'Serdivan Justinianus Köprüsü':'Justinianus Köprüsü','Samanlı Dağı':'Samanlı Dağları','Poyrazlar Tabiat Parkı':'Poyrazlar Gölü'})[name]||name;
          const page='https://tr.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(name);
          const r=await fetch(page,{signal:AbortSignal.timeout(4500)});
          if(!r.ok)return;
          const j=await r.json(),u=safe(j.originalimage?.source).split('?')[0].replace('https://thumb.wikimedia.org/wikipedia/commons/thumb/','https://upload.wikimedia.org/wikipedia/commons/').replace(/\/[0-9]+px-[^/]+$/,'');
          if(j.type==='disambiguation'||!u.startsWith('https://upload.wikimedia.org/wikipedia/commons/')||!/\.(jpeg|jpg|png|webp)$/i.test(u)||used.has(u))return;
          used.add(u);
          const file=u.split('/').pop();
          const link='https://commons.wikimedia.org/wiki/File:'+file;
          const meta=await fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata&titles=File:'+encodeURIComponent(decodeURIComponent(file)),{signal:AbortSignal.timeout(5000)});
          if(!meta.ok)return;
          const info=Object.values((await meta.json()).query.pages)[0].imageinfo[0].extmetadata;
          const author=info.Artist.value.replace(/<[^>]*>/g,'').trim(),license=info.LicenseShortName.value;
          if(!author||!license||author.length>180)return;
          const terms=safe(info.LicenseUrl?.value?.replace(/^http:/,'https:'));
          changes.push([tag,'<figure class="hk-place" style="margin:1em 0"><img loading="lazy" style="width:100%;height:auto" alt="'+esc(name)+'" src="'+esc(u)+'"><figcaption><a href="'+esc(link)+'">'+esc(author)+' · Wikimedia Commons</a> · '+(terms?'<a href="'+esc(terms)+'">'+esc(license)+'</a>':esc(license))+'</figcaption></figure>']);
        }catch{}
      }));
    }
    for(const [tag,pic] of changes)body=body.replace(tag,()=>tag+pic);
    return body;
  }
  return {index,extract,videoUrl,render,places};
})();
if(typeof module!=='undefined')module.exports=HKMedia;
