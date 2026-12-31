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
  const lbStage = lightbox.querySelector(".lb-stage");
  const lbImg = document.getElementById("lb-img");
  const lbTitle = document.getElementById("lb-title");
  const lbCounter = document.getElementById("lb-counter");
  const lbClose = document.getElementById("lb-close");
  const lbPrev = document.getElementById("lb-prev");
  const lbNext = document.getElementById("lb-next");

  // State
  let activeView = "home";
  let hasInitializedView = false;
  let viewTransitionTimer = null;
  let heroImgEls = [];
  let heroPanTrack = null;
  let heroPanFirstSet = null;
  let heroPanFirstImgs = [];
  let heroPanX = 0;
  let heroPanRafId = null;
  let heroPanLastTime = 0;
  let heroIndex = 0;
  let heroTimerId = null;
  let stripRows = [];
  let stripResizeObserver = null;
  let preloadQueueTimer = null;
  let rafId = null;
  let lastFrameTime = 0;
  let lastVerticalScroll = 0;
  let hoveredRow = null;
  let lightboxList = [];
  let lightboxIndex = -1;
  let lbWheelAccum = 0;
  let lbWheelLockUntil = 0;
  let lbWheelResetTimer = null;
  let lbSwipeActive = false;
  let lbSwipeStartX = 0;
  let lbSwipeDeltaX = 0;
  let lbSuppressBackdropClose = false;

  const TILE_GAP = 2;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /* ========================================================================
     1. Build Views
     ======================================================================== */
  function buildSite() {
    document.getElementById("rail-artist-en").textContent = data.artist.nameEn;

    // Build Home full-bleed crossfade images (Desktop / Landscape)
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

    // Build Home continuous horizontal scroll track (Mobile / Portrait)
    heroPanTrack = document.createElement("div");
    heroPanTrack.className = "home-pan-track";
    heroPanFirstImgs = [];

    for (let rep = 0; rep < 2; rep++) {
      const setEl = document.createElement("div");
      setEl.className = "home-pan-set";
      heroSources.forEach((src) => {
        const img = document.createElement("img");
        img.className = "home-pan-img";
        img.src = src;
        img.alt = data.artist.nameEn;
        img.decoding = "async";
        img.draggable = false;
        setEl.appendChild(img);
        if (rep === 0) heroPanFirstImgs.push(img);
      });
      if (rep === 0) heroPanFirstSet = setEl;
      heroPanTrack.appendChild(setEl);
    }
    homePhotoBtn.appendChild(heroPanTrack);

    buildWorksStrips();
    buildArchivePage();
    buildProfilePage();
  }

  function isPortraitHomeMode() {
    return window.innerHeight > window.innerWidth || window.innerWidth <= 860;
  }

  function stopHeroPan() {
    if (heroPanRafId !== null) {
      window.cancelAnimationFrame(heroPanRafId);
      heroPanRafId = null;
    }
  }

  function tickHeroPan(now) {
    heroPanRafId = null;
    if (activeView !== "home" || document.hidden || !isPortraitHomeMode()) return;

    const dt = Math.min(Math.max((now - heroPanLastTime) / 1000, 0), 0.05);
    heroPanLastTime = now;

    const setWidth = heroPanFirstSet ? heroPanFirstSet.getBoundingClientRect().width : 0;
    const count = heroPanFirstImgs.length;
    if (setWidth > 0 && count > 0) {
      const secPerImage = (data.artist.heroPanIntervalMs || 12000) / 1000;
      const totalCycleSec = secPerImage * count;
      const pxPerSec = setWidth / totalCycleSec;
      heroPanX = (heroPanX + pxPerSec * dt) % setWidth;
      heroPanTrack.style.transform = `translate3d(${(-heroPanX).toFixed(2)}px, 0, 0)`;
    }

    heroPanRafId = window.requestAnimationFrame(tickHeroPan);
  }

  function startHeroPan() {
    stopHeroPan();
    if (!heroPanTrack || activeView !== "home" || document.hidden || !isPortraitHomeMode()) return;
    heroPanLastTime = performance.now();
    heroPanRafId = window.requestAnimationFrame(tickHeroPan);
  }

  function syncHomeMode() {
    const portrait = isPortraitHomeMode();
    document.body.classList.toggle("home-portrait-scroll", portrait);

    if (activeView !== "home" || document.hidden) {
      stopHeroRotation();
      stopHeroPan();
      return;
    }

    if (portrait) {
      stopHeroRotation();
      startHeroPan();
    } else {
      stopHeroPan();
      startHeroRotation();
    }
  }

  function startHeroRotation() {
    stopHeroRotation();
    if (heroImgEls.length <= 1 || activeView !== "home" || document.hidden || isPortraitHomeMode()) return;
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

  function getWorkAspectRatio(work) {
    if (work.w && work.h) return work.w / work.h;
    if (work.aspect === "portrait") return 3 / 4;
    if (work.aspect === "square") return 1;
    return 3 / 2;
  }

  function createTileItem(series, work, workIdx, eager) {
    const tileBtn = document.createElement("button");
    tileBtn.type = "button";
    tileBtn.className = "strip-tile";
    tileBtn.dataset.seriesIndex = String(workIdx);
    tileBtn.setAttribute("aria-label", work.title || series.title);

    const img = document.createElement("img");
    img.className = "strip-img";
    img.src = work.src;
    img.alt = work.title || series.title;
    img.loading = eager ? "eager" : "lazy";
    img.decoding = "async";
    img.draggable = false;

    tileBtn.appendChild(img);
    return {
      tileBtn,
      img,
      work,
      ratio: getWorkAspectRatio(work),
      baseX: 0,
      width: 0,
      visible: true
    };
  }

  function layoutRowRing(row) {
    const rowH = row.rowEl.clientHeight || 220;
    const vpWidth = row.rowEl.clientWidth || window.innerWidth;

    // Compute exact single-cycle width and max tile width at current row height
    let singleCycleWidth = 0;
    let maxTileW = 0;
    for (let i = 0; i < row.rowWorks.length; i++) {
      const w = Math.max(40, Math.round(rowH * getWorkAspectRatio(row.rowWorks[i])));
      singleCycleWidth += w + TILE_GAP;
      if (w > maxTileW) maxTileW = w;
    }
    if (singleCycleWidth <= 0) return;

    // Ensure total ring width strictly exceeds viewport + 2 tile buffers so no tile ever wraps while visible
    const minRingWidth = vpWidth + maxTileW * 2 + 320;
    const neededCycles = Math.max(1, Math.ceil(minRingWidth / singleCycleWidth));
    const eagerAll = row.rowWorks.length < 10;

    // Rebuild tile list only if cycle count changed (e.g. initial build or drastic resize)
    if (row.cycleCount !== neededCycles) {
      row.trackEl.innerHTML = "";
      row.tiles = [];
      row.cycleCount = neededCycles;

      for (let c = 0; c < neededCycles; c++) {
        for (let i = 0; i < row.rowWorks.length; i++) {
          const isNearStartOrEnd =
            eagerAll || (c === 0 && i < 6) || (c === neededCycles - 1 && i >= row.rowWorks.length - 4);
          const tile = createTileItem(row.series, row.rowWorks[i], i, isNearStartOrEnd);
          row.trackEl.appendChild(tile.tileBtn);
          row.tiles.push(tile);
        }
      }
    }

    // Assign exact integer positions along the seamless ring (zero subpixel drift)
    let cursor = 0;
    let widest = 0;
    for (let i = 0; i < row.tiles.length; i++) {
      const tile = row.tiles[i];
      const w = Math.max(40, Math.round(rowH * tile.ratio));
      tile.width = w;
      tile.baseX = cursor;
      tile.tileBtn.style.width = `${w}px`;
      cursor += w + TILE_GAP;
      if (w > widest) widest = w;
    }

    row.totalWidth = cursor;
    row.maxTileWidth = widest;
  }

  function startGentleBackgroundPreload() {
    if (preloadQueueTimer !== null) return;
    const lazyImgs = [];
    stripRows.forEach((row) => {
      row.tiles.forEach((t) => {
        if (t.img.loading === "lazy") lazyImgs.push(t.img);
      });
    });
    if (!lazyImgs.length) return;

    let idx = 0;
    preloadQueueTimer = window.setInterval(() => {
      if (activeView !== "works" || document.hidden) return;
      const batchEnd = Math.min(idx + 2, lazyImgs.length);
      for (; idx < batchEnd; idx++) {
        lazyImgs[idx].loading = "eager";
      }
      if (idx >= lazyImgs.length) {
        window.clearInterval(preloadQueueTimer);
        preloadQueueTimer = null;
      }
    }, 120);
  }

  function buildWorksStrips() {
    worksStrips.innerHTML = "";
    stripRows = [];

    data.series.forEach((series, rowIdx) => {
      const rowWorks = data.works.filter((w) => w.seriesId === series.id);
      if (!rowWorks.length) return;

      const rowEl = document.createElement("div");
      rowEl.className = "strip-row";
      rowEl.dataset.seriesId = series.id;

      const trackEl = document.createElement("div");
      trackEl.className = "strip-track";

      const labelEl = document.createElement("span");
      labelEl.className = "strip-hover-label";
      labelEl.textContent = series.title;

      rowEl.appendChild(trackEl);
      rowEl.appendChild(labelEl);
      worksStrips.appendChild(rowEl);

      // Stagger initial offset per row
      const initialOffset = rowIdx === 0 ? 0 : (rowIdx * 170) % 420;
      const rowState = {
        rowEl,
        trackEl,
        tiles: [],
        series,
        rowWorks,
        seriesTitle: series.title,
        cycleCount: 0,
        totalWidth: 0,
        maxTileWidth: 0,
        direction: series.direction || 1,
        speed: series.speed || 0.24,
        autoSpeed: series.autoSpeed || 4.5,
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
      stripResizeObserver.observe(worksScroller);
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
      layoutRowRing(row);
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
    const totalW = row.totalWidth;
    if (!totalW || totalW <= 0) return;

    const vpWidth = row.rowEl.clientWidth || window.innerWidth;
    const vpCenter = vpWidth * 0.5;
    const wrapThreshold = totalW - row.maxTileWidth - 160;
    const preloadMargin = vpWidth * 1.5;

    for (let i = 0; i < row.tiles.length; i++) {
      const tile = row.tiles[i];

      // Exact per-tile ring position: never wraps while anywhere near the viewport
      let x = ((tile.baseX - row.currentX) % totalW + totalW) % totalW;
      if (x > wrapThreshold) {
        x -= totalW;
      }

      // Gently eager-load tiles approaching either edge of the viewport
      if (x + tile.width > -preloadMargin && x < vpWidth + preloadMargin) {
        if (tile.img.loading === "lazy") {
          tile.img.loading = "eager";
        }
      }

      const isVisible = x + tile.width > -80 && x < vpWidth + 80;
      if (!isVisible) {
        if (tile.visible) {
          tile.visible = false;
          tile.tileBtn.style.visibility = "hidden";
        }
        continue;
      }

      if (!tile.visible) {
        tile.visible = true;
        tile.tileBtn.style.visibility = "visible";
      }

      tile.tileBtn.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

      if (!prefersReducedMotion) {
        const tileCenter = x + tile.width * 0.5;
        const norm = clamp((tileCenter - vpCenter) / (vpWidth * 0.65), -1, 1);
        const maxShift = tile.width * 0.04;
        const shift = clamp(norm * -14, -maxShift, maxShift);
        tile.img.style.transform = `translate3d(${shift.toFixed(2)}px, 0, 0) scale(1.1)`;
      }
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

    // Lightbox buttons & backdrop click
    lbClose.addEventListener("click", closeLightbox);
    lbPrev.addEventListener("click", () => stepLightbox(-1));
    lbNext.addEventListener("click", () => stepLightbox(1));
    lightbox.addEventListener("click", (e) => {
      if (lbSuppressBackdropClose) return;
      if (e.target === lightbox) closeLightbox();
    });

    // Lightbox horizontal scroll (trackpad swipe / mouse wheel -> step 1 photo cleanly)
    lightbox.addEventListener(
      "wheel",
      (e) => {
        if (lightboxIndex === -1) return;
        e.preventDefault();

        const now = performance.now();
        if (now < lbWheelLockUntil) return;

        const rawDelta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const mult = e.deltaMode === 1 ? 30 : 1;
        lbWheelAccum += rawDelta * mult;

        if (lbWheelResetTimer !== null) window.clearTimeout(lbWheelResetTimer);
        lbWheelResetTimer = window.setTimeout(() => {
          lbWheelAccum = 0;
          lbWheelResetTimer = null;
        }, 160);

        if (Math.abs(lbWheelAccum) >= 45) {
          const dir = lbWheelAccum > 0 ? 1 : -1;
          lbWheelAccum = 0;
          lbWheelLockUntil = now + 420;
          stepLightbox(dir);
        }
      },
      { passive: false }
    );

    // Lightbox touch / pointer horizontal swipe
    function endLightboxSwipe() {
      if (!lbSwipeActive) return;
      lbSwipeActive = false;
      lbStage.classList.remove("is-swiping");
      lbImg.style.transform = "translate3d(0, 0, 0)";

      if (Math.abs(lbSwipeDeltaX) >= 48) {
        lbSuppressBackdropClose = true;
        stepLightbox(lbSwipeDeltaX < 0 ? 1 : -1);
        window.setTimeout(() => {
          lbSuppressBackdropClose = false;
        }, 80);
      }
      lbSwipeDeltaX = 0;
    }

    lightbox.addEventListener("pointerdown", (e) => {
      if (lightboxIndex === -1) return;
      if (e.target.closest("button")) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      lbSwipeActive = true;
      lbSwipeStartX = e.clientX;
      lbSwipeDeltaX = 0;
      lbStage.classList.add("is-swiping");
    });

    window.addEventListener("pointermove", (e) => {
      if (!lbSwipeActive) return;
      lbSwipeDeltaX = e.clientX - lbSwipeStartX;
      const damp = clamp(lbSwipeDeltaX * 0.35, -72, 72);
      lbImg.style.transform = `translate3d(${damp.toFixed(1)}px, 0, 0)`;
    });

    window.addEventListener("pointerup", endLightboxSwipe);
    window.addEventListener("pointercancel", endLightboxSwipe);

    window.addEventListener("hashchange", syncViewFromHash);
    window.addEventListener("resize", () => {
      syncHomeMode();
      measureStrips();
    });
    window.addEventListener("load", () => {
      syncHomeMode();
      measureStrips();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopHeroRotation();
        stopHeroPan();
      } else {
        syncHomeMode();
        if (shouldAutoDrift()) requestRenderLoop();
      }
    });
  }

  /* ========================================================================
     4. View Switching (Fixed Rail Remains Unchanged) & Lightbox
     ======================================================================== */
  function activateView(nextView) {
    if (nextView === "works") {
      measureStrips();
    } else if (nextView === "archive" || nextView === "profile") {
      views[nextView].scrollTop = 0;
    }

    Object.entries(views).forEach(([key, el]) => {
      const isActive = key === nextView;
      el.classList.toggle("is-active", isActive);
      el.setAttribute("aria-hidden", String(!isActive));
    });

    syncHomeMode();

    if (nextView === "works") {
      startGentleBackgroundPreload();
      if (shouldAutoDrift()) requestRenderLoop();
    }
  }

  function switchView(nextView, skipHash) {
    if (!views[nextView]) nextView = "home";

    const isInitial = !hasInitializedView;
    const isSameView = !isInitial && nextView === activeView && viewTransitionTimer === null;
    if (isSameView) return;

    hasInitializedView = true;
    activeView = nextView;
    document.body.dataset.activeView = nextView;

    document.querySelectorAll(".rail-link").forEach((link) => {
      link.classList.toggle("is-active", link.dataset.view === nextView);
    });

    if (!skipHash) {
      const targetHash = nextView === "home" ? "" : `#${nextView}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, "", targetHash || window.location.pathname);
      }
    }

    if (viewTransitionTimer !== null) {
      window.clearTimeout(viewTransitionTimer);
      viewTransitionTimer = null;
    }

    if (isInitial || prefersReducedMotion) {
      activateView(nextView);
      return;
    }

    // Quiet two-step fade: fade out outgoing view to dark ground, then gently fade in (~0.32s)
    stopHeroRotation();
    stopHeroPan();
    Object.values(views).forEach((el) => {
      el.classList.remove("is-active");
      el.setAttribute("aria-hidden", "true");
    });

    viewTransitionTimer = window.setTimeout(() => {
      viewTransitionTimer = null;
      activateView(nextView);
    }, 280);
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

    lbImg.style.transform = "translate3d(0, 0, 0)";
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
