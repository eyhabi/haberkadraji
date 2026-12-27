# P0b — Özgün editoryal haber kartı (onay bekler)

Haber Kadrajı'nın yayın güvenliği için P0 korunur. **Bu geliştirme yalnızca kart üretimini hazırlar; insan onaylı kaynak sicili başlangıçta boştur ve değişmemiştir.** İki bağımsız, kullanım koşulları editörce incelenmiş, gerçek makale sayfası alınmış kaynak kaydı ve önceki bütün P0 şartları sağlanmadan otomatik canlı yayın yapılmaz. Kaynaklar insan tarafından incelenip eklenir; resmi kurum veri haberleri için ayrı kaynak adaptörü gerekebilir.

## Hibrit görsel seçimi (kullanıcı tercihi)
1. **İzinli gerçek fotoğraf ilk tercih.** Sicil, kaynak makalenin ve özgün dosya sayfasının tam HTTPS adresi, doğru görsel dosyası, eser sahibi/lisans/izin kanıtı, ticari kullanım+gömme izni, konu uygunluğu ve kişilik/marka gibi ek hakların editörce incelendiğini gerektirir. Makale sayfası gerçekten alınmış olmalıdır. Commons dosyalarında tam özgün dosya adı medya URL'siyle eşleşir; yanlış dosya/alan adı veya otomatik anahtar kelime eşleşmesi reddedilir.
2. Gerçek olay fotoğrafı için çekim/olay gününün eşleşmesi ve konu uygunluğunun editörce doğrulanması gerekir. Eski fotoğraf **Arşiv fotoğrafı**, genel konu fotoğrafı **Temsili fotoğraf** olarak açık işaretlenir. Bilinen çekim tarihi (yıl veya tarih) alt yazı ve alt metinde gösterilir. Bilinmiyorsa "Çekim tarihi belirtilmedi"; olay sırasında çekilmiş fotoğraf iddiası yok.
3. Fotoğraf yoksa veya kayıt onaysızsa **B**: 1200×630 koyu kategori gradyanı, üst-orta geometrik ikon, üst merkezde küçük "TEMSİLİ GÖRSEL" ibaresi. Başlık/marka/logo görselin içine gömülmez; temanın mevcut başlık katmanı değişmez. B yalnız temsili soyut illüstrasyondur; haber kişisi/olay yeri fotoğrafı olduğu iddia edilmez. Figcaption ve ALT da bunu açık belirtir.
4. 370×312 ve 92×64 merkez kırpma testleri yapıldı; ikon/etiket kutuları kırpma alanında kalır. Çok küçük 92px önizlemede yazının okunabilirliği garanti edilemez; makale alt metni ve görsel açıklamasında temsililiği ayrıca belirtilir.

Font: DejaVu açık lisanslı Latin/Türkçe alt kümesi, HK Editorial Sans. Lisans/provenance: `assets/fonts/LICENSE.txt`; kaynak https://dejavu-fonts.github.io/License.html . Kaynak SHA-256 a4c5bc453ca281d90ea079e596da7ae0dfeb5777497c29ec254e76d97ff6f890; alt küme SHA-256 9d0a3003cc3f39b68ff188a73154d78538b6f59d3f631f5737ed7ac78471a0ab.

## Güvenli çalıştırma
- Yeni ücretli servis ya da Windows kurulumu yok. Görsel raster üretimi GitHub Actions'ta Python/Pillow 13.0.0 (sabit sürüm, binary wheel, SHA-256 ile CPython 3.12/3.13/3.14 Linux x86_64 wheel doğrulaması; bağımlılık kurulmaz) ile; iki onay kaydı yoksa kurulum adımı bile atlanır. Eksik motor/font/anahtar veya API hatası halinde metin taslağı, bilinmeyen medya fallback'i yok.
- Yalnız diğer LIVE kapılarını geçen normal haberlerde ve onaylı görsel olmadığında kendi PNG üretimi ve mevcut ImgBB anahtarıyla tek yükleme. HTTP POST `image` değeri yalnız base64 PNG'dir, kaynak URL değil. Host ve boyut kontrolü yapılır; başka alan adına yönlendirme yok. Draft/DRY_RUN, video ve galeri akışında yükleme yok. API'nin ücretsiz hesabındaki gerçek limit/erişim test edilmemiştir; diğer servislerle ücretli fallback yoktur.
- Yüklenen kendi kartının URL'si doğrulanıp yalnız o üretim nesnesinden kullanılabilir; modelin veya kaynak sayfasının sağladığı herhangi bir sahte nesne kabul edilmez. Şemada image alanı ancak doğrulanmış kart/izinli görsel varsa eklenir.
- Önceki izinli görsel sicili P0 hak kurallarını korur, fotoğraf ilgisi ve arşiv/temsili kanıt alanlarını ayrıca zorunlu kılar. Kaynak/görsel kayıtlarına sahte izin eklenmedi. Telegram P0'da olduğu gibi metin/bağlantı ile devam eder. Eski haberler, tema, cron ve sağlayıcılar değiştirilmedi.
- Blogger yazma hatası olursa yüklenmiş özgün kart ImgBB hesabında kalabilir; otomatik silme/yeniden-ücretli yükleme yoktur.

## Örnekler ve test
`examples/editorial-cards/` altındaki 3 PNG, test başlığı yalnız varyasyon tohumu olarak kullanılarak üretilmiş, başlıksız 1200×630 B örnekleridir; yayınlanmamışlardır. 
`npm test`, `python3 -B test/editorial-card.test.py` ve `python3 -B test/social-rights.test.py` çevrimdışı doğrulamalar. ImgBB belgesi https://api.imgbb.com/ (POST/base64) ve motor https://pillow.readthedocs.io/en/stable/releasenotes/13.0.0.html; wheel ve SHA-256 https://pypi.org/project/Pillow/13.0.0/ . GH runner gerçek kurulum/servis çağrısı inceleme aşamasında çalıştırılmadı.


## P0c aday keşfi
Otomatik aday metadata araması ayrı inceleme kuyruğuna eklendi: kaynak makalesi OG adresi (yalnız aday), ardından dar güvenli konu gruplarında sınırlı Commons imageinfo/extmetadata. İnsan tarafından önceden onaylanmış exact makale/görsel kaydı ilk tercih; yeni aday hiçbir zaman otomatik onaylanmaz veya kullanıma alınmaz. İzinli/ilgili fotoğraf bulunamadığında B yedeği; P0 iki kaynak ve bütün canlı yayın koşulları korunur. Kaynak/görsel hak sicilleri boş, gerçek servis/üretim incelemede çağrılmadı. Ayrıntılar, limitler, salt okunur inceleme ve mevcut taslak sınırı: `GORSEL-ADAY-INCELEME.md`. 
