import fs from 'node:fs';
const roadmap = JSON.parse(fs.readFileSync('src/data/roadmap.json', 'utf8'));
const supplements = JSON.parse(fs.readFileSync('src/data/supplements.json', 'utf8'));
const missing = fs.readFileSync('scratch-missing.txt', 'utf8').split(/\r?\n/).filter((x) => x.includes('guides/')).map((x) => x.split('guides/')[1].replace('.js', '').replace('-', '.'));
const all = [];
for (const l of roadmap) for (const m of [...l.modules, ...(supplements[l.level] || [])]) all.push({ ...m, level: l.level, levelTitle: l.title });
for (const id of missing) {
  const m = all.find((x) => x.id === id);
  if (!m) { console.log('NOT FOUND', id); continue; }
  console.log(`## ${m.id} | ${m.name} | L${m.level} ${m.levelTitle} | sessions ${m.sessions}`);
  for (const t of m.topics) console.log(`   - ${t.title} :: ${t.detail}`);
}
