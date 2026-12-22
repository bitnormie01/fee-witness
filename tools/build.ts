/** `npm run build [-- sample.json]`: the static site, in dist/. */
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

await rm(root('dist'), { recursive: true, force: true });
await mkdir(root('dist'));
await build({
  entryPoints: [root('src/web/app.ts')], outfile: root('dist/app.js'), bundle: true, format: 'esm',
  platform: 'browser', target: 'es2022', minify: true, legalComments: 'linked', logLevel: 'warning'
});
for (const name of ['index.html', 'style.css']) await cp(root(`web/${name}`), root(`dist/${name}`));
await cp(process.argv[2] ?? root('web/sample.json'), root('dist/sample.json'));
console.log('Built dist/');
