import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
function SilkHeroCanvas({ heroImageUrl, onLatched }) {
  const containerRef = useRef(null);
  const onLatchedRef = useRef(onLatched);
  const fallbackTimerRef = useRef(null);
  onLatchedRef.current = onLatched;
  const [isDragging, setIsDragging] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (webglFallback) return;
    if (reducedMotion) {
      setWebglFallback(true);
      return;
    }
    let testGl = null;
    try {
      const probe = document.createElement("canvas");
      testGl = probe.getContext("webgl2", { antialias: true }) || probe.getContext("webgl", { antialias: true });
    } catch {
      testGl = null;
    }
    if (!testGl) {
      setWebglFallback(true);
      return;
    }
    let isSoftwareGl = false;
    try {
      const dbg = testGl.getExtension("WEBGL_debug_renderer_info");
      const rName = dbg ? String(testGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
      isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rName);
    } catch {
      isSoftwareGl = false;
    }
    const segW = isSoftwareGl ? 32 : 48;
    const segH = isSoftwareGl ? 20 : 30;
    const cols = segW + 1;
    const rows = segH + 1;
    const count = cols * rows;
    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 640;
    const scene = new THREE.Scene();
    const fov = 40;
    const camZ = 4.6;
    const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 30);
    camera.position.set(0, 0, camZ);
    const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camZ;
    let visibleWidth = visibleHeight * (width / height);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.touchAction = "none";
    container.appendChild(canvas);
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
    const canvasTexture = new THREE.CanvasTexture(texCanvas);
    canvasTexture.colorSpace = THREE.SRGBColorSpace;
    canvasTexture.minFilter = THREE.LinearFilter;
    canvasTexture.magFilter = THREE.LinearFilter;
    const paintHeroTexture = (img) => {
      if (!ctx) return;
      const W = texCanvas.width;
      const H = texCanvas.height;
      ctx.clearRect(0, 0, W, H);
      if (img && img.naturalWidth > 0) {
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const boxRatio = W / H;
        let dw = W;
        let dh = H;
        let dx = 0;
        let dy = 0;
        if (imgRatio > boxRatio) {
          dh = H;
          dw = H * imgRatio;
          dx = (W - dw) * 0.5;
        } else {
          dw = W;
          dh = W / imgRatio;
          dy = (H - dh) * 0.5;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, "#192a26");
        bgGrad.addColorStop(0.55, "#3b2b2e");
        bgGrad.addColorStop(1, "#c998a4");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);
      }
      const scrim = ctx.createLinearGradient(0, 0, W, 0);
      scrim.addColorStop(0, "rgba(17, 20, 17, 0.80)");
      scrim.addColorStop(0.45, "rgba(17, 20, 17, 0.42)");
      scrim.addColorStop(1, "rgba(17, 20, 17, 0.14)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);
      const vGrad = ctx.createRadialGradient(W * 0.72, H * 0.35, 60, W * 0.6, H * 0.5, W * 0.8);
      vGrad.addColorStop(0, "rgba(255, 240, 244, 0.12)");
      vGrad.addColorStop(1, "rgba(0, 0, 0, 0.0)");
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, W, H);
      const padX = 86;
      const topY = 66;
      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.arc(padX + 16, topY + 2, 13, -0.35 * Math.PI, 0.12 * Math.PI, true);
      ctx.lineTo(padX + 18, topY + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(padX + 26, topY + 2);
      ctx.lineTo(padX + 26, topY + 12);
      ctx.arc(padX + 29, topY + 12, 3, Math.PI, 0.5 * Math.PI, true);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = '300 44px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("glow", padX + 44, topY + 14);
      ctx.restore();
      const copyX = padX;
      const baseH = H - 140;
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(copyX, baseH - 255);
      ctx.lineTo(copyX + 34, baseH - 255);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.86)";
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("MODERN BEAUTY, THOUGHTFULLY DONE", copyX + 48, baseH - 250);
      ctx.fillStyle = "#ffffff";
      ctx.font = '300 108px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("Come as you are.", copyX, baseH - 148);
      ctx.fillText("Leave ", copyX, baseH - 48);
      const leaveW = ctx.measureText("Leave ").width;
      ctx.fillStyle = "#f3b7c4";
      ctx.font = 'italic 300 108px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("glowing.", copyX + leaveW, baseH - 48);
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("High-performance skin rituals in a space designed", copyX, baseH + 14);
      ctx.fillText("to make time slow down.", copyX, baseH + 44);
      ctx.fillStyle = "rgba(243, 183, 196, 0.94)";
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Slide to reveal  \u2192", copyX, baseH + 88);
      ctx.restore();
      canvasTexture.needsUpdate = true;
    };
    paintHeroTexture(null);
    const heroImg = new Image();
    heroImg.crossOrigin = "anonymous";
    heroImg.onload = () => paintHeroTexture(heroImg);
    heroImg.onerror = () => paintHeroTexture(null);
    heroImg.src = heroImageUrl;
    const geometry = new THREE.PlaneGeometry(visibleWidth, visibleHeight, segW, segH);
    const material = new THREE.MeshPhysicalMaterial({
      map: canvasTexture,
      roughness: 0.3,
      metalness: 0.02,
      sheen: 0.98,
      sheenRoughness: 0.34,
      sheenColor: new THREE.Color("#fae2e8"),
      clearcoat: 0.14,
      clearcoatRoughness: 0.38,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1
    });
    const clothMesh = new THREE.Mesh(geometry, material);
    scene.add(clothMesh);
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
    const screenToNorm = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (clientX - rect.left) / Math.max(rect.width, 1) * 2 - 1;
      const ny = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      return {
        nx,
        ny,
        wx: nx * (visibleWidth * 0.5),
        wy: ny * (visibleHeight * 0.5)
      };
    };
    const startSmoothOpen = () => {
      if (opening) return;
      opening = true;
      dragging = false;
      targetPull = 1.05;
      setIsDragging(false);
      setIsClearing(true);
    };
    const onPointerDown = (e) => {
      if (opening) return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        return;
      }
      const p = screenToNorm(e.clientX, e.clientY);
      dragging = true;
      dragStartClientX = e.clientX;
      dragStartNx = p.nx;
      lastNx = p.nx;
      dragVelocityNx = 0;
      maxTravelPx = 0;
      targetPtrX = p.wx;
      targetPtrY = p.wy;
      setIsDragging(true);
    };
    const onPointerMove = (e) => {
      const p = screenToNorm(e.clientX, e.clientY);
      targetPtrX = p.wx;
      targetPtrY = p.wy;
      if (!dragging || opening) return;
      maxTravelPx = Math.max(maxTravelPx, Math.abs(e.clientX - dragStartClientX));
      dragVelocityNx = p.nx - lastNx;
      lastNx = p.nx;
      const deltaPull = (p.nx - dragStartNx) / 1.15;
      targetPull = THREE.MathUtils.clamp(deltaPull, 0, 0.98);
    };
    const onPointerUp = (e) => {
      if (!dragging || opening) return;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
      }
      dragging = false;
      setIsDragging(false);
      if (maxTravelPx < 10 || targetPull >= 0.28 || dragVelocityNx > 0.035) {
        startSmoothOpen();
      } else {
        targetPull = 0;
      }
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    const onContextLost = (e) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 640;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      visibleWidth = visibleHeight * (w / h);
    };
    window.addEventListener("resize", onResize);
    let rafId = 0;
    const timer = new THREE.Timer();
    timer.connect(document);
    const animate = (timestamp) => {
      rafId = requestAnimationFrame(animate);
      timer.update(timestamp);
      const dt = Math.min(timer.getDelta(), 0.033);
      const elapsed = timer.getElapsed();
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
      const rightEdgeX = visibleWidth * 0.5;
      const waistY = -visibleHeight * 0.05;
      const posAttr = geometry.attributes.position;
      const posArr = posAttr.array;
      const openFactor = THREE.MathUtils.clamp(pull, 0, 1);
      const speedLag = THREE.MathUtils.clamp(pullVel * 0.22, -0.18, 0.28);
      for (let i = 0; i < count; i++) {
        const u = restU[i];
        const v = restV[i];
        const idx3 = i * 3;
        const hemLag = Math.sin(v * Math.PI * 0.65) * 0.14 * openFactor + v * speedLag * 0.35;
        const localPull = THREE.MathUtils.clamp(openFactor - hemLag * (1 - openFactor * 0.35), 0, 1.05);
        const span = visibleWidth * (1 - localPull * 0.94);
        const gatheredStart = rightEdgeX - span + localPull * visibleWidth * 0.08;
        const baseX = gatheredStart + u * span;
        const baseY = (0.5 - v) * visibleHeight;
        const waistNorm = Math.abs(baseY - waistY) / (visibleHeight * 0.5);
        const waistCinch = (1 - waistNorm * waistNorm) * localPull * 0.16 * (1 - u * 0.65);
        let vx = baseX + waistCinch * (rightEdgeX - baseX);
        let vy = baseY - Math.sin(v * Math.PI) * 0.04 * localPull;
        const foldEnv = Math.sin(THREE.MathUtils.clamp(localPull, 0, 1) * Math.PI * 0.92);
        const primaryFold = Math.sin(u * Math.PI * 8 - localPull * 4.2 + v * 1.15) * 0.24 * foldEnv;
        const secondaryFold = Math.cos(u * Math.PI * 15 + v * 2.2 - elapsed * 0.7) * 0.035 * foldEnv;
        const gentleShimmer = Math.sin(u * 4.2 + elapsed * 1.25) * Math.cos(v * 2.8 + elapsed * 0.9) * 0.014 * (1 - localPull * 0.5);
        let vz = primaryFold + secondaryFold + gentleShimmer;
        const dxp = vx - smoothPtrX;
        const dyp = vy - smoothPtrY;
        const dSq = dxp * dxp + dyp * dyp;
        const ripple = Math.exp(-dSq * 1.45) * pointerInfluence;
        vx += (smoothPtrX - vx) * 0.06 * ripple;
        vz += 0.16 * ripple;
        posArr[idx3] = vx;
        posArr[idx3 + 1] = vy;
        posArr[idx3 + 2] = vz;
      }
      posAttr.needsUpdate = true;
      geometry.computeVertexNormals();
      if (opening) {
        const fade = THREE.MathUtils.smoothstep(pull, 0.58, 1);
        material.opacity = Math.max(0, 1 - fade);
        if (pull >= 1.01 && !entered) {
          entered = true;
          onLatchedRef.current();
        }
      }
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      cancelAnimationFrame(rafId);
      heroImg.onload = null;
      heroImg.onerror = null;
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("resize", onResize);
      geometry.dispose();
      material.dispose();
      canvasTexture.dispose();
      renderer.dispose();
      timer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [heroImageUrl, reducedMotion, webglFallback]);
  const enterFallback = () => {
    setIsClearing(true);
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
    }
    fallbackTimerRef.current = setTimeout(() => {
      onLatchedRef.current();
      fallbackTimerRef.current = null;
    }, 520);
  };
  if (webglFallback) {
    return <div
      role="button"
      tabIndex={0}
      onClick={enterFallback}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          enterFallback();
        }
      }}
      className={`relative w-full h-full min-h-[600px] md:min-h-[660px] cursor-pointer select-none overflow-hidden transition-all duration-500 ${isClearing ? "opacity-0 translate-x-6" : "opacity-100"}`}
    >
        <img
      src={heroImageUrl}
      alt="Glow Architectural Spa Sanctuary"
      className="absolute inset-0 w-full h-full object-cover object-center"
      referrerPolicy="no-referrer"
    />
        <div className="relative z-10 h-full min-h-[600px] md:min-h-[660px] bg-gradient-to-r from-[#111411]/80 via-[#111411]/40 to-[#111411]/12 px-8 md:px-14 py-9 flex flex-col justify-between">
          <div>
            <span className="font-serif-display text-[32px] font-light text-white leading-none">
              glow
            </span>
          </div>

          <div className="max-w-xl pb-4">
            <div className="flex items-center gap-3 text-[10px] tracking-[0.22em] uppercase text-white/85 font-semibold mb-4">
              <span className="inline-block w-6 h-px bg-white/60" />
              <span>Modern beauty, thoughtfully done</span>
            </div>
            <h1 className="font-serif-display text-5xl sm:text-6xl md:text-[74px] font-light text-white leading-[0.95] mb-5">
              Come as you are.
              <br />
              Leave <em className="italic text-[#f3b7c4]">glowing.</em>
            </h1>
            <p className="text-sm text-white/85 max-w-sm leading-relaxed mb-5">
              High-performance skin rituals in a space designed to make time slow down.
            </p>
            <span className="inline-block text-xs font-medium tracking-wide text-[#f3b7c4]">
              Slide to reveal &rarr;
            </span>
          </div>
        </div>
      </div>;
  }
  return <div
    className={`relative w-full min-h-[600px] md:min-h-[660px] overflow-hidden bg-[#171512] select-none transition-opacity duration-500 ${isClearing ? "opacity-95" : "opacity-100"}`}
  >
      
      <div className="absolute inset-0 bg-[#f5f3ee] flex flex-col justify-center items-center px-8 text-center">
        <div className="max-w-lg space-y-3">
          <div className="text-[11px] uppercase tracking-[0.22em] text-[#0b4a41] font-semibold">
            Welcome Inside GlowCare
          </div>
          <h2 className="font-serif-display text-4xl md:text-5xl text-[#111615] font-light">
            Come as you are. Leave <em className="italic text-[#c57184]">glowing.</em>
          </h2>
          <p className="text-xs md:text-sm text-[#585b56] leading-relaxed">
            Entering the studio...
          </p>
        </div>
      </div>

      <div
    ref={containerRef}
    className={`relative z-10 w-full h-[600px] md:h-[660px] ${isClearing ? "pointer-events-none" : isDragging ? "cursor-grabbing" : "cursor-pointer"}`}
    aria-label="GlowCare interactive silk hero entrance"
  />
    </div>;
}
export {
  SilkHeroCanvas
};
