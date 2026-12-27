'use strict';

const { createHash } = require('node:crypto');

const DATA_URL = 'https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hat-duyurulari.csv';
const METADATA_URL = 'https://acikveri.bizizmir.com/api/3/action/package_show?id=otobus-hattina-ait-duyurular';
const DATASET_URL = 'https://acikveri.bizizmir.com/tr/dataset/otobus-hattina-ait-duyurular';
const LICENSE_URL = 'https://acikveri.bizizmir.com/tr/license';
const SOURCE = 'ESHOT / İzmir Büyükşehir Belediyesi Açık Veri Portalı';
const HEADER = ['HAT_NO', 'BASLIK', 'BASLAMA_TARIHI', 'BITIS_TARIHI'];
const LIMIT = 512 * 1024;
const AGE = 4 * 86400000;
const hash = value => createHash('sha256').update(value).digest('hex');

function parseCsv(input) {
  if (typeof input !== 'string' || Buffer.byteLength(input) > LIMIT) throw Error('CSV boyut/biçim hatası');
  const s = input.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  function pushField() { row.push(field); field = ''; closed = false; }
  function pushRow() { pushField(); rows.push(row); row = []; }
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else field += c;
      continue;
    }
    if (c === ';') pushField();
    else if (c === '\n' || (c === '\r' && s[i + 1] === '\n')) {
      if (c === '\r') i++;
      pushRow();
    } else if (closed) throw Error('CSV tırnak hatası');
    else if (c === '"') {
      if (field !== '') throw Error('CSV tırnak hatası');
      quoted = true;
    } else if (c === '\r') throw Error('CSV satır sonu hatası');
    else field += c;
  }
  if (quoted) throw Error('CSV tırnak kapanmadı');
  if (row.length || field || closed) pushRow();
  if (rows.length < 1 || JSON.stringify(rows.shift()) !== JSON.stringify(HEADER)) throw Error('CSV şeması değişmiş');
  if (rows.length > 5000 || rows.some(r => r.length !== HEADER.length)) throw Error('CSV kayıt şeması/adedi hatalı');
  return rows;
}

// Source has no offset; explicitly interpret exact modern Istanbul local timestamp.
// Reject other formats and years before Turkey adopted permanent UTC+03.
function parseLocal(s) {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ||
      Number(s.slice(0, 4)) < 2017 || Number(s.slice(0, 4)) > 2099) {
    throw Error('Belirsiz tarih/saat biçimi');
  }
  const utc = Date.parse(s.replace(' ', 'T') + '+03:00');
  if (!Number.isFinite(utc) || new Date(utc + 10800000).toISOString().slice(0, 19).replace('T', ' ') !== s) {
    throw Error('Geçersiz tarih/saat');
  }
  // IANA offset guard: fail rather than assume +03 if local rules change.
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(utc);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  if ([p.year,p.month,p.day].join('-') + ' ' + [p.hour,p.minute,p.second].join(':') !== s) throw Error('Yerel saat kuralı değişmiş');
  return utc;
}

