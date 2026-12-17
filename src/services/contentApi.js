// Each guide/project is its own lazily-loaded chunk.
const guideLoaders = import.meta.glob('../content/guides/*.js');
const projectLoaders = import.meta.glob('../content/projects/*.js');

const keyOf = (path) => path.split('/').pop().replace(/\.js$/, '');

const guides = Object.fromEntries(Object.entries(guideLoaders).map(([p, load]) => [keyOf(p).replace('-', '.'), load]));
const projects = Object.fromEntries(Object.entries(projectLoaders).map(([p, load]) => [keyOf(p), load]));

export const availableGuideIds = Object.keys(guides);
export const availableProjectKeys = Object.keys(projects);

export async function fetchGuide(id) {
  const load = guides[id];
  if (!load) return null;
  return (await load()).default;
}

export async function fetchProject(key) {
  const load = projects[key];
  if (!load) return null;
  return (await load()).default;
}
