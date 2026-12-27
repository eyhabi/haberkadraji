'use strict';
const { preview, getCsv } = require('./lib/local-data-eshot');
async function main(args) {
  const seen = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--seen' || !/^[a-f0-9]{64}$/.test(args[i+1] || '')) throw Error('Kullanım: node review-eshot.js [--seen <kayıt SHA256>]...');
    seen.push(args[++i]);
  }
  const result = preview(await getCsv(), { seen });
  if (result) process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}
main(process.argv.slice(2)).catch(e => { console.error('ESHOT ön izleme durdu:', e.message); process.exitCode = 1; });
