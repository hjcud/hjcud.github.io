(() => {
 'use strict';
 const button=document.getElementById('portfolio-pdf');
 const status=document.getElementById('portfolio-pdf-status');
 if(!button)return;
 const $=(selector,root=document)=>root.querySelector(selector);
 const element=tag=>document.createElement(tag);
 window.portfolioPrintClone=source=>{
  const copy=source.cloneNode(true),originals=[source,...source.querySelectorAll('*')],clones=[copy,...copy.querySelectorAll('*')];
  originals.forEach((original,i)=>{
   const clone=clones[i];
   for(const attribute of ['src','href']){
    const value=clone.getAttribute(attribute);
    if(value&&!value.startsWith('#'))clone.setAttribute(attribute,new URL(value,document.baseURI).href);
   }
   if(original.namespaceURI==='http://www.w3.org/2000/svg'&&/^(path|rect|circle|ellipse|line|polyline|polygon|text)$/.test(original.localName)){
    const style=getComputedStyle(original);
    for(const name of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','paint-order','text-anchor'])clone.style.setProperty(name,style.getPropertyValue(name));
   }
   if(clone instanceof HTMLImageElement){clone.loading='eager';clone.removeAttribute('srcset');}
  });
  return copy;
 };
 const clone=window.portfolioPrintClone;
 function screenStyles(target){
  const imports=new Set();
  const absoluteUrls=(css,base)=>css.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/g,(match,quote,url)=>url.startsWith('#')?match:'url("'+new URL(url,base).href+'")');
  const rules=(list,base)=>[...list].map(rule=>{
   if(rule.type===CSSRule.IMPORT_RULE){imports.add(rule.href);return '';}
   if(rule.type===CSSRule.MEDIA_RULE){
    const media=rule.conditionText.split(',').filter(query=>!/\bprint\b/.test(query)).map(query=>query.replace(/\bscreen\b/g,'all')).join(',');
    return media&&target.matchMedia(media).matches?rules(rule.cssRules,base):'';
   }
   return absoluteUrls(rule.cssText,base).replace(/(-?\d*\.?\d+)(?:s|l|d)?v(w|h|min|max)\b/g,(match,value,axis)=>{
    const size=axis==='w'?1440:axis==='h'?900:axis==='min'?900:1440;
    return (Number(value)*size/100)+'px';
   });
  }).join('\n');
  const css=[...document.styleSheets].map(sheet=>rules(sheet.cssRules,sheet.href||document.baseURI)).join('\n');
  return {css,imports:[...imports]};
 }
 async function waitForSnapshots(){
  const start=Date.now();
  const required=['traffic','flight','comparisons','pixelConnector'];
  if(document.querySelector('#i2s-flow-diagram'))required.push('harness');
  while(!required.every(key=>typeof window.portfolioPrintSnapshots?.[key]==='function')){
   if(Date.now()-start>15000)throw Error('시연 준비 시간을 초과하였습니다.');
   await new Promise(resolve=>setTimeout(resolve,50));
  }
  return window.portfolioPrintSnapshots;
 }
 function replaceCanvas(root,id,src){
  const canvas=$('#'+id,root),image=element('img');
  image.id=id;image.className=canvas.className;image.src=src;
  image.alt=(canvas.getAttribute('aria-label')||'').replace('차량에 마우스를 올리거나 터치하고, 좌우 방향키로도 관찰 대상을 변경할 수 있습니다.','').trim();
  image.setAttribute('style',canvas.getAttribute('style')||'');
  canvas.replaceWith(image);
 }
 function staticElement(original,tag){
  const replacement=element(tag);
  for(const {name,value} of original.attributes){
   if(!['type','open','tabindex','role','title','inert','popover'].includes(name)&&!name.startsWith('aria-')&&(!name.startsWith('data-')||['data-skill','data-tech'].includes(name)))replacement.setAttribute(name,value);
  }
  replacement.append(...original.childNodes);original.replaceWith(replacement);
  return replacement;
 }
 function finishStaticDocument(body){
  body.querySelector('#pdf-source-tools')?.remove();
  body.querySelectorAll('script,iframe,template,dialog,noscript,.sr-only,.skip-link,.reading-position,.reading-track,#portfolio-pdf,#portfolio-pdf-status,#timeline-preview,#skill-projects,#toast,.timeline-instruction,.traffic-hand-note,.featured-scroll-cue,.featured-scroll-link,.featured-boundary-wave,.carousel-arrow,.screenshot-expand,.project-expand-icon,.skill-toggle,.baro-motion-toggle,.baro-ai-disclosure-action,.baro-future-action,#traffic-pause,#traffic-reset,#traffic-countdown,#flight-pause,#i2s-flow-pause,#skill-page-next,#skill-page-prev').forEach(node=>node.remove());
  const header=body.querySelector('.header');
  if(header){
   const banner=element('header');banner.className='print-header';
   const caption=element('p');caption.textContent='웹에서는 프로젝트의 영상과 시연을 확인하실 수 있습니다.';
   const link=element('a');link.href='https://hjcud.github.io/';link.textContent='웹 포트폴리오 보기';
   const address=element('span');address.textContent='hjcud.github.io ↗';link.append(address);
   banner.append(caption,link);header.replaceWith(banner);
  }
  body.querySelectorAll('.measurement-note').forEach(note=>{
   const panel=note.querySelector('.measurement-note-panel'),result=note.closest('.traffic-result');
   if(panel&&result){panel.className='print-measurement';result.append(panel);}
   note.remove();
  });
  body.querySelectorAll('.skill-slide').forEach(slide=>{slide.hidden=false;slide.removeAttribute('inert');slide.removeAttribute('aria-hidden');});
  body.querySelectorAll('.screenshot-carousel').forEach(carousel=>{
   carousel.querySelectorAll('.carousel-image').forEach((image,i)=>{
    image.classList.toggle('is-current',i===0);image.removeAttribute('aria-hidden');
    image.style.opacity=i===0?'1':'0';if(i)image.style.display='none';
   });
  });
  body.querySelectorAll('button').forEach(button=>{
   if(button.matches('.tech-badge,.skill-pair,.period'))staticElement(button,'span');
   else if(button.querySelector('img,canvas'))staticElement(button,'div').classList.add('print-static-image');
   else button.remove();
  });
  body.querySelectorAll('details').forEach(details=>{
   const summary=details.querySelector(':scope>summary');if(summary)staticElement(summary,'header');
   staticElement(details,'section').classList.add('print-open');
  });
  body.querySelectorAll('a[href^="#"]').forEach(link=>{
   if(link.getAttribute('href')==='#')staticElement(link,'span');
   else link.href='https://hjcud.github.io/'+link.getAttribute('href');
  });
  body.querySelectorAll('[tabindex],[aria-controls],[aria-expanded],[aria-keyshortcuts],[aria-live],[data-gallery],[data-video],[data-iframe],input,select,textarea').forEach(node=>{
   if(node.matches('input,select,textarea')){node.remove();return;}
   for(const attribute of ['tabindex','aria-controls','aria-expanded','aria-keyshortcuts','aria-live','data-gallery','data-video','data-iframe'])node.removeAttribute(attribute);
  });
 }
 async function build(){
  const snapshots=await waitForSnapshots();
  const traffic=await snapshots.traffic({includeScene:true}),flight=snapshots.flight({includeScene:true});
  const body=clone(document.body);
  body.querySelectorAll('script,iframe,dialog,#timeline-preview,#skill-projects,#toast,.case-entry-viewport,.case-entry-picture,.case-entry-logo').forEach(node=>node.remove());
  body.querySelectorAll('.case-entry-track').forEach(track=>{
   track.classList.remove('is-animated');track.removeAttribute('style');track.dataset.entryPhase='settled';
  });
  body.querySelectorAll('.project-brand').forEach(brand=>brand.style.visibility='visible');
  body.querySelectorAll('.project-disclosure, .baro-future-work, .baro-ai-disclosure').forEach(details=>details.open=true);
  for(const row of snapshots.comparisons())$('[data-comparison="'+row.dataset.comparison+'"]',body).replaceWith(row);
  const stages=[...body.querySelectorAll('#i2s-flow-diagram .i2s-visual-flow>li')];
  if(stages.length)snapshots.harness().forEach((stage,i)=>stages[i].replaceWith(stage));
  $('#shinjuku-simulation',body).replaceWith(traffic.scene);
  replaceCanvas(body,'traffic-canvas',traffic.image);
  $('#flight-exhibit',body).replaceWith(flight.scene);
  replaceCanvas(body,'flight-canvas',flight.image);
  finishStaticDocument(body);
  return body;
 }
 let currentFrame;
 async function prepare(){
  currentFrame?.remove();
  const content=await build();
  const frame=element('iframe');frame.className='portfolio-print-frame';frame.title='포트폴리오 인쇄';frame.setAttribute('aria-hidden','true');
  Object.assign(frame.style,{position:'fixed',left:'-12000px',top:'0',width:'1440px',height:'900px',border:'0'});
  document.body.append(frame);currentFrame=frame;
  const doc=frame.contentDocument;
  doc.open();doc.write('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>손현준_포트폴리오</title></head><body></body></html>');doc.close();
  const styles=screenStyles(frame.contentWindow);
  const base=doc.createElement('base');base.href=document.baseURI;doc.head.append(base);
  const style=doc.createElement('style');style.textContent=styles.css;doc.head.append(style);
  doc.body.replaceWith(doc.importNode(content,true));
  const stylesheets=[...styles.imports,new URL('styles/portfolio-print.css?v=static-document-20261202',document.baseURI).href];
  if(content.querySelector('#baro-sales'))stylesheets.push(new URL('styles/baro-print.css',document.baseURI).href);
  await Promise.all(stylesheets.map(href=>new Promise((resolve,reject)=>{
   const link=doc.createElement('link');link.rel='stylesheet';link.href=href;
   link.onload=resolve;link.onerror=()=>reject(Error('인쇄용 스타일을 불러오지 못하였습니다.'));doc.head.append(link);
  })));
  await Promise.all([...doc.images].filter(image=>image.getAttribute('src')).map(image=>image.decode()));
  await doc.fonts.ready;
  window.portfolioPrintSnapshots.pixelConnector(doc);
  await new Promise(resolve=>frame.contentWindow.requestAnimationFrame(()=>frame.contentWindow.requestAnimationFrame(resolve)));
  frame.dataset.ready='true';return frame;
 }
 window.portfolioPdfRenderer=Object.freeze({prepare});
})();
