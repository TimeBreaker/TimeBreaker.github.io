async function homepageCopyText(value) {
  try {
    if (!navigator.clipboard) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(value);
  } catch (_) {
    const focused = document.activeElement;
    const field = document.createElement('textarea');
    field.value = value; field.setAttribute('readonly', '');
    field.className = 'clipboard-copy-field';
    (document.querySelector('dialog[open]') || document.body).append(field);
    field.select();
    const copied = document.execCommand('copy'); field.remove();
    if (focused) focused.focus();
    if (!copied) throw new Error('Copy failed');
  }
}

(function () {
  // New windows must not retain control of the originating homepage.
  document.querySelectorAll('a[target="_blank"]').forEach(link => {
    const rel = new Set((link.getAttribute('rel') || '').split(/\s+/).filter(Boolean));
    rel.add('noopener'); link.setAttribute('rel', Array.from(rel).join(' '));
  });
  const zh = document.documentElement.lang.startsWith('zh');
  document.querySelectorAll('.author__urls a[href^="mailto:"]').forEach(link => {
    link.closest('li').classList.add('email-contact-row');
    const button = document.createElement('button'); button.type = 'button';
    button.className = 'email-copy-button'; button.textContent = zh ? '复制' : 'Copy';
    button.setAttribute('aria-label', zh ? '复制邮箱地址' : 'Copy email address');
    const feedback = document.createElement('span'); feedback.className = 'copy-feedback';
    feedback.setAttribute('role', 'status'); link.after(button, feedback);
    let timer;
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try { await homepageCopyText(decodeURIComponent(link.getAttribute('href').slice(7).split('?')[0]));
        button.textContent = zh ? '已复制' : 'Copied'; feedback.textContent = zh ? '邮箱已复制' : 'Email copied';
      } catch (_) { feedback.textContent = zh ? '复制失败，请使用邮件链接' : 'Copy failed. Please use the email link.'; }
      timer = setTimeout(() => { button.textContent = zh ? '复制' : 'Copy'; feedback.textContent = ''; }, 2200);
    });
  });
})();


(function () {
  const zh = document.documentElement.lang.startsWith('zh');
  const labels = zh
    ? {copy:'复制标题', copied:'已复制', failed:'复制失败，请重试'}
    : {copy:'Copy title', copied:'Copied', failed:'Copy failed. Please try again.'};
  const copyIcon = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M12 4V3H3v9h1"/></svg>';
  const checkIcon = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m4 10 4 4 8-8"/></svg>';
  document.querySelectorAll('.publication-list .paper-intro-trigger').forEach(title => {
    // The final three introduction entries describe patents, not papers.
    if (Number(title.dataset.paperIntro) >= 22) return;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'paper-title-copy';
    const status = document.createElement('span');
    status.className = 'paper-title-copy-status'; status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true');
    function reset() {
      button.innerHTML = copyIcon; button.title = labels.copy;
      button.setAttribute('aria-label', labels.copy);
      button.classList.remove('is-copied'); status.textContent = '';
    }
    reset(); title.after(button, status);
    let timer;
    button.addEventListener('click', async event => {
      event.preventDefault(); event.stopPropagation(); clearTimeout(timer);
      try {
        await homepageCopyText(title.textContent.trim());
        button.innerHTML = checkIcon; button.classList.add('is-copied');
        button.title = labels.copied; button.setAttribute('aria-label', labels.copied);
        status.textContent = labels.copied;
      } catch (_) {
        button.title = labels.failed; button.setAttribute('aria-label', labels.failed);
        status.textContent = labels.failed;
      }
      timer = setTimeout(reset, 1500);
    });
  });
})();


