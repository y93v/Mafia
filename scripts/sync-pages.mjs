import fs from 'fs';
import path from 'path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const distAssets = path.join(distDir, 'assets');
const rootAssets = path.join(root, 'assets');

// 1. Rename dist/app.html -> dist/index.html
const distAppHtml = path.join(distDir, 'app.html');
const distIndexHtml = path.join(distDir, 'index.html');
if (fs.existsSync(distAppHtml)) {
  fs.renameSync(distAppHtml, distIndexHtml);
}

// 2. Ensure root assets/ exists and copy image assets into dist/assets/ so dist/ is self-contained
fs.mkdirSync(distAssets, { recursive: true });
fs.mkdirSync(rootAssets, { recursive: true });
for (const file of fs.readdirSync(rootAssets)) {
  if (/\.(jpg|jpeg|png|webp|svg)$/i.test(file)) {
    fs.copyFileSync(path.join(rootAssets, file), path.join(distAssets, file));
  }
}

// 3. Clean stale compiled JS/CSS bundles in root assets/ and sync fresh production build to root
//    so GitHub Pages ("Deploy from branch: main / (root)") serves the latest React+Three.js build immediately!
for (const file of fs.readdirSync(rootAssets)) {
  if (/\.(js|css)$/i.test(file)) {
    fs.unlinkSync(path.join(rootAssets, file));
  }
}
for (const file of fs.readdirSync(distAssets)) {
  if (/\.(js|css)$/i.test(file)) {
    fs.copyFileSync(path.join(distAssets, file), path.join(rootAssets, file));
  }
}
fs.copyFileSync(distIndexHtml, path.join(root, 'index.html'));

console.log('Synced production bundle to root index.html + assets/ and finalized dist/index.html.');
