#!/usr/bin/env node
"use strict";
/*
 * Haber Botu Pro — Chrome'suz çalıştırıcı (GitHub Actions) — v7
 * Eklentinin (lib/shared.js) kurallarını kullanır.
 * v7: ana metin çıkarımı (article/JSON-LD), özgünlük (kaynağa benzerlik) denetimi,
 *     hassas konu kapısı, kategori zorlaması, iç bağlantı (İlgili haberler),
 *     NewsArticle yapılandırılmış veri, 503 yoğunluk için yeniden deneme, özet raporu.
 */
const fs = require("fs");
const path = require("path");
const HKMedia = require("./lib/media.js");
const HB = require("./lib/shared.js");

const ENV = process.env;
const mediaMode=["gallery","video"].includes(ENV.MEDIA_MODE)?ENV.MEDIA_MODE:"";
const UA = "Mozilla/5.0 (compatible; HaberBotuPro/7.0)";
const BLOG_URL = (ENV.BLOG_URL || HB.DEFAULT_CFG.site.blogUrl).replace(/\/+$/, "");
const BLOG_ID = ENV.BLOG_ID || "";
const PUBLISH = (ENV.PUBLISH || "draft").toLowerCase();      // draft | live
const MAX_POSTS = Math.max(1, Math.min(5, parseInt(ENV.MAX_POSTS || "2", 10)));
const MAX_PER_DAY = Math.max(1, parseInt(ENV.MAX_PER_DAY || "12", 10));
const MIN_SCORE = parseInt(ENV.MIN_SCORE || "75", 10);
const LIVE_MIN_SCORE = 85;
const ORIGINALITY_MAX = 0.3;     // 8 kelimelik parçaların %30'undan fazlası kaynakla birebirse reddet
const MULTI_SOURCE_ONLY = ENV.MULTI_SOURCE_ONLY !== "0";
const CONTENT_TYPE = ENV.CONTENT_TYPE || "haber";
const SITE_NAME = /^https?:\/\/haberkadraji\.blogspot\.com$/i.test(BLOG_URL) ? "Haber Kadrajı" : (ENV.SITE_NAME || HB.DEFAULT_CFG.site.name);
const DRY = ENV.DRY_RUN === "1";
const HIST_FILE = path.join(__dirname, "data", "history.json");
// Hassas konular: otomatik yayın yerine taslakta bırakılır (kendi kararınızla genişletin)
const SENSITIVE_RE = /saldır|bombalı|patlama|cinayet|intihar|tecavüz|istismar|terör|rehin|kaza.{0,20}(öl|hayat)|yangın.{0,20}(öl|hayat)|deprem.{0,20}(öl|enkaz)|ölü|hayatını kaybet/i;

const log = (...a) => console.log(new Date().toISOString(), ...a);
const safeLog = (s) => String(s).replace(/(key|token|secret)=[^&\s]+/gi, "$1=***");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- ağ ---------- */
function fetchT(url, opts = {}, ms = 15000) {
  return fetch(url, { ...opts, headers: { "User-Agent": UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(ms) });
}
async function pool(tasks, limit) {
  const out = new Array(tasks.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (i < tasks.length) { const k = i++; try { out[k] = { ok: true, v: await tasks[k]() }; } catch (e) { out[k] = { ok: false, e }; } }
  }));
  return out;
}

