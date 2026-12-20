const symbols = [
  { icon: "★", name: "A · Star" },
  { icon: "☘", name: "B · Clover" },
  { icon: "♥", name: "C · Heart" }
];

const rack = document.querySelector("#rack");
const connect = document.querySelector("#connect");
const connection = document.querySelector("#connection");
const instructions = document.querySelector("#instructions");
const message = document.querySelector("#message");
const sticker = document.querySelector("#sticker");
const stickerSymbol = document.querySelector("#sticker-symbol");
const reset = document.querySelector("#reset");

let phase = "park";
let yourSlot = null;
let hardwareSlots = null;
let serialSession = null;

const slotButtons = symbols.map(({ icon, name }, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "slot";
  button.innerHTML = `<span class="icon" aria-hidden="true">${icon}</span>
    <strong>${name}</strong><span class="umbrella" aria-hidden="true"></span><small></small>`;
  button.addEventListener("click", () => chooseSlot(index));
  rack.append(button);
  return button;
});

function chooseSlot(index) {
  if (serialSession || phase === "done") return;
  if (phase === "park") {
    yourSlot = index;
    phase = "find";
    message.textContent = "Two more umbrellas arrived while you were inside.";
  } else if (index === yourSlot) {
    phase = "done";
    message.textContent = "You found your umbrella!";
  } else {
    message.textContent = "Try the slot that matches your handle sticker.";
  }
  renderRack();
}

function restartPractice() {
  phase = "park";
  yourSlot = null;
  message.textContent = "";
  renderRack();
}

function renderRack() {
  const live = Boolean(serialSession);
  const { icon, name } = symbols[yourSlot] || {};
  sticker.hidden = live || phase !== "find";
  stickerSymbol.textContent = name ? `${icon} ${name}` : "";
  reset.hidden = live;

  if (live) {
    instructions.textContent = "Place an umbrella in a slot or lift it out to update the lights.";
  } else if (phase === "park") {
    instructions.textContent = "Pick an empty slot to store your umbrella.";
  } else if (phase === "find") {
    instructions.textContent = "Match your sticker to a slot and take your umbrella.";
  } else {
    instructions.textContent = "Your slot is empty again.";
  }

  const used = live ? hardwareSlots?.filter(Boolean).length :
    ({ park: 0, find: 3, done: 2 })[phase];
  document.querySelector("#count").textContent = used == null ? "Waiting for data" :
    used === 3 ? "Rack full" : (3 - used) + " of 3 spots available";

  slotButtons.forEach((button, index) => {
    const occupied = live
      ? hardwareSlots?.[index]
      : phase === "find" || (phase === "done" && index !== yourSlot);
    const label = occupied == null ? "Waiting for rack…" : occupied ? "Umbrella parked" : "Empty";
    button.dataset.occupied = String(Boolean(occupied));
    button.disabled = live || phase === "done";
    button.querySelector(".umbrella").textContent = occupied ? "☂︎" : "";
    button.querySelector("small").textContent = label;
    button.setAttribute("aria-label", `${symbols[index].name}, ${label}`);
  });
}

function applySerialLine(line) {
  const match = /^RACK:([01]{3})$/.exec(line.trim());
  if (!match) return;
  clearTimeout(serialSession.timeout);
  serialSession.timeout = setTimeout(() => {
    hardwareSlots = null;
    connection.textContent = "Signal paused · Check USB or the 9600 baud sketch.";
    renderRack();
  }, 2500);
  const nextSlots = [...match[1]].map((bit) => bit === "1");
  if (!hardwareSlots || nextSlots.some((value, index) => value !== hardwareSlots[index])) {
    hardwareSlots = nextSlots;
    connection.textContent = "Arduino connected · Live rack";
    renderRack();
  }
}

async function readRack(session) {
  const decoder = new TextDecoder();
  let pending = "";
  while (!session.stopping) {
    const { value, done } = await session.reader.read();
    if (done || session.stopping) break;
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop();
    for (const line of lines) applySerialLine(line);
    if (pending.length > 100) pending = "";
  }
}

