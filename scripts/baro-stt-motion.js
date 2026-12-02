'use strict';
(() => {
 const panels=document.querySelectorAll('.baro-stt-motion,.baro-motion-panel');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 panels.forEach(panel=>{
 const button=panel.querySelector('.baro-motion-toggle');
 if(!button)return;
 const label=panel.dataset.motionLabel||'STT 실험 도식';
 let paused=false;
 function sync(){
  panel.classList.toggle('is-paused',paused||reduced.matches||document.hidden);
  button.hidden=reduced.matches;
  button.setAttribute('aria-pressed',String(paused));
  button.setAttribute('aria-label',label+(paused?' 재생':' 일시정지'));
 }
 button.addEventListener('click',()=>{paused=!paused;sync();});
 reduced.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 sync();
 });
})();
