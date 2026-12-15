const assert = require("assert");
const B = require("../run.js");
const HB = require("../lib/shared.js");

const xml = `<rss><channel>
<item><title>Merkez Bankası faiz kararını açıkladı</title><link>https://a.example/1</link><pubDate>Sat, 12 Dec 2026 10:00:00 +0300</pubDate><description>&lt;p&gt;Faiz sabit tutuldu&lt;/p&gt;</description><enclosure url="https://img.example/a.jpg" type="image/jpeg"/></item>
<item><title>Merkez Bankası faiz kararını duyurdu</title><link>https://b.example/2</link><pubDate>Sat, 12 Dec 2026 10:05:00 +0300</pubDate><description>Faiz</description></item>
<item><title>Bambaşka bir haber konusu</title><link>javascript:bad</link></item>
</channel></rss>`;
const items = B.parseFeed(xml, { name: "Test", cat: "Ekonomi", id: "t" });
assert.strictEqual(items.length, 2, "geçersiz link elenmeli");
assert.strictEqual(items[0].rssImage, "https://img.example/a.jpg");

const clusters = HB.clusterItems(items, 0.45);
assert.strictEqual(clusters.length, 1, "aynı olay kümelenmeli");

// mükerrer: geçmişte aynı konu varsa engellenmeli
const hist = { items: [{ title: "Merkez Bankası faiz kararını açıkladı", srcTitles: [], links: [], ts: Date.now() }] };
assert.ok(B.findDup(clusters[0], hist, []), "mükerrer yakalanmalı");
assert.strictEqual(B.findDup(clusters[0], { items: [] }, []), null, "geçmiş boşken mükerrer olmamalı");

// prompt: kaynaklar ve JSON şeması içermeli
const p = B.buildPrompt(clusters[0], [{ source: "Test", title: items[0].title, text: "Kaynak metni ".repeat(20) }]);
assert.ok(p.includes("KAYNAK 1") && p.includes('"htmlBody"'));

// derleme: nofollow kaynaklar, görsel, bölüm
const html = B.composePost({ title: "Başlık", htmlBody: '<h1>x</h1><p>Metin <a href="https://z.example" onclick="x()">link</a></p>', imageAlt: "Merkez Bankası binası önünde açıklama" }, [{ source: "Test", title: "T", link: "https://a.example/1" }], "https://i.ibb.co/x.jpg", "Test");
assert.ok(html.includes('rel="noopener noreferrer nofollow"'), "nofollow olmalı");
assert.ok(!html.includes("onclick") && !/<h1/i.test(html), "script ve h1 temizlenmeli");
assert.ok(html.includes('class="bot-kaynaklar"'));

// log maskeleme
assert.strictEqual(B.safeLog("key=ABC123&x=1"), "key=***&x=1");
console.log("OFFLINE TESTLER GEÇTİ");

const lead = "Antalya’da düzenlenen kongrede uzay araştırmaları ve uluslararası iş birliği öne çıktı.";
const withLead = B.composePost({ title: "Kongre", htmlBody: `<p>${lead}</p><h2>Ayrıntılar</h2><p>İkinci paragraf.</p>`, metaDescription: lead }, [], "https://image.example/1.jpg", "Kurum");
assert.ok(withLead.startsWith(`<p>${lead}</p>`), "görsel kredisi başlamadan gerçek giriş gelmeli");
assert.strictEqual((withLead.match(/<p>Antalya’da/g) || []).length, 1, "giriş paragrafı tekrarlanmamalı");
assert.ok(withLead.indexOf("Görsel: Kurum") > withLead.indexOf(lead), "görsel kredisi korunmalı");
assert.ok(withLead.includes(JSON.stringify(lead)), "yapılandırılmış açıklama korunmalı");
assert.deepStrictEqual(B.relatedFor("Spor", { items: [
  { title: "Spor haberi", url: "https://example.com/spor", category: "Spor", draft: false },
  { title: "Dünya haberi", url: "https://example.com/dunya", category: "Dünya", draft: false },
  { title: "Spor taslağı", url: "https://example.com/taslak", category: "Spor", draft: true }
]}).map(x => x.title), ["Spor haberi"]);
console.log("Haber girişi, görsel kredisi ve ilgili haberler doğrulandı");
