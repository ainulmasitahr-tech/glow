import * as THREE from "three";
(function initGlowSilkHero() {
  const mount = document.getElementById("silk-stage");
  const underlying = document.getElementById("silk-underlying");
  if (!mount) return;
  const targetUrl = mount.dataset.enterUrl || "home.php";
  const heroImageSrc = mount.dataset.heroImg || "img/glow-hero.png";
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const completeEntrance = () => {
    try {
      sessionStorage.setItem("glow_silk_revealed", "1");
    } catch {
    }
    document.body.classList.add("silk-revealed");
    if (underlying) {
      underlying.setAttribute("aria-hidden", "false");
    }
    setTimeout(() => {
      window.location.href = targetUrl;
    }, 340);
  };
  let gl = null;
  if (!prefersReduced) {
    try {
      const test = document.createElement("canvas");
      gl = test.getContext("webgl2") || test.getContext("webgl");
    } catch {
      gl = null;
    }
  }
  if (!gl || prefersReduced) {
    const fallbackEl = document.getElementById("silk-fallback");
    if (fallbackEl) {
      fallbackEl.hidden = false;
    }
    return;
  }
  const segW = 46;
  const segH = 28;
  const cols = segW + 1;
  const rows = segH + 1;
  const count = cols * rows;
  const width = mount.clientWidth || window.innerWidth;
  const height = mount.clientHeight || window.innerHeight;
  const scene = new THREE.Scene();
  const fov = 40;
  const camZ = 4.6;
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 30);
  camera.position.set(0, 0, camZ);
  const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camZ;
  let visibleWidth = visibleHeight * (width / height);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const domCanvas = renderer.domElement;
  domCanvas.style.width = "100%";
  domCanvas.style.height = "100%";
  domCanvas.style.display = "block";
  domCanvas.style.touchAction = "none";
  mount.appendChild(domCanvas);
  scene.add(new THREE.AmbientLight(16775926, 0.74));
  const keyLight = new THREE.DirectionalLight(16774378, 1.38);
  keyLight.position.set(-2.2, 2.5, 4.2);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(15972292, 0.56);
  fillLight.position.set(3.2, -1.2, 2.6);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(6804932, 0.42);
  rimLight.position.set(2.4, 1.8, -1.6);
  scene.add(rimLight);
  const texCanvas = document.createElement("canvas");
  texCanvas.width = 1600;
  texCanvas.height = 960;
  const ctx = texCanvas.getContext("2d");
  const texture = new THREE.CanvasTexture(texCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const drawHeroOntoSilk = (img) => {
    const W = texCanvas.width;
    const H = texCanvas.height;
    ctx.clearRect(0, 0, W, H);
    if (img && img.naturalWidth > 0) {
      const ir = img.naturalWidth / img.naturalHeight;
      const br = W / H;
      let dw = W;
      let dh = H;
      let dx = 0;
      let dy = 0;
      if (ir > br) {
        dw = H * ir;
        dx = (W - dw) * 0.5;
      } else {
        dh = W / ir;
        dy = (H - dh) * 0.5;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#192a26");
      g.addColorStop(1, "#c998a4");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    const scrim = ctx.createLinearGradient(0, 0, W, 0);
    scrim.addColorStop(0, "rgba(17,20,17,0.80)");
    scrim.addColorStop(0.45, "rgba(17,20,17,0.42)");
    scrim.addColorStop(1, "rgba(17,20,17,0.14)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);
    const padX = 86;
    const topY = 66;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(padX + 16, topY + 2, 13, -0.35 * Math.PI, 0.12 * Math.PI, true);
    ctx.lineTo(padX + 18, topY + 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = '300 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("glow", padX + 44, topY + 14);
    const baseH = H - 140;
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, baseH - 255);
    ctx.lineTo(padX + 34, baseH - 255);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("MODERN BEAUTY, THOUGHTFULLY DONE", padX + 48, baseH - 250);
    ctx.fillStyle = "#ffffff";
    ctx.font = '300 108px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Come as you are.", padX, baseH - 148);
    ctx.fillText("Leave ", padX, baseH - 48);
    const leaveW = ctx.measureText("Leave ").width;
    ctx.fillStyle = "#f3b7c4";
    ctx.font = 'italic 300 108px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("glowing.", padX + leaveW, baseH - 48);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("High-performance skin rituals in a space designed", padX, baseH + 14);
    ctx.fillText("to make time slow down.", padX, baseH + 44);
    ctx.fillStyle = "rgba(243, 183, 196, 0.94)";
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Slide to reveal  \u2192", padX, baseH + 88);
    texture.needsUpdate = true;
  };
  drawHeroOntoSilk(null);
  const bgImg = new Image();
  bgImg.onload = () => drawHeroOntoSilk(bgImg);
  bgImg.src = heroImageSrc;
  const geometry = new THREE.PlaneGeometry(visibleWidth, visibleHeight, segW, segH);
  const material = new THREE.MeshPhysicalMaterial({
    map: texture,
    roughness: 0.3,
    metalness: 0.02,
    sheen: 0.98,
    sheenRoughness: 0.34,
    sheenColor: new THREE.Color("#fae2e8"),
    clearcoat: 0.14,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1
  });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
  const restU = new Float32Array(count);
  const restV = new Float32Array(count);
  for (let r = 0; r < rows; r++) {
    const v = r / segH;
    for (let c = 0; c < cols; c++) {
      const u = c / segW;
      const idx = r * cols + c;
      restU[idx] = u;
      restV[idx] = v;
    }
  }
  let dragging = false;
  let opening = false;
  let entered = false;
  let dragStartClientX = 0;
  let dragStartNx = 0;
  let lastNx = 0;
  let dragVelocityNx = 0;
  let maxTravelPx = 0;
  let targetPull = 0;
  let pull = 0;
  let pullVel = 0;
  let targetPtrX = 0;
  let targetPtrY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;
  let pointerInfluence = 0;
  const toNorm = (clientX, clientY) => {
    const rect = domCanvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(rect.width, 1) * 2 - 1;
    const ny = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    return { nx, ny, wx: nx * visibleWidth * 0.5, wy: ny * visibleHeight * 0.5 };
  };
  const startOpen = () => {
    if (opening) return;
    opening = true;
    dragging = false;
    targetPull = 1.05;
    mount.classList.remove("is-dragging");
  };
  domCanvas.addEventListener("pointerdown", (e) => {
    if (opening) return;
    domCanvas.setPointerCapture(e.pointerId);
    const p = toNorm(e.clientX, e.clientY);
    dragging = true;
    dragStartClientX = e.clientX;
    dragStartNx = p.nx;
    lastNx = p.nx;
    dragVelocityNx = 0;
    maxTravelPx = 0;
    targetPtrX = p.wx;
    targetPtrY = p.wy;
    mount.classList.add("is-dragging");
  });
  window.addEventListener("pointermove", (e) => {
    const p = toNorm(e.clientX, e.clientY);
    targetPtrX = p.wx;
    targetPtrY = p.wy;
    if (!dragging || opening) return;
    maxTravelPx = Math.max(maxTravelPx, Math.abs(e.clientX - dragStartClientX));
    dragVelocityNx = p.nx - lastNx;
    lastNx = p.nx;
    const deltaPull = (p.nx - dragStartNx) / 1.15;
    targetPull = THREE.MathUtils.clamp(deltaPull, 0, 0.98);
  });
  window.addEventListener("pointerup", () => {
    if (!dragging || opening) return;
    dragging = false;
    mount.classList.remove("is-dragging");
    if (maxTravelPx < 10 || targetPull >= 0.28 || dragVelocityNx > 0.035) {
      startOpen();
    } else {
      targetPull = 0;
    }
  });
  window.addEventListener("resize", () => {
    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    visibleWidth = visibleHeight * (w / h);
  });
  const clock = new THREE.Clock();
  const loop = () => {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.033);
    const t = clock.elapsedTime;
    const stiffness = opening ? 14 : dragging ? 34 : 18;
    const damping = opening ? 6.6 : dragging ? 9.5 : 7.2;
    const accel = (targetPull - pull) * stiffness - pullVel * damping;
    pullVel += accel * dt;
    pull = THREE.MathUtils.clamp(pull + pullVel * dt, 0, 1.12);
    const ptrFollow = 1 - Math.exp(-12 * dt);
    smoothPtrX += (targetPtrX - smoothPtrX) * ptrFollow;
    smoothPtrY += (targetPtrY - smoothPtrY) * ptrFollow;
    const targetInf = dragging ? 1 : opening ? 0 : 0.22;
    pointerInfluence += (targetInf - pointerInfluence) * (1 - Math.exp(-7 * dt));
    const rightEdge = visibleWidth * 0.5;
    const waistY = -visibleHeight * 0.05;
    const posAttr = geometry.attributes.position;
    const posArr = posAttr.array;
    const openFactor = THREE.MathUtils.clamp(pull, 0, 1);
    const speedLag = THREE.MathUtils.clamp(pullVel * 0.22, -0.18, 0.28);
    for (let i = 0; i < count; i++) {
      const u = restU[i];
      const v = restV[i];
      const idx = i * 3;
      const hemLag = Math.sin(v * Math.PI * 0.65) * 0.14 * openFactor + v * speedLag * 0.35;
      const localPull = THREE.MathUtils.clamp(openFactor - hemLag * (1 - openFactor * 0.35), 0, 1.05);
      const span = visibleWidth * (1 - localPull * 0.94);
      const gatheredStart = rightEdge - span + localPull * visibleWidth * 0.08;
      const baseX = gatheredStart + u * span;
      const baseY = (0.5 - v) * visibleHeight;
      const waistNorm = Math.abs(baseY - waistY) / (visibleHeight * 0.5);
      const waistCinch = (1 - waistNorm * waistNorm) * localPull * 0.16 * (1 - u * 0.65);
      let vx = baseX + waistCinch * (rightEdge - baseX);
      let vy = baseY - Math.sin(v * Math.PI) * 0.04 * localPull;
      const foldEnv = Math.sin(THREE.MathUtils.clamp(localPull, 0, 1) * Math.PI * 0.92);
      const primaryFold = Math.sin(u * Math.PI * 8 - localPull * 4.2 + v * 1.15) * 0.24 * foldEnv;
      const secondaryFold = Math.cos(u * Math.PI * 15 + v * 2.2 - t * 0.7) * 0.035 * foldEnv;
      const shimmer = Math.sin(u * 4.2 + t * 1.25) * Math.cos(v * 2.8 + t * 0.9) * 0.014 * (1 - localPull * 0.5);
      let vz = primaryFold + secondaryFold + shimmer;
      const dxp = vx - smoothPtrX;
      const dyp = vy - smoothPtrY;
      const ripple = Math.exp(-(dxp * dxp + dyp * dyp) * 1.45) * pointerInfluence;
      vx += (smoothPtrX - vx) * 0.06 * ripple;
      vz += 0.16 * ripple;
      posArr[idx] = vx;
      posArr[idx + 1] = vy;
      posArr[idx + 2] = vz;
    }
    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();
    if (opening) {
      const fade = THREE.MathUtils.smoothstep(pull, 0.58, 1);
      material.opacity = Math.max(0, 1 - fade);
      if (pull >= 1.01 && !entered) {
        entered = true;
        mount.style.pointerEvents = "none";
        completeEntrance();
      }
    }
    renderer.render(scene, camera);
  };
  loop();
  const enterLink = document.getElementById("silk-enter-direct");
  if (enterLink) {
    enterLink.setAttribute("href", targetUrl);
  }
})();
