/**
 * Obsidian Minimal Photography Portfolio Controller (Performance Optimized)
 * - Unified single requestAnimationFrame loop with framerate-independent delta-time & exponential damping
 * - On-demand view construction so Home never downloads offscreen Works images
 * - Separated lightweight list thumbnails (srcset/sizes) vs untouched high-res lightbox originals
 * - Per-tile circular ring buffer with IntersectionObserver offscreen pause & zero forced reflows
 * - Deduplicated global pointer listeners, passive listeners, and sequential image decode preloading
 */
(function () {
  "use strict";

  const data = window.PORTFOLIO_DATA;
  if (!data) return;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let prefersReducedMotion = reducedMotionQuery.matches;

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

  // Constants
  const TILE_GAP = 2;
  const DAMPING_LAMBDA = 8.5; // Framerate-independent exponential smoothing rate (60Hz & 120Hz identical)

  // State
  let activeView = "home";
  let hasInitializedView = false;
  let viewTransitionTimer = null;

  // Home state (constructs ONLY the active mode: landscape crossfade OR portrait pan)
  let homeBuiltMode = null; // "landscape" | "portrait" | null
  let heroSources = [];
  let heroImgEls = [];
  let heroIndex = 0;
  let heroTimerId = null;
  let heroPanTrack = null;
  let heroPanFirstSet = null;
  let heroPanSetWidth = 0;
  let heroPanX = 0;
  let heroPanResizeObserver = null;

  // Works state (constructed lazily on first entry into Works)
  let worksBuilt = false;
  let stripRows = [];
  let stripResizeObserver = null;
  let rowIntersectionObserver = null;
  let activeDragRow = null;
  let hoveredRow = null;
  let lastVerticalScroll = 0;
  let preloadRunning = false;
  let preloadQueue = [];

  // Unified rAF loop state
  let masterRafId = null;
  let lastFrameTime = 0;

  // Lightbox state
  let lightboxList = [];
  let lightboxIndex = -1;
  let lbRequestId = 0;
  let lbBusy = false;
  let lbSwapTimer = null;
  let lbRevealTimer = null;
  let lbWheelAccum = 0;
  let lbWheelGestureLocked = false;
  let lbWheelLastDir = 0;
  let lbWheelLastTime = 0;
  let lbWheelTriggerTime = 0;
  let lbWheelMinAbs = Infinity;
  let lbWheelResetTimer = null;
  let lbSwipeActive = false;
  let lbSwipeStartX = 0;
  let lbSwipeDeltaX = 0;
  let lbSuppressBackdropClose = false;
  const lbPreloadCache = new Set();

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function isPortraitHomeMode() {
    return window.innerHeight > window.innerWidth || window.innerWidth <= 860;
  }

  /* ========================================================================
     1. Image Variant Helpers (Originals Remain Untouched for Lightbox / 4K)
     ======================================================================== */
  function getWorkAspectRatio(work) {
    if (work.w && work.h) return work.w / work.h;
    if (work.aspect === "portrait") return 3 / 4;
    if (work.aspect === "square") return 1;
    return 3 / 2;
  }

  function getHeroVariant1600(originalSrc) {
    const clean = originalSrc.split("?")[0];
    const match = clean.match(/^assets\/images\/(home-hero(?:-\d+)?)\.jpg$/);
    return match ? `assets/images/hero/${match[1]}-1600.jpg` : null;
  }

  function getThumbVariants(work) {
    const clean = work.src.split("?")[0];
    const prefix = "assets/images/";
    if (!clean.startsWith(prefix)) return null;
    const rel = clean.slice(prefix.length);
    const ratio = getWorkAspectRatio(work);
    const smW = Math.max(120, Math.round(360 * ratio));
    const mdW = Math.max(240, Math.round(640 * ratio));
    return {
      smSrc: `${prefix}thumbs-sm/${rel}`,
      mdSrc: `${prefix}thumbs/${rel}`,
      smW,
      mdW
    };
  }

  function applyHeroResponsiveAttrs(img, originalSrc, isPrimary, sizesAttr) {
    const mdSrc = getHeroVariant1600(originalSrc);
    img.decoding = "async";
    img.draggable = false;
    if (isPrimary) {
      img.loading = "eager";
      img.fetchPriority = "high";
    } else {
      img.loading = "eager";
      img.fetchPriority = "low";
    }
    if (mdSrc) {
      img.srcset = `${mdSrc} 1600w, ${originalSrc} 3400w`;
      img.sizes = sizesAttr;
      img.src = mdSrc;
    } else {
      img.src = originalSrc;
    }
  }

  /* ========================================================================
     2. Build Lightweight Core & Mode-Specific Home DOM
     ======================================================================== */
  function buildSite() {
    document.getElementById("rail-artist-en").textContent = data.artist.nameEn;

    heroSources =
      Array.isArray(data.artist.heroImages) && data.artist.heroImages.length > 0
        ? data.artist.heroImages
        : [data.artist.heroSrc || data.works[0].src];

    buildArchivePage();
    buildProfilePage();
  }

  function buildHomeForCurrentMode() {
    const mode = isPortraitHomeMode() ? "portrait" : "landscape";
    if (homeBuiltMode === mode) return;

    // Tear down previous Home DOM so unused mode images occupy 0 DOM nodes & 0 decoded memory
    stopHeroRotation();
    if (heroPanResizeObserver) {
      heroPanResizeObserver.disconnect();
      heroPanResizeObserver = null;
    }
    homePhotoBtn.innerHTML = "";
    heroImgEls = [];
    heroPanTrack = null;
    heroPanFirstSet = null;
    heroPanSetWidth = 0;
    homeBuiltMode = mode;

    document.body.classList.toggle("home-portrait-scroll", mode === "portrait");

    if (mode === "landscape") {
      // Load 1st hero immediately with high priority; defer 2nd & 3rd slightly so LCP is uncontested
      heroImgEls = heroSources.map((src, idx) => {
        const img = document.createElement("img");
        img.className = `home-hero-img${idx === heroIndex ? " is-visible" : ""}`;
        img.alt = data.artist.nameEn;
        if (idx === heroIndex) {
          applyHeroResponsiveAttrs(img, src, true, "100vw");
        } else {
          img.dataset.pendingHeroSrc = src;
        }
        homePhotoBtn.appendChild(img);
        return img;
      });

      // Stage remaining hero images cleanly after first paint
      const hydrateOtherHeroes = () => {
        if (homeBuiltMode !== "landscape") return;
        heroImgEls.forEach((img) => {
          const pending = img.dataset.pendingHeroSrc;
          if (pending) {
            delete img.dataset.pendingHeroSrc;
            applyHeroResponsiveAttrs(img, pending, false, "100vw");
          }
        });
      };
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(hydrateOtherHeroes, { timeout: 1200 });
      } else {
        window.setTimeout(hydrateOtherHeroes, 600);
      }
    } else {
      // Portrait / Mobile mode: horizontal pan track (150vh covers 3:2 photo width at full height)
      heroPanTrack = document.createElement("div");
      heroPanTrack.className = "home-pan-track";

      const updatePanWidth = () => {
        if (heroPanFirstSet) {
          heroPanSetWidth = heroPanFirstSet.getBoundingClientRect().width;
        }
      };

      const repeatCount = prefersReducedMotion ? 1 : 2;
      for (let rep = 0; rep < repeatCount; rep++) {
        const setEl = document.createElement("div");
        setEl.className = "home-pan-set";
        heroSources.forEach((src, idx) => {
          const img = document.createElement("img");
          img.className = "home-pan-img";
          img.alt = data.artist.nameEn;
          applyHeroResponsiveAttrs(img, src, rep === 0 && idx === 0, "150vh");
          if (rep === 0) {
            img.addEventListener("load", updatePanWidth, { once: true, passive: true });
          }
          setEl.appendChild(img);
        });
        if (rep === 0) heroPanFirstSet = setEl;
        heroPanTrack.appendChild(setEl);
      }

      homePhotoBtn.appendChild(heroPanTrack);
      updatePanWidth();

      if (typeof ResizeObserver !== "undefined" && heroPanFirstSet) {
        heroPanResizeObserver = new ResizeObserver(updatePanWidth);
        heroPanResizeObserver.observe(heroPanFirstSet);
      }
    }
  }

  function startHeroRotation() {
    stopHeroRotation();
    if (
      heroImgEls.length <= 1 ||
      activeView !== "home" ||
      document.hidden ||
      homeBuiltMode !== "landscape" ||
      prefersReducedMotion
    ) {
      return;
    }
    const interval = data.artist.heroIntervalMs || 5000;
    heroTimerId = window.setInterval(() => {
      const nextIdx = (heroIndex + 1) % heroImgEls.length;
      const nextImg = heroImgEls[nextIdx];
      if (nextImg.dataset.pendingHeroSrc) {
        const pending = nextImg.dataset.pendingHeroSrc;
        delete nextImg.dataset.pendingHeroSrc;
        applyHeroResponsiveAttrs(nextImg, pending, false, "100vw");
      }
      heroImgEls[heroIndex].classList.remove("is-visible");
      heroIndex = nextIdx;
      nextImg.classList.add("is-visible");
    }, interval);
  }

  function stopHeroRotation() {
    if (heroTimerId !== null) {
      window.clearInterval(heroTimerId);
      heroTimerId = null;
    }
  }

  function syncHomeMode() {
    if (activeView !== "home") {
      stopHeroRotation();
      return;
    }
    buildHomeForCurrentMode();
    if (document.hidden) {
      stopHeroRotation();
      return;
    }
    if (homeBuiltMode === "portrait") {
      stopHeroRotation();
      requestMasterLoop();
    } else {
      startHeroRotation();
    }
  }

  /* ========================================================================
     3. Works Strips: Lazy Construction, Ring Buffer, IntersectionObserver
     ======================================================================== */
  function assignThumbImage(tile, eager) {
    if (tile.srcAssigned) return;
    tile.srcAssigned = true;
    const { img, work } = tile;
    const variants = getThumbVariants(work);
    const sizesVal = `${Math.max(120, tile.width || 300)}px`;

    img.loading = eager ? "eager" : "lazy";
    img.decoding = "async";
    if (variants) {
      img.srcset = `${variants.smSrc} ${variants.smW}w, ${variants.mdSrc} ${variants.mdW}w`;
      img.sizes = sizesVal;
      img.src = variants.smSrc;
    } else {
      img.src = work.src;
    }
  }

  function createTileItem(series, work, workIdx) {
    const tileBtn = document.createElement("button");
    tileBtn.type = "button";
    tileBtn.className = "strip-tile";
    tileBtn.dataset.seriesIndex = String(workIdx);
    tileBtn.setAttribute("aria-label", work.title || series.title);

    const img = document.createElement("img");
    img.className = "strip-img";
    img.alt = work.title || series.title;
    img.decoding = "async";
    img.draggable = false;
    if (work.w && work.h) {
      img.width = work.w;
      img.height = work.h;
    }

    tileBtn.appendChild(img);
    return {
      tileBtn,
      img,
      work,
      ratio: getWorkAspectRatio(work),
      baseX: 0,
      width: 0,
      visible: true,
      srcAssigned: false,
      lastRenderedX: NaN,
      lastParallax: NaN
    };
  }

  function layoutRowRing(row) {
    const rowH = row.rowEl.clientHeight || 220;
    const vpWidth = row.rowEl.clientWidth || window.innerWidth;
    row.vpWidth = vpWidth;

    let singleCycleWidth = 0;
    let maxTileW = 0;
    for (let i = 0; i < row.rowWorks.length; i++) {
      const w = Math.max(40, Math.round(rowH * getWorkAspectRatio(row.rowWorks[i])));
      singleCycleWidth += w + TILE_GAP;
      if (w > maxTileW) maxTileW = w;
    }
    if (singleCycleWidth <= 0) return;

    const minRingWidth = vpWidth + maxTileW * 2 + 320;
    const neededCycles = Math.max(1, Math.ceil(minRingWidth / singleCycleWidth));

    if (row.cycleCount !== neededCycles) {
      row.trackEl.innerHTML = "";
      row.tiles = [];
      row.cycleCount = neededCycles;

      const frag = document.createDocumentFragment();
      for (let c = 0; c < neededCycles; c++) {
        for (let i = 0; i < row.rowWorks.length; i++) {
          const tile = createTileItem(row.series, row.rowWorks[i], i);
          frag.appendChild(tile.tileBtn);
          row.tiles.push(tile);
        }
      }
      row.trackEl.appendChild(frag);
    }

    let cursor = 0;
    let widest = 0;
    for (let i = 0; i < row.tiles.length; i++) {
      const tile = row.tiles[i];
      const w = Math.max(40, Math.round(rowH * tile.ratio));
      if (tile.width !== w) {
        tile.width = w;
        tile.tileBtn.style.width = `${w}px`;
        if (tile.srcAssigned && tile.img.srcset) {
          tile.img.sizes = `${Math.max(120, w)}px`;
        }
      }
      tile.baseX = cursor;
      tile.lastRenderedX = NaN;
      cursor += w + TILE_GAP;
      if (w > widest) widest = w;
    }

    row.totalWidth = cursor;
    row.maxTileWidth = widest;
  }

  function enqueueSequentialPreload() {
    if (!worksBuilt) return;
    preloadQueue = [];
    stripRows.forEach((row) => {
      row.tiles.forEach((tile) => {
        if (!tile.srcAssigned) preloadQueue.push(tile);
      });
    });
    pumpPreloadQueue();
  }

  function pumpPreloadQueue() {
    if (preloadRunning || !preloadQueue.length) return;
    if (activeView !== "works" || document.hidden) return;
    preloadRunning = true;

    const batch = [];
    while (batch.length < 2 && preloadQueue.length) {
      const tile = preloadQueue.shift();
      if (!tile.srcAssigned) batch.push(tile);
    }

    if (!batch.length) {
      preloadRunning = false;
      return;
    }

    const promises = batch.map((tile) => {
      assignThumbImage(tile, true);
      if (typeof tile.img.decode === "function") {
        return tile.img.decode().catch(() => {});
      }
      return Promise.resolve();
    });

    Promise.all(promises).then(() => {
      preloadRunning = false;
      if (preloadQueue.length && activeView === "works" && !document.hidden) {
        window.setTimeout(pumpPreloadQueue, 80);
      }
    });
  }

  function ensureWorksBuilt() {
    if (worksBuilt) return;
    worksBuilt = true;
    worksStrips.innerHTML = "";
    stripRows = [];

    const frag = document.createDocumentFragment();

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
      frag.appendChild(rowEl);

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
        vpWidth: 0,
        inViewport: true,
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

      bindRowLocalEvents(rowState);
      stripRows.push(rowState);
    });

    worksStrips.appendChild(frag);

    if (typeof ResizeObserver !== "undefined") {
      if (stripResizeObserver) stripResizeObserver.disconnect();
      stripResizeObserver = new ResizeObserver(() => measureStrips());
      stripResizeObserver.observe(worksScroller);
    }

    if (typeof IntersectionObserver !== "undefined") {
      if (rowIntersectionObserver) rowIntersectionObserver.disconnect();
      rowIntersectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const row = stripRows.find((r) => r.rowEl === entry.target);
            if (row) row.inViewport = entry.isIntersecting;
          });
        },
        { root: worksScroller, rootMargin: "120px 0px" }
      );
      stripRows.forEach((row) => rowIntersectionObserver.observe(row.rowEl));
    }
  }

  function measureStrips() {
    if (!worksBuilt) return;
    stripRows.forEach((row) => {
      layoutRowRing(row);
      renderRow(row, true);
    });
  }

  /* ========================================================================
     4. Archive & Profile Pages
     ======================================================================== */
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
     5. Unified Single requestAnimationFrame Engine (60Hz & 120Hz Identical)
     ======================================================================== */
  function shouldWorksDrift() {
    return (
      !prefersReducedMotion &&
      worksBuilt &&
      activeView === "works" &&
      lightboxIndex === -1 &&
      !document.hidden
    );
  }

  function shouldHomePan() {
    return (
      !prefersReducedMotion &&
      activeView === "home" &&
      homeBuiltMode === "portrait" &&
      heroPanTrack !== null &&
      !document.hidden
    );
  }

  function requestMasterLoop() {
    if (masterRafId === null) {
      lastFrameTime = performance.now();
      masterRafId = window.requestAnimationFrame(masterTick);
    }
  }

  function masterTick(now) {
    masterRafId = null;
    const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0), 0.05);
    lastFrameTime = now;

    let needsMore = false;

    // Branch A: Portrait / Mobile Home continuous pan
    if (shouldHomePan()) {
      if (heroPanSetWidth <= 0 && heroPanFirstSet) {
        heroPanSetWidth = heroPanFirstSet.getBoundingClientRect().width;
      }
      if (heroPanSetWidth > 0 && heroSources.length > 0) {
        const secPerImage = (data.artist.heroPanIntervalMs || 12000) / 1000;
        const pxPerSec = heroPanSetWidth / (secPerImage * heroSources.length);
        heroPanX = (heroPanX + pxPerSec * dt) % heroPanSetWidth;
        heroPanTrack.style.transform = `translate3d(${(-heroPanX).toFixed(2)}px, 0, 0)`;
      }
      needsMore = true;
    }

    // Branch B: Works filmstrips (auto-drift + framerate-independent manual inertia)
    if (worksBuilt && activeView === "works" && !document.hidden) {
      const autoDrift = shouldWorksDrift();
      if (autoDrift) needsMore = true;

      // Exponential decay factor ensures identical feel at 60Hz, 90Hz, 120Hz, 144Hz
      const decay = prefersReducedMotion ? 1 : 1 - Math.exp(-DAMPING_LAMBDA * dt);

      for (let i = 0; i < stripRows.length; i++) {
        const row = stripRows[i];
        if (!row.inViewport && !row.isDragging) continue;

        let moved = false;
        if (autoDrift && !row.isDragging) {
          const drift = row.autoSpeed * row.direction * dt;
          row.targetX += drift;
          row.currentX += drift;
          moved = true;
        }

        const diff = row.targetX - row.currentX;
        if (Math.abs(diff) > 0.15) {
          row.currentX += diff * decay;
          moved = true;
          needsMore = true;
        } else if (row.currentX !== row.targetX) {
          row.currentX = row.targetX;
          moved = true;
        }

        if (moved) renderRow(row, false);
      }
    }

    if (needsMore) {
      masterRafId = window.requestAnimationFrame(masterTick);
    }
  }

  function renderRow(row, force) {
    const totalW = row.totalWidth;
    if (!totalW || totalW <= 0) return;

    const vpWidth = row.vpWidth || window.innerWidth;
    const vpCenter = vpWidth * 0.5;
    const wrapThreshold = totalW - row.maxTileWidth - 160;
    const preloadMargin = vpWidth * 0.85;

    for (let i = 0; i < row.tiles.length; i++) {
      const tile = row.tiles[i];

      let x = ((tile.baseX - row.currentX) % totalW + totalW) % totalW;
      if (x > wrapThreshold) {
        x -= totalW;
      }

      // Assign thumbnail src only for tiles within near-viewport range (prevents burst loading)
      if (!tile.srcAssigned && x + tile.width > -preloadMargin && x < vpWidth + preloadMargin) {
        assignThumbImage(tile, true);
      }

      const isVisible = x + tile.width > -60 && x < vpWidth + 60;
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

      const roundedX = Math.round(x * 100) / 100;
      if (force || roundedX !== tile.lastRenderedX) {
        tile.lastRenderedX = roundedX;
        tile.tileBtn.style.transform = `translate3d(${roundedX}px, 0, 0)`;
      }

      if (!prefersReducedMotion) {
        const tileCenter = x + tile.width * 0.5;
        const norm = clamp((tileCenter - vpCenter) / (vpWidth * 0.65), -1, 1);
        const maxShift = tile.width * 0.04;
        const shift = Math.round(clamp(norm * -14, -maxShift, maxShift) * 100) / 100;
        if (force || shift !== tile.lastParallax) {
          tile.lastParallax = shift;
          tile.img.style.transform = `translate3d(${shift}px, 0, 0) scale(1.1)`;
        }
      }
    }
  }

  /* ========================================================================
     6. Deduplicated Event Handling (Passive Listeners Where Appropriate)
     ======================================================================== */
  function bindRowLocalEvents(row) {
    row.rowEl.addEventListener(
      "pointerenter",
      () => {
        hoveredRow = row;
      },
      { passive: true }
    );
    row.rowEl.addEventListener(
      "pointerleave",
      () => {
        if (hoveredRow === row) hoveredRow = null;
      },
      { passive: true }
    );

    row.rowEl.addEventListener(
      "pointerdown",
      (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        activeDragRow = row;
        row.isDragging = true;
        row.dragMoved = false;
        row.dragStartX = e.clientX;
        row.dragOriginX = row.targetX;
        row.rowEl.classList.add("is-dragging");
      },
      { passive: true }
    );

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
        const mult = e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 300 : 1.05;
        row.targetX += rawDelta * mult;
        requestMasterLoop();
      },
      { passive: false }
    );

    row.rowEl.addEventListener("click", (e) => {
      if (row.dragMoved) return;
      const tile = e.target.closest(".strip-tile");
      if (!tile) return;
      openLightbox(row.rowWorks, Number(tile.dataset.seriesIndex), row.seriesTitle);
    });
  }

  function endActiveRowDrag() {
    const row = activeDragRow;
    if (!row || !row.isDragging) return;
    activeDragRow = null;
    row.isDragging = false;
    row.rowEl.classList.remove("is-dragging");
    window.setTimeout(() => {
      row.dragMoved = false;
    }, 40);
    if (shouldWorksDrift()) requestMasterLoop();
  }

  function bindGlobalEvents() {
    // Single deduplicated set of window drag listeners for all rows + lightbox
    window.addEventListener(
      "pointermove",
      (e) => {
        if (lbSwipeActive) {
          lbSwipeDeltaX = e.clientX - lbSwipeStartX;
          const damp = clamp(lbSwipeDeltaX * 0.35, -72, 72);
          lbImg.style.transform = `translate3d(${damp.toFixed(1)}px, 0, 0)`;
          return;
        }
        if (!activeDragRow || !activeDragRow.isDragging) return;
        const dx = e.clientX - activeDragRow.dragStartX;
        if (Math.abs(dx) > 6) activeDragRow.dragMoved = true;
        if (activeDragRow.dragMoved) {
          activeDragRow.targetX = activeDragRow.dragOriginX - dx * 1.25;
          requestMasterLoop();
        }
      },
      { passive: true }
    );

    const handlePointerEnd = () => {
      endActiveRowDrag();
      endLightboxSwipe();
    };
    window.addEventListener("pointerup", handlePointerEnd, { passive: true });
    window.addEventListener("pointercancel", handlePointerEnd, { passive: true });
    window.addEventListener("blur", handlePointerEnd, { passive: true });

    worksScroller.addEventListener(
      "scroll",
      () => {
        if (activeView !== "works" || !worksBuilt) return;
        const currentY = worksScroller.scrollTop;
        const deltaY = currentY - lastVerticalScroll;
        lastVerticalScroll = currentY;
        if (deltaY === 0) return;

        stripRows.forEach((row) => {
          row.targetX += deltaY * row.speed * row.direction;
        });
        requestMasterLoop();
      },
      { passive: true }
    );

    homePhotoBtn.addEventListener("click", () => switchView("works"));

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-view]");
      if (!btn) return;
      switchView(btn.dataset.view);
    });

    window.addEventListener("keydown", (e) => {
      if (lightboxIndex !== -1) {
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowRight") stepLightbox(1);
        if (e.key === "ArrowLeft") stepLightbox(-1);
        return;
      }

      if (activeView === "works" && worksBuilt && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault();
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const targets = hoveredRow ? [hoveredRow] : stripRows;
        targets.forEach((row) => {
          row.targetX += dir * 240 * (hoveredRow ? 1 : row.direction);
        });
        requestMasterLoop();
      }
    });

    // Lightbox controls
    lbClose.addEventListener("click", closeLightbox);
    lbPrev.addEventListener("click", () => stepLightbox(-1));
    lbNext.addEventListener("click", () => stepLightbox(1));
    lightbox.addEventListener("click", (e) => {
      if (lbSuppressBackdropClose) return;
      if (e.target === lightbox) closeLightbox();
    });

    lightbox.addEventListener(
      "wheel",
      (e) => {
        if (lightboxIndex === -1) return;
        e.preventDefault();

        const now = performance.now();
        const rawDelta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const mult = e.deltaMode === 1 ? 30 : 1;
        const delta = rawDelta * mult;
        const absDelta = Math.abs(delta);
        if (absDelta < 0.5) return;

        const dir = delta > 0 ? 1 : -1;
        const gapMs = now - lbWheelLastTime;
        lbWheelLastTime = now;

        // Track minimum delta during inertia decay to distinguish genuine new gestures (re-acceleration)
        if (lbWheelGestureLocked && absDelta < lbWheelMinAbs) {
          lbWheelMinAbs = absDelta;
        }

        // Reject any movement while the image is still loading or fading in
        if (lbBusy) {
          lbWheelAccum = 0;
          return;
        }

        // Unlock previous scroll gesture cleanly if:
        // 1) wheel stream paused (>= 120ms), 2) direction reversed,
        // 3) user re-accelerated a new swipe after decay, or 4) enough time passed since last trigger with intentional input
        if (lbWheelGestureLocked) {
          const paused = gapMs >= 120;
          const reversed = dir !== lbWheelLastDir;
          const reaccelerated = absDelta >= 18 && absDelta > lbWheelMinAbs + 12;
          const newIntentAfterSettle = now - lbWheelTriggerTime >= 850 && absDelta >= 18 && gapMs >= 50;

          if (paused || reversed || reaccelerated || newIntentAfterSettle) {
            lbWheelGestureLocked = false;
            lbWheelAccum = 0;
          } else {
            return;
          }
        }

        // Reset accumulation if direction flips mid-gesture
        if (lbWheelAccum !== 0 && (lbWheelAccum > 0 ? 1 : -1) !== dir) {
          lbWheelAccum = 0;
        }
        lbWheelAccum += delta;

        if (lbWheelResetTimer !== null) window.clearTimeout(lbWheelResetTimer);
        lbWheelResetTimer = window.setTimeout(() => {
          lbWheelAccum = 0;
          lbWheelResetTimer = null;
        }, 140);

        if (Math.abs(lbWheelAccum) >= 32) {
          lbWheelAccum = 0;
          lbWheelGestureLocked = true;
          lbWheelLastDir = dir;
          lbWheelTriggerTime = now;
          lbWheelMinAbs = absDelta;
          stepLightbox(dir);
        }
      },
      { passive: false }
    );

    lightbox.addEventListener(
      "pointerdown",
      (e) => {
        if (lightboxIndex === -1 || lbBusy) return;
        if (e.target.closest("button")) return;
        if (e.button !== 0 && e.pointerType === "mouse") return;
        lbSwipeActive = true;
        lbSwipeStartX = e.clientX;
        lbSwipeDeltaX = 0;
        lbStage.classList.add("is-swiping");
      },
      { passive: true }
    );

    window.addEventListener("hashchange", syncViewFromHash, { passive: true });
    window.addEventListener(
      "resize",
      () => {
        if (activeView === "home") syncHomeMode();
        if (worksBuilt) measureStrips();
      },
      { passive: true }
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) {
          stopHeroRotation();
        } else {
          if (activeView === "home") syncHomeMode();
          if (shouldWorksDrift()) {
            requestMasterLoop();
            pumpPreloadQueue();
          }
        }
      },
      { passive: true }
    );

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", (e) => {
        prefersReducedMotion = e.matches;
        if (activeView === "home") {
          homeBuiltMode = null;
          syncHomeMode();
        }
        if (worksBuilt) measureStrips();
        if (shouldWorksDrift() || shouldHomePan()) requestMasterLoop();
      });
    }
  }

  /* ========================================================================
     7. View Switching (Smooth 1s Fade-In) & High-Res Lightbox
     ======================================================================== */
  function activateView(nextView) {
    if (nextView === "works") {
      ensureWorksBuilt();
      measureStrips();
    } else if (nextView === "archive" || nextView === "profile") {
      views[nextView].scrollTop = 0;
    }

    Object.entries(views).forEach(([key, el]) => {
      const isActive = key === nextView;
      el.classList.toggle("is-active", isActive);
      el.setAttribute("aria-hidden", String(!isActive));
    });

    if (nextView === "home") {
      syncHomeMode();
    } else {
      stopHeroRotation();
    }

    if (nextView === "works") {
      enqueueSequentialPreload();
      if (shouldWorksDrift()) requestMasterLoop();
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

    // Prepare Works DOM during the quiet 280ms fade-out so thumbnails begin arriving before fade-in
    if (nextView === "works") {
      ensureWorksBuilt();
      measureStrips();
    }

    stopHeroRotation();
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

  function preloadLightboxNeighbor(list, idx) {
    if (!list || list.length <= 1) return;
    const item = list[(idx + list.length) % list.length];
    if (!item || lbPreloadCache.has(item.src)) return;
    lbPreloadCache.add(item.src);
    const pre = new Image();
    pre.decoding = "async";
    pre.src = item.src;
    if (typeof pre.decode === "function") pre.decode().catch(() => {});
  }

  function setLightboxBusy(busy) {
    lbBusy = busy;
    lightbox.classList.toggle("is-busy", busy);
  }

  function loadLightboxImage(list, index, fallbackTitle) {
    const work = list[index];
    const reqId = ++lbRequestId;
    let revealed = false;

    if (lbRevealTimer !== null) {
      window.clearTimeout(lbRevealTimer);
      lbRevealTimer = null;
    }

    lbImg.style.transform = "translate3d(0, 0, 0)";
    lbImg.classList.remove("is-loaded");

    const reveal = () => {
      if (revealed || reqId !== lbRequestId || lightboxIndex !== index) return;
      revealed = true;
      // Double rAF guarantees the opacity: 0 state paints before starting the 1s fade-in
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (reqId !== lbRequestId || lightboxIndex !== index) return;
          lbImg.classList.add("is-loaded");
          // Release lock once the ease-out 1s fade-in reaches visual completion (~96% opacity at 700ms)
          const unlockMs = prefersReducedMotion ? 140 : 700;
          lbRevealTimer = window.setTimeout(() => {
            lbRevealTimer = null;
            if (reqId === lbRequestId) setLightboxBusy(false);
          }, unlockMs);
        });
      });
    };

    lbImg.onload = reveal;
    lbImg.onerror = reveal;
    lbImg.src = work.src;
    lbImg.alt = work.title || fallbackTitle || "";

    if (typeof lbImg.decode === "function") {
      lbImg.decode().then(reveal).catch(reveal);
    } else if (lbImg.complete) {
      reveal();
    }

    lbTitle.textContent = work.title || fallbackTitle || "";
    lbCounter.textContent = `${String(index + 1).padStart(2, "0")} | ${String(list.length).padStart(2, "0")}`;

    // Quietly pre-decode immediate neighbors so next/prev transition has zero decode stutter
    preloadLightboxNeighbor(list, index + 1);
    preloadLightboxNeighbor(list, index - 1);
  }

  function openLightbox(list, index, fallbackTitle, isStep) {
    if (!list || index < 0 || index >= list.length) return;
    if (lbSwapTimer !== null) {
      window.clearTimeout(lbSwapTimer);
      lbSwapTimer = null;
    }
    if (lbRevealTimer !== null) {
      window.clearTimeout(lbRevealTimer);
      lbRevealTimer = null;
    }

    const wasOpen = lightboxIndex !== -1;
    lightboxList = list;
    lightboxIndex = index;
    setLightboxBusy(true);

    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");

    if (isStep && wasOpen && !prefersReducedMotion) {
      // Quietly fade out current photo (0.24s), then load & fade in the next photo over 1.0s
      lbRequestId++;
      lbImg.style.transform = "translate3d(0, 0, 0)";
      lbImg.classList.remove("is-loaded");
      lbSwapTimer = window.setTimeout(() => {
        lbSwapTimer = null;
        loadLightboxImage(list, index, fallbackTitle);
      }, 240);
    } else {
      loadLightboxImage(list, index, fallbackTitle);
    }
  }

  function stepLightbox(dir) {
    if (lightboxIndex === -1 || !lightboxList.length || lbBusy) return;
    openLightbox(lightboxList, (lightboxIndex + dir + lightboxList.length) % lightboxList.length, lbTitle.textContent, true);
  }

  function closeLightbox() {
    if (lbSwapTimer !== null) {
      window.clearTimeout(lbSwapTimer);
      lbSwapTimer = null;
    }
    if (lbRevealTimer !== null) {
      window.clearTimeout(lbRevealTimer);
      lbRevealTimer = null;
    }
    if (lbWheelResetTimer !== null) {
      window.clearTimeout(lbWheelResetTimer);
      lbWheelResetTimer = null;
    }
    lbRequestId++;
    lbWheelAccum = 0;
    lbWheelGestureLocked = false;
    lbWheelLastDir = 0;
    lbWheelMinAbs = Infinity;
    setLightboxBusy(false);
    lightboxIndex = -1;
    lightboxList = [];
    lbImg.classList.remove("is-loaded");
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    if (shouldWorksDrift()) requestMasterLoop();
  }

  /* ========================================================================
     8. Initialize
     ======================================================================== */
  buildSite();
  bindGlobalEvents();
  syncViewFromHash();
})();
