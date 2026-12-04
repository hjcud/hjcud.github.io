/* Render the existing static print document in an isolated, headless Chrome. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const output=path.resolve(process.argv[2]||path.join(root,'.local/portfolio-high-quality.pdf'));
const playwright=require(process.env.PORTFOLIO_PLAYWRIGHT_MODULE||'playwright');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.json':'application/json'};

async function main(){
 execFileSync(process.execPath,[path.join(__dirname,'prepare-portfolio-pdf.cjs')],{cwd:root});
 const server=http.createServer((request,response)=>{
  let relative;
  try{relative=decodeURIComponent(new URL(request.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';}
  catch{response.writeHead(400).end();return;}
  const filename=path.resolve(root,relative);
  if(!filename.startsWith(root+path.sep)){response.writeHead(403).end();return;}
  fs.readFile(filename,(error,data)=>{
   if(error){response.writeHead(404).end();return;}
   response.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await playwright.chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});
  const source=await context.newPage();
  const errors=[];
  source.on('pageerror',error=>errors.push(error.message));
  const base='http://127.0.0.1:'+server.address().port;
  await source.goto(base+'/.local/pdf-export-source.html',{waitUntil:'networkidle'});
  await source.waitForFunction(()=>typeof window.portfolioPdfRenderer?.prepare==='function');
  const expected=await source.evaluate(()=>[
   ...[...document.querySelectorAll('.project-case-summary dd')].map(element=>element.textContent),
   document.querySelector('#closing-title')?.textContent,
   document.querySelector('.baro-next-development')?.textContent,
  ].filter(Boolean));
  await source.evaluate(async()=>{await window.portfolioPdfRenderer.prepare();});
  const html=await source.locator('iframe.portfolio-print-frame[data-ready="true"]').evaluate(frame=>'<!doctype html>\n'+frame.contentDocument.documentElement.outerHTML);
  const print=await context.newPage();
  print.on('pageerror',error=>errors.push(error.message));
  await print.emulateMedia({media:'print',reducedMotion:'reduce'});
  await print.setContent(html,{waitUntil:'networkidle'});
  await print.evaluate(async()=>{
   await document.fonts.ready;
   await Promise.all([...document.images].filter(image=>image.getAttribute('src')).map(image=>image.decode()));
  });
  const checks=await print.evaluate(expected=>({
   webLink:!!document.querySelector('.print-header a[href="https://hjcud.github.io/"]'),
   interactiveControls:document.querySelectorAll('button,input,select,textarea,details,canvas').length,
   brokenImages:[...document.images].filter(image=>image.getAttribute('src')&&(!image.complete||!image.naturalWidth)).length,
   requiredText:expected.length>0&&expected.every(text=>document.body.textContent.replace(/\s+/g,'').includes(text.replace(/\s+/g,''))),
   printWidth:document.documentElement.getBoundingClientRect().width,
  }),expected);
  if(errors.length||!checks.webLink||checks.interactiveControls||checks.brokenImages||!checks.requiredText)throw Error(JSON.stringify({errors,checks}));
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(path.join(root,'.local/portfolio-print-source.html'),await print.content());
  await print.pdf({path:output,preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,scale:1,margin:{top:0,bottom:0,left:0,right:0},tagged:true});
  console.log(JSON.stringify({output,bytes:fs.statSync(output).size,checks},null,2));
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
