// I build the How it works video's DOM and its one paused GSAP timeline from window.VIDEO,
// which tools/compose.py writes into data.js. Every time in here comes from the voice
// timeline; the only timing this file owns is how long a transition takes (0.2-0.9 s,
// eased). HyperFrames seeks this timeline frame by frame, so nothing reads a clock, nothing
// is random, nothing repeats forever, and every tween that starts later in the video is a
// fromTo with immediateRender off, so a seek to any time renders the same pixels.
(() => {
  const V = window.VIDEO;
  const px = (n) => `${n}px`;

  /** Make an element with an optional class and text, appended to parent. */
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  }

  // Shrink a font size until a caption fits the frame. Measured on a canvas, so nothing
  // reflows; bold is the widest weight a caption uses.
  const ctx = document.createElement("canvas").getContext("2d");
  function fit(text, size, maxWidth) {
    ctx.font = `700 ${size}px "Atkinson Next"`;
    const w = ctx.measureText(text).width;
    return w <= maxWidth ? size : Math.floor((size * maxWidth) / w);
  }

  /** The bone wordmark: "Vyrox" bold and "Security" regular, as on the site's header. */
  function wordmark(parent) {
    const w = el("div", "wordmark", parent, "Vyrox");
    el("span", "", w, " Security");
    return w;
  }

  function build() {
    const tl = gsap.timeline({ paused: true });
    // A tween that runs at time t and is safe to seek into from anywhere.
    const tween = (target, from, to, t) =>
      tl.fromTo(target, from, { ...to, immediateRender: false }, Math.max(0, t));
    const rise = (e, t, y = 22) => {
      gsap.set(e, { opacity: 0 });
      tween(e, { opacity: 0, y }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, t);
    };
    const fadeOut = (e, t, dur = 0.4) => tween(e, { opacity: 1 }, { opacity: 0, duration: dur, ease: "power2.in" }, t - dur);

    // The glow drifts once across the whole cut: slow enough to feel alive, never a loop.
    const glow = document.getElementById("glow");
    tween(glow, { x: -240, y: -120 }, { x: -120, y: -60, duration: V.duration, ease: "none" }, 0);

    // The console shots: each in its window, with its camera keys and outlines.
    const layer = document.getElementById("windows");
    for (const s of Object.values(V.scenes)) {
      const win = el("div", "win", layer);
      win.style.height = px(s.h);
      const img = el("img", "", win);
      img.src = s.png;
      img.alt = "";
      const [a, b] = s.vis;
      const k0 = s.cam[0];
      gsap.set(win, { transformOrigin: "0 0", x: k0.x, y: k0.y, scale: k0.s, opacity: 0 });
      for (let i = 1; i < s.cam.length; i++) {
        const p = s.cam[i - 1], k = s.cam[i];
        tween(win, { x: p.x, y: p.y, scale: p.s }, { x: k.x, y: k.y, scale: k.s, duration: Math.max(0.01, k.dur), ease: k.ease }, k.t);
      }
      tween(win, { opacity: 0 }, { opacity: 1, duration: s.fade, ease: "power2.out" }, a);
      // A shot that hands over to its updated self (decision -> approved, pass -> fail)
      // stays fully up under the new one, so the cut never shows the void through it.
      const next = Object.values(V.scenes).find((o) => o !== s && Math.abs(o.vis[0] - b) < 0.01);
      const outAt = next ? b + next.fade : b;
      tween(win, { opacity: 1 }, { opacity: 0, duration: next ? 0.01 : 0.4, ease: "power2.in" }, outAt - (next ? 0 : 0.2));

      for (const h of s.hl) {
        const e = el("div", "hl", win);
        const [x, y, w, hh] = h.rect;
        Object.assign(e.style, { left: px(x), top: px(y), width: px(w), height: px(hh) });
        gsap.set(e, { opacity: 0 });
        tween(e, { opacity: 0, scale: 1.015 }, { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out" }, h.t_in);
        tween(e, { opacity: 1 }, { opacity: 0, duration: 0.25, ease: "power2.in" }, h.t_out - 0.2);
      }
    }

    const C = document.getElementById("cards");

    // Intro: the mark, then the wordmark, rising on the void.
    const intro = el("div", "layer card", C);
    const mark = el("img", "mark", intro);
    mark.src = "vyrox-mark.png";
    mark.alt = "";
    rise(mark, V.intro.t_in);
    rise(wordmark(intro), V.intro.t_in + 0.25);
    fadeOut(intro, V.intro.t_out);

    // End: the mark and wordmark on "Vyrox.", the line on its chunk, then the call to act.
    const end = el("div", "layer card", C);
    end.id = "end";
    gsap.set(end, { opacity: 0 });
    tl.set(end, { opacity: 1 }, V.end.t_in);
    const endMark = el("img", "mark", end);
    endMark.src = "vyrox-mark.png";
    endMark.alt = "";
    rise(endMark, V.end.t_in);
    rise(wordmark(end), V.end.t_mark);
    const line = el("div", "line", end, "A ");
    el("em", "", line, "person");
    line.appendChild(document.createTextNode(" makes every call."));
    rise(line, V.end.t_line, 18);
    const cta = el("div", "cta", end);
    el("div", "pill", cta, "Request access");
    el("div", "url", cta, "vyrox.dev");
    rise(cta, V.end.t_cta, 14);

    // Chapter tags: number and label, in while the chapter's screen arrives.
    const T = document.getElementById("tags");
    for (const g of V.tags) {
      const e = el("div", "tag", T);
      el("b", "", e, String(g.n).padStart(2, "0"));
      el("span", "", e, g.label);
      gsap.set(e, { opacity: 0 });
      tween(e, { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.5, ease: "power3.out" }, g.t_in);
      fadeOut(e, g.t_out, 0.3);
    }

    // Captions: 1-3 words at a time, each word popping 0.92 -> 1.0 on its timestamp.
    const capLayer = document.getElementById("captions");
    for (const c of V.captions) {
      const box = el("div", "cap", capLayer);
      box.style.fontSize = px(fit(c.words.map((w) => w.text).join("  "), 58, 1500));
      gsap.set(box, { opacity: 0 });
      for (const w of c.words) {
        const s = el("span", w.key ? "w k" : "w", box, w.text);
        gsap.set(s, { opacity: 0, scale: 0.92 });
        tween(s, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.1, ease: "power2.out" }, w.t);
      }
      tl.set(box, { opacity: 1 }, c.t_in);
      tl.set(box, { opacity: 0 }, c.t_out);
    }

    window.__timelines["main"] = tl; // registered only now that the build is complete
  }

  // Measure text only once the fonts are in, then build.
  Promise.all([
    document.fonts.load('700 58px "Atkinson Next"'),
    document.fonts.load('300 64px "Atkinson Next"'),
    document.fonts.load('600 22px "Atkinson Mono"'),
  ]).then(build);
})();
