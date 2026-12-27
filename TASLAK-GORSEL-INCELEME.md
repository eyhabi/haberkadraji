# Taslaklar için özgün B kartı

Kök neden: B motorunun bulut kurulumu yalnız canlı yayın ve iki onaylı kaynakla sınırlıydı; çalışma kodu da yalnız canlı yayın adaylarına B üretimini açıyordu. Dolayısıyla güvenli tek resmî duyuru ve onay bekleyen normal taslaklar görselsiz kalıyordu.

- Öncelik değişmez: tam izinli gerçek kaynak fotoğrafı → tam izinli alternatif → özgün temsili B.
- Var olan görsel kabul edildiğinde yeni B oluşturulmaz. B için modelin ürettiği görsel URL'si kullanılmaz.
- Yeterli özgünlük, kaynak, beyan, mükerrerlik ve mevcut kalite kontrolü sonrası B taslaklara da açık. Kategori belirsiz veya hassas haber ise nötr haber kartı kullanılır; hassas içerik otomatik yayınlanmaz. Soyut geometrik görsel gerçek olay/kişi iddiası taşımaz.
- Başlık, kaynak metni, kişi adı ve taslağın içeriği kart motoruna gönderilmez: kategori etiketi ve rastgele yerel seed; ImgBB yalnız özgün PNG, rasgele seed'den türeyen dosya adı ve mevcut API anahtarını alır.
- Bir bot çalışmasında en fazla beş yükleme denemesi; başarısız/sonucu belirsiz deneme de kota içindedir. DRY_RUN, galeri/video modu, eksik anahtar veya düşük kalite halinde yükleme yok. Yükleme başarısızsa mevcut kalite değerlendirmesiyle görselsiz taslak yolu korunur.
- Ana botun bulut kart motoru normal akışta ve ana dalda kurulur; anahtar varlık bilgisi boolean olarak aktarılır. Zamanlama, canlı yayın için zorunlu iki bağımsız/onaylı kaynak, kaynak/görsel izin sicilleri ve tema değişmez.
- Eski taslaklara bu kod dokunmaz. Gerçek ağ çağrısı olmayan testte bir tek resmî kaynaklı, hak onayı bulunmayan haber özgün görsel ile taslak olarak kaydediliyor, yayınlanmıyor; tekrar aynı eklenmiyor. Test ayrıca bütçe ve nötr kategori, DRY_RUN, sahte görsel/URL reddi kontrollerini içerir.
