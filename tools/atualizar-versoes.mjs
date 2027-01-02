/**
 * Dá a cada arquivo de código e de estilo uma versão tirada do próprio conteúdo, para o navegador
 * nunca misturar arquivos novos com antigos. Também pede todos de uma vez, para a página abrir rápido.
 * Rode depois de mudar src/ ou styles/:
 *
 *   node tools/atualizar-versoes.mjs            grava as versões no index.html
 *   node tools/atualizar-versoes.mjs --conferir falha se o index.html estiver desatualizado
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PAGE = join(ROOT, 'index.html');
const VERSION_LENGTH = 8;
const IMPORT_MAP = /(<script type="importmap">\n)[\s\S]*?(\n<\/script>)/;
const PRELOADS = /(?:<link rel="modulepreload"[^\n]*\n)*(?=<script type="module")/;
const VERSIONED_LINK = /(href|src)="((?:src|styles)\/[^"?]+)\?v=[^"]*"/g;

const versionOf = path =>
  createHash('sha256').update(readFileSync(join(ROOT, path))).digest('hex').slice(0, VERSION_LENGTH);

const modulePaths = () => readdirSync(join(ROOT, 'src'), { recursive: true })
  .filter(path => path.endsWith('.js'))
  .map(path => `src/${path.replaceAll('\\', '/')}`)
  .sort();

function withCurrentVersions(html) {
  const versioned = modulePaths().map(path => [path, `${path}?v=${versionOf(path)}`]);
  const imports = Object.fromEntries(versioned.map(([path, url]) => [`./${path}`, `./${url}`]));
  const preloads = versioned.map(([, url]) => `<link rel="modulepreload" href="${url}">\n`).join('');
  return html
    .replace(IMPORT_MAP, (_, opening, closing) => opening + JSON.stringify({ imports }, null, 1) + closing)
    .replace(PRELOADS, preloads)
    .replace(VERSIONED_LINK, (_, attribute, path) => `${attribute}="${path}?v=${versionOf(path)}"`);
}

const current = readFileSync(PAGE, 'utf8');
const updated = withCurrentVersions(current);

if (process.argv.includes('--conferir')) {
  if (updated !== current) {
    console.error('index.html está com versões antigas. Rode: node tools/atualizar-versoes.mjs');
    process.exit(1);
  }
} else {
  writeFileSync(PAGE, updated);
}
