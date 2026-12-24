"use strict";
const assert = require("node:assert/strict");
const { similarTitle } = require("../run.js");
assert.ok(similarTitle("Kaşif Kozinoğlu Soruşturmasında İki Oyuncu Gözaltına Alındı", "Kaşif Kozinoğlu soruşturmasında 2 oyuncu gözaltına alındı"));
assert.ok(similarTitle("Ticaret Bakanı Bolat'tan Made in EU ve İhracat Açıklaması", "Ticaret Bakanı Bolat'tan Made in EU Düzenlemesi Uyarısı"));
assert.ok(!similarTitle("Ankara’da sahte içki operasyonu: 5 şüpheli gözaltına alındı", "29 ilde sahte içki operasyonu: 76 şüpheliye işlem yapıldı"));
