const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
html=html.replace('<head>','<head><base href="/">').replace(/scripts\/portfolio-print\.js\?[^" ]+/, 'scripts/portfolio-pdf-renderer.js');
html=html.replace('</body>',`<div id="pdf-source-tools" style="position:fixed;top:8px;left:8px;z-index:99999;background:white;padding:12px;border:1px solid #ccd9e3"><button id="pdf-source-prepare">인쇄 원본 준비</button><button id="pdf-source-print" disabled>인쇄</button><span id="pdf-source-status"></span></div>
<script>
document.getElementById('pdf-source-prepare').addEventListener('click',async()=>{
 try{
  const frame=await window.portfolioPdfRenderer.prepare();
  frame.contentDocument.title='portfolio-high-quality';
  document.getElementById('pdf-source-status').textContent='준비 완료';
  const print=document.getElementById('pdf-source-print');print.disabled=false;
  print.onclick=()=>{frame.contentWindow.focus();frame.contentWindow.print();};
 }catch(error){document.getElementById('pdf-source-status').textContent=error.message;}
});
</script></body>`);
fs.mkdirSync(path.join(root,'.local'),{recursive:true});
fs.writeFileSync(path.join(root,'.local/pdf-export-source.html'),html);
console.log('Serve the repository root, then open /.local/pdf-export-source.html in Chrome.');