/* ---------- RSS / Atom ---------- */
function tagText(block, tag) {
  const r = new RegExp(`<${tag}(?:\\s[^>]*)?>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${tag}>`, "i");
  const m = block.match(r);
  return m ? m[1].trim() : "";
}
function isBadLogoUrl(url) { return !url || /news\.google\.com|gstatic\.com\/news|google_news|logo|favicon|placeholder|default[-_]?image|noimage/i.test(url); }
function parseFeed(xml, feed) {
  if(feed.galleryIndex)return HKMedia.index(xml,feed);
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  const items = [];
  for (const block of blocks.slice(0, 25)) {
    const title = HB.decodeEntities(HB.stripHtml(tagText(block, "title")));
    let link = HB.decodeEntities(tagText(block, "link")).trim();
    if (!link) link = (block.match(/<link[^>]+href=["']([^"']+)["']/i) || [])[1] || tagText(block, "guid");
    if (!title || !/^https?:\/\//i.test(link)) continue;
    const dateStr = tagText(block, "pubDate") || tagText(block, "published") || tagText(block, "updated") || tagText(block, "dc:date");
    const rawDesc = tagText(block, "description") || tagText(block, "summary") || tagText(block, "content:encoded") || tagText(block, "content");
    const video = HKMedia.videoUrl(block);
    const clean = block.replace(/<(?:enclosure|media:content)\b[^>]*\.mp4[^>]*>/gi,"");
    const img = (clean.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*>/i) || [])[1] || (clean.match(/<media:content[^>]+url=["']([^"']+)["']/i) || [])[1] || (block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) || [])[1] || (HB.decodeEntities(rawDesc).match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1] || "";
    items.push({
      title, link, video, source: feed.name, category: feed.cat, feedId: feed.id,
      pubDate: dateStr, ts: Date.parse(dateStr) || 0,
      desc: HB.stripHtml(rawDesc).slice(0, 500),
      rssImage: img && !isBadLogoUrl(img) && /^https?:/i.test(img) ? HB.decodeEntities(img) : ""
    });
  }
  return items;
}

async function loadFeeds() {
  const res = await pool(HB.FEEDS.map((f) => async () => {
    const r = await fetchT(f.url, { headers: { Accept: f.galleryIndex ? "text/html" : "application/rss+xml, application/xml, text/xml, */*" } }, 12000);
    if (!r.ok) throw new Error(`${f.name} (${f.cat}) HTTP ${r.status}`);
    return parseFeed(await r.text(), f);
  }), 6);
  const items = [];
  res.forEach((r, i) => { if (r.ok) items.push(...r.v); else log("Kaynak atlandı:", HB.FEEDS[i].url, "-", safeLog(r.e.message)); });
  const seen = new Set();
  return items.filter((it) => (seen.has(it.link) ? false : seen.add(it.link)));
}

/* ---------- makale bağlamı ---------- */
function ogImage(html) {
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
  const u = m ? HB.decodeEntities(m[1]) : "";
  return u && /^https?:/i.test(u) && !isBadLogoUrl(u) ? u : "";
}
// Ana metin: önce JSON-LD articleBody, sonra <article>, en son tüm sayfa (menü/alt bilgi atılarak)
function mainText(html) {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const o = JSON.parse(m[1]);
      const nodes = (Array.isArray(o) ? o : [o]).flatMap((x) => (x["@graph"] ? x["@graph"] : [x]));
      const hit = nodes.find((x) => x && typeof x.articleBody === "string" && x.articleBody.length > 200);
      if (hit) return HB.stripHtml(hit.articleBody);
    } catch (e) { /* geçersiz JSON-LD: yoksay */ }
  }
  const art = html.match(/<article[\s\S]*?<\/article>/i);
  const base = art && art[0].length > 400 ? art[0] : html;
  return HB.stripHtml(base.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>|<aside[\s\S]*?<\/aside>|<header[\s\S]*?<\/header>/gi, " "));
}
// Yalnızca YouTube "embed" bağlantıları (iframe ya da og:video); düz metindeki linkler alınmaz
function youtubeIds(html) {
  const ids = new Set();
  for (const m of html.matchAll(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/gi)) ids.add(m[1]);
  return [...ids].slice(0, 2);
}
async function articleContext(item) {
  try {
    const r = await fetchT(item.link, {}, 15000);
    if (!r.ok) return { image: "", text: "", videos: [] };
    const html = await r.text();
    return { media:HKMedia.extract(html,item.link), image: ogImage(html), text: mainText(html).slice(0, 3500), videos: youtubeIds(html) };
  } catch (e) { return { image: "", text: "", videos: [] }; }
}

