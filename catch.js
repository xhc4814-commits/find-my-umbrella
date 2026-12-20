// Rain Catch is independent of the rack and Rain Rush.
(() => {
  const el = id => document.getElementById(id);
  const sky = el('sky'), start = el('startCatch');
  if (!window.p5) { start.disabled = true; el('result').textContent = 'Reload to load p5.js'; return; }
  let best = 0;
  try { best = Number(localStorage.getItem('rainPairCatch')) || 0; } catch {}
  el('record').textContent = 'Best ' + best;
  new p5(p => {
    let mode = 'ready', x = .5, score, left, next, drops, pops;
    const keys = new Set();
    function move(e) {
      if (e.pointerType === 'touch' && mode !== 'playing') return;
      const box = sky.getBoundingClientRect();
      x = (e.clientX - box.left) / box.width;
      if (mode !== 'playing') p.redraw();
    }
    function toggle() {
      if (mode === 'playing') {
        mode = 'paused';
        start.textContent = 'Resume';
        sky.classList.remove('running');
        p.noLoop();
        return;
      }
      if (mode !== 'paused') {
        score = 0; left = 30; next = 0; drops = []; pops = [];
        el('points').textContent = '0 pts';
        el('result').textContent = 'Blue +1 · Gold +5';
      }
      mode = 'playing';
      start.textContent = 'Pause';
      sky.classList.add('running');
      sky.focus({preventScroll:true});
      p.loop();
    }
    p.setup = () => {
      p.pixelDensity(1);
      p.createCanvas(sky.clientWidth, sky.clientHeight);
      p.noLoop();
      new ResizeObserver(() => p.resizeCanvas(sky.clientWidth,sky.clientHeight)).observe(sky);
      sky.onpointerdown = e => { sky.setPointerCapture(e.pointerId); move(e); };
      sky.onpointermove = move;
      sky.onkeydown = e => {
        if (['ArrowLeft','ArrowRight'].includes(e.key)) { keys.add(e.key); e.preventDefault(); }
      };
      sky.onkeyup = e => keys.delete(e.key);
      sky.onblur = () => keys.clear();
      start.onclick = toggle;
      window.addEventListener('blur', () => { if (mode === 'playing') toggle(); });
    };
    function rain(a,b,gold) {
      p.push(); p.translate(a,b);
      p.fill(gold ? '#ffda54' : '#72e5ff');
      p.drawingContext.shadowColor = gold ? '#ffc933' : '#22c6ff';
      p.drawingContext.shadowBlur = 13;
      p.triangle(0,-13,-7,0,7,0); p.circle(0,1,14);
      p.fill(255,225); p.circle(-2,0,4); p.pop();
    }
    p.draw = () => {
      const w=p.width,h=p.height,r=Math.min(78,w*.115),y=h-1.17*r;
      const dt=mode==='playing'?Math.min(.08,p.deltaTime/1000):0;
      x=p.constrain(x+dt*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))),r/w,1-r/w);
      p.clear(); p.noStroke();
      p.fill('#fff6cd');p.circle(w*.83,56,49);
      for(let i=0;i<62;i++){p.fill(255,145);p.circle(i*113%w,i*71%(h*.64),i%3+1);}
      for(let i=0;i<w/42;i++){
        const top=h-30-(i*37%72);
        p.fill('#1b315a');p.rect(i*42,top,40,h-top);
        p.fill('#ffdf9e');
        for(let j=0;j<6;j++)if((i+j)%3)p.rect(i*42+7+j%3*10,top+9+Math.floor(j/3)*13,4,6);
      }
      if(mode==='ready'){
        for(let i=0;i<9;i++) rain((i+.5)*w/9,h*(.15+.08*(i*3%6)),i===4);
      } else {
        left=Math.max(0,left-dt); next-=dt;
        el('seconds').textContent=Math.ceil(left)+'s';
        if(next<=0 && dt){
          drops.push({x:p.random(.035,.965),y:-.05,v:p.random(.38,.56)+(30-left)*.007,g:p.random()<.14});
          next=.19+left*.007;
        }
        drops=drops.filter(d=>{
          const prev=d.y*h;
          d.y+=dt*d.v;
          const dist=Math.abs(d.x-x)*w/r;
          const surface=y-r*.55*Math.sqrt(Math.max(0,1-dist*dist))-7;
          if(dt && dist<=1 && prev<=surface && d.y*h>=surface){
            const n=d.g?5:1;
            score+=n;
            el('points').textContent=score+' pts';
            pops.push({x:d.x,y:d.y,t:.48,n});
            return false;
          }
          rain(d.x*w,d.y*h,d.g);
          return d.y<1.06;
        });
        pops=pops.filter(a=>{
          a.t-=dt;p.fill(a.n===5?'#ffe46c':'#fff');p.textSize(21);
          p.text('+'+a.n,a.x*w-10,a.y*h-12-(.48-a.t)*85);return a.t>0;
        });
        if(!left && mode==='playing'){
          mode='done'; best=Math.max(best,score);
          try{localStorage.setItem('rainPairCatch',String(best));}catch{}
          el('record').textContent='Best '+best;
          el('result').textContent='Time’s up! '+score+' pts';
          start.textContent='Play again';sky.classList.remove('running');p.noLoop();
        }
      }
      p.push();p.translate(x*w,y);p.scale(r/100);
      p.stroke('#fff8dd');p.strokeWeight(8);p.noFill();p.line(0,-58,0,77);p.arc(-15,77,30,30,0,p.PI);
      p.noStroke();p.fill('#d6fb78');p.arc(0,0,200,110,p.PI,p.TWO_PI,p.CHORD);
      p.fill('#81cf61');p.arc(0,0,98,110,p.PI,p.TWO_PI,p.CHORD);
      p.pop();
    };
  },sky);
})();
