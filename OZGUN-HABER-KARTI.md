# P0b — Özgün editoryal haber kartı (onay bekler)

Haber Kadrajı'nın yayın güvenliği için P0 korunur. **Bu geliştirme yalnızca kart üretimini hazırlar; insan onaylı kaynak sicili başlangıçta boştur ve değişmemiştir.** İki bağımsız, kullanım koşulları editörce incelenmiş, gerçek makale sayfası alınmış kaynak kaydı ve önceki bütün P0 şartları sağlanmadan otomatik canlı yayın yapılmaz. Kaynaklar insan tarafından incelenip eklenir; resmi kurum veri haberleri için ayrı kaynak adaptörü gerekebilir.

## Görüntü
- 1200×630 PNG, 11 kategoriye göre ayarlanmış renk ve özgün geometrik ikon, Türkçe başlık ve plain-text marka yazısı.
- Her kartta açık **TEMSİLİ • ÖZGÜN HABER KARTI** ibaresi. Kaynak fotoğrafı değildir; haber yerinin veya kişilerin fotoğrafı olduğu iddia edilmez.
- Hiçbir stok fotoğraf, harita, dış kaynak görseli, galeri, video, yapay zekâ görüntü API'si veya marka logosu kullanılmaz. Ekonomi kartındaki şekil soyut ikondur, veri grafiği değildir.
- Font: DejaVu Sans Bold 2.37 (Bitstream Vera izinli lisans / DejaVu değişiklikleri public domain), Türkçe/Latin ve noktalama alt kümesi, adı değiştirilmiş HK Editorial Sans. Lisans `assets/fonts/LICENSE.txt`, kaynak https://dejavu-fonts.github.io/License.html . Kaynak dosya SHA-256: a4c5bc453ca281d90ea079e596da7ae0dfeb5777497c29ec254e76d97ff6f890; türetilmiş alt-küme SHA-256: 9d0a3003cc3f39b68ff188a73154d78538b6f59d3f631f5737ed7ac78471a0ab. Tüm font kullanımı yereldir.

## Güvenli çalıştırma
- Yeni ücretli servis ya da Windows kurulumu yok. Görsel raster üretimi GitHub Actions'ta Python/Pillow 13.0.0 (sabit sürüm, binary wheel, SHA-256 ile CPython 3.12/3.13/3.14 Linux x86_64 wheel doğrulaması; bağımlılık kurulmaz) ile; iki onay kaydı yoksa kurulum adımı bile atlanır. Eksik motor/font/anahtar veya API hatası halinde metin taslağı, bilinmeyen medya fallback'i yok.
- Yalnız diğer LIVE kapılarını geçen normal haberlerde ve onaylı görsel olmadığında kendi PNG üretimi ve mevcut ImgBB anahtarıyla tek yükleme. HTTP POST `image` değeri yalnız base64 PNG'dir, kaynak URL değil. Host ve boyut kontrolü yapılır; başka alan adına yönlendirme yok. Draft/DRY_RUN, video ve galeri akışında yükleme yok. API'nin ücretsiz hesabındaki gerçek limit/erişim test edilmemiştir; diğer servislerle ücretli fallback yoktur.
- Yüklenen kendi kartının URL'si doğrulanıp yalnız o üretim nesnesinden kullanılabilir; modelin veya kaynak sayfasının sağladığı herhangi bir sahte nesne kabul edilmez. Şemada image alanı ancak doğrulanmış kart/izinli görsel varsa eklenir.
- Önceki izinli görsel sicili kurallarını değiştirmez. Kaynak/görsel kayıtlarına sahte izin eklenmedi. Telegram P0'da olduğu gibi metin/bağlantı ile devam eder. Eski haberler, tema, cron ve sağlayıcılar değiştirilmedi.
- Blogger yazma hatası olursa yüklenmiş özgün kart ImgBB hesabında kalabilir; otomatik silme/yeniden-ücretli yükleme yoktur.

## Örnekler ve test
`examples/editorial-cards/` altındaki 3 PNG, test metniyle üretilmiş 1200×630 örneklerdir; yayınlanmamışlardır. 
`npm test`, `python3 -B test/editorial-card.test.py` ve `python3 -B test/social-rights.test.py` çevrimdışı doğrulamalar. ImgBB belgesi https://api.imgbb.com/ (POST/base64) ve motor https://pillow.readthedocs.io/en/stable/releasenotes/13.0.0.html; wheel ve SHA-256 https://pypi.org/project/Pillow/13.0.0/ . GH runner gerçek kurulum/servis çağrısı inceleme aşamasında çalıştırılmadı.

