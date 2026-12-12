/* ==========================================================================
   Play My CV - Interactive Cursor & Touch Hobby Symbol Reveal
   - Plain white background by default (alpha = 0 for all symbols)
   - Smaller hobby symbols (math, code brackets, game controller, car,
     telescope, computer mouse, touchscreen/phone) fade in around the mouse
     cursor or touch point and smoothly fade out as it moves away.
   ========================================================================== */

(() => {
  const canvas = document.getElementById("hobbyCursorCanvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const SYMBOLS = [
    "pi",
    "controller",
    "code",
    "telescope",
    "car",
    "sqrt",
    "phone",
    "braces",
    "sigma",
    "mouse"
  ];

  const SPACING = 112;
  const REVEAL_RADIUS = 148;
  const MAX_ALPHA = 0.42;
  const IDLE_TIMEOUT_MS = 650;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let nodes = [];

  let pointerX = -9999;
  let pointerY = -9999;
  let isPointerDown = false;
  let lastActiveTime = 0;

  function buildGrid() {
    nodes = [];
    const cols = Math.ceil(width / SPACING) + 2;
    const rows = Math.ceil(height / SPACING) + 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const offsetX = (r % 2) * (SPACING * 0.5);
        const x = c * SPACING + offsetX - SPACING * 0.25;
        const y = r * SPACING + SPACING * 0.35;
        const type = SYMBOLS[(r * 3 + c * 7) % SYMBOLS.length];
        const angle = (((r * 17 + c * 31) % 21) - 10) * (Math.PI / 180);
        nodes.push({
          x,
          y,
          type,
          angle,
          alpha: 0
        });
      }
    }
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildGrid();
  }

  function drawSymbol(node) {
    if (node.alpha <= 0.004) return;

    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(node.angle);
    ctx.globalAlpha = node.alpha;
    ctx.strokeStyle = "#1e3a5f";
    ctx.fillStyle = "#1e3a5f";
    ctx.lineWidth = 1.65;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (node.type) {
      case "pi":
        ctx.font = "700 21px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("π", 0, 0);
        break;

      case "sqrt":
        ctx.font = "700 21px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("√", 0, 0);
        break;

      case "sigma":
        ctx.font = "700 21px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Σ", 0, 0);
        break;

      case "code":
        ctx.font = "700 17px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("</>", 0, 0);
        break;

      case "braces":
        ctx.font = "700 18px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("{ }", 0, 0);
        break;

      case "controller":
        // Compact game controller
        ctx.beginPath();
        ctx.moveTo(-10, -5);
        ctx.lineTo(10, -5);
        ctx.quadraticCurveTo(15, -5, 14, 3);
        ctx.lineTo(12, 9);
        ctx.quadraticCurveTo(9, 11, 6, 7);
        ctx.lineTo(4, 4);
        ctx.lineTo(-4, 4);
        ctx.lineTo(-6, 7);
        ctx.quadraticCurveTo(-9, 11, -12, 9);
        ctx.lineTo(-14, 3);
        ctx.quadraticCurveTo(-15, -5, -10, -5);
        ctx.stroke();
        // D-pad
        ctx.beginPath();
        ctx.moveTo(-7, -2);
        ctx.lineTo(-7, 2);
        ctx.moveTo(-9, 0);
        ctx.lineTo(-5, 0);
        ctx.stroke();
        // Action buttons
        ctx.beginPath();
        ctx.arc(6, -1, 1.1, 0, Math.PI * 2);
        ctx.arc(9, 1, 1.1, 0, Math.PI * 2);
        ctx.fill();
        break;

      case "car":
        // Compact sports coupe silhouette
        ctx.beginPath();
        ctx.moveTo(-15, 4);
        ctx.lineTo(-12, -2);
        ctx.lineTo(-5, -4);
        ctx.lineTo(4, -4);
        ctx.lineTo(11, 0);
        ctx.lineTo(15, 2);
        ctx.lineTo(15, 6);
        ctx.lineTo(-15, 6);
        ctx.closePath();
        ctx.stroke();
        // Wheels
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-9, 6.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(9, 6.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      case "telescope":
        // Compact telescope & tripod
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(8, -6);
        ctx.lineTo(10, -1);
        ctx.lineTo(-9, 4);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(-5, 12);
        ctx.moveTo(0, 2);
        ctx.lineTo(5, 12);
        ctx.moveTo(0, 2);
        ctx.lineTo(0, 13);
        ctx.stroke();
        break;

      case "mouse":
        // Compact computer mouse
        ctx.beginPath();
        ctx.roundRect(-7, -11, 14, 22, 7);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(0, -3);
        ctx.moveTo(-7, -3);
        ctx.lineTo(7, -3);
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-1, -8, 2, 3.5, 1);
        ctx.fill();
        break;

      case "phone":
        // Compact touchscreen smartphone
        ctx.beginPath();
        ctx.roundRect(-7, -12, 14, 24, 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-2.5, -9);
        ctx.lineTo(2.5, -9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 8.5, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 3, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        break;
    }

    ctx.restore();
  }

  function animate(now) {
    ctx.clearRect(0, 0, width, height);

    const active = isPointerDown || (now - lastActiveTime < IDLE_TIMEOUT_MS);

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      let targetAlpha = 0;

      if (active) {
        const dx = node.x - pointerX;
        const dy = node.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < REVEAL_RADIUS) {
          const ratio = 1 - dist / REVEAL_RADIUS;
          targetAlpha = Math.pow(ratio, 1.3) * MAX_ALPHA;
        }
      }

      // Smooth fade-in when entering cursor radius, smooth fade-out when leaving
      const ease = targetAlpha > node.alpha ? 0.16 : 0.065;
      node.alpha += (targetAlpha - node.alpha) * ease;

      if (node.alpha > 0.004) {
        drawSymbol(node);
      }
    }

    requestAnimationFrame(animate);
  }

  function updatePointer(x, y) {
    pointerX = x;
    pointerY = y;
    lastActiveTime = performance.now();
  }

  window.addEventListener(
    "mousemove",
    (e) => {
      updatePointer(e.clientX, e.clientY);
    },
    { passive: true }
  );

  window.addEventListener("mouseleave", () => {
    isPointerDown = false;
    lastActiveTime = 0;
  });

  window.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length > 0) {
        isPointerDown = true;
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 0) {
        isPointerDown = true;
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    "touchend",
    () => {
      isPointerDown = false;
      lastActiveTime = performance.now() - (IDLE_TIMEOUT_MS - 220);
    },
    { passive: true }
  );

  window.addEventListener(
    "touchcancel",
    () => {
      isPointerDown = false;
      lastActiveTime = 0;
    },
    { passive: true }
  );

  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();
  requestAnimationFrame(animate);
})();
