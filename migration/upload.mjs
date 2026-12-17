// Run with Node 22+ from the repository root. No uploads without --write.
import { readdir, readFile } from 'node:fs/promises';

const [, , site, flag] = process.argv;
if (!/^[a-z0-9-]+\/[a-z0-9-]+$/i.test(site) || (flag && flag !== '--write')) {
  throw Error('Usage: node migration/upload.mjs org/site [--write]');
}
const root = 'migration/content';
const files = (await readdir(root, { recursive: true }))
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => file.endsWith('.html') && file !== '404.html').sort();
const base = 'https://admin.da.live/source/' + site;
const token = process.env.IMS_TOKEN;
const headers = { Authorization: 'Bearer ' + token };
if (flag && !token) throw Error('Set IMS_TOKEN in your terminal before writing.');
const pending = [];
for (const file of files) {
  if (!/^[a-z0-9/-]+\.html$/.test(file)) throw Error('Unexpected file ' + file);
  const url = base + '/' + file;
  const content = await readFile(root + '/' + file);
  if (!flag) {
    console.log('Dry run', url, content.length);
    continue;
  }
  const existing = await fetch(url, { headers, redirect: 'error' });
  if (existing.ok && content.equals(Buffer.from(await existing.arrayBuffer()))) continue;
  if (existing.status !== 404) throw Error('Cannot create ' + file + ' (HTTP ' + existing.status + '). Check for existing content or permissions.');
  pending.push({ file, url, content });
}
for (const { file, url, content } of pending) {
  const body = new FormData();
  body.set('data', new Blob([content], { type: 'text/html' }), file.split('/').pop());
  const response = await fetch(url, { method: 'POST', headers, body, redirect: 'error' });
  if (!response.ok) throw Error('Upload failed for ' + file + ' (HTTP ' + response.status + ')');
  console.log('Created', file);
}
console.log(files.length, 'documents checked,', pending.length, 'uploaded.');
