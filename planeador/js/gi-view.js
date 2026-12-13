/*
 * Gi figures - rendering with three.js (WebGL):
 *   live(canvas)  the big view in the middle: steps the cloth every frame (so it swings with the
 *                 move), cross-fades big jumps, and shows the faint "where this leads" ghost
 *   stills()      thumbnails (options, plan strip, start sheet) from one off-screen renderer:
 *                 queued a few per frame, the cloth left to hang on the still pose, cached
 * The camera is gm-render.js's (yaw along the players, 24 degrees above the mat, fitted zoom), as a
 * long-lens perspective; the key light stays up and to the left of the camera so every position
 * is lit the same way, and the mat only shows the shadows.
 */
(() => {
  const T = window.THREE;
  const Toon = window.GiToon;
  const ELEV = (24 * Math.PI) / 180;
  const FOV = 24;
  const TAN = Math.tan((FOV * Math.PI) / 360);
  const { NJ } = window.GMM;

  function supported() {
    if (!T || /[?&]flat\b/.test(location.search)) return false;
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) {
      return false;
    }
  }

  function makeRenderer(canvas) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    return r;
  }

  function makeStage({ floor = true, shadows = true, shadowSize = 2048 } = {}) {
    const scene = new T.Scene();
    const hemi = new T.HemisphereLight('#fffaf2', '#d6c7b6', 0.56);
    const key = new T.DirectionalLight('#ffffff', 0.66);
    key.castShadow = shadows;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 14 });
    key.shadow.camera.updateProjectionMatrix();
    scene.add(hemi, key, key.target);
    let mat = null;
    if (floor) {
      mat = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ color: new T.Color('#3b2416'), opacity: 0.2 }));
      mat.rotation.x = -Math.PI / 2;
      mat.receiveShadow = true;
      scene.add(mat);
    }
    const duo = window.GiFigure.createDuo();
    scene.add(duo.group);
    const camera = new T.PerspectiveCamera(FOV, 1, 0.1, 50);
    return { scene, key, hemi, mat, duo, camera, shadows };
  }

  const _r = new T.Vector3();
  const _u = new T.Vector3();
  const _b = new T.Vector3();
  const _t = new T.Vector3();
  const _l = new T.Vector3();
  /**
   * gm-render.js camera { yaw, orbit (hand-turned offset), elev (tilt), cx, cy, cz, zoom (px/m), tx, ty }
   * for a w x h (CSS px) view - the same view gm-render.js projects, so fitting and orbiting carry over
   */
  function syncCamera(st, cam, w, h) {
    const yaw = cam.yaw + (cam.orbit || 0);
    const elev = cam.elev === undefined ? ELEV : cam.elev;
    const c = Math.cos(-yaw);
    const s = Math.sin(-yaw);
    const se = Math.sin(elev);
    const ce = Math.cos(elev);
    _r.set(c, 0, -s);
    _u.set(-se * s, ce, -se * c);
    _b.set(ce * s, se, ce * c);
    _t.set(cam.cx, cam.cy, cam.cz).addScaledVector(_r, -cam.tx).addScaledVector(_u, -cam.ty);
    const D = h / (2 * cam.zoom * TAN);
    const camera = st.camera;
    camera.position.copy(_t).addScaledVector(_b, D);
    camera.up.copy(_u);
    camera.lookAt(_t);
    camera.aspect = w / h;
    camera.near = Math.max(0.05, D - 4.5);
    camera.far = D + 4.5;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // key light: above, to the left of and a little in front of the camera
    _l.set(0, 0, 0).addScaledVector(_r, -0.55).addScaledVector(_b, 0.5);
    _l.y += 1.05;
    _l.normalize();
    st.key.position.copy(_t).addScaledVector(_l, 7);
    st.key.target.position.copy(_t);
    st.key.target.updateMatrixWorld();
    Toon.shared.lightView.value.copy(_l).transformDirection(camera.matrixWorldInverse);
  }

  /** ink-pass buffers + the three passes for one renderer */
  function makePipeline(renderer) {
    const quad = Toon.quad();
    const lines = Toon.linesMaterial();
    const overlay = Toon.overlayMaterial();
    const isGL2 = renderer.capabilities.isWebGL2;
    let ink = null;
    const targets = {};
    function size(W, H) {
      if (ink && ink.width === W && ink.height === H) return;
      if (ink) ink.dispose();
      const depth = new T.DepthTexture(W, H);
      depth.type = T.UnsignedIntType;
      ink = new T.WebGLRenderTarget(W, H, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: depth });
      lines.uniforms.tId.value = ink.texture;
      lines.uniforms.tDepth.value = depth;
    }
    /** an off-screen colour target (ghost, cross-fade) at the canvas size */
    function target(name, W, H) {
      let t = targets[name];
      if (!t || t.width !== W || t.height !== H) {
        if (t) t.dispose();
        t = targets[name] = new T.WebGLRenderTarget(W, H, { samples: isGL2 ? 4 : 0 });
      }
      return t;
    }
    /** render a stage (ids, colour, ink) into target (null = the canvas); line: half-width in device px */
    function frame(st, out, W, H, line) {
      size(W, H);
      st.duo.inkMode(true);
      if (st.mat) st.mat.visible = false;
      renderer.setRenderTarget(ink);
      renderer.clear();
      renderer.render(st.scene, st.camera);
      st.duo.inkMode(false);
      if (st.mat) st.mat.visible = true;
      renderer.shadowMap.needsUpdate = st.shadows;
      renderer.setRenderTarget(out);
      renderer.clear();
      renderer.render(st.scene, st.camera);
      lines.uniforms.px.value.set(line / W, line / H);
      lines.uniforms.near.value = st.camera.near;
      lines.uniforms.far.value = st.camera.far;
      renderer.autoClear = false;
      quad(renderer, lines);
      renderer.autoClear = true;
    }
    /** draw a target over the canvas at some opacity */
    function over(t, opacity) {
      overlay.uniforms.tex.value = t.texture;
      overlay.uniforms.opacity.value = opacity;
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      quad(renderer, overlay);
      renderer.autoClear = true;
    }
    return { frame, over, target };
  }

  /** mean joint distance between two poses (metres) */
  function gap(a, b) {
    let d = 0;
    for (let j = 0; j < NJ * 2; j++) d += Math.hypot(a[j * 3] - b[j * 3], a[j * 3 + 1] - b[j * 3 + 1], a[j * 3 + 2] - b[j * 3 + 2]);
    return d / (NJ * 2);
  }

  // ---------------------------------------------------------------- the live view
  function live(canvas) {
    const renderer = makeRenderer(canvas);
    const pipe = makePipeline(renderer);
    const main = makeStage();
    const ghostStage = makeStage({ floor: false, shadows: false });
    let lastPose = null;
    let lastNow = 0;
    let ghostPose = null;
    let fadeOn = false;
    let size = [0, 0, 1];

    function resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (size[0] === w && size[1] === h && size[2] === dpr) return;
      size = [w, h, dpr];
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    }

    /**
     * one frame: { pose, cam, w, h, you, fading: { alpha } | null, ghost: { pose, alpha } | null, now,
     * grips: fabric held by a hand (the studio's: gi-figure.js hold) }
     */
    function draw({ pose, cam, w, h, you, fading, ghost, now, grips = null }) {
      resize(w, h);
      const [, , dpr] = size;
      const W = Math.round(w * dpr);
      const H = Math.round(h * dpr);
      const line = 0.9 * dpr;
      // a cross-fade starts: keep what is on screen now, then jump
      if (fading && !fadeOn && lastPose) pipe.frame(main, pipe.target('fade', W, H), W, H, line);
      fadeOn = !!fading;

      main.duo.setYou(you);
      const dt = lastNow ? Math.min(1 / 30, Math.max(0, (now - lastNow) / 1000)) : 1 / 60;
      lastNow = now;
      main.duo.hold(grips);
      main.duo.pose(pose);
      if (main.duo.swapped() || !lastPose || gap(pose, lastPose) > 0.12) {
        main.duo.reset();
        main.duo.settle(36);
      } else if (dt > 0) {
        main.duo.step(dt, Math.min(6, Math.max(2, Math.ceil(dt / 0.0056))), 1);
      }
      lastPose = pose;
      main.duo.sync();
      syncCamera(main, cam, w, h);
      pipe.frame(main, null, W, H, line);

      if (ghost && ghost.alpha > 0.004) {
        const g = ghostStage.duo;
        g.setYou(you);
        if (g.swapped() || ghost.pose !== ghostPose) {
          // a ghost that moves (a hovered move played) steps on like the figures; one that jumps settles afresh
          const prev = ghostPose;
          ghostPose = ghost.pose;
          g.pose(ghostPose);
          if (g.swapped() || !prev || gap(ghostPose, prev) > 0.12) {
            g.reset();
            g.settle(18);
          } else if (dt > 0) {
            g.step(dt, Math.min(6, Math.max(2, Math.ceil(dt / 0.0056))), 1);
          }
          g.sync();
        }
        syncCamera(ghostStage, cam, w, h);
        const t = pipe.target('ghost', W, H);
        pipe.frame(ghostStage, t, W, H, line);
        pipe.over(t, ghost.alpha);
      }
      if (fading) pipe.over(pipe.target('fade', W, H), fading.alpha);
    }

    /** what a ray (world: from o along d) meets first on the figures as last drawn (gi-figure.js pickRay) */
    const pick = (o, d, pl = null) => (lastPose ? main.duo.pickRay(o, d, pl) : null);

    return { draw, resize, renderer, pick };
  }

  // ---------------------------------------------------------------- thumbnails
  function stills() {
    const canvas = document.createElement('canvas');
    const renderer = makeRenderer(canvas);
    const pipe = makePipeline(renderer);
    const st = makeStage({ shadowSize: 1024 });
    const cache = new Map();
    const queue = [];
    let busy = false;

    function key(pose, you, W, H, margin) {
      let h = 2166136261;
      for (let i = 0; i < pose.length; i++) {
        h ^= Math.round(pose[i] * 500);
        h = Math.imul(h, 16777619);
      }
      // a head turned aside (pose.look) is no joint, so it is part of the key on its own
      const look = pose.look ? `${Math.round(pose.look[0] || 0)},${Math.round(pose.look[1] || 0)}` : '0,0';
      return `${h >>> 0}:${look}:${you}:${W}x${H}:${margin}`;
    }

    function blit(target, img) {
      const ctx = target.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(img, 0, 0, target.width, target.height);
      target.style.opacity = '';
    }

    /** same signature as GMR.still */
    function still(target, pose, { you = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), margin = 0.86 } = {}) {
      const w = target.clientWidth || target.width;
      const h = target.clientHeight || target.height;
      const W = Math.round(w * dpr);
      const H = Math.round(h * dpr);
      if (target.width !== W) target.width = W;
      if (target.height !== H) target.height = H;
      const k = key(pose, you, W, H, margin);
      target.dataset.gi = k;
      const hit = cache.get(k);
      if (hit) {
        cache.delete(k);
        cache.set(k, hit);
        blit(target, hit);
        return;
      }
      target.style.opacity = '0';
      queue.push({ target, pose, you, w, h, W, H, margin, k });
      if (!busy) {
        busy = true;
        requestAnimationFrame(work);
      }
    }

    function work() {
      // the characters' skin textures are still decoding: a thumbnail now would be kept without them
      if (!window.GiCharacter.ready()) {
        requestAnimationFrame(work);
        return;
      }
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 12) {
        const job = queue.shift();
        if (job.target.dataset.gi !== job.k || !job.target.isConnected) continue;
        const hit = cache.get(job.k);
        if (hit) {
          blit(job.target, hit);
          continue;
        }
        blit(job.target, render(job));
      }
      if (queue.length) requestAnimationFrame(work);
      else busy = false;
    }

    function render({ pose, you, w, h, W, H, margin, k }) {
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      const cam = window.GMR.makeCamera();
      window.GMR.aim(cam, pose, { snap: true });
      window.GMR.fit(cam, pose, w, h, { snap: true, margin });
      st.duo.setYou(you);
      st.duo.swapped();
      st.duo.pose(pose);
      st.duo.reset();
      st.duo.settle(24);
      st.duo.sync();
      syncCamera(st, cam, w, h);
      pipe.frame(st, null, W, H, Math.max(0.8, (W / w) * 0.6));
      const copy = document.createElement('canvas');
      copy.width = W;
      copy.height = H;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      cache.set(k, copy);
      if (cache.size > 160) cache.delete(cache.keys().next().value);
      return copy;
    }

    return { still };
  }

  window.GiView = { supported, live, stills, syncCamera, parts: { makeRenderer, makeStage, makePipeline } };
})();
