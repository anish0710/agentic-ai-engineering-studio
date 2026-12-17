import { Prism } from 'prism-react-renderer';

// prism-react-renderer ships a subset of languages; register the extra ones we use.
let ready;
export function ensurePrismLanguages() {
  if (!ready) {
    globalThis.Prism = Prism;
    ready = Promise.all([
      import('prismjs/components/prism-bash'),
      import('prismjs/components/prism-json'),
      import('prismjs/components/prism-docker'),
      import('prismjs/components/prism-toml'),
    ]).catch((e) => console.warn('Prism language load failed', e));
  }
  return ready;
}

export const LANGUAGE_ALIASES = { sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', py: 'python', js: 'javascript', ts: 'typescript', yml: 'yaml', dockerfile: 'docker', text: 'plain', txt: 'plain' };
export const normaliseLanguage = (lang) => {
  const l = (lang || 'plain').toLowerCase();
  return LANGUAGE_ALIASES[l] || l;
};
export const LANGUAGE_LABELS = { python: 'Python', bash: 'Bash', sql: 'SQL', docker: 'Dockerfile', yaml: 'YAML', json: 'JSON', javascript: 'JavaScript', typescript: 'TypeScript', toml: 'TOML', plain: 'Text' };
