import fs from 'node:fs';
import path from 'node:path';
import { transform } from 'esbuild';
import { GUARD_SCRIPT } from '../lib/guard.js';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name);
    const dstPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function minifyHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\r?\n\s*/g, ' ')
    .trim();
}

async function build() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  // 1. Copy static media assets (fonts, images, logo, QRIS)
  for (const dir of ['fonts', 'img']) {
    const srcDir = path.join(SRC, dir);
    if (fs.existsSync(srcDir)) copyDir(srcDir, path.join(DIST, dir));
  }
  for (const asset of ['Logo crumb rise.png']) {
    const srcFile = path.join(SRC, asset);
    if (fs.existsSync(srcFile)) fs.copyFileSync(srcFile, path.join(DIST, asset));
  }

  // 2. Minify CSS (no sourcemap, root-relative font paths)
  const rawCss = fs
    .readFileSync(path.join(SRC, 'style.css'), 'utf8')
    .replace(/url\(['"]?fonts\//g, "url('/fonts/");
  const cssResult = await transform(rawCss, {
    loader: 'css',
    minify: true,
    sourcemap: false,
    legalComments: 'none',
  });
  const minCss = cssResult.code.trim();

  // 3. Minify & mangle JS (no sourcemap, no comments, single line) + anti-inspect guard
  const rawJs = `${GUARD_SCRIPT}\n${fs.readFileSync(path.join(SRC, 'App.js'), 'utf8')}`;
  const jsResult = await transform(rawJs, {
    loader: 'js',
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    target: 'es2020',
  });
  const minJs = jsResult.code.trim().replace(/<\/script/gi, '<\\/script');

  // 4. Inline minified CSS & JS into each HTML page so App.js & style.css do not appear in DevTools Sources
  const pages = ['index.html', 'checkout.html', 'akun.html', 'lacak.html'];
  for (const page of pages) {
    let html = fs.readFileSync(path.join(SRC, page), 'utf8');
    html = html.replace(
      /<link\s+rel="stylesheet"\s+href="style\.css"\s*\/?>/i,
      () => `<style>${minCss}</style>`
    );
    html = html.replace(
      /<script\s+src="App\.js"><\/script>\s*<script>window\.CR\.init\(\);<\/script>/i,
      () => `<script>${minJs}window.CR.init();</script>`
    );
    // Clean up whitespace outside script/style
    const parts = html.split(/(<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>)/gi);
    const out = parts
      .map((part, idx) => (idx % 2 === 1 ? part : minifyHtml(part)))
      .join('');

    fs.writeFileSync(path.join(DIST, page), out, 'utf8');
  }

  console.log(`Build complete -> dist/ (${pages.length} minified pages, zero external JS/CSS/sourcemaps)`);
}

build().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
