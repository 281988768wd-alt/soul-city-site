#!/usr/bin/env node
/* 静态站点构建：把 public/ 原样复制到 dist/，不做任何压缩或改写 */
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const src = path.join(root, 'public');
const out = path.join(root, 'dist');

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else files.push([path.relative(out, p), fs.statSync(p).size]);
  }
})(out);

console.log('built -> dist/');
for (const [f, s] of files) console.log('  ' + f + '  ' + (s / 1024).toFixed(1) + ' KB');