(function () {
  'use strict';
  if (!window.HTMLDialogElement) return;
  // Stable block anchors let both languages return to the same reading position.
  const readingBlocks = Array.from(document.querySelectorAll('.page__content h1, .page__content h2, .page__content li, .research-figure, .research-paper-index'));
  readingBlocks.forEach((el, i) => { if (!el.id) el.id = 'reading-block-' + i; });
  const languageLinks = document.querySelectorAll('.language-switch a');
  const positionKey = 'homepage-language-position';
  function readingPosition() {
    if (window.scrollY < 80) return { id: '', offset: 0 };
    let current = readingBlocks[0];
    for (const el of readingBlocks) {
      if (el.getBoundingClientRect().top <= 60) current = el;
      else break;
    }
    return current ? { id: current.id, offset: Math.round(current.getBoundingClientRect().top) } : { id: '', offset: 0 };
  }
  let lastPosition = { id: '', offset: 0 };
  function updateLanguageLinks() {
    const position = readingPosition();
    lastPosition = position;
    languageLinks.forEach(link => {
      const url = new URL(link.href);
      url.hash = position.id;
      link.href = url.href;
    });
  }
  let pendingScroll = false;
  window.addEventListener('scroll', () => {
    if (pendingScroll) return;
    pendingScroll = true;
    requestAnimationFrame(() => { updateLanguageLinks(); pendingScroll = false; });
  }, { passive: true });
  languageLinks.forEach(link => {
    let selectedPosition;
    link.addEventListener('pointerdown', () => { selectedPosition = lastPosition; }, true);
    link.addEventListener('click', e => {
      const position = selectedPosition || lastPosition;
      selectedPosition = null;
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const target = new URL(link.href);
      target.hash = position.id;
      if (target.pathname === location.pathname) return;
      try { sessionStorage.setItem(positionKey, JSON.stringify({ path: target.pathname, ...position, time: Date.now() })); } catch (_) {}
      // Restore after layout settles instead of competing with native hash scrolling.
      target.hash = "";
      location.assign(target.href);
    }, true);
  });
  async function restoreLanguagePosition() {
    let saved;
    try {
      saved = JSON.parse(sessionStorage.getItem(positionKey) || 'null');
      if (!saved || saved.path !== location.pathname) { updateLanguageLinks(); return; }
      sessionStorage.removeItem(positionKey);
    } catch (_) { updateLanguageLinks(); return; }
    if (Date.now() - saved.time > 60000) { updateLanguageLinks(); return; }
    if (document.fonts) await document.fonts.ready;
    const main = document.querySelector("#main");
    if (main && main.getAnimations) await Promise.all(main.getAnimations().map(animation => animation.finished.catch(() => {})));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = saved.id && document.getElementById(saved.id);
      if (target) {
        window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - saved.offset, behavior: 'instant' });
        history.replaceState(null, '', location.pathname + location.search + '#' + saved.id);
      }
      else if (!saved.id) window.scrollTo({ top: 0, behavior: 'instant' });
      updateLanguageLinks();
    }));
  }
  if (document.readyState === 'complete') restoreLanguagePosition();
  else window.addEventListener('load', restoreLanguagePosition, { once: true });
  updateLanguageLinks();
  document.querySelectorAll('#site-nav a[href*="#"], .research-paper-index a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const header = document.querySelector('.masthead');
      const clearance = (header ? header.getBoundingClientRect().height : 0) + 12;
      window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - clearance, behavior: 'smooth' });
      history.pushState(null, '', url.hash);
    }, true);
  });

  const chinese = document.documentElement.lang === 'zh';
  const translations = {'Copy':'复制','Copied!':'已复制','Close':'关闭','Loading citation…':'正在加载引用…','Citation copied.':'引用已复制。','Could not load this citation. Please try again.':'无法加载引用，请重试。','Citation selected. Press Ctrl+C or Command+C to copy.':'已选中引用，请按 Ctrl+C 或 Command+C 复制。','Research overview':'研究概览'};
  const text = value => chinese ? (translations[value] || value) : value;
  const localize = dialog => { if (chinese) dialog.querySelectorAll('h2, button').forEach(el => { el.textContent = text(el.textContent); }); };
  let previousFocus;
  const modal = document.createElement('dialog');
  modal.className = 'homepage-dialog';
  modal.setAttribute('aria-labelledby', 'citation-dialog-title');
  modal.innerHTML = '<div class="homepage-dialog-header"><h2 id="citation-dialog-title">BibTeX</h2><button type="button" class="citation-copy" disabled>Copy</button><button type="button" class="dialog-close" aria-label="Close dialog">Close</button></div><p class="homepage-dialog-status" role="status" aria-live="polite"></p><pre tabindex="0"></pre>';
  localize(modal);
  document.body.appendChild(modal);
  const pre = modal.querySelector('pre');
  const copy = modal.querySelector('.citation-copy');
  const status = modal.querySelector('[role="status"]');
  function wire(dialog) {
    dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      const r = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
    });
    dialog.addEventListener('close', () => { if (previousFocus) previousFocus.focus(); });
  }
  wire(modal);
  let request;
  document.querySelectorAll('.publication-list a[href$=".bib"]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
  });
  // Delegate so resource links cloned into paper introductions use the same dialog.
  document.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest && e.target.closest('a[href$=".bib"]');
    if (!link || !link.closest('.publication-list, .paper-intro-dialog')) return;
    e.preventDefault();
    openCitation(link);
  });
  async function openCitation(link) {
      previousFocus = link;
      if (request) request.abort();
      const controller = new AbortController();
      request = controller;
      pre.textContent = text('Loading citation…');
      status.textContent = '';
      copy.disabled = true;
      copy.textContent = text('Copy');
      if (!modal.open) modal.showModal();
      try {
        const response = await fetch(link.href, { signal: controller.signal });
        if (!response.ok) throw new Error('Citation unavailable');
        const citation = await response.text();
        if (controller.signal.aborted || request !== controller) return;
        if (!/^\s*@\w+\s*[({]/.test(citation)) throw new Error('Invalid citation');
        pre.textContent = citation.trim();
        copy.disabled = false;
      } catch (error) {
        if (error.name === 'AbortError' || controller.signal.aborted || request !== controller) return;
        pre.textContent = '';
        status.textContent = text('Could not load this citation. Please try again.');
      }
  }
  modal.addEventListener('close', () => { if (request) request.abort(); });
  copy.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(pre.textContent);
      copy.textContent = text('Copied!');
      status.textContent = text('Citation copied.');
    } catch (_) {
      const range = document.createRange();
      range.selectNodeContents(pre);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = text('Citation selected. Press Ctrl+C or Command+C to copy.');
    }
  });
  const figure = document.querySelector('.research-figure');
  if (figure) {
    const imageDialog = document.createElement('dialog');
    imageDialog.className = 'homepage-dialog research-image-dialog';
    imageDialog.setAttribute('aria-labelledby', 'research-dialog-title');
    imageDialog.innerHTML = '<div class="homepage-dialog-header"><h2 id="research-dialog-title">Research overview</h2><button type="button" class="dialog-close" aria-label="Close research overview">Close</button></div>';
    const img = figure.querySelector('img').cloneNode(true);
    img.removeAttribute('src');
    img.removeAttribute('fetchpriority');
    localize(imageDialog);
    imageDialog.appendChild(img);
    document.body.appendChild(imageDialog);
    wire(imageDialog);
    figure.setAttribute('aria-haspopup', 'dialog');
    figure.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      // Capture before the theme's image-preview handler to avoid two overlays.
      e.stopImmediatePropagation();
      previousFocus = figure;
      if (!img.getAttribute('src')) img.src = figure.href;
      if (!imageDialog.open) imageDialog.showModal();
    }, true);
  }
})();

