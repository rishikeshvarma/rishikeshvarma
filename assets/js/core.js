/* =====================================================================
   rishikeshvarma.fun: core behaviour
   nav · reveal · marquees · back-to-top button · typing rotator ·
   custom cursor · tilt cards · copy email · ".fun" easter egg
   ===================================================================== */
(function () {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const RV = (window.RV = { reduced, finePointer, heroVis: 1, listeners: {} });

  RV.on = (ev, fn) => (RV.listeners[ev] = RV.listeners[ev] || []).push(fn);
  RV.emit = (ev, data) => (RV.listeners[ev] || []).forEach((fn) => fn(data));

  /** Run fn(dt, t) on animation frames only while el is near the viewport. */
  RV.loop = function (el, fn, margin) {
    let vis = false, running = false, last = 0;
    const tick = (now) => {
      if (!vis) { running = false; return; }
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      fn(dt, now / 1000);
      requestAnimationFrame(tick);
    };
    new IntersectionObserver(([e]) => {
      vis = e.isIntersecting;
      if (vis && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
    }, { rootMargin: margin || "120px" }).observe(el);
  };

  /* ------------------------------------------------------------------ */
  /* Toast                                                               */
  /* ------------------------------------------------------------------ */
  const toastEl = document.getElementById("toast");
  let toastT;
  RV.toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("show"), 2600);
  };

  /* ------------------------------------------------------------------ */
  /* Nav                                                                 */
  /* ------------------------------------------------------------------ */
  const nav = document.getElementById("nav");
  const toggle = document.getElementById("navToggle");
  toggle.addEventListener("click", () => {
    const open = !nav.classList.contains("is-open");
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  });

  // smooth in-page navigation (no CSS scroll-behavior, so loop jumps stay instant)
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href").slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    const top = id === "top" ? 0 : target.getBoundingClientRect().top + window.scrollY - nav.offsetHeight + 1;
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
    history.replaceState(null, "", "#" + id);
  });

  const navLinks = [...document.querySelectorAll(".nav__links a")];
  const secIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) navLinks.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === "#" + en.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["about", "work", "skills", "journey", "research", "contact"].forEach((id) => {
    const s = document.getElementById(id);
    if (s) secIO.observe(s);
  });

  /* ------------------------------------------------------------------ */
  /* Reveal                                                              */
  /* ------------------------------------------------------------------ */
  const revIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); revIO.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
  RV.reveal = (root) => (root || document).querySelectorAll(".reveal:not(.is-in)").forEach((el) => revIO.observe(el));
  RV.reveal();

  /* ------------------------------------------------------------------ */
  /* Typing rotator (all copies stay in sync for the seamless loop)      */
  /* ------------------------------------------------------------------ */
  const rotEls = [...document.querySelectorAll("[data-rotator]")];
  const phrases = (window.SITE && SITE.rotator) || [];
  if (rotEls.length && phrases.length && !reduced) {
    let pi = 0, ci = phrases[0].length, deleting = false, wait = 1.8;
    let acc = 0, last = performance.now();
    (function step(now) {
      const dt = (now - last) / 1000;
      last = now;
      acc += dt;
      const speed = deleting ? 0.028 : 0.055;
      if (wait > 0) wait -= dt;
      else if (acc > speed) {
        acc = 0;
        const p = phrases[pi];
        if (!deleting) {
          ci++;
          if (ci >= p.length) { ci = p.length; deleting = true; wait = 1.9; }
        } else {
          ci--;
          if (ci <= 0) { ci = 0; deleting = false; pi = (pi + 1) % phrases.length; wait = 0.25; }
        }
        const txt = phrases[pi].slice(0, ci) || "​";
        rotEls.forEach((el) => (el.textContent = txt));
      }
      requestAnimationFrame(step);
    })(last);
  }

  /* ------------------------------------------------------------------ */
  /* Marquees (speed reacts to scroll velocity)                          */
  /* ------------------------------------------------------------------ */
  const marquees = [];
  function setupMarquee(m) {
    const track = m.querySelector(".marquee__track");
    if (!m.dataset.base) m.dataset.base = track.innerHTML;
    const base = m.dataset.base;
    track.innerHTML = base;
    const perUnit = track.children.length;
    let unit = base, reps = 1;
    while (track.scrollWidth < window.innerWidth * 1.1 && reps < 12) { unit += base; reps++; track.innerHTML = unit; }
    track.innerHTML = unit + unit;
    const kids = track.children;
    return { m, track, unit: kids[perUnit * reps].offsetLeft - kids[0].offsetLeft, x: 0, speed: +m.dataset.speed || 40 };
  }
  document.querySelectorAll("[data-marquee]").forEach((m) => marquees.push(setupMarquee(m)));

  let scrollVel = 0, lastY = window.scrollY, lastT = performance.now();
  if (!reduced) {
    (function mq(now) {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      scrollVel *= 0.92;
      for (const q of marquees) {
        const dir = Math.sign(q.speed);
        q.x -= (q.speed + dir * Math.min(Math.abs(scrollVel) * 0.35, 900)) * dt;
        if (q.x <= -q.unit) q.x += q.unit;
        if (q.x > 0) q.x -= q.unit;
        q.track.style.transform = `translate3d(${q.x.toFixed(2)}px,0,0)`;
      }
      requestAnimationFrame(mq);
    })(lastT);
  }

  /* ------------------------------------------------------------------ */
  /* Hero visibility (drives the 3D portrait) + back-to-top button       */
  /* ------------------------------------------------------------------ */
  const heroes = [...document.querySelectorAll("[data-hero]")];
  const toTop = document.getElementById("toTop");

  function heroVisibility() {
    const vh = window.innerHeight;
    let v = 0;
    for (const h of heroes) v = Math.max(v, 1 - Math.min(1, Math.abs(h.getBoundingClientRect().top) / (vh * 0.9)));
    return v;
  }

  function onScroll() {
    const y = window.scrollY;
    const now = performance.now();
    const dt = Math.max(1, now - (onScroll.t || now - 16));
    onScroll.t = now;
    scrollVel = scrollVel * 0.6 + ((y - lastY) / dt) * 1000 * 0.4;
    lastY = y;

    if (toTop) toTop.classList.toggle("show", y > window.innerHeight * 0.8);

    RV.heroVis = heroVisibility();
    RV.emit("hero", RV.heroVis);
    nav.classList.toggle("is-solid", RV.heroVis < 0.85 || nav.classList.contains("is-open"));
    RV.emit("scroll", window.scrollY);
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  if (toTop) toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }));

  /* ------------------------------------------------------------------ */
  /* GitHub: contributions calendar + repository cards                   */
  /* Data comes from assets/js/github-data.js, which a scheduled GitHub  */
  /* Action regenerates (tools/github_data.py).                          */
  /* ------------------------------------------------------------------ */
  const GH = window.GH;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = (iso) => new Date(iso + "T00:00:00Z");
  const fmtDay = (d) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  const plural = (n, w) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`;

  // One calendar per year (Jan 1 - Dec 31), switched with GitHub-style year
  // buttons; the current year shows first. Days still to come stay faint.
  const gh = document.getElementById("gh");
  if (gh && GH && GH.years && GH.years.length) {
    const cal = document.getElementById("ghCal"), months = document.getElementById("ghMonths");
    const sc = document.getElementById("ghScroll"), tip = document.getElementById("ghTip");
    const yearsEl = document.getElementById("ghYears");
    const todayIso = new Date().toISOString().slice(0, 10);
    const thisYear = new Date().getUTCFullYear();
    let Y = null, start = null, pad = 0;

    function render(y, animate) {
      Y = y; start = day(Y.start); pad = start.getUTCDay();   // Jan 1 sits on its weekday row
      const n = Y.counts.length, weeks = Math.ceil((pad + n) / 7);
      const live = Y.year === thisYear;
      const upTo = live ? Math.min(n, Math.round((day(todayIso) - start) / 864e5) + 1) : n; // days so far
      gh.style.setProperty("--weeks", weeks);

      let cells = "", labels = "", lastCol = -9;
      for (let k = 0; k < pad; k++) cells += '<i class="is-pad"></i>';
      for (let i = 0; i < n; i++) {
        const d = new Date(start.getTime() + i * 864e5), w = Math.floor((pad + i) / 7);
        cells += i < upTo ? `<i data-l="${Y.levels[i] || 0}" data-i="${i}" style="--w:${w}"></i>` : `<i data-l="f" style="--w:${w}"></i>`;
        if (d.getUTCDate() === 1 && w - lastCol >= 3) {           // month label over the week its 1st falls in
          labels += `<span style="grid-column:${w + 1}">${MONTHS[d.getUTCMonth()]}</span>`;
          lastCol = w;
        }
      }
      cal.innerHTML = cells;
      months.innerHTML = labels;
      document.getElementById("ghTotal").textContent = Y.total.toLocaleString("en-US");
      document.getElementById("ghTitle").textContent = `${Y.total === 1 ? "contribution" : "contributions"} in ${Y.year}`;
      cal.setAttribute("aria-label", `${plural(Y.total, "contribution")} on GitHub in ${Y.year}`);

      // stats for the chosen year
      const c = Y.counts.slice(0, upTo);
      let longest = 0, run = 0, best = -1;
      c.forEach((v, i) => { run = v ? run + 1 : 0; longest = Math.max(longest, run); if (v && (best < 0 || v > c[best])) best = i; });
      let current = 0, i = c.length - 1;
      if (i >= 0 && !c[i]) i--;                                    // today may still be empty
      while (i >= 0 && c[i]) { current++; i--; }
      document.getElementById("ghStats").innerHTML = [
        live ? ["Current streak", plural(current, "day")] : null,
        ["Longest streak", plural(longest, "day")],
        ["Active days", c.filter(Boolean).length.toLocaleString("en-US")],
        best >= 0 ? ["Best day", `${c[best]} · ${fmtDay(new Date(start.getTime() + best * 864e5)).replace(/, \d+$/, "")}`] : null,
      ].filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

      yearsEl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.y === Y.year)));
      if (animate && !reduced) cal.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 320, easing: "ease-out" });

      // phones: the year is wider than the screen; show the latest weeks (today, for this year)
      requestAnimationFrame(() => {
        const col = Math.floor((pad + upTo - 1) / 7);
        const cell = cal.children[Math.min(cal.children.length - 1, pad + upTo - 1)];
        const right = cell ? cell.offsetLeft + cell.offsetWidth + 40 : sc.scrollWidth;
        sc.scrollLeft = col ? right - sc.clientWidth : 0;
      });
    }

    yearsEl.innerHTML = GH.years.map((y) => `<button type="button" class="gh__year" data-y="${y.year}" aria-pressed="false">${y.year}</button>`).join("");
    yearsEl.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-y]");
      if (b && +b.dataset.y !== Y.year) { tip.classList.remove("show"); render(GH.years.find((y) => y.year === +b.dataset.y), true); }
    });

    // hover / tap a day for its count
    cal.addEventListener("pointerover", (e) => {
      const cell = e.target;
      if (!cell.dataset || !cell.dataset.i) return;
      const k = +cell.dataset.i, n = Y.counts[k];
      tip.textContent = `${n ? plural(n, "contribution") : "No contributions"} on ${fmtDay(new Date(start.getTime() + k * 864e5))}`;
      const r = cell.getBoundingClientRect(), g = gh.getBoundingClientRect();
      const x = Math.min(Math.max(r.left + r.width / 2 - g.left, 90), g.width - 90);
      tip.style.transform = `translate(${x}px, ${r.top - g.top - 8}px) translate(-50%, -100%)`;
      tip.classList.add("show");
    });
    cal.addEventListener("pointerleave", () => tip.classList.remove("show"));

    gh.hidden = false;
    render(GH.years.find((y) => y.year === thisYear) || GH.years[0], false);
  }

  const grid = document.getElementById("builds-grid");
  // the site's own palette for the common languages, GitHub's colour for the rest
  const langColor = { Python: "#c8f135", TypeScript: "#7fb2ff", JavaScript: "#f2d15c" };
  const ago = (iso) => {
    const days = Math.floor((Date.now() - new Date(iso)) / 864e5);
    if (days < 1) return "today";
    if (days < 30) return plural(days, "day") + " ago";
    if (days < 365) return plural(Math.floor(days / 30), "month") + " ago";
    return plural(Math.floor(days / 365), "year") + " ago";
  };
  if (grid && GH && GH.repos && GH.repos.length) {
    const star = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .9l2.2 4.5 4.9.7-3.6 3.5.9 4.9L8 12.2l-4.4 2.3.9-4.9L.9 6.1l4.9-.7z"/></svg>';
    grid.innerHTML = GH.repos.map((r) => `
      <a class="build reveal" href="${esc(r.url)}" target="_blank" rel="noopener" data-cursor="code">
        <div class="build__top"><h4>${esc(r.name)}</h4><svg><use href="#i-arrow"/></svg></div>
        ${r.pinned ? '<span class="build__pin">Pinned</span>' : ""}
        <p>${esc(r.text)}</p>
        <div class="build__meta">
          ${r.lang ? `<span class="lang" style="--c:${esc(langColor[r.lang] || r.color || "#a8a296")}">${esc(r.lang)}</span>` : ""}
          ${r.stars ? `<span class="build__stars">${star}${r.stars}</span>` : ""}
          <span class="build__ago">Updated ${ago(r.pushed)}</span>
        </div>
      </a>`).join("") + `
      <a class="build build--all reveal" href="https://github.com/rishikeshvarma?tab=repositories" target="_blank" rel="noopener" data-cursor="github">
        <b>${GH.ownRepos || ""}</b>
        <span>public repositories<br>See them all on GitHub</span>
        <svg><use href="#i-arrow"/></svg>
      </a>`;
    RV.reveal(grid);
  }

  /* ------------------------------------------------------------------ */
  /* Tilt cards with glare                                               */
  /* ------------------------------------------------------------------ */
  if (finePointer && !reduced) {
    document.querySelectorAll("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.transform = `perspective(900px) rotateY(${(px - 0.5) * 12}deg) rotateX(${(0.5 - py) * 10}deg) translateZ(0)`;
        el.style.setProperty("--gx", px * 100 + "%");
        el.style.setProperty("--gy", py * 100 + "%");
        el.style.setProperty("--go", "1");
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; el.style.setProperty("--go", "0"); });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Custom cursor                                                       */
  /* ------------------------------------------------------------------ */
  if (finePointer && !reduced) {
    const cur = document.querySelector(".cursor");
    const dot = cur.querySelector(".cursor__dot");
    const ring = cur.querySelector(".cursor__ring");
    const label = cur.querySelector(".cursor__label");
    document.body.classList.add("has-cursor");
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, shown = false;
    window.addEventListener("pointermove", (e) => {
      mx = e.clientX; my = e.clientY;
      if (!shown) { shown = true; rx = mx; ry = my; cur.classList.add("is-live"); }
      const t = e.target.closest("[data-cursor], a, button, .cats button");
      const lab = t && t.dataset ? t.dataset.cursor : "";
      cur.classList.toggle("is-hover", !!t);
      cur.classList.toggle("has-label", !!lab);
      label.textContent = lab ? { github: "GitHub", linkedin: "Say hi", visit: "Visit", read: "Read", code: "Code", open: "Open", drag: "Drag", email: "Write", call: "Call", resume: "PDF", top: "Top" }[lab] || lab : "";
    }, { passive: true });
    document.addEventListener("pointerleave", () => cur.classList.remove("is-live"));
    document.addEventListener("pointerenter", () => { if (shown) cur.classList.add("is-live"); });
    // A modal <dialog> opens in the browser's top layer, above every z-index,
    // so the project dialog used to hide this cursor (the native one is off).
    // Make the cursor a manual popover, which lives in the top layer too, and
    // re-raise it whenever a dialog opens: the newest top-layer entry paints last.
    const canPop = typeof cur.showPopover === "function";
    const raise = () => {
      try { if (cur.matches(":popover-open")) cur.hidePopover(); cur.showPopover(); } catch (e) { /* keep going */ }
    };
    if (canPop) { cur.setAttribute("popover", "manual"); raise(); }
    document.querySelectorAll("dialog").forEach((d) => {
      new MutationObserver(() => {
        if (canPop) { if (d.open) raise(); }
        else document.body.classList.toggle("cursor-native", !!document.querySelector("dialog[open]"));
      }).observe(d, { attributes: true, attributeFilter: ["open"] });
    });
    (function follow() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      requestAnimationFrame(follow);
    })();
  }

  /* ------------------------------------------------------------------ */
  /* Copy email                                                          */
  /* ------------------------------------------------------------------ */
  const copyBtn = document.getElementById("copyEmail");
  if (copyBtn) copyBtn.addEventListener("click", async () => {
    const email = copyBtn.dataset.email;
    try { await navigator.clipboard.writeText(email); RV.toast("Email copied ✦ talk soon"); }
    catch (e) { RV.toast(email); }
  });

  /* ------------------------------------------------------------------ */
  /* ".fun" easter egg: type f-u-n anywhere                              */
  /* ------------------------------------------------------------------ */
  let keys = "";
  window.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, textarea, [contenteditable]")) return;
    if (e.key.length !== 1) return;
    keys = (keys + e.key.toLowerCase()).slice(-3);
    if (keys === "fun") {
      keys = "";
      RV.emit("fun");
      RV.toast("You found the .fun part ✦");
      if (RV.heroVis < 0.3) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Resize + boot                                                       */
  /* ------------------------------------------------------------------ */
  let rT;
  window.addEventListener("resize", () => {
    clearTimeout(rT);
    rT = setTimeout(() => {
      for (let i = 0; i < marquees.length; i++) marquees[i] = setupMarquee(marquees[i].m);
      onScroll();
    }, 150);
  });
  const yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();
  RV.onScroll = onScroll;
  requestAnimationFrame(onScroll);
})();
