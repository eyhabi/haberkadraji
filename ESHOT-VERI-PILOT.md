# ESHOT açık veri pilotu (yalnızca editör ön izlemesi)

Bu bağımsız Node.js 20+ aracı ücretsiz ve ana haber akışından ayrıdır. Blogger veya tema, API anahtarı, AI modeli, GitHub Actions zamanlaması ve yayın işlemi yok. Kaynağa yalnızca HTTPS GET istekleri yapılır.

## Çalıştırma

```sh
node test/eshot.test.js
node review-eshot.js
```

Çıktı JSON; `html` alanı editörün inceleyebileceği metin, `title` başlık, `description` SEO özeti, `category` Yaşam. İsteğe bağlı yerel kaydetme: `node review-eshot.js > eshot-preview.json`. Bu işlem yayınlamaz.

## Veri ve telif

- Veri sağlayıcı: ESHOT / İzmir Büyükşehir Belediyesi Açık Veri Portalı, "Otobüs Hattına Ait Duyurular": https://acikveri.bizizmir.com/tr/dataset/otobus-hattina-ait-duyurular
- Doğrudan CSV: https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hat-duyurulari.csv
- Kullanım şartı: https://acikveri.bizizmir.com/tr/license (CC BY 4.0; ticari yeniden kullanım, kaynak/bağlantı/lisans/düzenleme bilgisini göstererek mümkündür). Bu lisans görsel kullanım izni anlamına gelmez.
- 27.12.2026 itibarıyla CSV şeması: `HAT_NO;BASLIK;BASLAMA_TARIHI;BITIS_TARIHI`. Duyuru yayımlanma tarihi, güzergâh ayrıntısı ve ayrı saat dilimi sütunu yoktur.
- Tam tarih-saatler İzmir yerel saati (Europe/Istanbul, modern Türkiye UTC+03) olarak yorumlanır; belirsiz biçimler, geçersiz tarihler ve saat dilimi kuralı uyuşmazlığı reddedilir. Yalnızca başlangıcı son 96 saat içinde olan, başlangıcı geçmiş ve bitişi henüz gelmemiş kayıtlar seçilir. Tarih "yayınlanma zamanı" değildir. Tüm ulaşım değişikliklerinin listesi değildir.
- Kaynak ve yazar/sağlayıcı belirtilir; başlıklar kaynakta görüldüğü gibi gösterilir, özet yalnızca alanlardan oluşturulur. İçeriğe güzergâh, sebep veya durak bilgisi eklenmez. Kaynak geri dönmezse, şema değişirse ya da kayıt hatalıysa durur. 20'den fazla uygun kayıt varsa editör incelemesi gerekir. HTTP yeniden yönlendirme yok, 512 KiB erişim sınırı, 15 sn zaman aşımı ve UTF-8 doğrulama.
- Her kayıt için dört sabit alanın normalize edilmiş içeriğine SHA-256 uygulanır. Sıra, dosya değiştirilme tarihi ve kontrol zamanı kimliğe dahil değildir. Aynı kayıtlar dosya içinde tekilleştirilir. Toplu ön izleme kimliği ilgili kayıt kimliklerinden hesaplanır. Önceki onaylanmış kayıtların `rows[].id` değerleri, bir sonraki komutta `--seen <id>` ile tekrar tekrar verilir; önceden onaylanmış kayıtlar atlanır. Yeni uygun kayıt yoksa stdout boş (çıkış 0). Hata çıkış 1. Bot geçmişine otomatik bağlanmaz: gelecekte entegrasyon, SHA kimliklerini kalıcı tutmadan yayına alınmamalıdır.

## Canlı okuma (27.12.2026 21:58 TRT)

132 tekil CSV kaydı. Filtre sonucu 46, 475, 778 numaralı hatların üç duyurusu. 46 ve 475 geçici güzergâh değişikliği, 778 geçici son durak değişikliği (yılbaşı kermesi). 25.12.2026 10:00–05.01.2027 00:00; 25.12.2026 10:20–10.01.2027 00:00; 24.12.2026 00:00–30.12.2026 00:00. Bu bir yayın değil, doğrulanmış ön izleme örneğidir. CSV HTTP Last-Modified başlığı olay tarihi olarak kullanılmaz.

Görsel gerekiyorsa genel otobüs/ulaşım konulu, gerçeği temsil ettiğini iddia etmeyen ve açıkça temsili etiketlenmiş B görseli; otomatik fotoğraf çekme/indirme yok.


## Üretim adaptörü (ayrı modül)

`productionCandidate(hist)` önce sabit CKAN paket kaynağındaki lisans kimliğini, sabit kaynak dosyasını ve güncel lisans metnini ayrıca GET ile doğrular. Yalnızca kesin eşleşen rutin geçici güzergâh/son durak değişiklikleri içeri alınır. Hassas veya yeni bir başlık biçimi otomatik olarak geçmez.

Canlı doğrulanmış kaynak: 28.12.2026 02:19 TRT — 46 ve 475 numaralı hatlar. 778, 96 saat sınırı dışına çıktığı için alınmadı.

Başarılı Blogger kaydından sonra `historyEntry(proposal,{isDraft,url,visualTier,seoMetaState})` ve `rememberSeen(hist,entry)` ile kalıcı row SHA setini koruyun; `hist.items.push(entry)` ile normal geçmişi tamamlayın. Belirsiz kayıtlarda `pendingInsert` alanında `eshotRowIds` saklayın; tekrar denenmez. Ana yayın akışı limitleri, editoryal ve görsel hak kapıları, kaynak bağlamı ve SEO denetimleri ayrıca korunmalıdır. Kaynağın tek yayımlayıcı olması yalnız bu lisanslı ve kesin doğrulanmış veri setinin özel kapsamıdır. Entegrasyon sırasında canlı yayın yapılmamıştır.

