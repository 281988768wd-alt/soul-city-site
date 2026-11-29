#!/usr/bin/env node
/* 静态站点构建：把 public/ 原样复制到 dist/，不做任何压缩或改写 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = __dirname;
const src = path.join(root, 'public');
const out = path.join(root, 'dist');

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });

/* 资源指纹：用 app.js 的内容哈希替换 HTML 里的 ?v=__ASSET_V__，防止浏览器/CDN 继续用旧 JS */
const assetVersion = crypto
  .createHash('sha1')
  .update(fs.readFileSync(path.join(out, 'assets', 'js', 'app.js')))
  .digest('hex')
  .slice(0, 8);

(function stamp(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) stamp(p);
    else if (p.endsWith('.html')) {
      const s = fs.readFileSync(p, 'utf8');
      if (s.includes('__ASSET_V__')) fs.writeFileSync(p, s.split('__ASSET_V__').join(assetVersion));
    }
  }
})(out);

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else files.push([path.relative(out, p), fs.statSync(p).size]);
  }
})(out);

console.log('built -> dist/  (asset v=' + assetVersion + ')');
for (const [f, s] of files) console.log('  ' + f + '  ' + (s / 1024).toFixed(1) + ' KB');
