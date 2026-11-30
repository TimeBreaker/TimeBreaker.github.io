/* Native navigation for the single-page homepage. */
(function () {
  'use strict';
  const nav=document.getElementById('site-nav');
  if(nav){
    const button=nav.querySelector('button');
    const visible=nav.querySelector('.visible-links');
    const hidden=nav.querySelector('.hidden-links');
    const items=Array.from(visible.children).concat(Array.from(hidden.children));
    button.setAttribute('aria-label',document.documentElement.lang.startsWith('zh')?'更多导航':'More navigation');
    hidden.id='homepage-overflow-navigation';
    button.setAttribute('aria-controls',hidden.id);
    function close(){hidden.classList.add('hidden');button.classList.remove('close');button.setAttribute('aria-expanded','false');}
    function layout(){
      items.forEach(item=>visible.appendChild(item));
      close();button.classList.add('hidden');
      if(visible.getBoundingClientRect().width>nav.clientWidth){
        button.classList.remove('hidden');
        const available=nav.clientWidth-button.offsetWidth-20;
        while(visible.children.length && visible.getBoundingClientRect().width>available){hidden.prepend(visible.lastElementChild);}
      }
      button.setAttribute('count',String(hidden.children.length));
    }
    button.addEventListener('click',()=>{
      const opening=hidden.classList.contains('hidden');
      hidden.classList.toggle('hidden',!opening);button.classList.toggle('close',opening);button.setAttribute('aria-expanded',String(opening));
    });
    hidden.addEventListener('click',e=>{if(e.target.closest('a'))close();});
    document.addEventListener('click',e=>{if(!nav.contains(e.target))close();});
    nav.addEventListener('keydown',e=>{if(e.key==='Escape'){close();button.focus();}});
    let pending=false;
    window.addEventListener('resize',()=>{if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;layout();});}},{passive:true});
    if(document.fonts)document.fonts.ready.then(layout);
    layout();
  }
  const button=document.querySelector('.author__urls-wrapper button');
  const menu=document.querySelector('.author__urls');
  if(button&&menu){
    const query=window.matchMedia('(min-width: 1200px)');
    function reset(){menu.style.display=query.matches?'block':'none';button.classList.remove('open');button.setAttribute('aria-expanded',String(query.matches));}
    button.addEventListener('click',()=>{const open=getComputedStyle(menu).display==='none';menu.style.display=open?'block':'none';button.classList.toggle('open',open);button.setAttribute('aria-expanded',String(open));});
    query.addEventListener('change',reset);reset();
  }
})();
