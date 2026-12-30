// Draw the Town seal only after the outcome is final. A reset or a later
// bank rescue must start with the regular decision window again.
const showTownSeal = (() => {
  const icon = {
    play:'<path fill="currentColor" stroke="none" d="M6 3.8q0-1.6 1.6-.7l13 8q1.4.9 0 1.8l-13 8Q6 21.8 6 20z"/>',
    restart:'<path d="M4.6 10A8.1 8.1 0 1 1 6 18M4 4v6h6"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  };
  const svgIcon = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+icon[name]+'</svg>';
  const spark = '<svg viewBox="0 0 20 24" aria-hidden="true"><path fill="currentColor" d="M10 0Q11 10 20 12Q11 14 10 24Q9 14 0 12Q9 10 10 0Z"/></svg>';
  function trim() {
    return '<div class="trim" aria-hidden="true"><i></i>'+spark+'<i></i></div>';
  }
  function randomFrom(seed) {
    return ()=>((seed = (1664525*seed+1013904223)>>>0)/4294967296);
  }
  function flecks(n) {
    const rand=randomFrom(74);
    return '<div class="flakes" aria-hidden="true">'+Array.from({length:n},(_,i)=>
      '<i style="left:'+(rand()*100)+'%;--size:'+(0.24+rand()*.45)+'em;--drift:'+(rand()*23-11)+'em;--t:'+(5+rand()*6)+'s;--wait:-'+rand()*11+'s;--r:'+(360+rand()*640)+'deg"></i>').join('')+'</div>';
  }
  // Two chased leaves per stem, set tangent to the circular edge of the seal.
  function crest(win, portrait) {
    const src = typeof portrait === 'string' ? portrait : (portrait && portrait.src) || '';
    const fit = portrait && typeof portrait === 'object' ? (portrait.fit || (portrait.tall ? 'tall' : 'wide')) : 'wide';
    const leaves=Array.from({length:10},(_,i)=>{
      const a=18+i*9.4;
      return `<g transform="rotate(${a} 140 94) translate(140 172)"><path d="M0 0Q3 13 19 13Q14 2 0 0 M3 .5Q6-10 18-11Q16-2 3 .5" fill="url(#seal-${win}-gilt)"/><path d="M1 0L15 10 M4 0L14-8" stroke="#674416" stroke-width=".8" fill="none"/></g>`;
    }).join('');
    const branch='<path d="M139 176C88 172 49 136 65 67" stroke="#b4812f" stroke-width="2.2" fill="none"/>'+leaves;
    const imgRect = fit === 'tall'
      ? 'x="92" y="43" width="96" height="108"'
      : fit === 'close'
        ? 'x="77" y="10.5" width="126" height="141.75"'
        : 'x="84" y="24.5" width="112" height="126"';
    const portraitLayer = src
      ? `<g clip-path="url(#seal-${win}-clip)"><image class="seal-portrait" href="${src}" ${imgRect} preserveAspectRatio="xMidYMax meet"/></g>`
      : '';
    return `<div class="crest" aria-hidden="true">
     <svg viewBox="0 0 280 210">
      <defs>
        <linearGradient id="seal-${win}-gilt" x2="0.32" y2="1"><stop stop-color="#fff5c3"/><stop offset=".45" stop-color="#f6cc67"/><stop offset="1" stop-color="#a66720"/></linearGradient>
        <linearGradient id="seal-${win}-edge" x2=".32" y2="1"><stop stop-color="#fff7c0"/><stop offset=".27" stop-color="#e6b75a"/><stop offset=".46" stop-color="#965c17"/><stop offset=".62" stop-color="#f7d677"/><stop offset="1" stop-color="#7f4914"/></linearGradient>
        <radialGradient id="seal-${win}-inside" cx=".5" cy=".35"><stop stop-color="#fff5c4"/><stop offset=".71" stop-color="#f1d899"/><stop offset="1" stop-color="#bf9046"/></radialGradient>
        <clipPath id="seal-${win}-clip"><circle cx="140" cy="94" r="55.5"/></clipPath>
      </defs>
      <path d="M105 117 L56 188 L91 179 L95 204 L142 135 L184 204 L189 179 L224 188 L175 117Z" fill="var(--ribbon)" stroke="#ce9d48" stroke-width="2"/>
      <path d="M65 184L104 129 M94 196L132 134 M214 184L176 129 M186 196L148 134" stroke="#e1b454" stroke-width="2"/>
      <g>${branch}</g><g transform="translate(280 0) scale(-1 1)">${branch}</g>
      <circle cx="140" cy="94" r="73" fill="url(#seal-${win}-edge)" stroke="#543109" stroke-width="1.5"/>
      <circle cx="140" cy="94" r="69" fill="var(--velvet)" stroke="#ffe7a2" stroke-width="1.7"/>
      <circle cx="140" cy="94" r="64" fill="none" stroke="#fdd077" stroke-linecap="round" stroke-width="2.8" stroke-dasharray=".1 5.48"/>
      <circle cx="140" cy="94" r="59" fill="url(#seal-${win}-inside)" stroke="url(#seal-${win}-edge)" stroke-width="4"/>
      ${portraitLayer}
      <circle cx="140" cy="94" r="56" fill="none" stroke="#83541f" stroke-width="1.4"/>
     </svg>
     ${src ? '' : `<img alt="" src="${win?GOOD_URL[0]:GUIDE_IMAGES.bank}">`}
    </div>`;
  }
  return function({win=false, day, reason, figures=[], details='', portrait=null}) {
    const section = win ? 'goal' : 'fail';
    const panel = $(section+'Ov');
    const words = key => winHTML(section,key,{day,days:GOAL.days,goal:GOAL.avg});
    const primary = win ? 'goalKeep' : 'failNew';
    const menu = win ? 'goalMenu' : 'failMain';
    const heading = section+'Title';
    const stats = figures.map(([label,amount,unit]) =>
      `<div><dt>${label}</dt><dd>${amount} <span>${unit}</span></dd></div>`).join('');
    panel.classList.remove('three');
    panel.classList.add('ending');
    panel.classList.toggle('victory',win);
    panel.innerHTML = `${win ? flecks(38) : ''}
      <div class="seal-wrap">
        <div class="ovcard" role="dialog" aria-labelledby="${heading}">
          <div class="seal-head">
            <div class="rays"></div>${crest(win, portrait)}
            <div class="stamp"><i></i><span id="${section}Sub">${kc(winHTML('goal','sub',{day}))}</span><i></i></div>
            <h2 id="${heading}">${kc(words(win?'title':'titleGameOver'))}</h2>
          </div>
          <div class="seal-copy">
            <div class="reason" id="${win?'goalText':'failChoice'}">${kc(reason)}</div>
            ${trim()}
            ${stats ? `<dl id="${section}Tiles" class="figures">${kc(stats)}</dl>` : ''}
            ${details ? `<details><summary>${words('gameOverHeading')}</summary><section id="failWhat">${details}</section></details>` : ''}
            <div class="actions" id="${section}Btns">
              <button class="primary" id="${primary}">${svgIcon(win?'play':'restart')}<span>${kc(words(win?'keepBtn':'newGameBtn'))}</span></button>
              <button class="secondary" id="${menu}">${svgIcon('menu')}<span>${kc(words(win?'menuBtn':'mainMenuBtn'))}</span></button>
            </div>
          </div>
        </div>
      </div>`;
    function close(){
      panel.hidden=true;
      if(!win)bankEnd=null;
      if(typeof Sound!=='undefined'&&Sound.stopCue)Sound.stopCue(win?'seal_win':'seal_gameover',0.2);
    }
    $(primary).onclick=()=>{ close(); if(!win)restartGame(); };
    $(menu).onclick=()=>{ close(); toMainMenu(); };
    panel.hidden=false;
    panel.scrollTop=0;
    if(typeof Sound!=='undefined'&&Sound.cue)Sound.cue(win?'seal_win':'seal_gameover');
    $(primary).focus({preventScroll:true});
  };
})();

function prepareBankDecision(){
  const panel=$('failOv');
  if(panel.querySelector('.failgrid'))return;
  panel.classList.remove('ending');
  panel.replaceChildren($('bankDecision').content.cloneNode(true));
  panel.scrollTop=0;
}