function normalize(rows) {
  const map = new Map();
  for (const [line, rawTitle, start, end] of rows) {
    if (!/^\d{1,5}$/.test(line) || Number(line) < 1 ||
        !rawTitle.trim() || rawTitle.length > 500 ||
        /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufffd]/u.test(rawTitle)) throw Error('Geçersiz duyuru alanı');
    const title = rawTitle.normalize('NFC').trim().replace(/\s+/gu, ' ');
    const startMs = parseLocal(start), endMs = parseLocal(end);
    if (endMs <= startMs) throw Error('Duyuru zaman aralığı geçersiz');
    const record = { line, title, start, end };
    const id = hash(JSON.stringify(record));
    map.set(id, { ...record, id, startMs, endMs });
  }
  return Array.from(map.values()).sort((a,b) =>
    Number(a.line) - Number(b.line) || a.startMs - b.startMs || a.id.localeCompare(b.id,'en'));
}
const esc = s => String(s).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const showDate = s => s.slice(8,10) + '.' + s.slice(5,7) + '.' + s.slice(0,4) + ' ' + s.slice(11,16) + (s.slice(17) === '00' ? '' : ':' + s.slice(17));
function preview(input, { now = Date.now(), seen = [], productionOnly = false } = {}) {
  if (!Number.isFinite(now) || !Array.isArray(seen) || seen.some(x => !/^[a-f0-9]{64}$/.test(x))) throw Error('Geçersiz kontrol zamanı/duyuru kimliği');
  const already = new Set(seen);
  const all = normalize(parseCsv(input));
  const active = all.filter(x => x.startMs <= now && now - x.startMs <= AGE && now < x.endMs);
  const rows = active.filter(x => !already.has(x.id) && (!productionOnly || safeNotice(x))).map(({ startMs, endMs, ...r }) => r);
  if (!rows.length) return null;
  if (rows.length > 20) throw Error('Çok sayıda yeni kayıt; editör incelemesi gerekli');
  const id = hash(JSON.stringify(rows.map(x => x.id)));
  const lines = [...new Set(rows.map(x => x.line))];
  const title = productionOnly ? 'İzmir ESHOT: ' + lines.join(', ') + ' numaralı hatlarda geçici değişiklik duyurusu' : 'İzmir ESHOT duyuruları: Son 4 günde başlayan ' + rows.length + ' kayıt';
  if (title.length > 100) throw Error('Duyuru başlığı çok uzun; editör incelemesi gerekli');
  const description = 'İzmir ESHOT açık verilerinde son 4 günde başlayan ve kontrol zamanı itibarıyla süren duyuruların hat numaraları ve tarih aralıkları.';
  const checkedLocal = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' }).format(now);
  const html = '<p>ESHOT’un açık veri listesi ' + esc(checkedLocal) + ' itibarıyla incelendi. Son dört gün içerisinde başlamış ve kayıtlı bitiş zamanı henüz gelmemiş ' + rows.length +
    ' duyuru kaydı belirlendi. Bu liste seçilen güncel duyuru kayıtlarını içeriyor; İzmir’deki bütün ulaşım değişikliklerinin dökümü değildir.</p>' +
    '<h2>Hatlar ve duyuru tarihleri</h2><ul>' + rows.map(r => '<li><strong>Hat ' + esc(r.line) + ':</strong> ' + esc(r.title) +
    ' — Başlangıç: ' + esc(showDate(r.start)) + '; bitiş: ' + esc(showDate(r.end)) + '.</li>').join('') +
    '</ul><p>Tarihler kaynaktaki başlangıç ve bitiş alanlarına aittir; duyurunun yayımlanma zamanı değildir. Saatler İzmir yerel saati olarak yorumlanmıştır. Dosyada güzergâh veya durak ayrıntıları için ayrı alan bulunmuyor. Yolculuk öncesinde güncel bilgileri ESHOT üzerinden kontrol etmekte fayda var; bu haber gelecekteki değişiklikleri garanti etmez.</p>' +
    '<p>Kaynak: <a href="' + DATASET_URL + '">' + SOURCE + '</a> · <a href="' + DATA_URL + '">CSV</a> · <a href="' + LICENSE_URL + '">CC BY 4.0</a>. Düzenleme: Tarih filtresi uygulanmış, kayıtlar tekilleştirilmiş ve özetlenmiştir.</p>';
  return { status: 'EDITOR_REVIEW_ONLY', category: 'Yaşam', id, title, description, html,
    source: { name: SOURCE, dataset: DATASET_URL, url: DATA_URL, license: 'CC BY 4.0', licenseUrl: LICENSE_URL },
    checkedAt: new Date(now).toISOString(), timezone: 'Europe/Istanbul (kaynakta saat dilimi belirtilmiyor; yerel saat yorumudur)',
    uniqueSourceRecords: all.length, recentActiveRecords: active.length,
    rows };
}

// GET only, fixed URL, no credentials, redirect prohibited, whole-body timeout and limit.
async function readBounded(url, types, limit, fetcher = globalThis.fetch) {
  const signal = AbortSignal.timeout(15000);
  const r = await fetcher(url, { redirect: 'error', signal, credentials: 'omit', headers: { accept: types.join(',') } });
  if (!r.ok || (r.url && r.url !== url) || !r.body) throw Error('ESHOT veri isteği başarısız');
  const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!types.includes(type)) throw Error('Beklenmeyen veri türü');
  const declared = r.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) throw Error('CSV boyut sınırı');
  const reader = r.body.getReader();
  let count=0;
  const chunks=[];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > limit) { await reader.cancel(); throw Error('CSV boyut sınırı'); }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
}

function getCsv(fetcher = globalThis.fetch) { return readBounded(DATA_URL,['text/csv','text/plain','application/octet-stream','application/vnd.ms-excel'],LIMIT,fetcher); }

