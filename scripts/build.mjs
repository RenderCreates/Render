import {cp, lstat, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = path.join(root, 'dist');
// Only regenerate the known build directory within this project.
if(path.dirname(output)!==root || path.basename(output)!=='dist') throw new Error('Invalid output directory');
await rm(output, {recursive:true, force:true});
await mkdir(output, {recursive:true});
// Keep scratch files, configuration and private sources out of static deploys.
const publicFiles = [
  'index.html', 'admin/index.html', 'admin/admin.css', 'admin/admin.js',
  'brand-typography.css', 'cinematic.css', 'contact.css', 'enhancements.css',
  'intro.css', 'portfolio.css', 'sections.css', 'styles.css',
  'contact.js', 'hero-video.js', 'i18n.js', 'intro.js', 'motion.bundle.js',
  'motion.bundle.js.LEGAL.txt', 'portfolio.js', 'script.js'
];
for (const file of publicFiles) {
  await cp(path.join(root,file),path.join(output,file),{filter: async source => {
    if (!(await lstat(source)).isFile()) throw new Error('Expected regular file: '+file);
    return true;
  }});
}
await cp(path.join(root,'assets'),path.join(output,'assets'),{
  recursive:true,
  filter:async source=>{
    const info=await lstat(source);
    if (path.basename(source).startsWith('.') || info.isSymbolicLink()) return false;
    return info.isDirectory() || /\.(mp4|webm|webp|png|ttf|woff2)$|(?:-OFL|[\\/]credits)\.txt$/i.test(source);
  }
});

// Register a separate Netlify form without client details.
await writeFile(path.join(output,'callback-alert.html'),`<!doctype html>
<meta name="robots" content="noindex,nofollow">
<title>Render Studio</title>
<form hidden name="render-callback-alert" method="POST" data-netlify="true">
  <input name="dashboard">
  <input name="reference">
</form>`);
// Authorize only the two early language and splash scripts in the published HTML.
const html=(await readFile(path.join(output,'index.html'),'utf8')).replace(/\r\n?/g,'\n');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if(scripts.length!==2) throw new Error('Review changes to inline scripts before publishing');
const hashes=scripts.map(([,code])=>"'sha256-"+createHash('sha256').update(code).digest('base64')+"'");
const policy=[
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  "form-action 'self'", "script-src 'self' https://www.youtube.com https://s.ytimg.com "+hashes.join(' '),
  "script-src-attr 'none'", "style-src 'self' 'unsafe-inline'", "font-src 'self'",
  "img-src 'self' data: https://img.youtube.com https://i.ytimg.com",
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
  "media-src 'self' blob:", "connect-src 'self'", "upgrade-insecure-requests"
].join('; ');
await writeFile(path.join(output,'_headers'),['/','/index.html','/index'].map(route=>
  route+'\n  Content-Security-Policy: '+policy+'\n').join('\n'));
console.log('Built public website and admin UI. Server source and secrets excluded.');