(function () {
 const triggers=document.querySelectorAll('[data-paper-intro]');
 if(!triggers.length || !window.HTMLDialogElement)return;
 const zh=document.documentElement.lang.startsWith('zh');
 const dialog=document.createElement('dialog');dialog.className='homepage-dialog paper-intro-dialog';
 dialog.innerHTML='<div class="homepage-dialog-header"><h2 id="paper-intro-heading"></h2><button type="button">'+(zh?'关闭':'Close')+'</button></div><div class="paper-intro-body"></div>';
 dialog.setAttribute('aria-labelledby','paper-intro-heading');document.body.append(dialog);
 dialog.querySelector('button').onclick=()=>dialog.close();
 const share=document.createElement('button');share.type='button';share.className='paper-share-button';
 share.textContent=zh?'复制链接':'Copy link';
 dialog.querySelector('.homepage-dialog-header').insertBefore(share,dialog.querySelector('button'));
 const feedback=document.createElement('p');feedback.className='paper-share-status';feedback.setAttribute('role','status');
 dialog.querySelector('.homepage-dialog-header').after(feedback);
 let activeTrigger, shareTimer;
 const key=trigger=>{const anchor=trigger.closest('li').querySelector('span[id]');return anchor?anchor.id:trigger.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');};
 share.onclick=async()=>{
   if(!activeTrigger)return;
   const url=new URL(zh ? '/zh/' : '/', 'https://timebreaker.github.io');url.searchParams.set('paper',key(activeTrigger));url.hash=key(activeTrigger);
   clearTimeout(shareTimer);
   try{await homepageCopyText(url.href);share.textContent=zh?'已复制':'Copied';feedback.textContent=zh?'链接已复制，打开可直接查看本篇介绍。':'Link copied. Opens this introduction directly.';}
   catch(_){feedback.textContent=zh?'复制失败，请复制下方链接：':'Copy failed. Copy this link:';const a=document.createElement('a');a.href=url.href;a.textContent=url.href;feedback.append(' ',a);}
   shareTimer=setTimeout(()=>{share.textContent=zh?'复制链接':'Copy link';},2200);
 };
 const historyKey='homepagePaper';
 let closeFromHistory=false;
 function relativeURL(url){return url.pathname+url.search+url.hash;}
 function syncPaperURL(trigger,newEntry){
   const url=new URL(location.href),before=relativeURL(url);
   url.searchParams.set('paper',key(trigger));url.hash=key(trigger);
   const state=history.state&&typeof history.state==='object'?{...history.state}:{};
   if(newEntry){state[historyKey]={returnUrl:before};history.pushState(state,'',relativeURL(url));}
   else history.replaceState(state,'',relativeURL(url));
 }
 let sharedTarget=null;
 function highlightSharedPaper(trigger){
   const entry=trigger.closest('li');
   entry.classList.remove('is-shared-paper');
   void entry.offsetWidth;
   entry.classList.add('is-shared-paper');
   setTimeout(()=>entry.classList.remove('is-shared-paper'),3600);
 }
 dialog.addEventListener('close',()=>{
   const restoring=closeFromHistory;closeFromHistory=false;
   // A close event queued before a rapid reopen must not reset the new dialog.
   if(dialog.open)return;
   if(activeTrigger)activeTrigger.focus();
   if(sharedTarget){const target=sharedTarget;sharedTarget=null;target.closest('li').scrollIntoView({block:'center'});highlightSharedPaper(target);}
   if(restoring)return;
   const url=new URL(location.href);
   if(!url.searchParams.has('paper'))return;
   if(history.state&&history.state[historyKey])history.back();
   else{
     url.searchParams.delete('paper');if(activeTrigger)url.hash=key(activeTrigger);
     history.replaceState(history.state,'',relativeURL(url));
   }
 });
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 const footer=document.createElement('nav');footer.className='paper-intro-navigation';
 footer.setAttribute('aria-label',zh?'切换研究成果':'Browse research');
 const previous=document.createElement('button'),next=document.createElement('button'),counter=document.createElement('span');
 previous.type=next.type='button';previous.textContent=zh?'← 上一篇':'← Previous';next.textContent=zh?'下一篇 →':'Next →';
 previous.setAttribute('aria-keyshortcuts','ArrowLeft');next.setAttribute('aria-keyshortcuts','ArrowRight');
 counter.title=zh?'使用键盘 ← / → 切换':'Use the ← / → keys to browse';
 counter.className='paper-intro-counter';counter.setAttribute('aria-live','polite');
 footer.append(previous,counter,next);dialog.append(footer);
 const groups=[Array.from(triggers).filter(t=>Number(t.dataset.paperIntro)<22),Array.from(triggers).filter(t=>Number(t.dataset.paperIntro)>=22)];
 let currentGroup=[],currentIndex=-1,renderVersion=0,dataPromise;
 function updateNavigation(trigger){
   currentGroup=groups.find(group=>group.includes(trigger));currentIndex=currentGroup.indexOf(trigger);
   previous.disabled=currentIndex===0;next.disabled=currentIndex===currentGroup.length-1;
   previous.title=previous.disabled?'':currentGroup[currentIndex-1].textContent;
   next.title=next.disabled?'':currentGroup[currentIndex+1].textContent;
   counter.textContent=(currentIndex+1)+' / '+currentGroup.length;
 }
 previous.addEventListener('click',()=>{if(currentIndex>0)openIntro(currentGroup[currentIndex-1]);});
 next.addEventListener('click',()=>{if(currentIndex+1<currentGroup.length)openIntro(currentGroup[currentIndex+1]);});
 document.addEventListener('keydown',e=>{
   if(!dialog.open || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)return;
   // The citation window sits above this dialog: do not turn pages behind it.
   if(document.querySelector('dialog[open]:not(.paper-intro-dialog)'))return;
   if(e.target.closest&&e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))return;
   const selection=window.getSelection();if(selection&&!selection.isCollapsed)return;
   const step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
   if(!step || currentIndex+step<0 || currentIndex+step>=currentGroup.length)return;
   e.preventDefault();openIntro(currentGroup[currentIndex+step]);
 });
 dialog.addEventListener('close',()=>{if(!dialog.open)renderVersion++;});
 async function openIntro(trigger,writeHistory=true){
 const wasOpen=dialog.open;
 if(writeHistory)syncPaperURL(trigger,!wasOpen);
 const version=++renderVersion;updateNavigation(trigger);
 if(sharedTarget)sharedTarget=trigger;
 activeTrigger=trigger;clearTimeout(shareTimer);share.textContent=zh?'复制链接':'Copy link';feedback.textContent='';
 dialog.querySelector('h2').textContent=trigger.textContent;
 const body=dialog.querySelector('.paper-intro-body');body.textContent=zh?'加载中…':'Loading…';if(!dialog.open)dialog.showModal();body.scrollTop=0;
 try{
 if(!dataPromise)dataPromise=fetch('/assets/js/paper-introductions.json').then(r=>{if(!r.ok)throw Error();return r.json();}).catch(error=>{dataPromise=null;throw error;});
 const data=await dataPromise;
 if(version!==renderVersion || !dialog.open)return;
 const item=data[trigger.dataset.paperIntro][zh?'zh':'en'];body.replaceChildren();body.scrollTop=0;
 dialog.querySelector('h2').textContent=item.title;
 const brief=document.createElement('dl');brief.className='paper-intro-brief';
 const row=(label,text)=>{const term=document.createElement('dt');term.textContent=label;const detail=document.createElement('dd');detail.textContent=text;brief.append(term,detail);};
 row(zh?'解决的问题':'Problem',item.problem);row(zh?'方法':'Method',item.method);body.append(brief);
 if(item.abstract){const heading=document.createElement('h3');heading.textContent=zh?'摘要（中文翻译）':'Abstract';const paragraph=document.createElement('p');paragraph.textContent=item.abstract;body.append(heading,paragraph);}
 const links=trigger.closest('li').querySelector('.publication-resources');if(links){const copy=links.cloneNode(true);copy.classList.add('intro-resource-links');body.append(copy);}
 }catch(e){if(version===renderVersion && dialog.open)body.textContent=zh?'暂时无法加载，请稍后重试。':'Unable to load. Please try again.';}
 }
 triggers.forEach(trigger=>trigger.addEventListener('click',()=>openIntro(trigger)));
 triggers.forEach(trigger=>{const entry=trigger.closest('li');if(!entry.querySelector('span[id]'))entry.id=key(trigger);});
 function restorePaperFromURL(){
   // History navigation invalidates any citation displayed above the old paper.
   document.querySelectorAll('dialog[open]:not(.paper-intro-dialog)').forEach(layer=>layer.close());
   const requested=new URLSearchParams(location.search).get('paper');
   const target=Array.from(triggers).find(trigger=>key(trigger)===requested);
   if(target){sharedTarget=target;target.closest('li').scrollIntoView({block:'center'});openIntro(target,false);}
   else if(dialog.open){
     closeFromHistory=true;dialog.close();
   }
 }
 window.addEventListener('popstate',restorePaperFromURL);
 restorePaperFromURL();
})();

