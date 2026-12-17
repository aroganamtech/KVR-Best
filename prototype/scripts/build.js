/**
 * Production Build Script for Innovexa Workforce Management System Prototype
 * Compiles and outputs production-ready assets into the `dist/` folder.
 * Works cross-platform on Windows, macOS, and Linux with zero external dependencies.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

console.log('🚀 Starting production build for Innovexa Workforce Management Prototype...');

// 1. Clean previous dist folder
if (fs.existsSync(DIST_DIR)) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  console.log('🧹 Cleaned existing dist/ directory.');
}

// 2. Re-create dist directory structure
fs.mkdirSync(DIST_DIR, { recursive: true });
fs.mkdirSync(path.join(DIST_DIR, 'css'), { recursive: true });
fs.mkdirSync(path.join(DIST_DIR, 'js'), { recursive: true });
fs.mkdirSync(path.join(DIST_DIR, 'assets'), { recursive: true });

// Helper to copy directory recursively
function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) return;
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(destPath, { recursive: true });
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 3. Copy files to dist
// Copy index.html
const indexHtmlSrc = path.join(ROOT_DIR, 'index.html');
const indexHtmlDist = path.join(DIST_DIR, 'index.html');
if (fs.existsSync(indexHtmlSrc)) {
  fs.copyFileSync(indexHtmlSrc, indexHtmlDist);
}

// Copy css/
copyDirSync(path.join(ROOT_DIR, 'css'), path.join(DIST_DIR, 'css'));

// Copy js/
copyDirSync(path.join(ROOT_DIR, 'js'), path.join(DIST_DIR, 'js'));

// Copy assets/
copyDirSync(path.join(ROOT_DIR, 'assets'), path.join(DIST_DIR, 'assets'));

// 4. Calculate output statistics
function getFilesRecursively(dir) {
  let files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(getFilesRecursively(fullPath));
    } else {
      const stats = fs.statSync(fullPath);
      files.push({
        path: path.relative(DIST_DIR, fullPath).replace(/\\/g, '/'),
        size: (stats.size / 1024).toFixed(2) + ' KB'
      });
    }
  }
  return files;
}

const buildFiles = getFilesRecursively(DIST_DIR);

console.log('\n📦 Build completed successfully! Generated dist/ contents:');
console.log('----------------------------------------------------');
buildFiles.forEach(file => {
  console.log(`  ✓ dist/${file.path.padEnd(25)} [${file.size}]`);
});
console.log('----------------------------------------------------');
console.log(`✨ Total files: ${buildFiles.length}`);
console.log('👉 To preview production build: npm run preview  (or npx serve dist)\n');
