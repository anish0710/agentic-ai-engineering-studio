// Fill route files for roadmap modules and projects that do not yet have a content entry.
// The generated entries use the shared lesson/project authoring templates in src/content/generatedContent.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (relativePath) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
const roadmap = readJson('src/data/roadmap.json');
const supplements = readJson('src/data/supplements.json');
let guidesCreated = 0;
let projectsCreated = 0;

for (const level of roadmap) {
  const levelModules = [...level.modules, ...(supplements[level.level] || [])];
  for (const module of levelModules) {
    const filename = `${module.id.replace('.', '-')}.js`;
    const target = path.join(root, 'src/content/guides', filename);
    if (fs.existsSync(target)) continue;
    fs.writeFileSync(target, `import { createGuide } from '../generatedContent.js';\n\nexport default createGuide('${module.id}');\n`, 'utf8');
    guidesCreated += 1;
  }

  for (let index = 0; index < level.ships.length; index += 1) {
    const projectKey = `L${level.level}-${index + 1}`;
    const target = path.join(root, 'src/content/projects', `${projectKey}.js`);
    if (fs.existsSync(target)) continue;
    fs.writeFileSync(target, `import { createProject } from '../generatedContent.js';\n\nexport default createProject('${projectKey}');\n`, 'utf8');
    projectsCreated += 1;
  }
}

console.log(`Created ${guidesCreated} guide entries and ${projectsCreated} project entries.`);
