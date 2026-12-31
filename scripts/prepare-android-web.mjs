import fs from 'fs';
import path from 'path';

const root = process.cwd();
const out = path.join(root, 'www');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const items = [
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'sw.js',
  'js',
  'vendor',
  'assets',
];

for (const item of items) {
  const src = path.join(root, item);
  const dst = path.join(out, item);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, dst, { recursive: true });
}

// Disable Service Worker registration inside Capacitor native WebView (already served 100% locally from APK!)
const htmlPath = path.join(out, 'index.html');
if (fs.existsSync(htmlPath)) {
  let html = fs.readFileSync(htmlPath, 'utf8');
  html = html.replace(
    "if ('serviceWorker' in navigator)",
    "if ('serviceWorker' in navigator && !window.Capacitor)"
  );
  fs.writeFileSync(htmlPath, html, 'utf8');
}

console.log('WWW_PREPARED_OK:', fs.readdirSync(out).join(', '));
