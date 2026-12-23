// Copies the web game into ./www for Capacitor (webDir: "www") and for the GitHub Pages deploy.
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const p of ['index.html','js','lib','fonts','icons','manifest.webmanifest','sw.js']) cpSync(p, 'www/' + p, { recursive: true });
writeFileSync('www/.nojekyll', '');
console.log('www/ ready');