// Only routine temporary route and endpoint notices, with matching numeric route.
// All unusual or potentially sensitive headlines are left to an editor.
function safeNotice(record) {
  return record.title === record.line + ' NO.LU HATTIMIZDA GEÇİCİ GÜZERGAH DEĞİŞİKLİĞİ HAKKINDA' ||
    record.title === record.line + ' NO.LU HATTIMIZDA GEÇİCİ GÜZERGAH DEĞİŞİKLİĞİ' ||
    record.title === record.line + ' GEÇİCİ SON DURAK DEĞİŞİKLİĞİ (YILBAŞI KERMESİ)';
}
function seenIds(hist) {
  if (!hist || !Array.isArray(hist.items)) throw Error('Haber geçmişi okunamadı');
  if (hist.eshotSeen !== undefined && !Array.isArray(hist.eshotSeen)) throw Error('ESHOT geçmişi hatalı');
  if (hist.pendingInsert !== undefined && !Array.isArray(hist.pendingInsert)) throw Error('Belirsiz kayıt geçmişi hatalı');
  const ids = [...(hist.eshotSeen || [])];
  for (const event of [...hist.items, ...(hist.pendingInsert || [])]) {
    if (event?.eshotRowIds !== undefined) {
      if (!Array.isArray(event.eshotRowIds)) throw Error('ESHOT kayıt geçmişi hatalı');
      ids.push(...event.eshotRowIds);
    }
  }
  if (ids.some(x => typeof x !== 'string' || !/^[a-f0-9]{64}$/.test(x))) throw Error('ESHOT kayıt kimliği hatalı');
  return [...new Set(ids)];
}
async function verifyTerms(fetcher) {
  const raw = await readBounded(METADATA_URL,['application/json'],512*1024,fetcher);
  const data = JSON.parse(raw);
  const p = data.result;
  if (!data.success || !p || p.name !== 'otobus-hattina-ait-duyurular' ||
      p.organization?.name !== 'eshot' || p.license_id !== 'Izmir-Metropolitan-Municipality-License' ||
      !['http://acikveri.bizizmir.com/tr/license',LICENSE_URL].includes(p.license_url) ||
      !Array.isArray(p.resources) || !p.resources.some(r=>r.url===DATA_URL && r.format==='CSV')) throw Error('ESHOT kaynak/lisans tanımı değişmiş');
  const license = await readBounded(LICENSE_URL,['text/html'],512*1024,fetcher);
  const plain = license.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  if (!plain.includes('Creative Commons Atıf 4.0 Uluslararası Lisansı') || !/ticari amaç da dahil/i.test(plain)) throw Error('ESHOT lisans sayfası doğrulanamadı');
}
async function productionCandidate(hist, { now, fetcher = globalThis.fetch } = {}) {
  const seen = seenIds(hist);
  await verifyTerms(fetcher);
  const csv = await getCsv(fetcher);
  const proposal = preview(csv,{now:now??Date.now(),seen,productionOnly:true});
  if (!proposal) return null;
  return {...proposal,status:'VERIFIED_ESHOT_OPEN_DATA',sourceEvidenceSha256:hash(csv),metadataUrl:METADATA_URL};
}
function historyEntry(proposal, {isDraft,url='',visualTier='',seoMetaState='',ts=Date.now()} = {}) {
  if (typeof isDraft!=='boolean' || !proposal || proposal.status!=='VERIFIED_ESHOT_OPEN_DATA' || !proposal.rows?.length) throw Error('ESHOT geçmişi için başarılı kayıt gerekli');
  return { title:proposal.title, srcTitles:proposal.rows.map(r=>r.title), links:[DATASET_URL,DATA_URL],
    eshotRowIds:proposal.rows.map(r=>r.id), eshotBatchId:proposal.id, sourceEvidenceSha256:proposal.sourceEvidenceSha256,
    primaryOnly:true, officialSources:[{id:'eshot-open-data',scope:'exact-dataset',articleUrl:DATASET_URL,termsUrl:LICENSE_URL,
      accessDate:proposal.checkedAt,sourceDateKind:'record-start/end',recordDates:proposal.rows.map(r=>({start:r.start,end:r.end}))}],
    ts, provider:'deterministic-eshot',draft:isDraft,category:proposal.category,sourceCategory:proposal.category,
    seoMetaState,metaDescription:proposal.description,visualTier,url };
}
function rememberSeen(hist, entry) {
  // Preserve IDs outside capped 600-item article history. Called only for a confirmed insert
  // or when an ambiguous response is recorded as pending (fail closed).
  const ids=seenIds(hist);
  if (!Array.isArray(entry.eshotRowIds) || !entry.eshotRowIds.length || entry.eshotRowIds.some(x=>!/^[a-f0-9]{64}$/.test(x))) throw Error('ESHOT kayıt kimliği eksik');
  hist.eshotSeen=[...new Set([...ids,...entry.eshotRowIds])];
}
module.exports = { DATA_URL, DATASET_URL, LICENSE_URL, METADATA_URL, parseCsv, parseLocal, preview, getCsv, productionCandidate, historyEntry, rememberSeen, seenIds };

