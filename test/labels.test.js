const assert=require('node:assert/strict');
const cases=[
 [['#gündem','GUNDEM','sondakika','son dakika','abd','ABD','iran'],'Gündem',['Gündem','Son Dakika','ABD','İran']],
 ['teknoloji,yapay_zeka,Yapay zeka,openai,iphone,WhatsApp','Teknoloji',['Teknoloji','Yapay Zeka','OpenAI','iPhone','WhatsApp']],
 [['bilim ve teknoloji','SİYASET','asayis','İETT','İran','Futbol'],'Dünya',['Dünya','Bilim ve Teknoloji','Siyaset','Asayiş','İETT']],
 [['all','  ','<html>',null,'kultur-sanat','futbol','Kocaelispor'],'',['Kültür-Sanat','Futbol','Kocaelispor']],
 ['asgari ücret;EKONOMİ;TÜİK;asgari-ucret;TCMB','Ekonomi',['Ekonomi','Asgari Ücret','TÜİK','TCMB']]
];
for(const [v,c,out] of cases){
 const fn=require('../lib/shared.js').normalizeLabels;
 assert.deepEqual(fn(v,c),out);
 assert.deepEqual(fn(out,c),out);
}
console.log('5 senaryo ve tekrar kontrolleri geçti.');
