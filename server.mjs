import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {relay} from './worker/relay.js';
import {localDatabase} from './scripts/local-db.mjs';
fs.mkdirSync('.data',{recursive:true});const DB=localDatabase('.data/coop.sqlite'),root=path.resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.wav':'audio/wav','.woff2':'font/woff2','.glb':'model/gltf-binary'};
http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://'+req.headers.host);if(url.pathname.startsWith('/api/')){const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>350000){res.writeHead(413);res.end();return;}chunks.push(c);}const response=await relay(new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),{DB});res.writeHead(response?.status||404,Object.fromEntries(response?.headers||[]));res.end(response?Buffer.from(await response.arrayBuffer()):'Not found');return;}
 let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(file===root)file=path.join(root,'index.html');if(!file.startsWith(root+path.sep)||file.includes('/.')){res.writeHead(403);res.end();return;}fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(e?'Not found':data);});}catch(e){console.error(e);res.writeHead(500);res.end('Server error');}}).listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+(process.env.PORT||4173)));