/* ---------- özgünlük: kaynakla birebir örtüşme ---------- */
function shingles(text, n = 8) {
  const w = HB.norm(text).split(" ").filter(Boolean);
  const s = new Set();
  for (let i = 0; i + n <= w.length; i++) s.add(w.slice(i, i + n).join(" "));
  return s;
}
function originality(html, sources) {
  const out = shingles(HB.stripHtml(html));
  if (!out.size) return 1;
  const src = shingles(sources.map((s) => s.text).join(" "));
  let hit = 0; for (const x of out) if (src.has(x)) hit++;
  return hit / out.size;
}

/* ---------- geçmiş ve mükerrer koruma ---------- */
function readHist() {
  try { return JSON.parse(fs.readFileSync(HIST_FILE, "utf8")); } catch (e) { return { items: [] }; }
}
function writeHist(h) {
  h.items = h.items.slice(-600);
  fs.mkdirSync(path.dirname(HIST_FILE), { recursive: true });
  fs.writeFileSync(HIST_FILE, JSON.stringify(h, null, 2));
}
async function loadBlogRows() {
  try {
    const r = await fetchT(`${BLOG_URL}/feeds/posts/summary?alt=json&max-results=150`, {}, 12000);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    return (j.feed?.entry || []).map((e) => ({ title: e.title?.$t || "", links: (e.link || []).filter((l) => l.rel === "alternate").map((l) => l.href), where: "blogunuzda yayında" }));
  } catch (e) { log("Blog akışı okunamadı (yalnızca geçmişle devam):", e.message); return []; }
}
// Farklı kelimelerle yazılmış aynı haberi yakalar (Türkçe ekler için kelimelerin ilk 5 harfi)
function similarTitle(a, b) {
  const st = (t) => new Set(HB.tokens(t).map((x) => x.slice(0, 5)));
  const A = st(a), B = st(b);
  let n = 0; A.forEach((x) => { if (B.has(x)) n++; });
  if (n < 4) return false;
  const j = n / (A.size + B.size - n), o = n / Math.min(A.size, B.size);
  return j >= 0.5 || (n >= 5 && o >= 0.6 && j >= 0.38);
}
// Yapay zekânın yazdığı yeni başlığı son 72 saat ve blogdaki başlıklarla karşılaştırır
function findTitleDup(title, hist, blogRows) {
  const recent = hist.items.filter((h) => h.ts > Date.now() - 72 * 3600000);
  const row = [...recent, ...blogRows].find((r) => r.title && similarTitle(title, r.title));
  return row ? row.title : null;
}
function findDup(cluster, hist, blogRows) {
  const rows = [
    ...hist.items.map((h) => ({ title: h.title, alt: h.srcTitles || [], links: h.links || [], where: "daha önce üretildi" })),
    ...blogRows.map((b) => ({ ...b, alt: [] })),
  ];
  const links = new Set(cluster.items.map((i) => i.link));
  if ((hist.skipped || []).some((l) => links.has(l))) return "daha önce tekrar olduğu için atlandı";
  const titles = cluster.items.map((i) => i.title);
  for (const row of rows) {
    if ((row.links || []).some((l) => links.has(l))) return `${row.title} (${row.where})`;
    const refs = [row.title, ...(row.alt || [])].filter(Boolean);
    for (const t of titles) {
      const tk = HB.tokens(t); if (tk.length < 3) continue;
      if (refs.some((rt) => HB.jaccard(tk, HB.tokens(rt)) >= 0.5)) return `${row.title} (${row.where})`;
    }
  }
  return null;
}
// İç bağlantı: aynı kategoriden yayınlanmış (taslak değil) son yazılar
function relatedFor(category, hist) {
  const pub = hist.items.filter((h) => h.draft === false && h.url);
  const same = pub.filter((h) => h.category === category);
  const others = pub.filter((h) => h.category !== category);
  return [...same.slice().reverse(), ...others.slice().reverse()].slice(0, 3).map((h) => ({ title: h.title, url: h.url }));
}

