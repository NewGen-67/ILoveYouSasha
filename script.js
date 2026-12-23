/* ============================================================
   ПРИВЕТ ❤  —  фотоальбом
   ------------------------------------------------------------
   Чтобы поменять фото — просто замени файлы в папке photos
   (1.jpg, 2.jpg, ... тем же именем, можно любые размеры).

   Чтобы добавить/убрать фото, отредактируй список PHOTOS ниже.
   Чтобы поменять подписи — меняй поле text.
   ============================================================ */

const PHOTOS = [
  { src: "photos/1.jpg", text: "Ты — причина моего счастья 💌" },
  { src: "photos/2.jpg", text: "С тобой каждый день как праздник 🎉" },
  { src: "photos/3.jpg", text: "Твоя улыбка — моё любимое место на земле" },
  { src: "photos/4.jpg", text: "Можно я буду смотреть на тебя чуть дольше всех?" },
  { src: "photos/5.jpg", text: "Ты делаешь этот мир мягче и теплее 🌸" },
  { src: "photos/6.jpg", text: "Каждый кадр с тобой — мой самый любимый" },
  { src: "photos/7.jpg", text: "Спасибо, что ты есть. Правда 💌" },
  { src: "photos/8.jpg", text: "И это ещё не всё, что я хочу тебе сказать…" },
  { special: true },
];

const COMPLIMENTS = [
  "У тебя самая красивая улыбка на свете 💕",
  "Ты милее, чем все сердечки на этом сайте ❤",
  "Рядом с тобой время идёт как-то по-волшебному ✨",
  "Ты — моё любимое «утречко» ☀️",
  "Глаза у тебя как звёзды, честно 🌟",
  "Ты умеешь делать уют из ничего 🧸",
  "С тобой мне хочется улыбаться без причины 😊",
  "Ты — лучшая часть моего дня 🌷",
];

const TILTS = [-2.2, 1.8, -1.4, 2.4, -1.8, 1.2, -2.6, 1.6, -1.2];

const img = document.getElementById("photo");
const photoFrame = document.getElementById("photoFrame");
const finalSlide = document.getElementById("finalSlide");
const caption = document.getElementById("caption");
const polaroid = document.getElementById("polaroid");
const counter = document.getElementById("counter");
const dotsBox = document.getElementById("dots");
const toast = document.getElementById("toast");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const loveBtn = document.getElementById("loveBtn");

let index = 0;
let animating = false;
let pendingNavigation = null;

const pad = (n) => String(n).padStart(2, "0");
const tiltFor = (i) => TILTS[i % TILTS.length];

/* ---------- предзагрузка ---------- */
PHOTOS.forEach((p) => {
  if (!p.special) {
    const im = new Image();
    im.src = p.src;
  }
});

/* ---------- точки ---------- */
PHOTOS.forEach((_, i) => {
  const b = document.createElement("button");
  b.className = "dot";
  b.type = "button";
  b.setAttribute("role", "tab");
  b.setAttribute("aria-label", "Фото " + (i + 1));
  b.addEventListener("click", () => {
    const dir = i > index ? 1 : -1;
    if (i !== index) go(i, dir);
  });
  dotsBox.appendChild(b);
});

function render(animateDir) {
  const p = PHOTOS[index];
  const isFinal = Boolean(p.special);
  photoFrame.hidden = isFinal;
  finalSlide.hidden = !isFinal;
  caption.hidden = isFinal;
  polaroid.classList.toggle("is-final", isFinal);

  if (!isFinal) {
    img.src = p.src;
    img.alt = "Фото " + (index + 1);
    caption.textContent = p.text;
  }
  counter.textContent = pad(index + 1) + " / " + pad(PHOTOS.length);

  polaroid.style.setProperty("--tilt", tiltFor(index) + "deg");
  polaroid.style.setProperty("--dir", animateDir || 1);

  [...dotsBox.children].forEach((d, i) => d.classList.toggle("active", i === index));
  requestAnimationFrame(fitCaption);
}

function fitCaption() {
  if (caption.hidden) return;

  caption.style.fontSize = "";
  let size = parseFloat(window.getComputedStyle(caption).fontSize);
  caption.style.fontSize = size + "px";

  while (caption.scrollWidth > caption.clientWidth && size > 12) {
    size -= 0.5;
    caption.style.fontSize = size + "px";
  }
}

function go(newIndex, dir) {
  if (animating) {
    pendingNavigation = { newIndex, dir };
    return;
  }
  newIndex = (newIndex + PHOTOS.length) % PHOTOS.length;
  if (newIndex === index) return;

  animating = true;
  const dirSafe = (dir === -1 || dir === 1) ? dir : 1;
  polaroid.style.setProperty("--dir", dirSafe);

  polaroid.classList.remove("swap-in");
  polaroid.classList.add("swap-out");

  setTimeout(() => {
    index = newIndex;
    render(dirSafe);
    polaroid.classList.remove("swap-out");
    // перезапуск анимации появления
    void polaroid.offsetWidth;
    polaroid.classList.add("swap-in");
    setTimeout(() => {
      polaroid.classList.remove("swap-in");
      animating = false;
      if (pendingNavigation) {
        const pending = pendingNavigation;
        pendingNavigation = null;
        go(pending.newIndex, pending.dir);
      }
    }, 430);
  }, 220);
}

