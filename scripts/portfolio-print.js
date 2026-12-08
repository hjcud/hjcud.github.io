(() => {
 'use strict';
 const button=document.getElementById('portfolio-pdf');
 const status=document.getElementById('portfolio-pdf-status');
 if(!button)return;
 const manifestUrl=new URL('assets/pdf/manifest.json',document.baseURI);
 const notice=document.createElement('dialog');
 notice.id='portfolio-pdf-dialog';
 notice.setAttribute('aria-labelledby','portfolio-pdf-dialog-title');
 notice.setAttribute('aria-describedby','portfolio-pdf-dialog-description');
 notice.innerHTML=`<h2 id="portfolio-pdf-dialog-title">PDF 저장</h2>
 <div id="portfolio-pdf-dialog-description"><p class="pdf-dialog-lead">움직이는 도식은 <strong>정지된 화면으로 저장</strong>됩니다.</p><p>조작 안내는 제외하고 상세 설명은 펼친 상태로 저장됩니다.<br>PDF 상단에서 웹 포트폴리오로 이동할 수 있습니다.</p></div>
 <form><fieldset class="pdf-quality-options"><legend class="sr-only">PDF 화질 선택</legend>
 <label class="pdf-quality-option"><input type="radio" name="quality" value="high"><span><span class="pdf-quality-heading"><strong>고용량 · 고화질</strong><small data-pdf-size="high">불러오는 중</small></span><span class="pdf-quality-description">원본 이미지 화질 유지</span></span></label>
 <label class="pdf-quality-option"><input type="radio" name="quality" value="submission" checked><span><span class="pdf-quality-heading"><strong>저용량 · 제출용</strong><small data-pdf-size="submission">불러오는 중</small></span><span class="pdf-quality-description">이미지 압축 · 10 MB 미만</span></span></label>
 </fieldset><p class="pdf-same-content">두 버전의 본문과 링크는 같습니다.</p><p class="pdf-download-message" role="status" aria-live="polite"></p>
 <div class="pdf-dialog-actions"><button type="button" data-pdf-cancel>취소</button><button type="submit" class="pdf-dialog-download" disabled>PDF 저장</button></div></form>`;
 document.body.append(notice);
 const form=notice.querySelector('form'),save=notice.querySelector('[type="submit"]'),message=notice.querySelector('.pdf-download-message');
 let files,controller,generation=0;
 async function sha256(data){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(b=>b.toString(16).padStart(2,'0')).join('');}
 async function loadFiles(){
  const request=++generation;
  save.disabled=true;files=undefined;message.textContent='';
  try{
   const response=await fetch(manifestUrl,{cache:'no-store'});
   if(!response.ok)throw Error('PDF manifest unavailable');
   const manifest=await response.json();
   for(const kind of ['high','submission']){
    const file=manifest.files?.[kind];
    if(!file||!Number.isSafeInteger(file.bytes)||file.bytes<=0||!/^[a-f0-9]{64}$/.test(file.sha256))throw Error('Invalid PDF manifest');
    const url=new URL(file.url,manifestUrl);
    if(url.origin!==manifestUrl.origin||!url.pathname.startsWith(new URL('.',manifestUrl).pathname))throw Error('Invalid PDF URL');
    file.url=url.href;
   }
   if(manifest.files.submission.bytes>=10000000)throw Error('Submission PDF too large');
   const index=await fetch(new URL('index.html',document.baseURI),{cache:'no-store'});
   if(!index.ok)throw Error('PDF source unavailable');
   const outdated=await sha256(new TextEncoder().encode((await index.text()).replace(/\r\n/g,'\n')))!==manifest.indexSha256;
   if(!notice.open||request!==generation)return;
   files=manifest.files;
   if(outdated){
    const generated=new Date(manifest.generatedAt);
    const date=Number.isNaN(generated.getTime())?'이전에 저장한':generated.toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'});
    message.textContent=`PDF는 ${date} 기준이며, 최근 웹 수정 내용은 추후 반영됩니다.`;
   }
   for(const kind of ['high','submission'])notice.querySelector('[data-pdf-size="'+kind+'"]').textContent=(files[kind].bytes/1000000).toFixed(2)+' MB';
   save.disabled=false;
  }catch(error){if(notice.open&&request===generation)message.textContent='현재 페이지의 PDF를 불러오지 못하였습니다. 잠시 후 다시 시도해 주세요.';console.error(error);}
 }
 async function download(event){
  event.preventDefault();if(!files||controller)return;
  const kind=new FormData(form).get('quality'),file=files[kind];
  if(!file)return;
  controller=new AbortController();save.disabled=true;save.setAttribute('aria-busy','true');message.textContent='PDF 파일을 준비하고 있습니다.';
  try{
   const url=new URL(file.url);url.searchParams.set('v',file.sha256.slice(0,12));
   const response=await fetch(url,{signal:controller.signal});
   if(!response.ok)throw Error('PDF download failed');
   const bytes=await response.arrayBuffer();
   if(bytes.byteLength!==file.bytes||(kind==='submission'&&bytes.byteLength>=10000000)||await sha256(bytes)!==file.sha256)throw Error('PDF verification failed');
   if(controller.signal.aborted)return;
   const blobUrl=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),link=document.createElement('a');
   link.href=blobUrl;link.download=file.filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(blobUrl),60000);
   status.textContent=(kind==='submission'?'제출용':'고화질')+' PDF 저장을 시작하였습니다.';notice.close();
  }catch(error){if(error.name!=='AbortError'){message.textContent='PDF 파일을 저장하지 못하였습니다. 다시 시도해 주세요.';console.error(error);}}
  finally{controller=undefined;save.disabled=!files;save.removeAttribute('aria-busy');}
 }
 button.addEventListener('click',()=>{notice.showModal();loadFiles();});
 form.addEventListener('submit',download);
 notice.querySelector('[data-pdf-cancel]').addEventListener('click',()=>notice.close());
 notice.addEventListener('close',()=>{generation++;controller?.abort();button.focus({preventScroll:true});});
 notice.addEventListener('click',event=>{
  if(event.target!==notice)return;
  const rect=notice.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)notice.close();
 });
})();