/* ---------- AI sağlayıcı zinciri ---------- */
const SYSTEM_TR = "Sen kıdemli bir Türkçe haber editörü, doğruluk denetçisi ve SEO editörüsün. Yalnızca verilen kaynaklara dayanırsın, kaynakta olmayan hiçbir olgu, sayı, alıntı veya neden-sonuç uydurmazsın. Kaynak cümlelerini kelimesi kelimesine kopyalamaz, özgün biçimde yeniden yazarsın. Yalnızca geçerli JSON döndürürsün.";
const cooldown = {};
function httpErr(status, msg) { const e = new Error(msg); e.status = status; return e; }

function providerKeys(id) {
  if (id === "gemini") return (ENV.GEMINI_KEYS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const map = { groq: "GROQ_KEY", mistral: "MISTRAL_KEY", openrouter: "OPENROUTER_KEY", openai: "OPENAI_KEY", cloudflare: "CF_TOKEN" };
  return map[id] && ENV[map[id]] ? [ENV[map[id]]] : [];
}
async function callOpenAICompat(endpoint, key, model, prompt, extra, name) {
  const mk = (json) => fetchT(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...(extra || {}) },
    body: JSON.stringify({ model, messages: [{ role: "system", content: SYSTEM_TR }, { role: "user", content: prompt }], temperature: 0.55, max_tokens: 4000, ...(json ? { response_format: { type: "json_object" } } : {}) })
  }, 90000);
  let r = await mk(true);
  if (r.status === 400 || r.status === 422) r = await mk(false);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw httpErr(r.status, `${name}: ${data?.error?.message || "HTTP " + r.status}`);
  const raw = data?.choices?.[0]?.message?.content || data?.result?.response || "";
  if (!raw) throw httpErr(502, `${name}: boş yanıt`);
  return HB.parseJsonLoose(raw);
}
async function callGemini(prompt, key, model) {
  const req = () => fetchT(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM_TR }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } })
  }, 90000);
  const r = await req();
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw httpErr(r.status, `Gemini: ${data?.error?.message || "HTTP " + r.status}`);
  const raw = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
  if (!raw) throw httpErr(502, "Gemini: boş yanıt");
  return HB.parseJsonLoose(raw);
}
async function callProvider(id, prompt) {
  const def = HB.PROVIDERS.find((p) => p.id === id);
  const model = ENV[`${id.toUpperCase()}_MODEL`] || def.model;
  if (id === "gemini") {
    let last = null;
    // Google bir modeli kapatırsa ya da kotası dolarsa sıradaki model, sonra sıradaki anahtar denenir
    const models = [...new Set([ENV.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"])];
    for (const k of providerKeys(id)) {
      for (const m of models) {
        try { return await callGemini(prompt, k, m); }
        catch (e) { last = e; if (![404, 429, 503].includes(e.status)) break; }
      }
    }
    throw last || new Error("Gemini anahtarı yok");
  }
  const key = providerKeys(id)[0];
  if (id === "cloudflare") return callOpenAICompat(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(ENV.CF_ACCOUNT_ID)}/ai/v1/chat/completions`, key, model, prompt, {}, def.name);
  return callOpenAICompat(def.endpoint, key, model, prompt, def.extraHeaders, def.name);
}
// 503 (yoğunluk) geçici: 20 sn bekleyip bir kez daha dene
async function callWithRetry(id, prompt) {
  try { return await callProvider(id, prompt); }
  catch (e) { if (e.status === 503) { await sleep(20000); return callProvider(id, prompt); } throw e; }
}
async function runLLM(prompt) {
  const order = (ENV.PROVIDER_ORDER ? ENV.PROVIDER_ORDER.split(",").map((s) => s.trim()) : HB.DEFAULT_ORDER)
    .filter((id) => providerKeys(id).length && (id !== "cloudflare" || ENV.CF_ACCOUNT_ID));
  if (!order.length) throw new Error("Hiç AI anahtarı tanımlı değil (GitHub Secrets kontrol edin).");
  const errors = [];
  for (const id of order) {
    if (cooldown[id] && cooldown[id] > Date.now()) { errors.push(`${id}: beklemede`); continue; }
    try { return { data: await callWithRetry(id, prompt), provider: id }; }
    catch (e) {
      const s = e.status || 0;
      const mins = s === 429 ? 20 : (s === 401 || s === 403) ? 120 : s >= 500 ? 3 : 1;
      cooldown[id] = Date.now() + mins * 60000;
      errors.push(`${id}: ${safeLog(e.message).slice(0, 160)}`);
      log(`⚠️ ${id} başarısız, sıradaki deneniyor:`, safeLog(e.message).slice(0, 160));
    }
  }
  throw new Error("Tüm sağlayıcılar başarısız → " + errors.join(" | "));
}

/* ---------- prompt ---------- */
function buildPrompt(cluster, sources) {
  const today = new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
  const ct = HB.CONTENT_TYPES[CONTENT_TYPE] ? CONTENT_TYPE : "haber";
  const spec = HB.CONTENT_TYPES[ct].spec.replace(/\{N\}/g, "7");
  const srcBlock = sources.map((s, i) => `[KAYNAK ${i + 1}] ${s.source} | ${s.title}\n${s.text}`).join("\n\n");
  return `Bugünün tarihi: ${today}. Aşağıdaki ${sources.length} kaynağa dayanarak Türkçe bir haber yazısı hazırla.
Yazı türü: ${spec}
Ton: ${HB.TONES.resmi}.
Kategori: Bu haber "${cluster.category}" kategorisindedir; labels dizisinin ilk öğesi bu olsun.
SEO kuralları: focusKeyword başlıkta ve ilk paragrafın ilk cümlesinde doğal biçimde geçsin. title 45-68 karakter ve tıklama tuzağı (clickbait) olmasın. metaDescription 115-160 karakter ve odak ifadeyi içersin. Gövdede en az 2 H2 başlık olsun.
Özgünlük: Kaynak cümlelerini kopyalama; bilgiyi kendi cümlelerinle anlat. Alıntı gerekiyorsa en fazla bir kısa alıntı yap ve kaynağını belirt.
Etiketler: toplam 2-5 etiket. Konuya özgü etiketleri Türkçe başlık biçiminde yaz. Kısaltmaları ve marka yazımlarını koru. # veya yinelenen etiket kullanma.
Kurallar: Yalnızca kaynaklardaki bilgileri kullan. Kaynaklar çelişiyorsa bunu belirt. Tahmin, kişisel yorum, uydurma alıntı yok. Gövdede <h1> kullanma. Kaynak linki veya "Kaynak:" bölümü ekleme (sistem ekleyecek).
Yalnızca şu JSON'u döndür:
{"title":"","metaDescription":"","focusKeyword":"","labels":[],"imageAlt":"görseli somut anlatan 20+ karakterlik cümle","htmlBody":"<p>...</p><h2>...</h2>"}

${srcBlock}`;
}

/* ---------- görsel: ImgBB ---------- */
async function hostImage(url, name) {
  if (!ENV.IMGBB_KEY) return url;
  const form = new URLSearchParams({ key: ENV.IMGBB_KEY, image: url, name: name.slice(0, 60) });
  const r = await fetchT("https://api.imgbb.com/1/upload", { method: "POST", body: form }, 30000);
  const j = await r.json().catch(() => ({}));
  // ImgBB sınıra takılırsa haber boşa gitmesin: kaynağın görsel adresi kullanılır
  if (!r.ok || !j?.data?.url) { log("ImgBB yüklenemedi, kaynak görseli kullanılıyor:", j?.error?.message || r.status); return url; }
  return j.data.url;
}

/* ---------- yazı derleme (saf fonksiyon) ---------- */
// Kutular satır içi (inline) stille çizilir: tema CSS'i liste/bağlantı metnini gizlese bile görünür kalır.
const LINK_STYLE = "color:#1d4ed8;text-decoration:underline;font-weight:600";
function boxHtml(title, inner, cls = "bot-kutu") {
  return `<div class="${cls}" style="margin:28px 0;padding:16px 18px;border:1px solid #e5e7eb;border-radius:12px;background:#f8fafc;line-height:1.6">` +
    `<p style="margin:0 0 6px;font-size:18px;font-weight:700;color:#111827">${title}</p>${inner}</div>`;
}
function composePost(data, sources, imageUrl, primarySource, related = [], videos = [], mediaHtml = "", enriched = "") {
  const alt = HB.esc(String(data.imageAlt || data.title || "").slice(0, 200));
  const title = HB.esc(String(data.title || "").slice(0, 200));
  const credit = `<p style="font-size:13px;color:#6b7280"><small>Görsel: ${HB.esc(primarySource)} (kaynak sitenin görseli)</small></p>`;
  const figure = `<div class="separator" style="clear:both;text-align:center"><img src="${HB.esc(imageUrl)}" alt="${alt}" title="${title}" /></div>${credit}`;
  const body = HB.sanitizeBodyHtml(data.htmlBody || "");
  const videoHtml = videos.map((id) => `<div class="bot-video" style="position:relative;padding-top:56.25%;margin:20px 0"><iframe src="https://www.youtube-nocookie.com/embed/${id}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0" allowfullscreen loading="lazy" title="${title} videosu"></iframe></div>`).join("");
  const relInner = related.map((r) => `<p style="margin:8px 0"><a href="${HB.esc(r.url)}" style="${LINK_STYLE}">${HB.esc(r.title)}</a></p>`).join("");
  const relHtml = related.length ? boxHtml("İlgili haberler", relInner, "ilgili") : "";
  const srcInner = sources.map((s) => `<p style="margin:8px 0;font-size:15px;color:#374151">${HB.esc(s.source)}: <a href="${HB.esc(s.link)}" target="_blank" rel="noopener noreferrer nofollow" style="${LINK_STYLE}">${HB.esc(s.title)}</a></p>`).join("");
  const sourcesHtml = boxHtml("Kaynaklar", srcInner, "bot-kaynaklar");
  // Yapılandırılmış veri (NewsArticle). Blogger bazı script etiketlerini kaldırabilir; doğrulanmadı.
  const ld = { "@context": "https://schema.org", "@type": "NewsArticle", headline: String(data.title || "").slice(0, 110), description: data.metaDescription || "", image: imageUrl, datePublished: new Date().toISOString(), publisher: { "@type": "Organization", name: SITE_NAME } };
  const ldHtml = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`;
  return `${figure}${mediaHtml}${videoHtml}${enriched||body}${relHtml}${sourcesHtml}${ldHtml}`;
}

/* ---------- Blogger API ---------- */
async function accessToken() {
  const r = await fetchT("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: ENV.GOOGLE_CLIENT_ID, client_secret: ENV.GOOGLE_CLIENT_SECRET, refresh_token: ENV.GOOGLE_REFRESH_TOKEN, grant_type: "refresh_token" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("OAuth yenileme başarısız: " + (j.error_description || j.error || r.status));
  return j.access_token;
}
async function bloggerInsert(token, { title, content, labels, isDraft, metaDescription }) {
  const url = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(BLOG_ID)}/posts/?isDraft=${isDraft ? "true" : "false"}`;
  const send = async (extra) => {
    const r = await fetchT(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: "blogger#post", title, content, labels, ...extra }),
    }, 30000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = new Error(`Blogger ${r.status}: ${j?.error?.message || "bilinmeyen hata"}`);
      err.metaRejected = r.status === 400 && /custom_?meta_?data/i.test(JSON.stringify(j.error || {}));
      throw err;
    }
    const actual = new Set(Array.isArray(j.labels) ? j.labels : []);
    if (actual.size !== labels.length || labels.some(label => !actual.has(label)))
      log("UYARI: Blogger yanıtında etiketler doğrulanamadı. Yeniden gönderilmeyecek.");
    return j;
  };
  if (!metaDescription) return send({});
  // Arama açıklaması (customMetaData) denenir; reddedilirse meta olmadan yayınlanır
  try { return await send({ customMetaData: String(metaDescription).slice(0, 160) }); }
  catch (e) { if (!e.metaRejected) throw e; log("Arama açıklaması kabul edilmedi, meta olmadan devam:", safeLog(e.message)); return send({}); }
}

/* ---------- bir olayı işle ---------- */
async function processCluster(cluster, hist, token, stats, blogRows) {
  const top = cluster.items.slice(0, 4);
  const ctxs = await pool(top.map((it) => () => articleContext(it)), 3);
  const sources = top.map((it, i) => {
    const c = ctxs[i].ok ? ctxs[i].v : { text: "", image: "" };
    return { source: it.source, title: it.title, link: it.link, media:{...c.media,mp4:it.video||c.media?.mp4}, text: [it.desc, c.media?.captions, c.text].filter(Boolean).join("\n").slice(0, 3800), image: c.image || it.rssImage };
  }).filter((s) => s.text.length > 120);
  if (sources.length < 1) { stats.skip.push("yeterli kaynak metni yok"); return false; }

  const extra = HKMedia.render(sources);
  if(mediaMode && !extra.labels.includes(mediaMode==="gallery"?"Foto Galeri":"Video Haber"))return false;
  const { data, provider } = await runLLM(buildPrompt(cluster, sources));
  log(`Yazı üretildi (${provider}):`, safeLog(data.title || ""));

  const videos = [...new Set(ctxs.flatMap((x) => (x.ok && x.v.videos) || []))].slice(0, 2);
  const srcImg = await require("./lib/image-width.js").chooseImage(sources, fetchT);
  if (!srcImg) { stats.skip.push("kaynakta görsel yok"); return false; }
  const imageUrl = await hostImage(srcImg.image, data.focusKeyword || data.title);
  if (!ENV.IMGBB_KEY) log("UYARI: IMGBB_KEY yok, kaynak sitenin görsel adresi kullanıldı.");

  // Kategori zorlaması: olayın kendi kategorisi ilk etiket olur
  const labels = HB.normalizeLabels([...extra.labels,...[data.labels].flat()], cluster.category);
  data.metaDescription = HB.stripHtml(String(data.metaDescription || "")).replace(/^(?:görsel|fotoğraf):[^()]*\([^)]*\)\s*/iu, "").trim().slice(0, 150);
  const payload = { ...data, labels, htmlBody: HB.sanitizeBodyHtml(data.htmlBody || "") };

  const same = findTitleDup(data.title, hist, blogRows || []);
  if (same) {
    log("Tekrar haber, eklenmedi:", data.title, "≈", same);
    hist.skipped = [...(hist.skipped || []), ...cluster.items.map((i) => i.link)].slice(-1000);
    stats.skip.push("tekrar"); return false;
  }
  const orig = originality(payload.htmlBody, sources);
  log(`Özgünlük: kaynakla örtüşme %${Math.round(orig * 100)}`);
  if (orig > ORIGINALITY_MAX) { stats.skip.push(`özgünlük düşük (%${Math.round(orig * 100)})`); return false; }

  // Kaynak bölümü bu aşamada henüz eklenmedi (composePost ekliyor); bu yüzden noSources: true
  const q = HB.validateDraft(payload, { minWords: 250, minH2: 2, needFaq: false, hasImage: true, noSources: true });
  log(`Kalite puanı: ${q.score}/100 — ${data.title}`);
  q.checks.filter((c) => !c.ok).forEach((c) => log("  eksik:", c.fix));
  if (q.score < MIN_SCORE) { stats.skip.push(`kalite düşük (${q.score})`); return false; }

  const sensitive = SENSITIVE_RE.test(`${cluster.title} ${data.title}`);
  const liveOk = PUBLISH === "live" && q.score >= LIVE_MIN_SCORE && !sensitive && new Set(sources.map(x=>x.source.replace(/^(TRT Haber|Ensonhaber) (Video|Galeri)$/,"$1"))).size >= 2 && orig <= 0.15;
  const isDraft = !!mediaMode || !liveOk || extra.labels.includes("Foto Galeri");
  if (sensitive) log("Hassas konu tespit edildi, taslakta bırakıldı:", data.title);

  const base = HB.sanitizeBodyHtml(payload.htmlBody);
  const enriched = await HKMedia.places(base,data.title);
  const content = composePost(payload, sources, imageUrl, srcImg.source, relatedFor(cluster.category, hist), extra.labels.includes("Video Haber") ? [] : videos, extra.html, enriched);
  let url = "";
  if (DRY) { log(`[DRY_RUN] ${isDraft ? "taslak" : "yayın"} olurdu: ${data.title} | etiketler: ${labels.join(", ")} | meta: ${data.metaDescription}`); }
  else {
    const res = await bloggerInsert(token, { title: data.title, content, labels, isDraft, metaDescription: data.metaDescription });
    url = res.url || "";
    log(`Blogger'a ${isDraft ? "TASLAK" : "YAYIN"} olarak eklendi:`, url || res.id);
  }
  hist.items.push({ title: data.title, srcTitles: cluster.items.map((i) => i.title), links: cluster.items.map((i) => i.link), ts: Date.now(), score: q.score, originality: Math.round(orig * 100), provider, draft: isDraft, category: cluster.category, url, metaDescription: data.metaDescription || "", focusKeyword: data.focusKeyword || "" });
  stats[isDraft ? "draft" : "live"]++;
  return true;
}

async function main() {
  if (!BLOG_ID && !DRY) throw new Error("BLOG_ID tanımlı değil.");
  const hist = readHist();
  const today = hist.items.filter((h) => h.ts > Date.now() - 86400000).length;
  const room = Math.min(MAX_POSTS, MAX_PER_DAY - today);
  if (room <= 0) return log("Günlük üretim limiti doldu (", today, "). Çıkılıyor.");

  const items = await loadFeeds();
  log(`${items.length} haber başlığı toplandı.`);
  const selected=mediaMode==="gallery"?items.filter(i=>/\/galeri\/|\/foto-galeri\//.test(i.link)):mediaMode==="video"?items.filter(i=>i.video):items;
  let clusters = HB.clusterItems(selected, 0.45);
  if (!mediaMode && MULTI_SOURCE_ONLY) clusters = clusters.filter((c) => c.sourceCount >= 2);
  log(`${clusters.length} aday olay (kümelenmiş).`);

  const blogRows = await loadBlogRows();
  const token = DRY ? "" : await accessToken();
  const stats = { draft: 0, live: 0, skip: [] };
  let done = 0, aiFails = 0, aiDown = false;
  try {
    for (const c of clusters) {
      if (done >= room || (mediaMode && done>=1)) break;
      const dup = findDup(c, hist, blogRows);
      if (dup) { stats.skip.push("mükerrer"); continue; }
      try { if (await processCluster(c, hist, token, stats, blogRows)) done++; aiFails = 0; }
      catch (e) { stats.skip.push("hata"); log("HATA:", safeLog(c.title), "-", safeLog(e.message));
        // Art arda 3 kez hiçbir yapay zekâ yanıt vermezse kalan adayları deneyip kotayı zorlama
        if (e.message.startsWith("Tüm sağlayıcılar") && ++aiFails >= 3) { aiDown = true; break; }
      }
    }
  } finally { writeHist(hist); }
  const reasons = stats.skip.reduce((m, r) => (m[r] = (m[r] || 0) + 1, m), {});
  // ALARM: servisler çalışmıyor ve 3 saattir haber yoksa çalışma kırmızı olsun (GitHub e-posta gönderir)
  const last = hist.items.length ? hist.items[hist.items.length - 1].ts : 0;
  if (aiDown && !done && Date.now() - last > 3 * 3600000) {
    log("::error::3 saatten uzun süredir haber üretilemiyor: yapay zekâ servislerinin hiçbiri yanıt vermiyor.");
    process.exitCode = 1;
  }
  log(`Özet: ${stats.draft} taslak, ${stats.live} yayın. Atlanan: ${JSON.stringify(reasons)}`);
}

module.exports = { similarTitle, bloggerInsert, parseFeed, buildPrompt, composePost, findDup, ogImage, mainText, originality, relatedFor, SENSITIVE_RE, safeLog };
if (require.main === module) {
  main().catch((e) => { console.error(safeLog(e.message)); process.exit(1); });
}
