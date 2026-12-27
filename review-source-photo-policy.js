"use strict";
const P=require("./lib/source-photo-policy.js");
const data=require("./data/source-photo-policy.json");
const report=P.coverage();
if(report.missing.length||report.duplicate.length||report.extraneous.length){console.error("Sicil kapsam hatası",report);process.exitCode=1;}
else if(process.argv.includes("--json"))console.log(JSON.stringify({coverage:report,publishers:data.publishers},null,2));
else{
 const labels={permitted:"Koşullu izin",restricted:"İzin gerekli / kısıtlı",unknown:"İzin doğrulanmadı"};
 console.log("Fotoğraf politikası: "+report.publishers+" yayıncı, "+report.feeds+" besleme.\nHer durumda dosyaya özel gerçek izin ve insan kontrolü şart.");
 for(const status of ["permitted","restricted","unknown"]){
  console.log("\n"+labels[status]+": "+report.counts[status]);
  for(const r of data.publishers.filter(x=>x.status===status))console.log("• "+r.publisher+" | "+r.feedIds.length+" besleme | "+r.checkedDate+" | "+r.scope+"\n  "+(r.evidence.join(" · ")||"İzin belgesi bulunamadı"));
 }
}
