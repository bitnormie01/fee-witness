/** `npm run demo [-- path/to/proof.json]` */
import { readProof, type Proof } from './proof.ts';
import { site } from './site.ts';

const path = process.argv[2] ?? 'proof/testnet.json';
const port = Number(process.env.PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;

let proof: Proof | null = null;
try {
  proof = readProof(path);
} catch {
  console.error(`Could not read ${path}; the page will start with no example claims.`);
}

const server = site(proof, () => origin);
server.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Set PORT to another number.` : e.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => console.log(`Fee Witness: ${origin}`));
