import fs from 'node:fs';
const v = JSON.parse(fs.readFileSync('src/data/videos.json', 'utf8'));
for (const p of v.playlists) {
  console.log(`${p.id.slice(0, 16)} | ${p.channel} | ${p.title} | ${p.videos.length}`);
  console.log('   keys:', Object.keys(p.videos[0]).join(','));
  for (const x of p.videos.slice(0, 3)) console.log('   -', x.title.slice(0, 110));
}
