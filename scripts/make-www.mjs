// Copies the web game into ./www for Capacitor (webDir: "www").
import { cpSync, rmSync, mkdirSync } from 'node:fs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const p of ['index.html','js','lib','fonts','icons','manifest.webmanifest','sw.js']) cpSync(p, 'www/' + p, { recursive: true });
console.log('www/ ready');
