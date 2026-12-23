const canvas = document.getElementById("hearts-canvas");
const ctx = canvas.getContext("2d");
let width = 0;
let height = 0;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

const colors = ["255, 107, 157", "255, 158, 192", "255, 190, 214", "255, 128, 128"];
const hearts = [];

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function random(min, max) {
  return min + Math.random() * (max - min);
}

function makeHeart() {
  return {
    x: random(0, width),
    y: random(0, height),
    size: random(7, 20),
    speed: random(.25, .8),
    sway: random(.5, 1.7),
    phase: random(0, Math.PI * 2),
    rotation: random(-.35, .35),
    color: colors[Math.floor(Math.random() * colors.length)],
    alpha: random(.18, .48),
  };
}

function seed() {
  hearts.length = 0;
  const count = Math.round(Math.min(46, Math.max(18, width / 26)));
  for (let i = 0; i < count; i++) hearts.push(makeHeart());
}

function drawHeart(heart, time) {
  ctx.save();
  ctx.translate(heart.x + Math.sin(time * heart.sway + heart.phase) * 12, heart.y);
  ctx.rotate(heart.rotation);
  ctx.scale(heart.size, heart.size);
  ctx.beginPath();
  ctx.moveTo(0, .35);
  ctx.bezierCurveTo(0, .1, -.5, 0, -.5, -.3);
  ctx.bezierCurveTo(-.5, -.65, -.05, -.72, 0, -.4);
  ctx.bezierCurveTo(.05, -.72, .5, -.65, .5, -.3);
  ctx.bezierCurveTo(.5, 0, 0, .1, 0, .35);
  ctx.closePath();
  ctx.fillStyle = "rgba(" + heart.color + "," + heart.alpha + ")";
  ctx.fill();
  ctx.restore();
}

function animate(time) {
  ctx.clearRect(0, 0, width, height);
  hearts.forEach((heart, i) => {
    heart.y -= heart.speed;
    if (heart.y < -30) hearts[i] = makeHeart();
    hearts[i].y = heart.y < -30 ? height + 30 : heart.y;
    drawHeart(hearts[i], time / 1000);
  });
  requestAnimationFrame(animate);
}

window.addEventListener("resize", () => {
  resize();
  seed();
});

resize();
seed();
requestAnimationFrame(animate);
