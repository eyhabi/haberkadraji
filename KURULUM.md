# Haber Botu — Chrome'suz Çalışma Kurulumu

Bu klasör, eklentinize **ek özellik** olarak eklenir. Eklenti aynen çalışmaya devam eder. Bu sürüm bilgisayarınız ve Chrome kapalıyken, GitHub'ın sunucularında her 30 dakikada bir çalışır.

## Ne yapar, ne yapmaz?

- RSS kaynaklarını (eklentideki kaynak listesiyle aynı) tarar, aynı olayı birden fazla kaynakta gören haberleri seçer.
- Mükerrer haberi (bot geçmişi + blog yayınları) atlar.
- Ücretsiz yapay zekâ sağlayıcılarını sırayla dener (Gemini → Groq → Mistral → OpenRouter → Cloudflare). Biri çalışmazsa otomatik sonrakine geçer.
- Kaynak sitenin kendi görselini kullanır, ImgBB'ye yükler, etiketleri Blogger'a etiket olarak ekler.
- Kaynaklar `nofollow` linklerle en alta eklenir.
- Varsayılan olarak **taslak** olarak kaydeder. Otomatik yayın için bkz. 6. adım.

**Bilinen sınırlamalar (dürüst liste):**

1. **Meta açıklama (arama açıklaması) bu sürümde ayarlanamaz.** Blogger API bu alanı güvenilir biçimde desteklemiyor (bu konuyu doğrulayamadım). Üretilen meta açıklama `data/history.json` dosyasında saklanır; yayından sonra Blogger ekranından elle girebilirsiniz. Eklenti sürümünde bu alan otomatik doldurulur.
2. **Görsel:** Blogger API görsel yüklemeyi desteklemez; bu yüzden ImgBB gerekir. Kaynak sitenin fotoğrafını başka bir sitede yeniden yayınlamanın telif riski vardır. Eklentide de aynı görseller kullanılıyor; bu konuyu kendiniz değerlendirmenizi öneririm.
3. **Görsel bulunamazsa haber atlanır.** Görselsiz yayın yapılmaz (eklentideki "asla görselsiz" kuralı ile aynı).
4. **Zamanlama gecikmeli olabilir.** GitHub, 30 dakikalık planlı çalışmaları bazen 5–15 dakika geciktirebilir.
5. **Mükerrer koruması başlık benzerliğine dayanır.** Aynı haber çok farklı kelimelerle yazılırsa kaçabilir.
6. **Kaynak RSS adresleri** eklentiyle aynıdır ve benim tarafımdan doğrulanamadı. Çalışmayan kaynaklar log'da "atlandı" olarak görünür; bozuk olanları `lib/shared.js` içindeki `FEEDS` listesinden çıkarabilirsiniz.

## Adım 1 — GitHub hesabı ve depo

