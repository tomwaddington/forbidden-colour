const REVEAL_MS = 5000;
const PERIOD_MS = 60000;
const STORAGE_KEY = "forbidden-colour:last-reveal-start";

const body = document.body;
const revealButton = document.getElementById("revealButton");
const statusLabel = document.getElementById("status");
const clockLabel = document.getElementById("clockLabel");
const rangeLabel = document.getElementById("rangeLabel");
const specimen = document.getElementById("specimen");
const canvas = document.getElementById("colourCanvas");
const hdrVideo = document.getElementById("hdrVideo");

const ctx = canvas.getContext("2d", { alpha: true });
const supportsP3 = window.CSS?.supports?.("color", "color(display-p3 1 1 1)") ?? false;
const highRangeQuery = window.matchMedia?.("(dynamic-range: high)");
const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");

let volatileLastStart = 0;
let animationFrame = 0;

function readLastStart() {
  try {
    const stored = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(stored) ? stored : volatileLastStart;
  } catch {
    return volatileLastStart;
  }
}

function writeLastStart(value) {
  volatileLastStart = value;

  try {
    window.localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Private browsing can reject storage. The in-memory timer still applies.
  }
}

function formatSeconds(ms) {
  return String(Math.max(0, Math.ceil(ms / 1000))).padStart(2, "0");
}

function formatTenths(ms) {
  return (Math.max(0, ms) / 1000).toFixed(1);
}

function updateRangeLabel() {
  if (highRangeQuery?.matches) {
    rangeLabel.textContent = supportsP3 ? "high range glass" : "high range glass, narrow ink";
    return;
  }

  rangeLabel.textContent = supportsP3 ? "wide gamut glass" : "standard glass";
}

function openAperture() {
  const now = Date.now();
  const elapsed = now - readLastStart();

  if (elapsed >= 0 && elapsed < PERIOD_MS) {
    updateState();
    return;
  }

  writeLastStart(now);
  updateState();
}

function updateState() {
  const now = Date.now();
  const lastStart = readLastStart();
  const elapsed = now - lastStart;
  const viewing = lastStart > 0 && elapsed >= 0 && elapsed < REVEAL_MS;
  const cooling = lastStart > 0 && elapsed >= REVEAL_MS && elapsed < PERIOD_MS;

  body.classList.toggle("is-revealing", viewing);
  specimen.setAttribute("aria-hidden", String(!viewing));

  if (viewing) {
    const remaining = REVEAL_MS - elapsed;
    revealButton.disabled = true;
    revealButton.textContent = "Aperture open";
    statusLabel.textContent = `Look softly. The colour recedes in ${formatTenths(remaining)} seconds.`;
    clockLabel.textContent = `exposure ${formatTenths(remaining)}s`;
    startDrawing();
    startVideo();
  } else if (cooling) {
    const remaining = PERIOD_MS - elapsed;
    revealButton.disabled = true;
    revealButton.textContent = `Reopens in 0:${formatSeconds(remaining)}`;
    statusLabel.textContent = "The plate is cooling. The next minute has not forgiven us yet.";
    clockLabel.textContent = `sealed 0:${formatSeconds(remaining)}`;
    stopDrawing();
    stopVideo();
  } else {
    revealButton.disabled = false;
    revealButton.textContent = "Open the aperture";
    statusLabel.textContent = "The glass is resting. A minute must pass between viewings.";
    clockLabel.textContent = "sealed";
    stopDrawing();
    stopVideo();
  }
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width: rect.width, height: rect.height };
}

function drawField(time) {
  const { width, height } = resizeCanvas();
  const t = time * 0.001;

  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";

  const gradient = ctx.createRadialGradient(
    width * (0.5 + Math.sin(t * 0.32) * 0.05),
    height * (0.48 + Math.cos(t * 0.28) * 0.04),
    width * 0.04,
    width * 0.5,
    height * 0.5,
    width * 0.72
  );
  gradient.addColorStop(0, "rgba(254, 247, 142, 0.34)");
  gradient.addColorStop(0.28, "rgba(190, 192, 58, 0.22)");
  gradient.addColorStop(0.62, "rgba(85, 92, 31, 0.18)");
  gradient.addColorStop(1, "rgba(72, 39, 23, 0.16)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = "overlay";
  for (let i = 0; i < 18; i += 1) {
    const y = (height / 18) * i;
    const wobble = Math.sin(t * 0.75 + i * 0.9) * 10;
    ctx.fillStyle =
      i % 3 === 0
        ? "rgba(247, 235, 141, 0.08)"
        : "rgba(48, 57, 24, 0.12)";
    ctx.fillRect(wobble - 20, y, width + 40, Math.max(2, height / 48));
  }

  if (!reducedMotionQuery?.matches) {
    ctx.globalCompositeOperation = "screen";
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i += 1) {
      const x = ((i / 24) * width + Math.sin(t + i) * 16) % width;
      ctx.strokeStyle = i % 4 === 0 ? "rgba(255, 238, 126, 0.18)" : "rgba(170, 62, 48, 0.08)";
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + Math.sin(t * 0.5 + i) * 36, height);
      ctx.stroke();
    }
  }

  animationFrame = window.requestAnimationFrame(drawField);
}

function startDrawing() {
  if (animationFrame || !ctx) {
    return;
  }

  animationFrame = window.requestAnimationFrame(drawField);
}

function startVideo() {
  if (!hdrVideo || hdrVideo.dataset.unsupported === "true" || hdrVideo.dataset.playing === "true") {
    return;
  }

  if (typeof hdrVideo.canPlayType === "function" && !hdrVideo.canPlayType('video/mp4; codecs="hvc1"')) {
    hdrVideo.dataset.unsupported = "true";
    return;
  }

  hdrVideo.dataset.playing = "true";
  try {
    hdrVideo.currentTime = 0;
  } catch {
    // Some browsers reject seeking before metadata is available.
  }

  hdrVideo.play().catch(() => {
    hdrVideo.dataset.playing = "false";
    hdrVideo.dataset.unsupported = "true";
  });
}

function stopVideo() {
  if (!hdrVideo || hdrVideo.dataset.playing !== "true") {
    return;
  }

  hdrVideo.dataset.playing = "false";
  hdrVideo.pause();
  try {
    hdrVideo.currentTime = 0;
  } catch {
    // Keep the CSS specimen as the reliable fallback layer.
  }
}

function stopDrawing() {
  if (animationFrame) {
    window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  if (ctx) {
    const { width, height } = resizeCanvas();
    ctx.clearRect(0, 0, width, height);
  }
}

revealButton.addEventListener("click", openAperture);
window.addEventListener("resize", () => {
  if (body.classList.contains("is-revealing")) {
    resizeCanvas();
  }
});
document.addEventListener("visibilitychange", updateState);

if (highRangeQuery?.addEventListener) {
  highRangeQuery.addEventListener("change", updateRangeLabel);
}

updateRangeLabel();
updateState();
window.setInterval(updateState, 100);
