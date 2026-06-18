import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const distDir = path.join(repoRoot, 'dist');
const srcDir = path.join(repoRoot, 'src');

const args = new Set(process.argv.slice(2));
const buildJs = args.size === 0 || args.has('--js');
const buildTypeFiles = args.size === 0 || args.has('--types');

async function ensureDist() {
  await fs.mkdir(distDir, { recursive: true });
}

async function buildJavaScript() {
  await Promise.all([
    esbuild.build({
      bundle: true,
      platform: 'node',
      target: ['node16'],
      format: 'cjs',
      logLevel: 'info',
      sourcemap: false,
      legalComments: 'none',
      entryPoints: [path.join(srcDir, 'index.js')],
      outfile: path.join(distDir, 'index.js'),
    }),
    esbuild.build({
      bundle: true,
      platform: 'browser',
      target: ['es2020'],
      format: 'cjs',
      logLevel: 'info',
      sourcemap: false,
      legalComments: 'none',
      entryPoints: [path.join(srcDir, 'browser.js')],
      outfile: path.join(distDir, 'browser.js'),
    }),
    esbuild.build({
      bundle: true,
      platform: 'node',
      target: ['node16'],
      format: 'cjs',
      logLevel: 'info',
      sourcemap: false,
      legalComments: 'none',
      entryPoints: [path.join(srcDir, 'minimongo-backend.js')],
      outfile: path.join(distDir, 'minimongo-backend.js'),
    }),
  ]);
}

async function copyTypeDeclarations() {
  await fs.copyFile(path.join(srcDir, 'index.d.ts'), path.join(distDir, 'index.d.ts'));
}

await ensureDist();

if (buildJs) {
  await buildJavaScript();
}

if (buildTypeFiles) {
  await copyTypeDeclarations();
}