1. github.com'da ücretsiz hesap açın (varsa mevcut hesabınızı kullanın).
2. Sağ üst **+ → New repository** deyin. Adı: `haber-botu`.
3. **Public** (herkese açık) seçmeniz önerilir: GitHub Actions dakika sınırı herkese açık depolarda yoktur. Gizli anahtarlar (Secrets) public depoda bile görünmez. Private seçerseniz ücretsiz plan dakikaları (ayda 2000) 30 dakikalık çalışmada yetmeyebilir.
4. Bu klasördeki tüm dosyaları depoya yükleyin: **Add file → Upload files** ile sürükleyip bırakın. `.github` klasörünün de yüklendiğinden emin olun (gizli klasör olduğu için bazen görünmez; ZIP'i açıp içeriği tamamen seçerek yükleyin).

## Adım 2 — Yapay zekâ anahtarları (ücretsiz)

En az **bir** tanesi yeterlidir; ne kadar çok olursa yedek o kadar güçlü olur.

| Sağlayıcı | Nereden alınır | Secret adı |
|---|---|---|
| Google Gemini | aistudio.google.com/apikey | `GEMINI_KEYS` (birden çok anahtar varsa virgülle ayırın) |
| Groq | console.groq.com/keys | `GROQ_KEY` |
| Mistral | console.mistral.ai/api-keys | `MISTRAL_KEY` |
| OpenRouter | openrouter.ai/keys | `OPENROUTER_KEY` |
| Cloudflare | dash.cloudflare.com (hesap ID + API token) | `CF_ACCOUNT_ID`, `CF_TOKEN` |

Ücretsiz kotalar değişebilir; güncel limitleri sağlayıcının sitesinden kontrol edin.

## Adım 3 — ImgBB (görseller için)

1. imgbb.com'da ücretsiz hesap açın.
2. API anahtarınızı alın (ImgBB "API" sayfası).
3. Secret: `IMGBB_KEY`.

## Adım 4 — Google Cloud ve Blogger erişimi (en uzun adım, ~20–30 dakika)

1. console.cloud.google.com → yeni proje oluşturun (ör. `haber-botu`).
2. **API'ler ve Hizmetler → Kitaplık** → "Blogger API v3" → **Etkinleştir**.
3. **OAuth izin ekranı**: Kullanıcı türü **Harici (External)**. Uygulama adı ve e-posta girin. Test kullanıcısı olarak kendi Google hesabınızı ekleyin.
4. **Kimlik bilgileri → Kimlik bilgisi oluştur → OAuth istemci kimliği** → Uygulama türü: **Masaüstü uygulaması**. Çıkan **İstemci Kimliği** ve **İstemci Gizli Anahtarı**'nı kaydedin.
   - Secret: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
5. **Yenileme jetonu (refresh token) alma:** developers.google.com/oauthplayground adresine gidin.
   - Sağ üstteki dişli simgesi → "Use your own OAuth credentials" işaretleyin → 4. adımdaki ID ve gizli anahtarı girin.
   - Sol listede "Blogger API v3" içinden `https://www.googleapis.com/auth/blogger` kapsamını seçin → **Authorize APIs** → Google hesabınızla izin verin.
   - **Exchange authorization code for tokens** → çıkan **Refresh token** değerini kopyalayın.
   - Secret: `GOOGLE_REFRESH_TOKEN`.
   - **Önemli (doğrulamadım):** OAuth uygulaması "Testing" modundaysa yenileme jetonu birkaç gün/7 gün sonra geçersiz olabilir. Bu durumda botun durmasını önlemek için uygulamayı "In production" yapmanız gerekebilir. Google'ın güncel koşullarını kendiniz kontrol edin; bot, jeton geçersiz olursa log'da açıkça hata verir.
6. **Blog ID:** Blogger'da bloğunuzun Ayarlar sayfasının adres çubuğundaki `blogID=` sonrasındaki sayı. Secret: `BLOG_ID`.

## Adım 5 — GitHub'a gizli anahtarları girme

Depoda: **Settings → Secrets and variables → Actions**

- **Secrets** sekmesi → **New repository secret** ile her biri için ayrı ayrı ekleyin (yukarıdaki adlarla, değerleri yapıştırarak).
- **Variables** sekmesi (gizli değil, ayar değerleri):
  - `BLOG_URL` = `https://n8nhaber.blogspot.com`
  - `PUBLISH` = `draft` (başlangıç için bunu tutun)
  - `MAX_POSTS` = `2` (her çalıştırmada en fazla yazı)
  - `MAX_PER_DAY` = `12` (günlük üst sınır)
  - `MIN_SCORE` = `75`
  - `MULTI_SOURCE_ONLY` = `1`

Anahtarlarınızı hiçbir dosyaya, sohbete veya ekran görüntüsüne yazmayın.

## Adım 6 — İlk çalıştırma ve kontrol

1. Depoda **Actions** sekmesi → "Haber Botu (Chrome'suz)" → **Run workflow** (elle başlatma).
2. Birkaç dakika sonra çalıştırmaya tıklayın; her adımın log'unu görebilirsiniz:
   - "X haber başlığı toplandı" → RSS okundu.
   - "Yazı üretildi (gemini)" → AI çalıştı.
   - "Kalite puanı: …" → yazının puanı.
   - "Blogger'a TASLAK olarak eklendi" → Blogger'da **Taslaklar** bölümünde görünür.
3. Taslakları kontrol edin. Her şey yolundaysa:
   - **Otomatik yayın:** `PUBLISH` değişkenini `live` yapın. Yalnızca **85+ puanlı** ve görseli olan yazılar doğrudan yayınlanır; diğerleri taslak kalır.
   - Önerim: birkaç gün taslak modunda izleyip kaliteyi onayladıktan sonra `live` yapın.

Planlı çalışma her 30 dakikada bir başlar. Durdurmak için: **Actions → Haber Botu → ⋯ → Disable workflow**.

## Sorun giderme

| Log'da görülen | Anlamı / çözüm |
|---|---|
| `OAuth yenileme başarısız` | Yenileme jetonu geçersiz. Adım 4-5'i tekrarlayın, `GOOGLE_REFRESH_TOKEN`'ı güncelleyin. |
| `Blogger 401/403` | Blog ID yanlış ya da hesabın bu bloga yetkisi yok. |
| `Hiç AI anahtarı tanımlı değil` | Secret adlarını kontrol edin (büyük/küçük harf önemli). |
| `Tüm sağlayıcılar başarısız` | Kotalar dolmuş olabilir; birkaç saat sonra tekrar dener. Yeni bir ücretsiz anahtar ekleyin. |
| `kaynakta görsel yok` / `kalite puanı düşük` | Normal: bot bu haberi atlar, sıradakine geçer. |
| `Geçmişi kaydet` adımı hata veriyor | Depoda Settings → Actions → General → Workflow permissions → **Read and write** seçili olmalı. |
| Çalışmalar durdu | Public depoda 60 gün hiç etkinlik olmazsa GitHub planlı çalışmayı kapatabilir. Actions sekmesinden yeniden etkinleştirin. (Bot her çalıştığında geçmiş dosyasını commit ettiği için çoğu zaman etkinlik olur; bu davranışı kendiniz doğrulayın.) |

## Eklentiyle ilişkisi

- Eklenti (Haber Botu Pro 5.1) hiç değişmedi; manuel "Üret / Aktar" ve Otopilot olduğu gibi çalışır.
- Bu klasör ayrı çalışır. Mükerrer kontrolü iki sistem arasında paylaşılmaz; yani eklentiden yayınladığınız bir haberi bot tekrar yazabilir. Bu şu an bilinen bir eksiklik; gerekirse bunu da çözebiliriz.
