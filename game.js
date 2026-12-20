// Rain Rush — the game stays independent of the USB rack.
(() => {
  const get = id => document.getElementById(id);
  let phase, level, lives, score, order, cursor, parked, hinted;
  let best = 0;
  try { best = Number(localStorage.getItem("rainBest")) || 0; } catch {}
  let audio;
  let sound = false;
  function tone(hz) {
    if (!sound || !audio) return;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.frequency.value = hz;
    volume.gain.setValueAtTime(0.085, audio.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.19);
    oscillator.connect(volume).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.2);
  }
  get("sound").onclick = () => {
    if (!window.AudioContext) return;
    audio ??= new AudioContext();
    audio.resume();
    sound = !sound;
    get("sound").textContent = sound ? "Sound on" : "Sound off";
    get("sound").setAttribute("aria-pressed", sound);
    tone(620);
  };
  const keys = symbols.map(({icon, name}, index) => {
    const button = document.createElement("button");
    button.className = "pick";
    button.innerHTML = '<i aria-hidden="true"><span>'+icon+'</span></i><b>'+name[0]+' '+icon+'</b>';
    button.setAttribute("aria-label", name);
    button.onclick = () => pick(index);
    get("choices").append(button);
    return button;
  });

  function render(text) {
    get("prompt").textContent = text;
    get("best").textContent = "Best score · " + best;
    get("round").textContent = "Round " + level + " / 3";
    get("life").textContent = lives + (lives === 1 ? " life" : " lives");
    get("score").textContent = score + " pts";
    const actions = {study:"Hide tickets & play", recall:"Hint −25", next:"Next round", end:"Play again"};
    get("play").hidden = !actions[phase];
    get("play").textContent = actions[phase] || "";
    get("play").disabled = phase === "recall" && hinted;
    get("again").hidden = phase === "end";
    get("tickets").replaceChildren();
    order.forEach((index, position) => {
      const card = document.createElement("span");
      const revealed = phase !== "recall" || position < cursor || (hinted && position === cursor);
      card.className = "ticket" + (position < cursor ? " solved" : "");
      card.textContent = revealed ? symbols[index].name[0] + symbols[index].icon : "?";
      card.setAttribute("aria-label", revealed ? symbols[index].name : "Hidden ticket");
      get("tickets").append(card);
    });
    keys.forEach((button, i) => {
      button.classList.toggle("filled", phase !== "park" && order.slice(cursor).includes(i));
      button.disabled = phase !== "park" && phase !== "recall";
    });
  }

  function resetGame() {
    phase = "park";
    level = 1;
    lives = 3;
    score = cursor = 0;
    order = [];
    render("Choose a slot to park your umbrella.");
  }
  function newRound() {
    order = [0, 1, 2];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Later rounds include returning customers who reuse a slot.
    while (order.length < level + 2) {
      order.push((order.at(-1) + 1 + Math.floor(Math.random() * 2)) % 3);
    }
    cursor = 0;
    hinted = false;
    phase = "study";
    render(level === 1 ? "You parked in " + symbols[parked].name + ". Two more guests arrived. Memorize the order above." :
      "Memorize the new order. A new guest can reuse a slot.");
  }
  function pick(index) {
    if (phase === "park") {
      parked = index;
      newRound();
      tone(500);
      return;
    }
    if (phase !== "recall") return;
    if (index !== order[cursor]) {
      lives--;
      tone(140);
      if (!lives) {
        phase = "end";
        render("Out of lives. Review the order above and try again.");
      } else render("Wrong umbrella. Try this ticket again.");
      return;
    }
    score += hinted ? 75 : 100;
    hinted = false;
    cursor++;
    tone([440, 554, 659][index]);
    if (score > best) {
      best = score;
      try { localStorage.setItem("rainBest", String(best)); } catch {}
    }
    if (cursor === order.length) {
      phase = level === 3 ? "end" : "next";
      render(phase === "end" ? "All 12 tickets matched! Final score: " + score + " / 1200." : "Everyone has the right umbrella. Ready for more?");
    } else render("Correct! Find ticket " + (cursor + 1) + ".");
  }
  get("again").onclick = resetGame;
  get("play").onclick = () => {
    if (phase === "study") {
      phase = "recall";
      render("Return the umbrellas in order. Start with the first ticket.");
    } else if (phase === "recall") {
      hinted = true;
      render("Next: " + symbols[order[cursor]].name + ". This match earns 75 points.");
    } else if (phase === "next") {
      level++;
      newRound();
    } else resetGame();
  };
  document.addEventListener("keydown", event => {
    const bounds = get("choices").getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[123]$/.test(event.key)) pick(Number(event.key)-1);
  });
  resetGame();

  const city = get("city");
  if (!window.p5) return;
  new p5(p => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    p.setup = () => {
      p.createCanvas(city.clientWidth, city.clientHeight);
      p.pixelDensity(1);
      p.frameRate(24);
      new ResizeObserver(() => p.resizeCanvas(city.clientWidth, city.clientHeight)).observe(city);
    };
    p.draw = () => {
      const t = still.matches ? 0 : p.frameCount;
      p.background("#21395a");
      p.noStroke();
      p.fill("#ffdfaa");
      p.circle(p.width * .83, 48, 56);
      for (let i=0; i<p.width/48; i++) {
        const y=45+Math.abs(Math.sin(i*8))*95;
        p.fill(i%2 ? "#162a48" : "#10223e");
        p.rect(i*48,y,48,205-y);
        for (let n=0; n<15; n++) {
          if ((n*7+i*3)%5<2) continue;
          p.fill((n+i)%3 ? "#40607b" : "#e8ae68");
          p.rect(i*48+7+n%3*13, y+10+Math.floor(n/3)*15,6,8);
        }
      }
      p.fill("#0d1d35");
      p.rect(0,195,p.width,62);
      p.stroke(153,203,246,115);
      for(let i=0;i<84;i++){
        const y=(i*71+t*(4+i%4))%225;
        const x=(i*137-y*.22+p.width)%p.width;
        p.line(x,y,x-3,y+12);
      }
      p.noFill();
      for(let i=0;i<12;i++) p.ellipse(i*p.width/12,225+i%3*9,5+(t+i*6)%29,3);
    };
  },city);
})();