async function connectRack() {
  if (!("serial" in navigator)) {
    connection.textContent = "For Arduino, open this site in desktop Chrome or Edge on localhost or HTTPS. Practice mode still works.";
    return;
  }

  connect.disabled = true;
  let port;
  let opened = false;
  let session;
  let status = "Arduino disconnected · Practice mode";
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 9600 });
    opened = true;
    session = { reader: port.readable.getReader(), stopping: false, finished: null };
    serialSession = session;
    hardwareSlots = null;
    message.textContent = "";
    renderRack();
    connection.textContent = "USB open · Waiting for the rack…";
    connect.textContent = "Disconnect Arduino";
    connect.disabled = false;
    session.finished = readRack(session);
    await session.finished;
  } catch (error) {
    if (!session?.stopping) {
      status = error.name === "NotFoundError"
        ? "No port selected · Practice mode"
        : "Serial unavailable · Close Arduino Serial Monitor and try again.";
    }
  } finally {
    if (session) {
      clearTimeout(session.timeout);
      session.reader.releaseLock();
    }
    if (opened) {
      try {
        await port.close();
      } catch (error) {
        status = "Arduino port closed or removed · Practice mode";
      }
    }
    serialSession = null;
    hardwareSlots = null;
    connect.textContent = "Connect Arduino";
    connect.disabled = false;
    connection.textContent = status;
    restartPractice();
  }
}

connect.addEventListener("click", async () => {
  if (!serialSession) {
    await connectRack();
    return;
  }
  connect.disabled = true;
  serialSession.stopping = true;
  try {
    await serialSession.reader.cancel();
  } catch (error) {
    // A removed device may already have ended the read loop.
  }
});
reset.addEventListener("click", restartPractice);
renderRack();

// p5.js draws the rain behind the product title. All controls are HTML.
if (typeof p5 !== "undefined") {
  const rain = document.querySelector("#rain");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  new p5((p) => {
    let drops;
    p.setup = () => {
      p.createCanvas(rain.clientWidth, rain.clientHeight);
      p.pixelDensity(1);
      p.frameRate(30);
      drops = Array.from({ length: 58 }, () => ({
        x: p.random(), y: p.random(), length: p.random(9, 30), speed: p.random(2, 7)
      }));
      new ResizeObserver(() => {
        p.resizeCanvas(rain.clientWidth, rain.clientHeight);
      }).observe(rain);
    };
    p.draw = () => {
      p.clear();
      if (p.width > 670) {
        p.push();
        p.translate(p.width * 0.775, p.height * 0.51);
        p.scale(p.width / 1060);
        drawUmbrella(p);
        p.pop();
      }
      p.stroke(175, 215, 245, 56);
      for (const drop of drops) {
        const x = drop.x * p.width;
        const y = drop.y * p.height;
        p.line(x, y, x - 4, y + drop.length);
        if (!reducedMotion.matches) drop.y = (drop.y + drop.speed / p.height) % 1;
      }
    };
  }, rain);
}

// Original umbrella illustration with a pair of matching handle labels.
function drawUmbrella(p) {
  p.rotate(-0.19);
  p.stroke("#e7f4ff");
  p.strokeWeight(11);
  p.noFill();
  p.line(0, -156, 0, 115);
  p.arc(-27, 115, 54, 54, 0, p.PI);
  p.noStroke();
  const colors = ["#4993fc", "#a0d5ff", "#4288f6", "#a0d5ff"];
  for (let i = 0; i < 4; i++) {
    const x = -180 + i * 90;
    p.fill(colors[i]);
    p.beginShape();
    p.vertex(0, -145);
    p.bezierVertex(x * 0.6, -145, x, -93, x, 0);
    p.bezierVertex(x + 25, -23, x + 65, -23, x + 90, 0);
    p.bezierVertex(x + 90, -93, (x + 90) * 0.6, -145, 0, -145);
    p.endShape(p.CLOSE);
  }
  p.fill("#d6fb78");
  p.rect(-7, 45, 79, 40, 6);
  p.fill("#102339");
  p.textSize(23);
  p.textAlign(p.CENTER, p.CENTER);
  p.text("A ★", 33, 65);
}
