/** One claim per line: "name hash", or just the hash. */
export function parseLines(text) {
  return text.split('\n').map(line => line.trim()).filter(Boolean).map((line, index) => {
    const parts = line.split(/[\s,]+/);
    if (parts.length > 2) throw Error('Line ' + (index + 1) + ': use a name and a hash');
    return parts.length === 2 ? { id: parts[0], hash: parts[1] } : { id: 'claim-' + (index + 1), hash: parts[0] };
  });
}

/** Keeps the download in step with what is on screen: only the newest verified result can be saved. */
export function makeVerifier(resolve, update) {
  let newest = 0, verified = null;
  return {
    async run(claims) {
      const id = ++newest;
      verified = null;
      update({ status: 'pending' });
      try {
        const content = await resolve(claims);
        if (id !== newest) return;
        const report = JSON.parse(content);
        verified = content;
        update({ status: 'verified', report });
      } catch (e) {
        if (id !== newest) return;
        update({ status: 'unresolved', message: e instanceof Error ? e.message : 'Unresolved' });
      }
    },
    reset() {
      newest++;
      verified = null;
      update({ status: 'edited' });
    },
    download() { return verified; }
  };
}
