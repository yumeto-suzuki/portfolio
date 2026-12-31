/**
 * Obsidian Minimal Photography Portfolio Controller
 * - Fixed navigation rail across Home / Works / Archive / Profile
 * - Home displays one large quiet photograph; clicking it or `works` transitions into Works
 * - Works: vertical stack of seamless infinite-loop horizontal filmstrips, strictly manual:
 *     1) Vertical page scroll drives gentle opposite-direction horizontal parallax across rows
 *     2) Direct horizontal drag / trackpad deltaX / Shift+wheel / Arrow keys loop each row infinitely
 *     3) Zero auto-scroll: stops cleanly whenever user stops interacting
 */
(function () {
  "use strict";

  const data = window.PORTFOLIO_DATA;
  if (!data) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Views & DOM
  const views = {
    home: document.getElementById("view-home"),
    works: document.getElementById("view-works"),
    archive: document.getElementById("view-archive"),
    profile: document.getElementById("view-profile")
  };

  const homePhotoBtn = document.getElementById("home-photo-btn");
  const worksScroller = document.getElementById("works-scroller");
  const worksStrips = document.getElementById("works-strips");
  const archiveContent = document.getElementById("archive-content");
  const profileContent = document.getElementById("profile-content");

  // Lightbox DOM
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbTitle = document.getElementById("lb-title");
  const lbCounter = document.getElementById("lb-counter");
  const lbClose = document.getElementById("lb-close");
  const lbPrev = document.getElementById("lb-prev");
  const lbNext = document.getElementById("lb-next");

  // State
  let activeView = "home";
  let heroImgEls = [];
  let heroIndex = 0;
  let heroTimerId = null;
  let stripRows = [];
  let stripResizeObserver = null;
  let rafId = null;
  let lastFrameTime = 0;
  let lastVerticalScroll = 0;
  let hoveredRow = null;
  let lightboxList = [];
  let lightboxIndex = -1;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /* ========================================================================
     1. Build Views
     ======================================================================== */
  function buildSite() {
    document.getElementById("rail-artist-en").textContent = data.artist.nameEn;

    // Build Home full-bleed crossfade images
    const heroSources =
      Array.isArray(data.artist.heroImages) && data.artist.heroImages.length > 0
        ? data.artist.heroImages
        : [data.artist.heroSrc || data.works[0].src];

    homePhotoBtn.innerHTML = "";
    heroImgEls = heroSources.map((src, idx) => {
      const img = document.createElement("img");
      img.className = `home-hero-img${idx === 0 ? " is-visible" : ""}`;
      img.src = src;
      img.alt = data.artist.nameEn;
      img.decoding = "async";
      img.draggable = false;
      homePhotoBtn.appendChild(img);
      return img;
    });

    buildWorksStrips();
    buildArchivePage();
    buildProfilePage();
  }

  function startHeroRotation() {
    stopHeroRotation();
    if (heroImgEls.length <= 1 || activeView !== "home" || document.hidden) return;
    const interval = data.artist.heroIntervalMs || 5000;
    heroTimerId = window.setInterval(() => {
      heroImgEls[heroIndex].classList.remove("is-visible");
      heroIndex = (heroIndex + 1) % heroImgEls.length;
      heroImgEls[heroIndex].classList.add("is-visible");
    }, interval);
  }

  function stopHeroRotation() {
    if (heroTimerId !== null) {
      window.clearInterval(heroTimerId);
      heroTimerId = null;
    }
  }

  function createStripSet(series, rowWorks, tileRefs) {
    const setEl = document.createElement("div");
    setEl.className = "strip-set";
    const eagerAll = rowWorks.length < 10;

    rowWorks.forEach((work, workIdx) => {
      const tileBtn = document.createElement("button");
      tileBtn.type = "button";
      tileBtn.className = `strip-tile aspect-${work.aspect}`;
      if (work.w && work.h) {
        tileBtn.style.aspectRatio = `${work.w} / ${work.h}`;
      }
      tileBtn.dataset.seriesIndex = String(workIdx);
      tileBtn.setAttribute("aria-label", work.title || series.title);

      const img = document.createElement("img");
      img.className = "strip-img";
      img.src = work.src;
      img.alt = work.title || series.title;
      // Short series (<10 items) load eagerly across all clones; longer series eager-load seam boundaries
      const isNearSeam = eagerAll || workIdx < 6 || workIdx >= rowWorks.length - 4;
      img.loading = isNearSeam ? "eager" : "lazy";
      img.decoding = "async";
      img.draggable = false;

      tileBtn.appendChild(img);
      setEl.appendChild(tileBtn);
      tileRefs.push({ tileBtn, img });
    });

    return setEl;
  }

  function ensureSufficientSets(row) {
    if (!row.setWidth || row.setWidth <= 0) return;
    const vpWidth = row.rowEl.clientWidth || window.innerWidth;
    // Always keep enough duplicated sets to cover viewport + 2 full wrap cycles at any screen width
    const neededSets = Math.max(2, Math.ceil(vpWidth / row.setWidth) + 2);
    while (row.setCount < neededSets) {
      const setEl = createStripSet(row.series, row.rowWorks, row.tileRefs);
      row.trackEl.appendChild(setEl);
      row.setCount += 1;
    }
  }

  function buildWorksStrips() {
    worksStrips.innerHTML = "";
    stripRows = [];

    data.series.forEach((series, rowIdx) => {
      const rowWorks = data.works.filter((w) => w.seriesId === series.id);
      if (!rowWorks.length) return;

      // Initial duplicated sets (dynamically expanded in measureStrips if viewport is wider)
      const initialSets = rowWorks.length >= 10 ? 2 : 5;

      const rowEl = document.createElement("div");
      rowEl.className = "strip-row";
      rowEl.dataset.seriesId = series.id;

      const trackEl = document.createElement("div");
      trackEl.className = "strip-track";

      const tileRefs = [];

      for (let rep = 0; rep < initialSets; rep++) {
        trackEl.appendChild(createStripSet(series, rowWorks, tileRefs));
      }

      const labelEl = document.createElement("span");
      labelEl.className = "strip-hover-label";
      labelEl.textContent = series.title;

      rowEl.appendChild(trackEl);
      rowEl.appendChild(labelEl);
      worksStrips.appendChild(rowEl);

      // Stagger initial manual offset per row so compositions feel organic
      const initialOffset = rowIdx === 0 ? 0 : (rowIdx * 170) % 420;
      const rowState = {
        rowEl,
        trackEl,
        firstSetEl: trackEl.querySelector(".strip-set"),
        tileRefs,
        series,
        rowWorks,
        seriesTitle: series.title,
        setCount: initialSets,
        direction: series.direction || 1,
        speed: series.speed || 0.24,
        autoSpeed: series.autoSpeed || 4.5,
        setWidth: 0,
        currentX: initialOffset,
        targetX: initialOffset,
        isDragging: false,
        dragStartX: 0,
        dragOriginX: 0,
        dragMoved: false
      };

      bindRowInteractions(rowState);
      stripRows.push(rowState);
    });

    if (typeof ResizeObserver !== "undefined") {
      if (stripResizeObserver) stripResizeObserver.disconnect();
      stripResizeObserver = new ResizeObserver(() => measureStrips());
      stripRows.forEach((row) => {
        if (row.firstSetEl) stripResizeObserver.observe(row.firstSetEl);
      });
    }
  }

  function buildArchivePage() {
    const groups = [
      { title: "solo exhibitions", items: data.archive.soloExhibitions, key2: "venue" },
      { title: "group exhibitions", items: data.archive.groupExhibitions, key2: "venue" },
      {
        title: data.archive.awards && data.archive.awards.length > 1 ? "awards" : "award",
        items: data.archive.awards,
        key2: "detail"
      },
      { title: "publications", items: data.archive.publications, key2: "detail" }
    ].filter((g) => g.items && g.items.length > 0);

    archiveContent.innerHTML = `
      <h1 class="page-heading">archive</h1>
      <div class="archive-groups">
        ${groups
          .map(
            (g) => `
              <div>
                <h2 class="archive-group-title">${g.title}</h2>
                <ul class="archive-list">
                  ${g.items
                    .map(
                      (item) => `
                        <li class="archive-row">
                          <span class="archive-year">${item.year}</span>
                          <div>
                            <span class="archive-entry-title">${item.title}</span>
                            <span class="archive-entry-sub">${item[g.key2]}</span>
                          </div>
                        </li>`
                    )
                    .join("")}
                </ul>
              </div>`
          )
          .join("")}
      </div>
      <p class="page-copy">${data.artist.copyright}</p>
    `;
  }

  function buildProfilePage() {
    const p = data.profile;
    const a = data.artist;

    profileContent.innerHTML = `
      <h1 class="page-heading">profile</h1>
      <div class="profile-name-block">
        <h2 class="profile-name-ja">${a.nameJa}</h2>
        <p class="profile-name-en">${a.nameEn}</p>
      </div>
      <div class="profile-grid">
        <div>
          <div class="bio-ja">
            ${p.bioJa.map((line) => `<p>${line}</p>`).join("")}
          </div>
          <div class="bio-en">
            ${p.bioEn.map((line) => `<p>${line}</p>`).join("")}
          </div>
        </div>
        <div>
          <div class="profile-block">
            <h3 class="profile-label">education</h3>
            <ul class="simple-list">
              ${p.education.map((e) => `<li>${e.year} &nbsp; ${e.text}</li>`).join("")}
            </ul>
          </div>
          <div class="profile-block">
            <h3 class="profile-label">links</h3>
            <ul class="sns-list">
              ${a.sns
                .map(
                  (s) => `
                    <li>
                      <a class="sns-link-row" href="${s.url}" ${s.url.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>
                        <span class="sns-name">${s.label}</span>
                        <span class="sns-handle">${s.handle}</span>
                      </a>
                    </li>`
                )
                .join("")}
            </ul>
          </div>
        </div>
      </div>
      <p class="page-copy">${a.copyright}</p>
    `;
  }

  /* ========================================================================
     2. Manual Seamless Infinite Horizontal Loop & Subtle Parallax Engine
     ======================================================================== */
  function measureStrips() {
    stripRows.forEach((row) => {
      if (row.firstSetEl) {
        row.setWidth = row.firstSetEl.getBoundingClientRect().width;
        ensureSufficientSets(row);
      }
      renderRow(row);
    });
  }

  function shouldAutoDrift() {
    return (
      activeView === "works" &&
      lightboxIndex === -1 &&
      !document.hidden
    );
  }

  function requestRenderLoop() {
    if (!rafId) {
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    rafId = null;
    const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0), 0.05);
    lastFrameTime = now;

    const autoActive = shouldAutoDrift();
    let needsMore = autoActive;
    const ease = prefersReducedMotion ? 0.4 : 0.11;

    for (let i = 0; i < stripRows.length; i++) {
      const row = stripRows[i];

      // Subtle continuous drift (px/sec, alternating direction per row) unless user is dragging this row
      if (autoActive && !row.isDragging) {
        const drift = row.autoSpeed * row.direction * dt;
        row.targetX += drift;
        row.currentX += drift;
      }

      const diff = row.targetX - row.currentX;
      if (Math.abs(diff) > 0.15) {
        row.currentX += diff * ease;
        needsMore = true;
      } else if (row.currentX !== row.targetX) {
        row.currentX = row.targetX;
      }
      renderRow(row);
    }

    if (needsMore) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function renderRow(row) {
    if (!row.setWidth || row.setWidth <= 0) return;

    // Seamless infinite wrap within [0, setWidth)
    const wrapped = ((row.currentX % row.setWidth) + row.setWidth) % row.setWidth;
    row.trackEl.style.transform = `translate3d(${(-wrapped).toFixed(2)}px, 0, 0)`;

    if (prefersReducedMotion) return;

    // Subtle clamped inner parallax per visible tile (zero edge gaps guaranteed)
    const vpWidth = row.rowEl.clientWidth || 1;
    const vpCenter = vpWidth * 0.5;

    for (let i = 0; i < row.tileRefs.length; i++) {
      const { tileBtn, img } = row.tileRefs[i];
      const tileLeft = tileBtn.offsetLeft - wrapped;
      const tileW = tileBtn.offsetWidth;

      // Sliding preload: gently promote tiles within 1 viewport width on either side
      if (tileLeft + tileW > -vpWidth && tileLeft < vpWidth * 2) {
        if (img.loading === "lazy") {
          img.loading = "eager";
        }
      }

      if (tileLeft + tileW < -80 || tileLeft > vpWidth + 80) continue;

      const tileCenter = tileLeft + tileW * 0.5;
      const norm = clamp((tileCenter - vpCenter) / (vpWidth * 0.65), -1, 1);
      // Scale is 1.10 -> 5% overhang per side -> safely clamp within 4.0%
      const maxShift = tileW * 0.04;
      const shift = clamp(norm * -14, -maxShift, maxShift);
      img.style.transform = `translate3d(${shift.toFixed(2)}px, 0, 0) scale(1.1)`;
    }
  }

  function bindRowInteractions(row) {
    row.rowEl.addEventListener("pointerenter", () => {
      hoveredRow = row;
    });
    row.rowEl.addEventListener("pointerleave", () => {
      if (hoveredRow === row) hoveredRow = null;
    });

    // Direct horizontal drag to loop manually
    function endDrag() {
      if (!row.isDragging) return;
      row.isDragging = false;
      row.rowEl.classList.remove("is-dragging");
      window.setTimeout(() => {
        row.dragMoved = false;
      }, 40);
      if (shouldAutoDrift()) requestRenderLoop();
    }

    row.rowEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      row.isDragging = true;
      row.dragMoved = false;
      row.dragStartX = e.clientX;
      row.dragOriginX = row.targetX;
      row.rowEl.classList.add("is-dragging");
    });

    window.addEventListener("pointermove", (e) => {
      if (!row.isDragging) return;
      const dx = e.clientX - row.dragStartX;
      if (Math.abs(dx) > 6) {
        row.dragMoved = true;
      }
      if (row.dragMoved) {
        row.targetX = row.dragOriginX - dx * 1.25;
        requestRenderLoop();
      }
    });

    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    window.addEventListener("blur", endDrag);

    // Trackpad horizontal swipe, Shift + Wheel, OR standard vertical wheel when page doesn't scroll vertically
    row.rowEl.addEventListener(
      "wheel",
      (e) => {
        if (activeView !== "works" || lightboxIndex !== -1) return;
        const canScrollVertically =
          worksScroller.scrollHeight - worksScroller.clientHeight > 4;
        const horizontalIntent =
          Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;

        if (!horizontalIntent && canScrollVertically) return;

        e.preventDefault();
        const rawDelta =
          Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const mult = e.deltaMode === 1 ? 30 : 1.05;
        row.targetX += rawDelta * mult;
        requestRenderLoop();
      },
      { passive: false }
    );

    // Click tile -> Lightbox within this series (ignore if user just dragged)
    row.rowEl.addEventListener("click", (e) => {
      if (row.dragMoved) return;
      const tile = e.target.closest(".strip-tile");
      if (!tile) return;
      openLightbox(row.rowWorks, Number(tile.dataset.seriesIndex), row.seriesTitle);
    });
  }

  /* ========================================================================
     3. Global Events (Vertical Scroll -> Gentle Row Parallax, Nav, Lightbox)
     ======================================================================== */
  function bindGlobalEvents() {
    // Manual vertical scroll of the Works page gently shifts each strip horizontally
    worksScroller.addEventListener(
      "scroll",
      () => {
        if (activeView !== "works") return;
        const currentY = worksScroller.scrollTop;
        const deltaY = currentY - lastVerticalScroll;
        lastVerticalScroll = currentY;
        if (deltaY === 0) return;

        stripRows.forEach((row) => {
          row.targetX += deltaY * row.speed * row.direction;
        });
        requestRenderLoop();
      },
      { passive: true }
    );

    // Home large photo click -> transitions cleanly into Works
    homePhotoBtn.addEventListener("click", () => switchView("works"));

    // Navigation buttons (Left rail)
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-view]");
      if (!btn) return;
      switchView(btn.dataset.view);
    });

    // Keyboard navigation
    window.addEventListener("keydown", (e) => {
      if (lightboxIndex !== -1) {
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowRight") stepLightbox(1);
        if (e.key === "ArrowLeft") stepLightbox(-1);
        return;
      }

      if (activeView === "works" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault();
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const targets = hoveredRow ? [hoveredRow] : stripRows;
        targets.forEach((row) => {
          row.targetX += dir * 240 * (hoveredRow ? 1 : row.direction);
        });
        requestRenderLoop();
      }
    });

    // Lightbox buttons
    lbClose.addEventListener("click", closeLightbox);
    lbPrev.addEventListener("click", () => stepLightbox(-1));
    lbNext.addEventListener("click", () => stepLightbox(1));
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    window.addEventListener("hashchange", syncViewFromHash);
    window.addEventListener("resize", measureStrips);
    window.addEventListener("load", measureStrips);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopHeroRotation();
      } else {
        if (activeView === "home") startHeroRotation();
        if (shouldAutoDrift()) requestRenderLoop();
      }
    });
  }

  /* ========================================================================
     4. View Switching (Fixed Rail Remains Unchanged) & Lightbox
     ======================================================================== */
  function switchView(nextView, skipHash) {
    if (!views[nextView]) nextView = "home";
    activeView = nextView;
    document.body.dataset.activeView = nextView;

    Object.entries(views).forEach(([key, el]) => {
      const isActive = key === nextView;
      el.classList.toggle("is-active", isActive);
      el.setAttribute("aria-hidden", String(!isActive));
    });

    document.querySelectorAll(".rail-link").forEach((link) => {
      link.classList.toggle("is-active", link.dataset.view === nextView);
    });

    if (nextView === "home") {
      startHeroRotation();
    } else {
      stopHeroRotation();
    }

    if (nextView === "works") {
      // Measure once visible to ensure accurate setWidth, then start gentle drift
      window.requestAnimationFrame(() => {
        measureStrips();
        if (shouldAutoDrift()) requestRenderLoop();
      });
    } else if (nextView === "archive" || nextView === "profile") {
      views[nextView].scrollTop = 0;
    }

    if (!skipHash) {
      const targetHash = nextView === "home" ? "" : `#${nextView}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, "", targetHash || window.location.pathname);
      }
    }
  }

  function syncViewFromHash() {
    const hash = window.location.hash.replace("#", "");
    if (hash === "works" || hash === "archive" || hash === "profile") {
      switchView(hash, true);
    } else {
      switchView("home", true);
    }
  }

  function openLightbox(list, index, fallbackTitle) {
    if (!list || index < 0 || index >= list.length) return;
    lightboxList = list;
    lightboxIndex = index;
    const work = lightboxList[index];

    lbImg.classList.remove("is-loaded");
    lbImg.onload = () => lbImg.classList.add("is-loaded");
    lbImg.src = work.src;
    lbImg.alt = work.title || fallbackTitle || "";
    if (lbImg.complete) lbImg.classList.add("is-loaded");

    lbTitle.textContent = work.title || fallbackTitle || "";
    lbCounter.textContent = `${String(index + 1).padStart(2, "0")} | ${String(lightboxList.length).padStart(2, "0")}`;

    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
  }

  function stepLightbox(dir) {
    if (lightboxIndex === -1 || !lightboxList.length) return;
    openLightbox(lightboxList, (lightboxIndex + dir + lightboxList.length) % lightboxList.length);
  }

  function closeLightbox() {
    lightboxIndex = -1;
    lightboxList = [];
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    if (shouldAutoDrift()) requestRenderLoop();
  }

  /* ========================================================================
     5. Initialize
     ======================================================================== */
  buildSite();
  bindGlobalEvents();
  syncViewFromHash();
  measureStrips();
})();
