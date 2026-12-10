import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('web/build/client');
http.createServer((req,res)=>{
  let p = decodeURIComponent(new URL(req.url,'http://x').pathname);
  let f = path.join(root,p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f,'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f = f + '.html';
  if (!fs.existsSync(f)) { res.statusCode=404; return res.end('nf'); }
  const ext = path.extname(f);
  res.setHeader('content-type', {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary'}[ext] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(4892,'127.0.0.1');