const next = () => go(index + 1, 1);
const prev = () => go(index - 1, -1);

nextBtn.addEventListener("click", next);
prevBtn.addEventListener("click", prev);

/* ---------- клавиатура ---------- */
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") next();
  if (e.key === "ArrowLeft") prev();
});

window.addEventListener("resize", fitCaption);

/* ---------- свайпы ---------- */
let touchX = null, touchY = null;
window.addEventListener("touchstart", (e) => {
  touchX = e.touches[0].clientX;
  touchY = e.touches[0].clientY;
}, { passive: true });

window.addEventListener("touchend", (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  const dy = e.changedTouches[0].clientY - touchY;
  if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy)) {
    dx < 0 ? next() : prev();
  }
  touchX = touchY = null;
}, { passive: true });

/* ---------- комплименты ---------- */
let lastPhrase = -1;
let toastTimer = null;
function showCompliment() {
  let i;
  do { i = Math.floor(Math.random() * COMPLIMENTS.length); } while (COMPLIMENTS.length > 1 && i === lastPhrase);
  lastPhrase = i;
  toast.textContent = COMPLIMENTS[i];
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3600);
  burst(window.innerWidth / 2, window.innerHeight * 0.62, 18);
}
loveBtn.addEventListener("click", showCompliment);

/* ============================================================
   Сердечки на фоне + взрывы по клику
   ============================================================ */
const canvas = document.getElementById("hearts-canvas");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2);

const COLORS = [
  "255, 107, 157", "255, 158, 192", "255, 190, 214",
  "255, 128, 128", "255, 176, 176", "255, 220, 235",
];

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * DPR);
  canvas.height = Math.floor(H * DPR);
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const rand = (a, b) => a + Math.random() * (b - a);

function drawHeart(x, y, size, rot, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(size, size);
  ctx.beginPath();
  // сердечко через кривые Безье в единичных координатах
  ctx.moveTo(0, 0.35);
  ctx.bezierCurveTo(0, 0.1, -0.5, 0.0, -0.5, -0.3);
  ctx.bezierCurveTo(-0.5, -0.65, -0.05, -0.72, 0.0, -0.4);
  ctx.bezierCurveTo(0.05, -0.72, 0.5, -0.65, 0.5, -0.3);
  ctx.bezierCurveTo(0.5, 0.0, 0, 0.1, 0, 0.35);
  ctx.closePath();
  ctx.fillStyle = "rgba(" + color + "," + alpha + ")";
  ctx.fill();
  ctx.restore();
}

/* фоновые сердечки */
const ambient = [];
function makeAmbient(atBottom) {
  return {
    x: rand(0, W),
    y: atBottom ? H + rand(0, 60) : rand(0, H),
    size: rand(7, 22),
    vy: rand(0.25, 0.85),
    sway: rand(0.5, 1.8),
    phase: rand(0, Math.PI * 2),
    rot: rand(-0.35, 0.35),
    vr: rand(-0.012, 0.012),
    color: COLORS[Math.floor(rand(0, COLORS.length))],
    alpha: rand(0.18, 0.5),
  };
}
function seedAmbient() {
  const count = Math.round(Math.min(46, Math.max(18, W / 26)));
  ambient.length = 0;
  for (let i = 0; i < count; i++) ambient.push(makeAmbient(false));
}
seedAmbient();
window.addEventListener("resize", () => { seedAmbient(); });

/* частицы кликов */
const bursts = [];

function burst(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(1.6, 5.4);
    bursts.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - rand(0.6, 2.2),
      size: rand(6, 15),
      rot: rand(-0.5, 0.5),
      vr: rand(-0.09, 0.09),
      life: 1,
      decay: rand(0.012, 0.022),
      color: COLORS[Math.floor(rand(0, COLORS.length))],
    });
  }
}

/* клик по фону — сердечки */
window.addEventListener("pointerdown", (e) => {
  if (e.target.closest && e.target.closest("button, .polaroid")) return;
  burst(e.clientX, e.clientY, 7);
});

let t = 0;
function loop() {
  t += 0.016;
  ctx.clearRect(0, 0, W, H);

  // фон
  for (let i = 0; i < ambient.length; i++) {
    const h = ambient[i];
    h.y -= h.vy;
    h.x += Math.sin(t * h.sway + h.phase) * 0.35;
    h.rot += h.vr;
    if (h.y < -40) {
      const fresh = makeAmbient(true);
      ambient[i] = fresh;
      continue;
    }
    drawHeart(h.x, h.y, h.size, h.rot, h.color, h.alpha);
  }

  // частицы
  for (let i = bursts.length - 1; i >= 0; i--) {
    const p = bursts[i];
    p.life -= p.decay;
    if (p.life <= 0) { bursts.splice(i, 1); continue; }
    p.vy += 0.075;
    p.vx *= 0.985;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    drawHeart(p.x, p.y, p.size * (0.6 + p.life * 0.5), p.rot, p.color, Math.min(1, p.life * 0.95));
  }

  requestAnimationFrame(loop);
}
loop();

/* ---------- старт ---------- */
render(1);