(function () {
  const links=Array.from(document.querySelectorAll('.masthead nav a[href*="#"]'));
  const sections=links.map(link=>{
    const url=new URL(link.href,location.href);
    return {link,element:url.origin===location.origin&&url.pathname===location.pathname ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null};
  }).filter(item=>item.element);
  if(!sections.length)return;
  let queued=false;
  function update(){
    queued=false;
    const header=document.querySelector('.masthead');
    const limit=(header?header.getBoundingClientRect().bottom:0)+24;
    let current=null;
    sections.forEach(item=>{if(item.element.getBoundingClientRect().top<=limit)current=item;});
    sections.forEach(item=>{
      const active=item===current;
      item.link.classList.toggle('is-current-section',active);
      if(active)item.link.setAttribute('aria-current','location');
      else item.link.removeAttribute('aria-current');
    });
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(update);}}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('load',schedule);
  update();
})();

/* Use saved counts immediately; refresh quietly when repositories enter view. */
(function(){
 const cards=Array.from(document.querySelectorAll('[data-repository]'));
 const ttl=6*60*60*1000;
 function compactTotal(value){
  if(value>=1000)return String(Math.floor(value/100)/10)+'k+';
  if(value>=100)return String(Math.floor(value/100)*100)+'+';
  if(value>=10)return String(Math.floor(value/10)*10)+'+';
  return String(value);
 }
 function updateTotals(){
  ['stars','forks'].forEach(kind=>{
   const total=cards.reduce((sum,card)=>sum+Number(card.querySelector('[data-project-count="'+kind+'"]').textContent),0);
   document.querySelectorAll('[data-project-total="'+kind+'"]').forEach(el=>{
    el.textContent=compactTotal(total);
    const link=el.closest('a');
    if(link)link.title=(document.documentElement.lang.startsWith('zh')?'四个维护仓库合计：':'Total across four maintained repositories: ')+total+' '+(kind==='stars'?'Stars':'Forks');
   });
  });
 }
 updateTotals();
 function valid(value){return value&&Number.isInteger(value.stars)&&value.stars>=0&&Number.isInteger(value.forks)&&value.forks>=0;}
 cards.forEach(card=>{
  const repository=card.dataset.repository,key='homepage-repository:'+repository;
  const render=value=>{['stars','forks'].forEach(kind=>{card.querySelector('[data-project-count="'+kind+'"]').textContent=String(value[kind]);});updateTotals();};
  let saved;try{saved=JSON.parse(localStorage.getItem(key));}catch(_){}
  if(valid(saved))render(saved);
  if(valid(saved)&&Number.isFinite(saved.time)&&Date.now()-saved.time>=0&&Date.now()-saved.time<ttl)return;
  async function refresh(){
   const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),4500);
   try{
    const response=await fetch('https://api.github.com/repos/TimeBreaker/'+encodeURIComponent(repository),{signal:controller.signal,credentials:'omit'});
    if(!response.ok)return;
    const info=await response.json();const value={stars:info.stargazers_count,forks:info.forks_count,time:Date.now()};
    if(!valid(value))return;
    render(value);try{localStorage.setItem(key,JSON.stringify(value));}catch(_){}
   }catch(_){}finally{clearTimeout(timeout);}
  }
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();refresh();}},{rootMargin:'150px'});observer.observe(card);}
  else window.addEventListener('load',refresh,{once:true});
 });
})();
