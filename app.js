// 8Ball Visuals: rack-and-break intro, frame counter, caption flip, lightbox.
// The page works without this file: every photo, caption and link is in the HTML.
(() => {
  "use strict";

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frames = [...document.querySelectorAll(".frame")];
  const total = String(frames.length).padStart(2, "0");
  const slugOf = (frame) => frame.querySelector("img").getAttribute("src").match(/img\/(.+)-full\.jpg$/)[1];

  // ---------- Rack: 12 frames + the 8-ball in a 5-row triangle, back corners pocketed ----------
  const rack = document.querySelector(".rack");
  const breakBtn = document.querySelector("[data-break]");
  const hero = document.querySelector(".hero");
  const ROWS = [1, 2, 3, 4, 3];
  const EIGHT_AT = 4; // row 3, middle: where the 8-ball sits in a real rack
  let next = 0;
  let slot = 0;
  ROWS.forEach((count) => {
    const row = document.createElement("div");
    row.className = "rack-row";
    for (let i = 0; i < count; i++, slot++) {
      let ball;
      if (slot === EIGHT_AT) {
        ball = document.createElement("span");
        ball.className = "eight";
        ball.setAttribute("aria-hidden", "true");
      } else {
        const frame = frames[next++];
        ball = document.createElement("a");
        ball.href = `#${frame.id}`;
        ball.setAttribute("aria-label", `${frame.dataset.title}, ${frame.dataset.date}`);
        const img = document.createElement("img");
        img.src = `assets/img/${slugOf(frame)}-thumb.webp`;
        img.alt = "";
        img.width = 80;
        img.height = 80;
        img.decoding = "async";
        ball.append(img);
      }
      // Each ball flies off on its own vector when the rack breaks.
      const angle = Math.random() * Math.PI * 2;
      const dist = 280 + Math.random() * 420;
      ball.style.setProperty("--dx", `${Math.round(Math.cos(angle) * dist)}px`);
      ball.style.setProperty("--dy", `${Math.round(Math.sin(angle) * dist * 0.6 + 260)}px`);
      ball.style.setProperty("--rot", `${Math.round(Math.random() * 720 - 360)}deg`);
      row.append(ball);
    }
    rack.append(row);
  });

  const setBroken = (broken) => {
    if (reduceMotion || broken === rack.classList.contains("is-broken")) return;
    rack.classList.toggle("is-broken", broken);
    breakBtn.innerHTML = broken ? 'Re-rack <span aria-hidden="true">↺</span>' : 'Break <span aria-hidden="true">→</span>';
  };
  breakBtn.addEventListener("click", () => {
    // Re-rack: back to the top, where the scroll handler racks the balls again.
    if (rack.classList.contains("is-broken")) {
      holdUntil = 0; // the scroll handler re-racks once we're back near the top
      scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      return;
    }
    setBroken(true);
    holdUntil = performance.now() + 1500; // don't let the smooth scroll's first frames re-rack it
    setTimeout(syncRack, 1550); // then catch up with wherever the reader ended up
    const go = () => document.getElementById("pics").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    reduceMotion ? go() : setTimeout(go, 450);
  });
  // Scrolling a third of the way past the hero breaks the rack; coming back to the top re-racks it.
  let ticking = false;
  let holdUntil = 0;
  const syncRack = () => { if (performance.now() >= holdUntil) setBroken(scrollY > hero.offsetHeight * 0.35); };
  addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { syncRack(); ticking = false; });
  }, { passive: true });

  // ---------- HUD frame counter + chapter nav state ----------
  const hud = document.querySelector(".hud-frame");
  const hudFor = (frame) => {
    const n = frame.querySelector(".n").textContent.split("/")[0];
    return `${n}/${total} · ${frame.dataset.title} · ${frame.dataset.date}`;
  };
  const navLinks = [...document.querySelectorAll(".bar nav a")];
  const visible = new Map();
  const frameObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.set(e.target, e.intersectionRatio) : visible.delete(e.target)));
    // The frame nearest the middle of the screen wins.
    let best = null;
    let bestDist = Infinity;
    visible.forEach((_, frame) => {
      const r = frame.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - innerHeight / 2);
      if (d < bestDist) { bestDist = d; best = frame; }
    });
    hud.textContent = best ? hudFor(best) : `00/${total} · 8Ball Visuals`;
    const chapter = best?.closest(".chapter")?.id ?? (document.getElementById("book").getBoundingClientRect().top < innerHeight / 2 ? "book" : null);
    navLinks.forEach((a) => (a.hash === `#${chapter}` ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  frames.forEach((f) => frameObserver.observe(f));

  // ---------- Caption flip: ask the 8-ball ----------
  document.querySelectorAll(".ask").forEach((btn) => {
    const caption = document.getElementById(btn.getAttribute("aria-controls"));
    const label = btn.querySelector(".sr");
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      caption.classList.toggle("is-open", open);
      label.textContent = open ? "Hide the caption for this frame" : "Show the caption for this frame";
    });
  });

  // ---------- Lightbox ----------
  const dialog = document.querySelector(".lightbox");
  const lbImg = dialog.querySelector(".lb-img");
  const lbCap = dialog.querySelector(".lb-cap");
  let current = 0;
  const show = (i) => {
    current = (i + frames.length) % frames.length;
    const img = frames[current].querySelector(".photo img");
    const webp = frames[current].querySelector("source").srcset.split(",").pop().trim().split(" ")[0];
    lbImg.src = webp;
    lbImg.alt = img.alt;
    lbImg.width = Number(img.getAttribute("width"));
    lbImg.height = Number(img.getAttribute("height"));
    lbCap.textContent = hudFor(frames[current]);
  };
  frames.forEach((frame, i) => {
    frame.querySelector(".photo").addEventListener("click", (e) => {
      e.preventDefault(); // without JS the link opens the full-size JPEG instead
      show(i);
      dialog.showModal();
    });
  });
  dialog.querySelector(".lb-prev").addEventListener("click", () => show(current - 1));
  dialog.querySelector(".lb-next").addEventListener("click", () => show(current + 1));
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(current - 1);
    if (e.key === "ArrowRight") show(current + 1);
  });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  // Return focus to the photo now in view, which may not be the one that opened the viewer.
  // The browser restores focus to the opener after "close" fires, so move it on the next frame.
  dialog.addEventListener("close", () => requestAnimationFrame(() => frames[current].querySelector(".photo").focus()));
  let touchX = null;
  dialog.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  dialog.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  // ---------- Reveal on scroll (once per element) ----------
  if (!reduceMotion) {
    const targets = document.querySelectorAll(".chapter-head, .shot, .frame figcaption, .pull, .triptych-quote, .book > *");
    const revealer = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        revealer.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    targets.forEach((t) => { t.classList.add("reveal"); revealer.observe(t); });
  }
})();
