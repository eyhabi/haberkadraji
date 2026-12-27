# Telif güvenliği — P0

Bu değişiklik yalnızca gözden geçirme içindir; onaysız canlı birleştirme yapılmaz.

- RSS/OG görselleri, galeri fotoğrafları, video/MP4, YouTube embed, Wikipedia'dan otomatik görsel ekleme ve ImgBB'ye kaynak görseli yükleme aktif Chrome'suz bot yolundan çıkarıldı. Galeri/video modu erken çıkıp servis çağırmaz.
- LLM'den yalnızca özgün, olgusal haber metni istenir. AI HTML/URL/medya çıktısı güvenilir değildir; izinli biçimlendirme etiketleri dışındaki işaretler kaldırılır. Kaynak adı, özgün kaynak makalesinin başlığı ve gerçek adresi bot tarafından eklenir.
- Aynı 12 kelimelik kaynak dizisi tespit edilirse taslak dahil gönderim yapılmaz. Metin benzerliği ölçümü telif izni veya doğruluk garantisi değildir.
- Anadolu Ajansı'nın kendi yayımladığı kullanım kısıtı nedeniyle AA kaynakları hariçtir. Açık AA kaynak/byline belirtileri olan diğer metinler de atlanır; bu tüm ajans materyallerinin tespit edildiği anlamına gelmez.
- Görsel ve kaynak izin sicilleri başlangıçta boştur. İzinli gerçek fotoğraf yoksa P0b güvenli B temsili illüstrasyon seçeneği, yalnız iki geçerli bağımsız kaynak ve diğer canlı yayın şartları tamamlanmışsa kullanılabilir; aksi durumda metin taslağı. Geçerli iki bağımsız, makale sayfası gerçekten alınmış ve editörce koşulları incelenmiş kaynak ile doğrulanmış fotoğraf veya kendi üretilmiş B kapak görseli bulunmadan otomatik canlı yayın yoktur. Haberler otomatik yayınlanmayacağı için editör iş yükü ve taslak kuyruğu artabilir.
- Telegram yeni gönderilerinde sadece metin ve link bulunur; eski gönderileri yeniden yükleme/düzenleme yoktur. Eski Blogger yazıları ve eski kanal gönderileri bu çalışmayla incelenmemiş, silinmemiş veya değiştirilmemiştir.
- Tema, cron programı, üretim limiti ve sağlayıcı ayarları değişmez. Eski `lib/media.js` yardımcı modülü etkin runner tarafından çağrılmaz; bu depo dışında kurulmuş Chrome eklentileri ayrı incelenmelidir.
- Lisans/yayın koşulları insan tarafından doğrulanmalıdır; sicil kayıtlarından otomatik izin türetilmez. Gerçek kişi adı/izin belgesi uydurmayın.

## Medya sicili
`data/media-rights.json` dosyası JSON dizisidir. Her kayıt için şu alanlar zorunludur: `kind: "image", visualType: "photo", approved: true, embedPermission: true, commercialUse: true, photoRelevant: true, otherRightsChecked: true, relation, assetUrl, sourceUrl, filePageUrl, evidenceUrl, contextEvidenceUrl, contextEvidence, licenseUrl, license, author, alt, approvedBy, approvedDate`. `relation`: `current-event`, `archive`, `representative`. `photoDate` biliniyorsa yıl veya YYYY-AA-GG; `current-event` için gerçek çekim günü ve eşleşen `eventDate` zorunlu. Arşiv/temsili etiket ve tarih makale figcaption/ALT alanına konur. Commons dosyasında filePageUrl ve tam asset dosya adı uyuşmalıdır. İnsan incelemesi gereklidir; hiçbir aday otomatik onaylanmaz.
`sourceUrl` haber kaynağının tam HTTPS makale adresidir; `assetUrl` izin verilen doğrudan HTTPS görsel adresi, `alt` editörce doğrulanmış görsel açıklaması; `evidenceUrl` kamuya açık lisans/izin kanıtıdır. Kayıt, kaynak sayfası ile tam eşleşmedikçe kullanılmaz. Kişisel/özel izin belgelerini kamuya açık bu repoya yüklemeyin. Özel yazılı izin alınmışsa önce kişisel verileri yayımlamadan doğrulanabilir kayıt yolu oluşturun.
İzin verilen Creative Commons lisans kodları CC0-1.0, CC-BY-4.0 ve CC-BY-SA-4.0 (lisans adresleri tam olarak resmi canonical HTTPS adresi olmalıdır), ayrıca doğrulanmış yazılı izin için `written-permission`. Atıf, ticari kullanım ve doğrudan URL ile gömme koşulunu editör özellikle kontrol etmelidir; marka/kişilik hakları gibi ayrı izinler halen gerekebilir. Bot kaynak medyayı yeniden upload etmez. Lisans değişir/iptal olur/URL değişirse kayıt kaldırılıp yeniden doğrulanmalı.

## Kaynak sicili
`data/source-rights.json` JSON dizisidir. Her kayıt: `approved:true, factsOnly:true, commercialEditorialUseChecked:true, sourceName, origin, evidenceUrl, reviewedBy, reviewedDate`.
`origin` kaynak alan adının tam HTTPS origin'idir; `sourceName` akıştaki yayıncı adı; `evidenceUrl` editörün okuduğu resmi kullanım koşulu/kamuya açık kanıt; tarih YYYY-AA-GG. Bu kayıt otomatik olarak telif hakkı vermez, yalnız editörce olgusal habercilik koşulu değerlendirilmiş kaynakların canlı yayın kapısına girebildiğini gösterir. Birden çok yayıncının aynı ajans metnini kullanması bağımsız kaynak sayılmaz; editör ayrıca bunu kontrol etmelidir. AA hariç tutulması bu sicille kaldırılamaz.

## Test
`npm test` ve `python3 -B test/social-rights.test.py` çalıştırılır. Tüm testler çevrimdışıdır; Blogger, sağlayıcı, Telegram ve medyaya gerçek istek gönderilmez. Botun normal üretim modunu gerçek anahtarlarla çalıştırmak bu incelemenin parçası değildir.

