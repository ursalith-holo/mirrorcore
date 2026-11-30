(async () => {
  "use strict";

  /* ---------------- content: everything editable lives in content/site.json ---------------- */
  let C = {};
  try { C = await (await fetch("content/site.json", { cache: "no-cache" })).json(); } catch (e) { C = {}; }
  const get = (path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), C);
  document.querySelectorAll("[data-c]").forEach((el) => { const v = get(el.dataset.c); el.textContent = v == null ? "" : v; });
  if (C.windowTitle) document.title = C.windowTitle;
  if (C.description) document.querySelector('meta[name="description"]').setAttribute("content", C.description);
  const P = C.process || {};
  const specs = document.getElementById("specs");
  (P.specs || []).forEach((sp) => {
    const d = document.createElement("div");
    d.innerHTML = "<dt></dt><dd></dd>";
    d.children[0].textContent = sp.label || ""; d.children[1].textContent = sp.value || "";
    specs.append(d);
  });
  const steps = document.getElementById("steps");
  (P.steps || []).forEach((st, i) => {
    const li = document.createElement("li");
    li.className = "reveal";
    li.innerHTML = '<span class="steps__n"></span><h3></h3><p></p>';
    li.children[0].textContent = String(i + 1).padStart(2, "0");
    li.children[1].textContent = st.title || ""; li.children[2].textContent = st.text || "";
    steps.append(li);
  });
  const clip = document.getElementById("clip");
  if (P.clipVideo) {
    const cv = clip.querySelector("video");
    cv.src = P.clipVideo; if (P.clipImage) cv.poster = P.clipImage;
    cv.setAttribute("aria-label", P.clipCaption || "Video");
  } else clip.remove();
  window.WORKS = (C.plates || []).map((w) => ({ title: w.title || "Untitled", year: w.year, size: w.size, text: w.text, video: w.video, poster: w.image }));

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const TYPE = "";

  document.documentElement.classList.remove("no-js");

  /* ---------------- nav: solid background after the hero, active section ---------------- */
  const nav = $(".nav");
  const onScroll = () => nav.classList.toggle("is-solid", scrollY > innerHeight * 0.6);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const navLinks = [...document.querySelectorAll(".nav nav a")];
  const sectionObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      navLinks.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["work", "process", "about"].forEach((id) => sectionObs.observe(document.getElementById(id)));

  /* ---------------- reveal on scroll ---------------- */
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); revealObs.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach((el) => revealObs.observe(el));

  /* ---------------- hero: live interference field ----------------
     A plane "reference" wave meets the light from a few drifting points.
     Their interference makes the same kind of fringe pattern that a hologram records. */
  (function heroField() {
    const canvas = $("#field");
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) { canvas.parentElement.classList.add("hero--static"); return; }

    const vs = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
    const fs = `
      precision highp float;
      uniform vec2 res; uniform float t; uniform vec2 tilt;
      const int N = 6;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 uv = (gl_FragCoord.xy - 0.5 * res) / res.y;
        float k = 6.2831853 / 0.0085;
        float sx = clamp(res.x / res.y / 1.6, 0.32, 1.0);   // keep the rings on screen on narrow phones                 // wavelength in screen units
        vec2 ref = vec2(0.10 + tilt.x * 0.05, 0.02 + tilt.y * 0.04);
        float phR = k * dot(uv, ref);
        vec2 f = vec2(cos(phR), sin(phR)) * 0.85;     // reference wave
        for (int i = 0; i < N; i++) {
          float fi = float(i);
          vec3 q = vec3(
            (0.55 * sin(t * (0.050 + fi * 0.011) + fi * 1.7) + 0.18) * sx,
            0.32 * cos(t * (0.043 + fi * 0.009) + fi * 2.3),
            0.30 + 0.12 * sin(t * 0.031 + fi));
          float r = length(vec3(uv - q.xy, q.z));
          float a = 0.16 / r;
          float ph = k * r;
          f += a * vec2(cos(ph), sin(ph));
        }
        float I = dot(f, f);
        float v = smoothstep(0.15, 2.6, I);
        v *= 0.80 + 0.40 * hash(floor(gl_FragCoord.xy * 0.5) + floor(t * 6.0));   // laser speckle
        vec3 col = vec3(1.0, 0.27, 0.14) * v * 0.78 + vec3(1.0, 0.78, 0.45) * pow(v, 4.0) * 0.55;
        float fall = smoothstep(1.25, 0.15, length(uv - vec2(0.35 * sx, 0.08)));
        gl_FragColor = vec4(col * fall, 1.0);
      }`;

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.parentElement.classList.add("hero--static"); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "res");
    const uT = gl.getUniformLocation(prog, "t");
    const uTilt = gl.getUniformLocation(prog, "tilt");

    const target = { x: 0, y: 0 }, tilt = { x: 0, y: 0 };
    const hero = canvas.parentElement;
    const setTarget = (e) => {
      const r = hero.getBoundingClientRect();
      target.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      target.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    hero.addEventListener("pointermove", setTarget, { passive: true });
    hero.addEventListener("pointerdown", setTarget, { passive: true });

    const resize = () => {
      const scale = Math.min(devicePixelRatio || 1, 2) * (innerWidth < 700 ? 0.75 : 0.6);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    addEventListener("resize", resize);
    resize();

    let visible = true, start = performance.now(), raf = 0;
    const frame = (now) => {
      tilt.x += (target.x - tilt.x) * 0.04;
      tilt.y += (target.y - tilt.y) * 0.04;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uT, reduceMotion ? 40 : (now - start) / 1000 + 40);
      gl.uniform2f(uTilt, tilt.x, tilt.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible && !reduceMotion) raf = requestAnimationFrame(frame);
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(frame);
    }).observe(hero);
    if (reduceMotion) {
      hero.addEventListener("pointermove", () => requestAnimationFrame(frame), { passive: true });
    }
    raf = requestAnimationFrame(frame);
  })();

  /* ---------------- tilt by dragging: scrub through the clip ----------------
     Clips are recorded as the plate tilting one way, then back (a loop).
     Dragging across maps the pointer position to the first half of the clip. */
  function attachTilt(surface, video, holder) {
    let target = null, active = false, downX = 0, moved = false, raf = 0;
    const half = () => (video.duration || 0) / 2;

    const step = () => {
      if (target != null && !video.seeking && Math.abs(video.currentTime - target) > 1 / 40) {
        video.currentTime = target;
      }
      if (active) raf = requestAnimationFrame(step);
    };
    const begin = () => {
      if (active || !video.duration) return;
      active = true; video.pause(); holder.classList.add("is-scrubbing");
      raf = requestAnimationFrame(step);
    };
    const end = () => {
      if (!active) return;
      active = false; cancelAnimationFrame(raf); target = null;
      holder.classList.remove("is-scrubbing");
      if (holder.dataset.inview !== "0") video.play().catch(() => {});
    };
    const track = (e) => {
      const r = surface.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      holder.style.setProperty("--tilt", f.toFixed(3));
      target = f * half() * 0.999;
    };

    surface.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { begin(); track(e); } });
    surface.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") end(); });
    surface.addEventListener("pointerdown", (e) => { downX = e.clientX; moved = false; if (e.pointerType !== "mouse") { begin(); track(e); } });
    surface.addEventListener("pointermove", (e) => {
      if (Math.abs(e.clientX - downX) > 8) moved = true;
      if (active) track(e);
    });
    ["pointerup", "pointercancel"].forEach((ev) => surface.addEventListener(ev, (e) => { if (e.pointerType !== "mouse") end(); }));
    // a drag should not count as a click that opens the viewer
    surface.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }, true);
  }

  /* ---------------- placeholder plate (until real media is added) ---------------- */
  function placeholder(seed) {
    const c = document.createElement("canvas");
    const w = 160, h = 200; c.width = w; c.height = h;
    const ctx = c.getContext("2d"), img = ctx.createImageData(w, h);
    const k = 6.2831853 / 3.1, pts = [0, 1, 2].map((i) => [w * (0.3 + 0.4 * Math.sin(seed * 3.1 + i * 2)), h * (0.35 + 0.3 * Math.cos(seed * 1.7 + i)), 60 + 30 * i]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let re = 0.8 * Math.cos(k * x * 0.12), im = 0.8 * Math.sin(k * x * 0.12);
      for (const [px, py, pz] of pts) { const r = Math.hypot(x - px, y - py, pz); re += 22 / r * Math.cos(k * r); im += 22 / r * Math.sin(k * r); }
      const fall = Math.max(0, 1 - Math.hypot(x / w - 0.5, y / h - 0.5) * 1.6);
      const v = Math.min(1, (re * re + im * im) / 3) * fall * 0.55, i = (y * w + x) * 4;
      img.data[i] = 255 * v; img.data[i + 1] = 70 * v; img.data[i + 2] = 36 * v; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /* ---------------- plates grid ---------------- */
  const works = (window.WORKS || []).filter((w) => w && (w.video || w.poster));
  const list = $("#plates");
  const playObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const li = e.target, v = li.querySelector("video");
      li.dataset.inview = e.isIntersecting ? "1" : "0";
      if (!v) return;
      if (e.isIntersecting && !reduceMotion && !li.classList.contains("is-scrubbing")) v.play().catch(() => {});
      else v.pause();
    });
  }, { threshold: 0.25 });

  function mediaFor(w, big) {
    if (w.video) {
      const v = document.createElement("video");
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = big ? "auto" : "metadata";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      if (w.poster) v.poster = w.poster;
      v.src = w.video;
      v.setAttribute("aria-label", w.title + ", video of the hologram being tilted");
      return v;
    }
    const img = new Image();
    img.src = w.poster; img.alt = w.title; img.loading = big ? "eager" : "lazy"; img.decoding = "async";
    return img;
  }

  if (!works.length) {
    for (let i = 0; i < 3; i++) {
      const li = document.createElement("li");
      li.className = "plate plate--soon";
      li.innerHTML = `<div class="plate__btn" aria-hidden="true"><span class="plate__soon">Plate coming soon</span></div>
        <div class="plate__cap"><span class="plate__title">Untitled</span><span class="plate__meta">4 × 5 cm</span></div>`;
      li.querySelector(".plate__btn").prepend(placeholder(i + 1));
      list.append(li);
    }
  }

  works.forEach((w, i) => {
    const li = document.createElement("li");
    li.className = "plate reveal";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "plate__btn";
    btn.setAttribute("aria-label", `Open ${w.title}`);
    const m = mediaFor(w, false);
    btn.append(m);
    btn.addEventListener("click", () => openViewer(i));
    li.append(btn);
    li.insertAdjacentHTML("beforeend",
      `<div class="plate__cap"><span class="plate__title"></span><span class="plate__meta"></span></div>`);
    li.querySelector(".plate__title").textContent = w.title;
    li.querySelector(".plate__meta").textContent = [w.year, w.size].filter(Boolean).join(" · ");
    list.append(li);
    revealObs.observe(li);
    if (m.tagName === "VIDEO") { attachTilt(btn, m, li); playObs.observe(li); }
  });

  /* process clip: play only while visible */
  document.querySelectorAll(".clip video").forEach((v) => {
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !reduceMotion) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.3 }).observe(v);
  });

  /* ---------------- viewer ---------------- */
  const dlg = $("#viewer"), vMedia = $("#viewer-media");
  let current = 0;
  function openViewer(i) {
    current = (i + works.length) % works.length;
    const w = works[current];
    vMedia.replaceChildren();
    const m = mediaFor(w, true);
    vMedia.append(m);
    if (m.tagName === "VIDEO") {
      vMedia.dataset.inview = "1";
      attachTilt(vMedia, m, vMedia);
      if (!reduceMotion) m.play().catch(() => {});
      else m.controls = true;
    }
    $("#viewer-n").textContent = `Plate ${String(current + 1).padStart(2, "0")} / ${String(works.length).padStart(2, "0")}`;
    $("#viewer-title").textContent = w.title;
    $("#viewer-meta").textContent = [w.year, w.size, w.type || TYPE].filter(Boolean).join(" · ");
    $("#viewer-text").textContent = w.text || "";
    $("#viewer-prev").hidden = $("#viewer-next").hidden = works.length < 2;
    if (!dlg.open) dlg.showModal();
  }
  dlg.addEventListener("close", () => vMedia.replaceChildren());
  $("#viewer-close").addEventListener("click", () => dlg.close());
  $("#viewer-prev").addEventListener("click", () => openViewer(current - 1));
  $("#viewer-next").addEventListener("click", () => openViewer(current + 1));
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") openViewer(current - 1);
    if (e.key === "ArrowRight") openViewer(current + 1);
  });
  dlg.addEventListener("click", (e) => { if (e.target === vMedia) dlg.close(); });

})();
