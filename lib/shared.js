// Haber Botu Pro v5.0 - Ortak sabitler ve saf fonksiyonlar (popup + background + test)
(function (root) {
  "use strict";

  const CATS = ["Gündem", "Ekonomi", "Spor", "Teknoloji", "Dünya", "Sağlık", "Magazin", "Kültür-Sanat", "Eğitim", "Yaşam", "Son Dakika"];
  const CAT_KEYS = { gundem: "Gündem", ekonomi: "Ekonomi", spor: "Spor", teknoloji: "Teknoloji", dunya: "Dünya", saglik: "Sağlık", magazin: "Magazin", kultur: "Kültür-Sanat", egitim: "Eğitim", yasam: "Yaşam", sondakika: "Son Dakika" };
  const CAT_COLORS = { "Gündem": "#b91c1c", "Ekonomi": "#0f766e", "Spor": "#15803d", "Teknoloji": "#1d4ed8", "Dünya": "#7c3aed", "Sağlık": "#be185d", "Magazin": "#c2410c", "Kültür-Sanat": "#9333ea", "Eğitim": "#0369a1", "Yaşam": "#4d7c0f", "Son Dakika": "#dc2626" };
  const CAT_STOCK_QUERY = { "Gündem": "city street people", "Ekonomi": "finance economy business", "Spor": "sports stadium", "Teknoloji": "technology computer", "Dünya": "world globe city", "Sağlık": "health hospital", "Magazin": "red carpet entertainment", "Kültür-Sanat": "art museum culture", "Eğitim": "school classroom", "Yaşam": "lifestyle city life", "Son Dakika": "newspaper breaking news" };

  // NOT: Adresler bilgi birikiminden derlenmiştir; yayıncı adres değiştirmiş olabilir. Popup'taki "Kaynakları test et" düğmesi çalışmayanları gösterir.
  const FEEDS = [
    {"id": "esh-ensonhaber", "name": "Ensonhaber", "cat": "Son Dakika", "url": "https://www.ensonhaber.com/rss/ensonhaber.xml"},
    {"id": "esh-mansetler", "name": "Ensonhaber", "cat": "Gündem", "url": "https://www.ensonhaber.com/rss/mansetler.xml"},
    {"id": "esh-gundem", "name": "Ensonhaber", "cat": "Gündem", "url": "https://www.ensonhaber.com/rss/gundem.xml"},
    {"id": "esh-politika", "name": "Ensonhaber", "cat": "Gündem", "url": "https://www.ensonhaber.com/rss/politika.xml"},
    {"id": "esh-ekonomi", "name": "Ensonhaber", "cat": "Ekonomi", "url": "https://www.ensonhaber.com/rss/ekonomi.xml"},
    {"id": "esh-dunya", "name": "Ensonhaber", "cat": "Dünya", "url": "https://www.ensonhaber.com/rss/dunya.xml"},
    {"id": "esh-saglik", "name": "Ensonhaber", "cat": "Sağlık", "url": "https://www.ensonhaber.com/rss/saglik.xml"},
    {"id": "esh-otomobil", "name": "Ensonhaber", "cat": "Teknoloji", "url": "https://www.ensonhaber.com/rss/otomobil.xml"},
    {"id": "esh-kultur-sanat", "name": "Ensonhaber", "cat": "Kültür-Sanat", "url": "https://www.ensonhaber.com/rss/kultur-sanat.xml"},
    {"id": "esh-teknoloji", "name": "Ensonhaber", "cat": "Teknoloji", "url": "https://www.ensonhaber.com/rss/teknoloji.xml"},
    {"id": "esh-medya", "name": "Ensonhaber", "cat": "Gündem", "url": "https://www.ensonhaber.com/rss/medya.xml"},
    {"id": "esh-yasam", "name": "Ensonhaber", "cat": "Yaşam", "url": "https://www.ensonhaber.com/rss/yasam.xml"},
    {"id": "esh-kralspor", "name": "Ensonhaber", "cat": "Spor", "url": "https://www.ensonhaber.com/rss/kralspor.xml"},
    {"id": "esh-3-sayfa", "name": "Ensonhaber", "cat": "Gündem", "url": "https://www.ensonhaber.com/rss/3-sayfa.xml"},
    {"id": "esh-magazin", "name": "Ensonhaber", "cat": "Magazin", "url": "https://www.ensonhaber.com/rss/magazin.xml"},
    {"id": "esh-kadin", "name": "Ensonhaber", "cat": "Yaşam", "url": "https://www.ensonhaber.com/rss/kadin.xml"},
    {"id": "hk-cum", "name": "Cumhuriyet", "cat": "Gündem", "url": "https://www.cumhuriyet.com.tr/rss", "galleryIndex": false},
    {"id": "hk-dun", "name": "Dünya Gazetesi", "cat": "Ekonomi", "url": "https://www.dunya.com/rss", "galleryIndex": false},
    {"id": "hk-hbr", "name": "Haberler.com", "cat": "Gündem", "url": "https://rss.haberler.com/rssnew.aspx", "galleryIndex": false},
    {"id": "hk-trtv", "name": "TRT Haber Video", "cat": "Gündem", "url": "https://www.trthaber.com/video_articles.rss", "galleryIndex": false},
    {"id": "hk-trtg", "name": "TRT Haber Galeri", "cat": "Yaşam", "url": "https://www.trthaber.com/fotograf-galerileri.html", "galleryIndex": true},
    {"id": "hk-eshg", "name": "Ensonhaber Galeri", "cat": "Yaşam", "url": "https://www.ensonhaber.com/foto-galeri", "galleryIndex": true},

    { id: "trt-son", name: "TRT Haber", cat: "Son Dakika", url: "https://www.trthaber.com/sondakika.rss" },
    { id: "trt-gundem", name: "TRT Haber", cat: "Gündem", url: "https://www.trthaber.com/gundem_articles.rss" },
    { id: "trt-ekonomi", name: "TRT Haber", cat: "Ekonomi", url: "https://www.trthaber.com/ekonomi_articles.rss" },
    { id: "trt-spor", name: "TRT Haber", cat: "Spor", url: "https://www.trthaber.com/spor_articles.rss" },
    { id: "trt-tekno", name: "TRT Haber", cat: "Teknoloji", url: "https://www.trthaber.com/bilim_teknoloji_articles.rss" },
    { id: "trt-dunya", name: "TRT Haber", cat: "Dünya", url: "https://www.trthaber.com/dunya_articles.rss" },
    { id: "trt-saglik", name: "TRT Haber", cat: "Sağlık", url: "https://www.trthaber.com/saglik_articles.rss" },
    { id: "trt-kultur", name: "TRT Haber", cat: "Kültür-Sanat", url: "https://www.trthaber.com/kultur_sanat_articles.rss" },

    { id: "ntv-gundem", name: "NTV", cat: "Gündem", url: "https://www.ntv.com.tr/gundem.rss" },
    { id: "ntv-ekonomi", name: "NTV", cat: "Ekonomi", url: "https://www.ntv.com.tr/ekonomi.rss" },
    { id: "ntv-spor", name: "NTV", cat: "Spor", url: "https://www.ntv.com.tr/spor.rss" },
    { id: "ntv-tekno", name: "NTV", cat: "Teknoloji", url: "https://www.ntv.com.tr/teknoloji.rss" },
    { id: "ntv-dunya", name: "NTV", cat: "Dünya", url: "https://www.ntv.com.tr/dunya.rss" },
    { id: "ntv-saglik", name: "NTV", cat: "Sağlık", url: "https://www.ntv.com.tr/saglik.rss" },

    { id: "hur-gundem", name: "Hürriyet", cat: "Gündem", url: "https://www.hurriyet.com.tr/rss/gundem" },
    { id: "hur-ekonomi", name: "Hürriyet", cat: "Ekonomi", url: "https://www.hurriyet.com.tr/rss/ekonomi" },
    { id: "hur-spor", name: "Hürriyet", cat: "Spor", url: "https://www.hurriyet.com.tr/rss/spor" },
    { id: "hur-dunya", name: "Hürriyet", cat: "Dünya", url: "https://www.hurriyet.com.tr/rss/dunya" },
    { id: "hur-tekno", name: "Hürriyet", cat: "Teknoloji", url: "https://www.hurriyet.com.tr/rss/teknoloji" },
    { id: "hur-magazin", name: "Hürriyet", cat: "Magazin", url: "https://www.hurriyet.com.tr/rss/magazin" },
    { id: "hur-saglik", name: "Hürriyet", cat: "Sağlık", url: "https://www.hurriyet.com.tr/rss/saglik" },

    { id: "sabah-gundem", name: "Sabah", cat: "Gündem", url: "https://www.sabah.com.tr/rss/Gundem.xml" },
    { id: "sabah-ekonomi", name: "Sabah", cat: "Ekonomi", url: "https://www.sabah.com.tr/rss/Ekonomi.xml" },
    { id: "sabah-spor", name: "Sabah", cat: "Spor", url: "https://www.sabah.com.tr/rss/Spor.xml" },
    { id: "sabah-dunya", name: "Sabah", cat: "Dünya", url: "https://www.sabah.com.tr/rss/Dunya.xml" },
    { id: "sabah-tekno", name: "Sabah", cat: "Teknoloji", url: "https://www.sabah.com.tr/rss/Teknoloji.xml" },
    { id: "sabah-magazin", name: "Sabah", cat: "Magazin", url: "https://www.sabah.com.tr/rss/Magazin.xml" },
    { id: "sabah-yasam", name: "Sabah", cat: "Yaşam", url: "https://www.sabah.com.tr/rss/Yasam.xml" },

    { id: "cnn-genel", name: "CNN Türk", cat: "Gündem", url: "https://www.cnnturk.com/feed/rss/turkiye/news" },
    { id: "cnn-dunya", name: "CNN Türk", cat: "Dünya", url: "https://www.cnnturk.com/feed/rss/dunya/news" },
    { id: "cnn-ekonomi", name: "CNN Türk", cat: "Ekonomi", url: "https://www.cnnturk.com/feed/rss/ekonomi/news" },
    { id: "cnn-spor", name: "CNN Türk", cat: "Spor", url: "https://www.cnnturk.com/feed/rss/spor/news" },
    { id: "cnn-tekno", name: "CNN Türk", cat: "Teknoloji", url: "https://www.cnnturk.com/feed/rss/bilim-teknoloji/news" },
    { id: "cnn-saglik", name: "CNN Türk", cat: "Sağlık", url: "https://www.cnnturk.com/feed/rss/saglik/news" },

    { id: "htk-gundem", name: "Habertürk", cat: "Gündem", url: "https://www.haberturk.com/rss/kategori/gundem.xml" },
    { id: "htk-ekonomi", name: "Habertürk", cat: "Ekonomi", url: "https://www.haberturk.com/rss/kategori/ekonomi.xml" },
    { id: "htk-spor", name: "Habertürk", cat: "Spor", url: "https://www.haberturk.com/rss/kategori/spor.xml" },
    { id: "htk-dunya", name: "Habertürk", cat: "Dünya", url: "https://www.haberturk.com/rss/kategori/dunya.xml" },
    { id: "htk-tekno", name: "Habertürk", cat: "Teknoloji", url: "https://www.haberturk.com/rss/kategori/teknoloji.xml" },
    { id: "htk-magazin", name: "Habertürk", cat: "Magazin", url: "https://www.haberturk.com/rss/kategori/magazin.xml" },

    { id: "aa-gundem", name: "Anadolu Ajansı", cat: "Gündem", url: "https://www.aa.com.tr/tr/rss/default?cat=guncel" },
    { id: "aa-ekonomi", name: "Anadolu Ajansı", cat: "Ekonomi", url: "https://www.aa.com.tr/tr/rss/default?cat=ekonomi" },
    { id: "aa-spor", name: "Anadolu Ajansı", cat: "Spor", url: "https://www.aa.com.tr/tr/rss/default?cat=spor" },
    { id: "aa-dunya", name: "Anadolu Ajansı", cat: "Dünya", url: "https://www.aa.com.tr/tr/rss/default?cat=dunya" },
    { id: "aa-tekno", name: "Anadolu Ajansı", cat: "Teknoloji", url: "https://www.aa.com.tr/tr/rss/default?cat=bilim-teknoloji" },
    { id: "aa-saglik", name: "Anadolu Ajansı", cat: "Sağlık", url: "https://www.aa.com.tr/tr/rss/default?cat=saglik" },
    { id: "aa-kultur", name: "Anadolu Ajansı", cat: "Kültür-Sanat", url: "https://www.aa.com.tr/tr/rss/default?cat=kultur" },

    { id: "bbc", name: "BBC Türkçe", cat: "Dünya", url: "https://feeds.bbci.co.uk/turkce/rss.xml" },
    { id: "dw", name: "DW Türkçe", cat: "Dünya", url: "https://rss.dw.com/rdf/rss-tur-all" },
    { id: "euronews", name: "Euronews Türkçe", cat: "Dünya", url: "https://tr.euronews.com/rss" },
    { id: "t24", name: "T24", cat: "Gündem", url: "https://t24.com.tr/rss" },
    { id: "bloomberght", name: "Bloomberg HT", cat: "Ekonomi", url: "https://www.bloomberght.com/rss" },
    { id: "webtekno", name: "Webtekno", cat: "Teknoloji", url: "https://www.webtekno.com/rss.xml" },
    { id: "sdn", name: "ShiftDelete.Net", cat: "Teknoloji", url: "https://shiftdelete.net/feed" },
    { id: "dh", name: "DonanımHaber", cat: "Teknoloji", url: "https://www.donanimhaber.com/rss/tum/" },
    { id: "aljazeera-en", name: "Al Jazeera", cat: "Dünya", url: "https://www.aljazeera.com/xml/rss/all.xml" },
    { id: "sputnik-tr", name: "Sputnik Türkiye", cat: "Dünya", url: "https://sputniknews.com.tr/export/rss2/archive/index.xml" },
    { id: "habergazetesi", name: "Haber Gazetesi (Samsun merkezli, Amasya bölümü var)", cat: "Gündem", url: "https://www.habergazetesi.com.tr/rss" }
  ];

  // Metin sağlayıcıları: ücretsiz kota açısından en iyiden başlayarak varsayılan sıra
  const PROVIDERS = [
    { id: "gemini", name: "Google Gemini (AI Studio)", free: "Ücretsiz kota (model ve hesaba göre değişir)", multiKey: true, model: "gemini-2.5-flash", models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.5-flash-lite"], keyHint: "AIzaSy...", link: "https://aistudio.google.com/apikey" },
    { id: "groq", name: "Groq", free: "Ücretsiz: gpt-oss-120b ≈ 1000 istek/gün, 200K token/gün", endpoint: "https://api.groq.com/openai/v1/chat/completions", model: "openai/gpt-oss-120b", models: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"], keyHint: "gsk_...", link: "https://console.groq.com/keys" },
    { id: "mistral", name: "Mistral (Experiment planı)", free: "Ücretsiz: 1 istek/sn, ayda 1 milyar token (deneme amaçlı)", endpoint: "https://api.mistral.ai/v1/chat/completions", model: "mistral-large-latest", models: ["mistral-large-latest", "mistral-medium-latest", "mistral-small-latest"], keyHint: "Mistral API anahtarı", link: "https://console.mistral.ai/api-keys" },
    { id: "openrouter", name: "OpenRouter (ücretsiz modeller)", free: "Ücretsiz modeller, düşük günlük istek sınırı", endpoint: "https://openrouter.ai/api/v1/chat/completions", model: "openrouter/free", models: ["openrouter/free"], keyHint: "sk-or-...", link: "https://openrouter.ai/keys", extraHeaders: { "X-Title": "Haber Botu Pro" } },
    { id: "cloudflare", name: "Cloudflare Workers AI", free: "Günlük 10.000 Neuron ücretsiz", model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", models: ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/openai/gpt-oss-120b", "@cf/meta/llama-3.1-8b-instruct"], needsAccount: true, link: "https://dash.cloudflare.com/profile/api-tokens" },
    { id: "openai", name: "OpenAI (ücretli, son çare)", free: "Ücretli API", endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4.1-mini", models: ["gpt-4.1-mini", "gpt-4.1"], keyHint: "sk-...", link: "https://platform.openai.com/api-keys" }
  ];
  const DEFAULT_ORDER = PROVIDERS.map((p) => p.id);


  // İçerik türleri: etiket + yapı şablonu (prompt'a girer)
  const CONTENT_TYPES = {
    haber: { label: "5N1K haber (ters piramit)", spec: "5N1K HABER (ters piramit): 1) İlk paragraf: kim/ne/nerede/ne zaman + okura etkisi. 2) <h2>Gelişmenin ayrıntıları</h2> (nasıl, neden). 3) <h2>Açıklamalar ve tepkiler</h2> (yalnızca kaynakta varsa). 4) <h2>Arka plan</h2> (kaynakta varsa). 5) <h2>Bundan sonra ne olacak?</h2> (kaynakta varsa; kesinlik iddia etme). Kaynakta karşılığı olmayan bölümü ATLA, doldurma yapma." },
    sondakika: { label: "Son dakika / flaş (kısa)", spec: "KISA FLAŞ HABER: 150-250 kelime; en önemli bilgi ilk cümlede; 1-2 <h2>; sonda 'Gelişmeler oldukça haber güncellenecektir.' cümlesi.", words: 200 },
    analiz: { label: "Haber analizi (neden önemli?)", spec: "HABER ANALİZİ: 1) Özet paragraf. 2) <h2>Ne oldu?</h2> 3) <h2>Neden önemli?</h2> 4) <h2>Arka plan</h2> 5) <h2>Farklı bakış açıları</h2> (yalnızca kaynaklarda geçenler) 6) <h2>Ne bekleniyor?</h2> (olasılık dili, kesin hüküm yok). Olguyu yorumdan açıkça ayır." },
    liste: { label: "Liste içerik (Top N)", spec: "LİSTE İÇERİK (tam {N} madde): Giriş paragrafı (odak ifade ilk cümlede, listenin ölçütünü 1-2 cümleyle söyle). Her madde için numaralı <h2> (ör. '1. Başlık'), altında 2-4 cümlelik açıklama ve gerekirse <ul> ile 2-3 kısa not (artı/eksi/ipucu). Genel Sonuç bölümü yazma. Son maddeden sonra listedeki iki adı açıkça anarak hangi ilgiye göre hangisinin seçileceğini söyle. Gezi rehberinde başlığa yalnız tam ve doğrulanabilir yer adını koy. Rota, süre ve mesafe uydurma. Madde sayısı TAM {N} olmalı; kaynakta olmayan fiyat/rakam/puan uydurma." },
    rehber: { label: "Kapsamlı rehber (nasıl yapılır)", spec: "ADIM ADIM REHBER: Giriş; <h2>Başlamadan önce bilmeniz gerekenler</h2>; <h2>Adım adım uygulama</h2> (her adım <h3> veya numaralı <ol>); <h2>Sık yapılan hatalar</h2>; <h2>Pratik ipuçları</h2>; <h2>Sonuç</h2>. Kişisel deneyim veya test iddiası kurma." },
    inceleme: { label: "İnceleme / değerlendirme", spec: "İNCELEME: Giriş; <h2>Öne çıkan özellikler</h2>; <h2>Artılar ve eksiler</h2> (iki <ul>); <h2>Kimler için uygun?</h2>; <h2>Sonuç</h2>. Gerçek test sonucu, fiyat, puan veya kıyas uydurma; bilinmeyeni 'belirtilmemiş' diye an." },
    karsilastirma: { label: "Karşılaştırma (A mı B mi?)", spec: "KARŞILAŞTIRMA: Giriş; <h2>Kısaca fark</h2>; tek bir <table> (ilk satır <th>) ile özellik karşılaştırması (yalnızca bilinen/kaynaktaki veriler); <h2>Her seçeneğin güçlü ve zayıf yönleri</h2>; <h2>Hangisi kimin için?</h2>; <h2>Sonuç</h2>." },
    sss: { label: "Soru-cevap (merak edilenler)", spec: "SORU-CEVAP İÇERİĞİ: Kısa giriş; 6-8 soru, her biri <h2> (soru cümlesi) + 2-4 cümlelik doğrudan yanıt; sonda <h2>Özet</h2>. Sorular okurların gerçekten arayacağı biçimde olsun." }
  };
  const TONES = { resmi: "Resmî, tarafsız haber dili", samimi: "Sade ve samimi, anlaşılır anlatım", analitik: "Analitik, veri ve bağlam odaklı" };

  const DEFAULT_CFG = {
    ver: 2,
    providers: {}, // {id:{keys:[], model, accountId}}
    order: DEFAULT_ORDER,
    images: { commons: true, stock: true, ai: true, sourceImage: true, sourceFirst: true, brandCard: true, pexels: "", pixabay: "", unsplash: "" },
    site: { name: "Haber Kadrajı", blogUrl: "https://haberkadraji.blogspot.com" },
    autopilot: { enabled: false, intervalMin: 15, dailyLimit: 20, categories: ["Gündem", "Ekonomi", "Spor", "Teknoloji", "Dünya"], keyword: "", nightSleep: true, autoPublish: false, minScore: 75, multiSourceOnly: true, sources: [] }
  };

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c])); }
  function stripHtml(v) { return decodeEntities(String(v || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim(); }
  function decodeEntities(s) {
    return String(s || "").replace(/&#x([0-9a-f]+);/gi, (_, h) => safeCP(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => safeCP(parseInt(d, 10)))
      .replace(/&nbsp;/gi, " ").replace(/&quot;/gi, "\"").replace(/&apos;|&#39;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&");
  }
  function safeCP(n) { try { return String.fromCodePoint(n); } catch (e) { return ""; } }
  function norm(v) {
    return String(v || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim();
  }
  const STOP = new Set("ve ile bir bu su icin gibi daha en cok da de mi mu ne ya ama ancak olan oldu olarak sonra once ise her tum biri iki uc yeni son dakika haber haberi video foto galeri canli ilk 1 2 3 den dan nin nun in un i u ki sey diye kadar".split(" "));
  function tokens(v) { return norm(v).split(" ").filter((t) => t.length > 2 && !STOP.has(t)); }
  function stem(t) { return t.length > 6 ? t.slice(0, t.length - 2) : t.length > 4 ? t.slice(0, t.length - 1) : t; }
  function jaccard(a, b) {
    const A = new Set(a.map(stem)), B = new Set(b.map(stem));
    if (!A.size || !B.size) return 0;
    let inter = 0; A.forEach((x) => { if (B.has(x)) inter++; });
    return inter / (A.size + B.size - inter);
  }
  function containsKw(text, kw) {
    const t = norm(text);
    const toks = tokens(kw);
    if (!toks.length) return false;
    return toks.every((k) => t.includes(stem(k)));
  }

  // Benzer haberleri kümele (aynı olayı farklı kaynaklar)
  function clusterItems(items, threshold) {
    const th = threshold || 0.45;
    const sorted = items.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const clusters = [];
    for (const it of sorted) {
      const tk = tokens(it.title);
      let hit = null;
      for (const c of clusters) {
        if (c.items.some((x) => x.link === it.link)) { hit = c; break; }
        const sim = Math.max(jaccard(tk, c.tokens), ...c.items.map((x) => jaccard(tk, x._tk)));
        if (sim >= th) { hit = c; break; }
      }
      it._tk = tk;
      if (hit) { hit.items.push(it); hit.tokens = Array.from(new Set([...hit.tokens, ...tk])).slice(0, 40); }
      else clusters.push({ tokens: tk.slice(), items: [it] });
    }
    return clusters.map((c) => {
      const srcNames = Array.from(new Set(c.items.map((i) => i.source.replace(/^(TRT Haber|Ensonhaber) (Video|Galeri)$/,"$1"))));
      const lead = c.items.slice().sort((a, b) => ((b.rssImage ? 1 : 0) - (a.rssImage ? 1 : 0)) || ((b.desc || "").length - (a.desc || "").length))[0];
      c.items.forEach((i) => delete i._tk);
      return { id: lead.link, title: lead.title, category: lead.category, ts: Math.max(...c.items.map((i) => i.ts || 0)), sourceCount: srcNames.length, sources: srcNames, items: c.items, image: lead.rssImage || "" };
    }).sort((a, b) => (b.sourceCount - a.sourceCount) || (b.ts - a.ts));
  }

  function normalizeLabels(raw, primary) {
    const incoming = [raw].flat().filter(v => typeof v === "string").flatMap(v => v.split(/[,;\n]+/));
    const known = new Map([...CATS, "Siyaset", "Asayiş", "Bilim ve Teknoloji", "Dünya Haberleri", "Yapay Zeka", "Asgari Ücret", "Uluslararası İlişkiler", "Güvenlik", "Eğitim", "İran", "İstanbul", "İzmir", "Türkiye", "Sosyal Medya", "Elektrikli Araç", "ClickHouse", "Veritabanı", "Yatırım", "Selçuk İnan", "Deprem", "Sağlık", "Ticaret", "Futbol", "Kültür", "İsrail", "OpenAI", "ChatGPT", "WhatsApp", "YouTube", "iPhone", "iOS", "ABD", "AB", "BM", "AFAD", "İETT", "TBMM", "TÜİK", "TCMB", "NATO", "NASA", "TFF", "UEFA", "FIFA", "TOKİ", "KDV", "BIST", "AI", "SGK", "MEB"].map(x => [norm(x), x]));
    known.set("sondakika", "Son Dakika");
    known.set("yapay eka", "Yapay Zeka");
    function canonical(value) {
      const key = norm(value);
      if (known.has(key)) return known.get(key);
      return value.split(" ").map((w,i) => {
        if (known.has(norm(w))) return known.get(norm(w));
        if (i && /^(ve|ile|veya)$/i.test(w)) return w.toLowerCase();
        if (/^[A-ZÇĞİÖŞÜ0-9]{2,4}$/.test(w) || /[a-z][A-Z]/.test(w)) return w;
        return w[0].toLocaleUpperCase("tr-TR") + w.slice(1).toLocaleLowerCase("tr-TR");
      }).join(" ");
    }
    const byFold = new Map(CATS.map((c) => [norm(c), c]));
    const prim = byFold.get(norm(known.get(norm(primary)) || primary)) || null;
    const cats = [], extras = [];
    for (const v of incoming) {
      const clean = v.normalize("NFC").replace(/^\s*#+/, "").replace(/[_\s-]+/g," ").trim();
      if (!clean || /[<>#"/]/.test(clean) || !norm(clean) || norm(clean)==="all") continue;
      const s = canonical(clean);
      if (!s) continue;
      const c = byFold.get(norm(s));
      if (c) cats.push(c);
      else if (s.length <= 32 && s.split(/\s+/).length <= 3) extras.push(s);
    }
    const first = prim || cats[0] || "Gündem";
    const out = [first];
    for (const x of [...cats, ...extras]) if (!out.some((o) => norm(o) === norm(x))) out.push(x);
    return out.slice(0, 5);
  }

  const FORBIDDEN = [/kaynak metin/i, /lorem ipsum/i, /\{\{|\}\}/, /\[\s*(link|url|kaynak)\s*\]/i, /as an ai|yapay zek[aâ] olarak/i, /rss özeti/i, /^\s*```/m];

  // Saf kalite denetimi: 100 üzerinden puan + eksik listesi
  function validateDraft(d, opts) {
    const o = opts || {};
    const checks = [];
    let score = 0;
    const add = (pts, ok, okTxt, badTxt, fix) => { if (ok) score += pts; checks.push({ ok: !!ok, pts, text: ok ? okTxt : badTxt, fix: ok ? "" : (fix || badTxt) }); };
    const title = String(d.title || "").trim();
    const meta = String(d.metaDescription || "").trim();
    const kw = String(d.focusKeyword || "").trim();
    const html = String(d.htmlBody || "");
    const plain = stripHtml(html.replace(/<section class="bot-kaynaklar">[\s\S]*?<\/section>/i, " "));
    const words = plain ? plain.split(/\s+/).length : 0;
    const minWords = o.minWords || 350;
    const firstP = (html.match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || "";
    const h2 = (html.match(/<h2[\s>]/gi) || []).length;

    add(15, title.length >= 45 && title.length <= 68, `Başlık uzunluğu ideal (${title.length})`, `Başlık ${title.length} karakter (45-68 olmalı)`, `Başlığı 45-68 karaktere getir (şu an ${title.length})`);
    add(5, !!kw && containsKw(title, kw), "Odak ifade başlıkta", "Odak ifade başlıkta yok", `Odak ifadeyi ("${kw}") başlığa doğal biçimde ekle`);
    add(10, meta.length >= 115 && meta.length <= 160, `Meta açıklama ideal (${meta.length})`, `Meta açıklama ${meta.length} karakter (115-160 olmalı)`, `Meta açıklamayı 115-160 karaktere getir (şu an ${meta.length})`);
    add(5, !!kw && containsKw(meta, kw), "Odak ifade meta açıklamada", "Odak ifade meta açıklamada yok", "Odak ifadeyi meta açıklamaya ekle");
    const faqOk = /<h[23][^>]*>\s*(sık sorulan|sıkça sorulan|merak edilenler|sss)/i.test(html);
    if (o.needFaq) add(5, faqOk, "SSS bölümü var", "SSS bölümü eksik", "Sonda <h2>Sık Sorulan Sorular</h2> bölümü ekle (3-5 soru-cevap)");
    add(o.needFaq ? 10 : 15, words >= minWords, `İçerik uzunluğu yeterli (${words} kelime)`, `İçerik kısa (${words} kelime, en az ${minWords})`, `Metni kaynakta olan doğrulanmış bilgiyle ${minWords}+ kelimeye çıkar (uydurma yapma)`);
    const minH2 = o.minH2 || 2;
    add(10, h2 >= minH2, `${h2} adet H2 alt başlık`, `En az ${minH2} H2 alt başlık gerekli (şu an ${h2})`, `En az ${minH2} açıklayıcı H2 alt başlık olsun (şu an ${h2})`);
    add(5, !/<h1[\s>]/i.test(html), "Gövdede H1 yok", "Gövdede H1 olmamalı", "Gövdedeki H1 etiketlerini H2 yap");
    add(10, !!kw && containsKw(stripHtml(firstP), kw), "Odak ifade ilk paragrafta", "Odak ifade ilk paragrafta yok", "Odak ifadeyi ilk paragrafın ilk cümlesine doğal biçimde yerleştir");
    add(5, String(d.imageAlt || "").trim().length >= 20, "Görsel alt metni yeterli", "Görsel alt metni kısa/eksik", "Görsel alt metnini konuyu somut anlatan 20+ karakterlik cümle yap");
    const labels = Array.isArray(d.labels) ? d.labels : [];
    add(5, labels.length >= 2 && labels.length <= 5 && CATS.some((c) => norm(c) === norm(labels[0])), `Etiketler uygun (${labels.join(", ")})`, "Etiket: ilk etiket standart kategori, toplam 2-5 olmalı", "Etiketleri düzenle: ilk etiket standart kategori, ardından 1-3 konu etiketi");
    add(5, /<section class="bot-kaynaklar">/i.test(html) || o.noSources === true, "Kaynak bölümü var", "Kaynak bölümü yok", "Kaynak bölümü ekle");
    add(5, !FORBIDDEN.some((r) => r.test(html) || r.test(title) || r.test(meta)), "Yasak/şablon ifade yok", "Metinde şablon/yasak ifade var", "Şablon, köşeli parantez ve yapay zekâ ifadelerini temizle");
    add(5, !!(o.hasImage), "Kapak görseli hazır", "Kapak görseli yok", "");
    return { score, checks, words };
  }

  // JSON içinden sağlam ayıklama
  function parseJsonLoose(raw) {
    if (raw && typeof raw === "object") return raw;
    let s = String(raw || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try { return JSON.parse(s); } catch (e) {}
    const m = s.match(/\{[\s\S]*\}/);
    if (m) { try { return JSON.parse(m[0]); } catch (e) {} }
    throw new Error("Model geçerli JSON döndürmedi.");
  }

  function sanitizeBodyHtml(html) {
    let h = String(html || "");
    h = h.replace(/<\/?(script|style|iframe|object|embed|form|link|meta)[^>]*>/gi, "");
    h = h.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "");
    h = h.replace(/javascript:/gi, "");
    h = h.replace(/<a\s+([^>]*?)>/gi, (m, attrs) => {
      if (!/href\s*=\s*["']https?:/i.test(attrs)) return m;
      attrs = attrs.replace(/\s(rel|target)\s*=\s*("[^"]*"|'[^']*')/gi, "");
      return `<a ${attrs.trim()} target="_blank" rel="noopener noreferrer nofollow">`;
    });
    h = h.replace(/<h1(\s|>)/gi, "<h2$1").replace(/<\/h1>/gi, "</h2>");
    return h.trim();
  }

  const api = { CONTENT_TYPES, TONES, CATS, CAT_KEYS, CAT_COLORS, CAT_STOCK_QUERY, FEEDS, PROVIDERS, DEFAULT_ORDER, DEFAULT_CFG, esc, stripHtml, decodeEntities, norm, tokens, jaccard, containsKw, clusterItems, normalizeLabels, validateDraft, parseJsonLoose, sanitizeBodyHtml };
  root.HB = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : globalThis);
