"use strict";
const assert=require("node:assert/strict"),{reviewRows}=require("../review-official-sources.js"),O=require("../lib/official-sources.js");
const d=O.DEFINITIONS[0],item={id:d.id,scope:d.scope,termsUrl:d.termsUrl,sourceDate:"2026-12-27T01:00:00.000Z",articleUrl:"https://ec.europa.eu/eurostat/en/web/products-eurostat-news/w/ddn-20261223-3",releaseEvidenceSha256:"f".repeat(64)};
const row=reviewRows({items:[{officialSources:[item,item],privateDraftId:"PRIVATE",newsReference:"PRIVATE",title:"private"},{officialSources:[{...item,articleUrl:"https://evil.example"},{...item,releaseEvidenceSha256:"bad"}]}]});
assert.equal(row.length,1);assert.equal(row[0].candidate.approved,false);assert.equal(row[0].candidate.individualExceptionsChecked,false);assert.equal(row[0].candidate.releaseUrl,item.articleUrl);assert.equal(row[0].candidate.releaseEvidenceSha256,item.releaseEvidenceSha256);assert.ok(!JSON.stringify(row).includes("PRIVATE"));
assert.deepEqual(reviewRows({items:[{officialSources:[{...item,releaseEvidenceSha256:undefined}]}]}),[]);
console.log("Resmî kaynak inceleme aracı: salt okunur, kamu URL'si/tekil hash, onay yok, özel taslak kimliği yok.");
