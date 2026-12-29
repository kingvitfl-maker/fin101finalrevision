/* FIN101 Interactive Study Hub — English-Primary LTR, Secondary Arabic Study Explanations, Bilingual Home */
(function () {
  const DATA = window.FIN101_DATA;
  const STORAGE_KEY = "fin101_study_state_v1";

  const defaultState = {
    view: "overview",
    chapterIdx: 0,
    mindmapIdx: 0,
    quizTab: "mcq",
    quizFilter: "all",
    mcqAnswers: {},
    tfAnswers: {},
    completed: {},
    openedMindMaps: {},
    aiGrades: {},
    aiDrafts: {},
    sidebarCollapsed: false,
    hideAr: true,
    langPromptSeen: false,
    hideProbSols: true,
    mockMcq: {},
    mockTf: {},
    mockGraded: false,
  };

  let state = loadState();
  const mmExpanded = {};
  let mmActiveLeaf = null;
  let mmTransform = { x: 24, y: 20, scale: 1 };

  let timerSeconds = 60 * 60;
  let timerRunning = false;
  let timerInterval = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      const merged = { ...defaultState, ...parsed };
      if (parsed.langPromptSeen === undefined) {
        merged.hideAr = true;
        merged.langPromptSeen = false;
      }
      if (parsed.hideProbSolsV2 === undefined) {
        merged.hideProbSols = true;
        merged.hideProbSolsV2 = true;
      }
      return merged;
    } catch {
      return { ...defaultState };
    }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  const appRoot = document.getElementById("appRoot");
  const searchResultsView = document.getElementById("searchResultsView");
  const globalSearch = document.getElementById("globalSearch");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebarBackdrop");

  function syncArabicToggle() {
    const enOnly = state.hideAr;
    document.body.classList.toggle("hide-ar", enOnly);
    document.getElementById("arDot").classList.toggle("on", !enOnly);
    document.getElementById("arBtnLabel").textContent = enOnly ? "Arabic Help: OFF" : "Arabic Help: ON";
  }

  function updateProgressUI() {
    const keys = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "cheat", "quiz", "mock"];
    const done = keys.filter((k) => state.completed[k]).length;
    const pct = Math.round((done / keys.length) * 100);
    document.getElementById("sidebarProgressPct").textContent = pct + "%";
    document.getElementById("sidebarProgressFill").style.width = pct + "%";
    document.getElementById("sidebarProgressMeta").textContent = `${done} / ${keys.length} sections completed`;
    if (state.view !== "quiz" && document.getElementById("quizBottomBar")) {
      renderStudyBottomBar();
    }
  }

  function setView(viewName, extra = {}) {
    state.view = viewName;
    if (extra.chapterIdx !== undefined) state.chapterIdx = extra.chapterIdx;
    if (extra.mindmapIdx !== undefined) state.mindmapIdx = extra.mindmapIdx;
    if (extra.quizTab !== undefined) state.quizTab = extra.quizTab;
    saveState();
    closeMobileSidebar();
    globalSearch.value = "";
    clearSearchBtn.classList.add("hidden");
    document.getElementById("searchBox")?.classList.remove("expanded");
    document.getElementById("topBar")?.classList.remove("searching");
    searchResultsView.classList.add("hidden");
    appRoot.classList.remove("hidden");

    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    render();
    window.scrollTo({ top: 0, behavior: "instant" });
    if (typeof _initialTrackDone !== "undefined" && _initialTrackDone) {
      sendPresenceBeacon("pageview", true);
    }
  }

  function closeMobileSidebar() {
    sidebar.classList.remove("open");
    backdrop.classList.add("hidden");
  }

  function syncSidebarState() {
    document.body.classList.toggle("sidebar-collapsed", !!state.sidebarCollapsed);
    const btn = document.getElementById("mobileMenuBtn");
    if (btn) {
      btn.setAttribute("aria-expanded", window.innerWidth > 960 ? String(!state.sidebarCollapsed) : String(sidebar.classList.contains("open")));
    }
  }

  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });
  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    if (window.innerWidth <= 960) {
      sidebar.classList.toggle("open");
      backdrop.classList.toggle("hidden");
    } else {
      const willOpenSidebar = !!state.sidebarCollapsed;
      state.sidebarCollapsed = !state.sidebarCollapsed;
      saveState();
      syncSidebarState();
      if (willOpenSidebar && window._fin101CloseAiDrawer) {
        window._fin101CloseAiDrawer();
      }
      if (state.view === "mindmaps") {
        setTimeout(() => {
          const fitBtn = document.getElementById("mmFitBtn");
          if (fitBtn) fitBtn.click();
        }, 310);
      }
    }
  });
  backdrop.addEventListener("click", closeMobileSidebar);

  // Expandable iPhone-style search icon in topbar
  const searchBoxEl = document.getElementById("searchBox");
  const searchTriggerBtn = document.getElementById("searchTriggerBtn");
  const topBarEl = document.getElementById("topBar");
  function setSearchExpanded(open) {
    if (!searchBoxEl) return;
    searchBoxEl.classList.toggle("expanded", open);
    if (topBarEl) topBarEl.classList.toggle("searching", open);
    if (open) {
      setTimeout(() => globalSearch.focus(), 60);
    }
  }
  if (searchTriggerBtn) {
    searchTriggerBtn.addEventListener("click", () => {
      const isOpen = searchBoxEl?.classList.contains("expanded");
      if (isOpen && !globalSearch.value.trim()) {
        setSearchExpanded(false);
      } else {
        setSearchExpanded(true);
      }
    });
  }
  globalSearch.addEventListener("blur", () => {
    if (!globalSearch.value.trim()) {
      setTimeout(() => {
        if (document.activeElement !== globalSearch && !globalSearch.value.trim()) {
          setSearchExpanded(false);
        }
      }, 150);
    }
  });
  globalSearch.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      globalSearch.value = "";
      clearSearchBtn.classList.add("hidden");
      searchResultsView.classList.add("hidden");
      appRoot.classList.remove("hidden");
      globalSearch.blur();
      setSearchExpanded(false);
    }
  });
  clearSearchBtn.addEventListener("click", () => {
    setTimeout(() => setSearchExpanded(false), 40);
  });
  document.getElementById("toggleArabicBtn").addEventListener("click", () => {
    state.hideAr = !state.hideAr;
    state.langPromptSeen = true;
    saveState();
    syncArabicToggle();
    if (globalSearch.value.trim()) {
      renderSearchResults(globalSearch.value.trim().toLowerCase());
    } else {
      render();
    }
  });

  // ==================== FIRST-VISIT LANGUAGE MODAL (ONE TIME ONLY) ====================
  function maybeShowLangModal() {
    if (state.langPromptSeen) return;
    const modal = document.getElementById("langModal");
    if (!modal) return;
    modal.classList.remove("hidden", "closing");

    function finalizeChoice(hideArabic) {
      state.hideAr = hideArabic;
      state.langPromptSeen = true;
      saveState();
      syncArabicToggle();
      modal.classList.add("closing");
      setTimeout(() => {
        modal.classList.add("hidden");
        modal.classList.remove("closing");
      }, 200);
      render();
      const tBtn = document.getElementById("toggleArabicBtn");
      if (tBtn) {
        tBtn.classList.remove("pulse-hint");
        void tBtn.offsetWidth;
        tBtn.classList.add("pulse-hint");
        setTimeout(() => tBtn.classList.remove("pulse-hint"), 1500);
      }
    }

    const enBtn = document.getElementById("chooseEnOnlyBtn");
    const arBtn = document.getElementById("chooseWithArBtn");
    if (enBtn) enBtn.onclick = () => finalizeChoice(true);
    if (arBtn) arBtn.onclick = () => finalizeChoice(false);

    function onEsc(e) {
      if (e.key === "Escape" && !modal.classList.contains("hidden")) {
        document.removeEventListener("keydown", onEsc);
        finalizeChoice(true);
      }
    }
    document.addEventListener("keydown", onEsc);
  }

  function triggerViewAnim() {
    appRoot.classList.remove("view-anim");
    void appRoot.offsetWidth;
    appRoot.classList.add("view-anim");
  }

  // ==================== CELEBRATION CONFETTI & TOAST ENGINE ====================
  const CONFETTI_COLORS = ["#60A5FA", "#7CE0B8", "#E5B567", "#9AA4F4", "#F472B6", "#38BDF8", "#FDE047"];
  let _confettiCanvas = null;
  let _confettiCtx = null;
  let _confettiParticles = [];
  let _confettiRaf = null;
  let _toastTimer = null;

  function ensureConfettiCanvas() {
    if (!_confettiCanvas) {
      _confettiCanvas = document.createElement("canvas");
      _confettiCanvas.id = "confettiCanvas";
      _confettiCanvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;";
      document.body.appendChild(_confettiCanvas);
      _confettiCtx = _confettiCanvas.getContext("2d");
      window.addEventListener("resize", () => {
        if (_confettiCanvas) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          _confettiCanvas.width = Math.floor(window.innerWidth * dpr);
          _confettiCanvas.height = Math.floor(window.innerHeight * dpr);
          _confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      });
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (_confettiCanvas.width !== w || _confettiCanvas.height !== h) {
      _confettiCanvas.width = w;
      _confettiCanvas.height = h;
      _confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function spawnConfettiBurst(originX, originY, opts = {}) {
    ensureConfettiCanvas();
    const count = opts.count || 34;
    const spread = (opts.spread || 85) * (Math.PI / 180);
    const baseAngle = ((opts.angle !== undefined ? opts.angle : -90) * Math.PI) / 180;
    const speedMin = opts.speedMin || 4.2;
    const speedMax = opts.speedMax || 10.2;

    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (Math.random() - 0.5) * spread;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const shapes = ["rect", "ribbon", "circle", "star"];
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      _confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 14,
        y: originY + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (opts.lift || 1.2),
        gravity: 0.24 + Math.random() * 0.08,
        drag: 0.982,
        w: shape === "ribbon" ? 4 + Math.random() * 4 : 5 + Math.random() * 4.5,
        h: shape === "ribbon" ? 10 + Math.random() * 6 : 5 + Math.random() * 4.5,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        tilt: Math.random() * Math.PI * 2,
        vtilt: 0.1 + Math.random() * 0.16,
        alpha: 1,
        life: 0,
        maxLife: 58 + Math.floor(Math.random() * 38),
        shape,
      });
    }

    if (!_confettiRaf) {
      _confettiRaf = requestAnimationFrame(tickConfetti);
    }
  }

  function tickConfetti() {
    if (!_confettiCtx || !_confettiCanvas) { _confettiRaf = null; return; }
    _confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const alive = [];
    for (let i = 0; i < _confettiParticles.length; i++) {
      const p = _confettiParticles[i];
      p.life++;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.tilt += p.vtilt;
      if (p.life > p.maxLife * 0.65) {
        p.alpha = Math.max(0, 1 - (p.life - p.maxLife * 0.65) / (p.maxLife * 0.35));
      }
      if (p.life < p.maxLife && p.alpha > 0.02 && p.y < window.innerHeight + 30) {
        alive.push(p);
        _confettiCtx.save();
        _confettiCtx.globalAlpha = p.alpha;
        _confettiCtx.translate(p.x, p.y);
        _confettiCtx.rotate(p.rot);
        _confettiCtx.fillStyle = p.color;
        if (p.shape === "circle") {
          _confettiCtx.beginPath();
          _confettiCtx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
          _confettiCtx.fill();
        } else if (p.shape === "star") {
          _confettiCtx.beginPath();
          const rOuter = p.w * 0.72, rInner = p.w * 0.32;
          for (let s = 0; s < 8; s++) {
            const r = s % 2 === 0 ? rOuter : rInner;
            const a = (s * Math.PI) / 4;
            if (s === 0) _confettiCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else _confettiCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          _confettiCtx.closePath();
          _confettiCtx.fill();
        } else {
          const scaleY = Math.max(0.25, Math.abs(Math.cos(p.tilt)));
          _confettiCtx.scale(1, scaleY);
          _confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        _confettiCtx.restore();
      }
    }
    _confettiParticles = alive;
    if (_confettiParticles.length > 0) {
      _confettiRaf = requestAnimationFrame(tickConfetti);
    } else {
      _confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      _confettiRaf = null;
    }
  }

  function burstConfettiAtRect(rect, opts = {}) {
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    spawnConfettiBurst(cx, cy, opts);
  }

  function showCelebrateToast(titleEn, titleAr) {
    let toast = document.getElementById("celebrateToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "celebrateToast";
      toast.className = "celebrate-toast";
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<span class="ct-ico">🎉</span><div class="ct-txt"><strong>${escapeHtml(titleEn)}</strong>${titleAr ? `<span class="ar-only" dir="rtl">${escapeHtml(titleAr)}</span>` : ""}</div>`;
    toast.classList.remove("show");
    void toast.offsetWidth;
    toast.classList.add("show");
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
  }

  function celebrateSectionComplete(labelEn, labelAr, sourceEl) {
    if (sourceEl && sourceEl.getBoundingClientRect) {
      burstConfettiAtRect(sourceEl.getBoundingClientRect(), { count: 44, spread: 120, speedMin: 4.5, speedMax: 10.5, lift: 1.8 });
    }
    // Festive side cannons
    const w = window.innerWidth, h = window.innerHeight;
    spawnConfettiBurst(w * 0.16, h * 0.72, { count: 28, angle: -58, spread: 50, speedMin: 6.5, speedMax: 12.5, lift: 2.2 });
    spawnConfettiBurst(w * 0.84, h * 0.72, { count: 28, angle: -122, spread: 50, speedMin: 6.5, speedMax: 12.5, lift: 2.2 });

    const keys = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "cheat", "quiz", "mock"];
    const allDone = keys.every((k) => state.completed[k]);
    if (allDone) {
      setTimeout(() => {
        spawnConfettiBurst(w * 0.5, h * 0.45, { count: 65, angle: -90, spread: 160, speedMin: 5, speedMax: 13 });
      }, 220);
      showCelebrateToast("100% Complete — You're Ready for the Final!", "ممتاز! خلصت المنهج بالكامل وجاهز تقفّل الفاينال!");
    } else {
      showCelebrateToast(labelEn, labelAr);
    }
  }

  // ==================== GLOBAL SEARCH (ENGLISH PRIMARY) ====================
  globalSearch.addEventListener("input", () => {
    const q = globalSearch.value.trim().toLowerCase();
    clearSearchBtn.classList.toggle("hidden", !q);
    if (!q) {
      searchResultsView.classList.add("hidden");
      appRoot.classList.remove("hidden");
      return;
    }
    renderSearchResults(q);
  });
  clearSearchBtn.addEventListener("click", () => {
    globalSearch.value = "";
    clearSearchBtn.classList.add("hidden");
    document.getElementById("searchBox")?.classList.remove("expanded");
    document.getElementById("topBar")?.classList.remove("searching");
    searchResultsView.classList.add("hidden");
    appRoot.classList.remove("hidden");
  });

  function renderSearchResults(q) {
    appRoot.classList.add("hidden");
    searchResultsView.classList.remove("hidden");
    const hits = [];
    DATA.chapters.forEach((ch, idx) => {
      const plain = (ch.titleEn + " " + ch.titleAr + " " + ch.bodyHtml.replace(/<[^>]+>/g, " ")).toLowerCase();
      if (plain.includes(q)) {
        hits.push({
          type: `Chapter ${ch.num}`,
          title: state.hideAr ? ch.titleEn : `${ch.titleEn} — ${ch.titleAr}`,
          action: () => setView("chapters", { chapterIdx: idx }),
        });
      }
    });
    DATA.mcqs.forEach((m) => {
      const plain = (m.qHtml + " " + m.expEnHtml + " " + m.expArHtml).replace(/<[^>]+>/g, " ").toLowerCase();
      if (plain.includes(q)) {
        hits.push({
          type: `MCQ Q${String(m.num).padStart(2, "0")}`,
          title: m.qHtml.replace(/<[^>]+>/g, ""),
          action: () => setView("quiz", { quizTab: "mcq" }),
        });
      }
    });
    DATA.tfs.forEach((tf) => {
      const plain = (tf.stmtHtml + " " + tf.expEnHtml + " " + tf.expArHtml).replace(/<[^>]+>/g, " ").toLowerCase();
      if (plain.includes(q)) {
        hits.push({
          type: `T/F ${String(tf.num).padStart(2, "0")}`,
          title: tf.stmtHtml.replace(/<[^>]+>/g, ""),
          action: () => setView("quiz", { quizTab: "tf" }),
        });
      }
    });

    if (!hits.length) {
      searchResultsView.innerHTML = `<div class="card"><div class="card-title"><span>No results for "${escapeHtml(q)}"</span></div><p style="color:var(--muted);margin:0;">Try searching: PPC, Elasticity, Midpoint, Ceiling, Stage II, MC, or AFC.</p></div>`;
      return;
    }

    searchResultsView.innerHTML = `
      <div class="section-head">
        <div>
          <div class="sh-kicker">SEARCH RESULTS</div>
          <div class="sh-title">Matching Items (${hits.length})</div>
        </div>
      </div>
      <div class="c-stack" id="searchHitList"></div>`;
    const list = document.getElementById("searchHitList");
    hits.slice(0, 25).forEach((h) => {
      const el = document.createElement("div");
      el.className = "check-item";
      el.innerHTML = `<div><span class="q-badge" style="margin-right:8px;">${escapeHtml(h.type)}</span><span>${escapeHtml(h.title.slice(0, 120))}</span></div><span class="check-open-btn">Open</span>`;
      el.addEventListener("click", h.action);
      list.appendChild(el);
    });
  }

  // ==================== VIEW 1: OVERVIEW (KEEPS BILINGUAL EN + AR WELCOME!) ====================
  function renderOverview() {
    const checklistItems = [
      ...DATA.chapters.map((ch, idx) => ({
        key: ch.id,
        titleEn: `Chapter ${ch.num}: ${ch.titleEn}`,
        titleAr: ch.titleAr,
        onOpen: () => setView("chapters", { chapterIdx: idx }),
      })),
      { key: "cheat", titleEn: "Master Formulas, Live Calculator & Top 12 Traps", titleAr: "ورقتا القوانين + حاسبة المرونات + أشهر 12 فخ", onOpen: () => setView("cheatsheet") },
      { key: "quiz", titleEn: "Unified Quiz & Problems Hub (96 Qs + 17 AI-Graded Problems)", titleAr: "بنك الأسئلة والمسائل والرسومات كله في مكان واحد بالتصحيح الفوري والـ AI", onOpen: () => setView("quiz") },
      { key: "mock", titleEn: "Full 60-Minute Mock Final Exam (40 Marks)", titleAr: "نموذج امتحان فاينال تجريبي بمؤقت حقيقي", onOpen: () => setView("mock") },
    ];

    appRoot.innerHTML = `
      <div class="overview-scope">
        <div class="page-hero">
          <div class="hero-badges">
            <span class="pill-blue">FIN101 • FUNDAMENTALS OF MICROECONOMICS</span>
            <span class="pill-amber">INTERACTIVE STUDY HUB • LECT 1 → 13</span>
          </div>
          <h1>FIN101 Fundamentals of Microeconomics</h1>
          <div class="hero-sub-en">Dr. Maha Asfour &amp; Dr. Rania Anis — English Primary + Arabic Study Explanations (Perfect Competition Excluded)</div>
          <p class="hero-desc">All 18 course sources unified in one clean study platform: 6 chapter summaries with vector diagrams, <strong>interactive NotebookLM collapsible Mind Maps</strong>, a live Midpoint Elasticity Calculator, 96 auto-graded questions, and a 60-minute Mock Final Exam.</p>
          <p class="hero-desc" dir="rtl" style="color:#A7B0C0;margin-top:6px;text-align:right;font-size:13px;">الدليل التفاعلي الشامل لمادة المايكروإيكونوميكس: شرح الفصول الـ 6 بالرسومات، <strong>خرائط ذهنية تفاعلية بتفتح وتتقفل بالضغط على السهم</strong>، حاسبة مرونات، بنك 96 سؤال، وامتحان تجريبي — تقدر تخفي الشرح العربي في أي وقت من الزرار فوق للتدريب إنجليزي صافي.</p>

          <div class="counters-grid">
            <div class="cnt-card"><div class="cnt-num">6 Chs</div><div class="cnt-title">Chapters &amp; Mind Maps</div><div class="cnt-sub">Lectures 1 → 13</div></div>
            <div class="cnt-card"><div class="cnt-num">96 Qs</div><div class="cnt-title">Auto-Graded Quiz</div><div class="cnt-sub">52 MCQ + 44 T/F</div></div>
            <div class="cnt-card"><div class="cnt-num">17 Prob</div><div class="cnt-title">Tables &amp; 9 Graphs</div><div class="cnt-sub">8 Problems + 9 Graphs</div></div>
            <div class="cnt-card"><div class="cnt-num">60 Min</div><div class="cnt-title">Mock Final Exam</div><div class="cnt-sub">40 Marks Timed Test</div></div>
          </div>
        </div>

        <div class="card">
          <div class="card-title"><span>Interactive Study Tracker <span dir="rtl" style="color:var(--muted);font-weight:400;font-size:12.5px;margin-left:6px;">· خطة المذاكرة التفاعلية</span></span> <span class="tag">STUDY TRACKER</span></div>
          <div class="check-grid" id="overviewChecklist"></div>
        </div>

        <div class="grid-3">
          <div class="card" style="margin-bottom:0;">
            <div class="card-title"><span>1. All 10 Lecture PDFs</span> <span class="tag">LECT 1–13</span></div>
            <div style="font-size:12.5px;color:#CBD5E1;line-height:1.5;">Complete coverage from Scarcity &amp; PPC through Short-Run Costs (Lecture 13), with excluded Perfect Competition removed.</div>
            <div dir="rtl" style="font-size:12px;color:#94A3B8;margin-top:5px;text-align:right;">ملخص كامل للمحاضرات من الندرة حتى تكاليف الأجل القصير بدون الأجزاء الملغية.</div>
          </div>
          <div class="card" style="margin-bottom:0;">
            <div class="card-title"><span>2. Final Review Videos</span> <span class="tag">2 MP4s</span></div>
            <div style="font-size:12.5px;color:#CBD5E1;line-height:1.5;">Dr. Maha Asfour &amp; Dr. Rania Anis exam rules built in — including <strong>50% graph + 50% written comment</strong> grading.</div>
            <div dir="rtl" style="font-size:12px;color:#94A3B8;margin-top:5px;text-align:right;">كل تنبيهات الدكاترة في فيديوهات الفاينال مدمجة مع خطوات التعليق على الرسم.</div>
          </div>
          <div class="card" style="margin-bottom:0;">
            <div class="card-title"><span>3. All 6 Revision Sheets</span> <span class="tag">MID 1 + 2 + FINAL</span></div>
            <div style="font-size:12.5px;color:#CBD5E1;line-height:1.5;">Every Mid 1, Mid 2, and Final Revision question included with step-by-step vertical stacked-fraction explanations.</div>
            <div dir="rtl" style="font-size:12px;color:#94A3B8;margin-top:5px;text-align:right;">كل أسئلة شيتات المراجعة وإجاباتها موجودة في بنك الأسئلة والمسائل بالخطوات.</div>
          </div>
        </div>

        <div class="cta-row" style="margin-top:18px;">
          <button class="btn-primary" id="goChaptersBtn">▤ Start Chapter 01</button>
          <button class="btn-secondary" id="goMindMapsBtn">⑂ Open Interactive Mind Maps</button>
          <button class="btn-secondary" id="goQuizBtn">✓ Quiz &amp; Problems (113)</button>
          <button class="btn-secondary" id="goMockBtn">⏱ Start Mock Final Exam</button>
        </div>
      </div>`;

    document.getElementById("goMindMapsBtn").addEventListener("click", () => setView("mindmaps"));
    document.getElementById("goChaptersBtn").addEventListener("click", () => setView("chapters", { chapterIdx: 0 }));
    document.getElementById("goQuizBtn").addEventListener("click", () => setView("quiz"));
    document.getElementById("goMockBtn").addEventListener("click", () => setView("mock"));

    const grid = document.getElementById("overviewChecklist");
    checklistItems.forEach((item) => {
      const isDone = !!state.completed[item.key];
      const row = document.createElement("div");
      row.className = "check-item" + (isDone ? " done" : "");
      row.innerHTML = `
        <div class="check-left">
          <div class="check-box">${isDone ? "✓" : ""}</div>
          <div>
            <div style="font-size:13px;font-weight:700;color:var(--text-strong);">${item.titleEn}</div>
            <div dir="rtl" style="font-size:11.5px;color:var(--muted);text-align:left;">${item.titleAr}</div>
          </div>
        </div>
        <button class="check-open-btn" type="button">Open</button>`;
      row.querySelector(".check-open-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        item.onOpen();
      });
      row.addEventListener("click", () => {
        const nextDone = !state.completed[item.key];
        const rect = row.getBoundingClientRect();
        state.completed[item.key] = nextDone;
        saveState();
        updateProgressUI();
        renderOverview();
        if (nextDone) {
          burstConfettiAtRect(rect, { count: 38, spread: 110, speedMin: 4.2, speedMax: 9.8 });
          celebrateSectionComplete(`${item.titleEn.split(":")[0]} Completed!`, "أحسنت! تم إتمام القسم بنجاح", null);
        }
      });
      grid.appendChild(row);
    });
  }

  // ==================== VIEW 2: CHAPTERS (ENGLISH PRIMARY + OPTIONAL ARABIC) ====================
  const STUDY_MODE_GUIDES = {
    ch1: {
      story: "تخيل إن معاك 100 جنيه بس، ونفسك تشتري كتاب بـ 80 جنيه، وجبة بـ 70 جنيه، ولعبة بـ 60 جنيه. فلوسك محدودة بس رغباتك أكبر من اللي معاك! دي بالظبط فكرة <strong>Scarcity (الندرة)</strong> — وبسببها لازم تختار حاجة واحدة (<strong>Choice</strong>)، وأفضل حاجة ضحّيت بيها عشان تاخدها هي الـ <strong>Opportunity Cost</strong>.",
      parts: [
        {
          h: "1. Scarcity → Choice → Opportunity Cost",
          en: "<strong>Definition:</strong> Scarcity is the inability to satisfy all unlimited human wants with limited resources. Opportunity Cost = the single highest-valued (next-best) alternative given up.",
          ar: "يعني الندرة مش معناها الفقر! حتى الدول الغنية عندها ندرة. وتكلفة الفرصة البديلة هي قيمة <strong>أفضل بديل واحد بس</strong> سبته مش كل البدائل.",
          ex: "مثال بالأرقام: لو الاقتصاد يقدر ينتج 2X أو 5Y، يبقى OC of 1X = 5Y ÷ 2X = 2.5Y (كل وحدة X بتكلّفنا 2.5 وحدة Y)."
        },
        {
          h: "2. Micro vs. Macro & Goods vs. Services",
          en: "<strong>Microeconomics:</strong> individual households, firms & single markets. <strong>Macroeconomics:</strong> national aggregates (GDP, Inflation, National Unemployment).",
          ar: "<strong>Goods</strong> سلع ملموسة (عربيات، كتب)، و<strong>Services</strong> خدمات غير ملموسة (تعليم، مواصلات). والجزئي يركز على فرد أو سوق واحد، والكلي على البلد كلها.",
          ex: "مثال امتحان: سعر الخشب وأثره على المباني = Micro | معدل التضخم أو البطالة في الدولة = Macro."
        },
        {
          h: "3. PPC / PPF & Increasing Opportunity Cost",
          en: "<strong>PPC:</strong> Maximum combinations of 2 goods when all resources are used fully & efficiently (fixed resources + fixed technology).",
          ar: "ليه الـ PPC مقعّر (Concave / Bowed-Out)؟ عشان الموارد مش متشابهة، فكل ما تزود إنتاج سلعة بتضحي بكمية أكبر من التانية (<strong>Increasing Opportunity Cost</strong>).",
          ex: "النقط: على الخط = Efficient | جوه الخط = Inefficient (بطالة) | بره الخط = Unattainable (تتحقق بس بـ Economic Growth → Outward Shift)."
        }
      ],
      rules: [
        "قاعدة الامتحان 1: لو السؤال عن سوق واحد أو شركة أو منتج → <strong>Microeconomics</strong>؛ لو عن التضخم أو البطالة القومية أو GDP → <strong>Macroeconomics</strong>.",
        "قاعدة الامتحان 2: احفظ عوائد الإنتاج زي اسمك: <strong>Land → Rent</strong> | <strong>Labour → Wages</strong> | <strong>Capital → Interest</strong> | <strong>Entrepreneurship → Profit</strong>.",
        "قاعدة الامتحان 3: <strong>Capital</strong> في الاقتصاد معناها آلات ومصانع ومعدات — مش الفلوس!"
      ],
      mcq: {
        q: "Quick Check: If an economy can produce either 15 units of A or 30 units of B, what is the opportunity cost of 1 unit of A?",
        opts: ["A) 0.5 units of B", "B) 2 units of B", "C) 15 units of B", "D) 30 units of B"],
        ans: 1,
        fb: "الإجابة الصحيحة B (2 units of B) لأن: OC of 1A = 30B ÷ 15A = 2B."
      }
    },
    ch2: {
      story: "تخيل إن سعر القهوة زاد من 40 لـ 60 جنيه؛ ساعتها بتقلل عدد الكوبايات اللي بتشربها وده اسمه <strong>تحرّك على نفس منحنى الطلب (Movement Along D)</strong>. لكن لو مرتبك زاد أو سعر الشاي (البديل) غلي جداً، هتشتري قهوة أكتر عند نفس السعر — وهنا منحنى الطلب كله بيتنقل يمين (<strong>Shift Right</strong>)!",
      parts: [
        {
          h: "1. Movement Along vs. Shift (#1 Exam Trap)",
          en: "<strong>ΔQd / ΔQs (Movement Along):</strong> Caused ONLY by a change in the good's OWN price (ΔP). <strong>ΔD / ΔS (Shift):</strong> Caused by non-price factors.",
          ar: "أكبر فخ في الامتحان: سعر السلعة نفسها عمره ما ينقل المنحنى أبداً! بيحركك بس من نقطة لنقطة على نفس الخط.",
          ex: "مثال: سعر القهوة زاد ← Movement Up along Coffee D (NO shift) | لكن طلب الشاي (Substitute) ← Shifts RIGHT."
        },
        {
          h: "2. Demand Shifters (Buyers' Side)",
          en: "Substitutes (Py↑ ⇒ D Right), Complements (Py↑ ⇒ D Left), Normal Goods (Income↑ ⇒ D Right), Inferior Goods (Income↑ ⇒ D Left), Tastes, Population, Expectations.",
          ar: "البديل (لحمة/فراخ) علاقته طردية، والمكمّل (عربية/بنزين) علاقته عكسية. والسلعة الرديئة (Inferior) لما دخلك يزيد بتشتري منها أقل!",
          ex: "مثال: لو متوقع إن سعر الموبايلات هيغلى الشهر الجاي ← طلبك النهارده يزيد (D Shifts Right)."
        },
        {
          h: "3. Supply Shifters (Sellers' Side)",
          en: "Input prices/wages/energy (Cost↑ ⇒ S Left), Technology (Tech↑ ⇒ S Right), Taxes (S Left), Subsidies (S Right), Number of Sellers.",
          ar: "أي حاجة تخص تكلفة التصنيع، الأجور، الطاقة، التكنولوجيا، أو الضرائب بتأثر على <strong>منحنى العرض (Supply) بس</strong> — مش الطلب!",
          ex: "مثال: ارتفاع أسعار الحديد أو أجور عمال المصنع ← Car Supply Shifts LEFT (منحنى الطلب ما بيتحركش)."
        }
      ],
      rules: [
        "قاعدة الامتحان 1: أي جملة بتقول 'A rise in the price of X shifts the demand/supply curve of X' → <strong>FALSE فوراً</strong>!",
        "قاعدة الامتحان 2: <strong>Wages / Energy / Raw Materials / Technology</strong> = بتأثر على <strong>Supply فقط</strong>.",
        "قاعدة الامتحان 3: <strong>Increase = Shift Right</strong> دايماً، و<strong>Decrease = Shift Left</strong> دايماً (للـ Demand والـ Supply)."
      ],
      mcq: {
        q: "Quick Check: Higher wages for steel workers will affect the car market by:",
        opts: ["A) Shifting Demand for cars Left", "B) Shifting Supply of cars Left", "C) Shifting Supply of cars Right", "D) Causing movement along Demand only"],
        ans: 1,
        fb: "الإجابة الصحيحة B لأن الأجور تكلفة إنتاج (Input Cost) فبتنقل منحنى العرض (Supply) لليسار — مش الطلب!"
      }
    },
    ch3: {
      story: "تخيل سوق شقق للإيجار متوازن عند 6,000 جنيه (<strong>P*</strong>). لو الحكومة قالت ممنوع حد يأجر بأكتر من 4,000 (<strong>Price Ceiling</strong> تحت التوازن)، المستأجرين هيتزاحموا وأصحاب الشقق هيسحبوا شققهم ← يحصل <strong>عجز (Shortage) وسوق سوداء</strong>! العكس في الحد الأدنى للأجور (<strong>Price Floor</strong> فوق التوازن) ← يعمل <strong>فائض عمالة (Unemployment)</strong>.",
      parts: [
        {
          h: "1. Equilibrium, Surplus & Shortage",
          en: "<strong>At P*:</strong> Qd = Qs. <strong>Above P*:</strong> Qs > Qd (Surplus → P falls). <strong>Below P*:</strong> Qd > Qs (Shortage → P rises).",
          ar: "السوق بيصلّح نفسه لوحده: لو السعر عالي وفيه بضاعة راكدة (Surplus) التجار يرخصوا؛ لو السعر قليل والناس بتتخانق عليها (Shortage) السعر يطلع.",
          ex: "مثال: عند P = $4 لو Qd = 16 و Qs = 10 ← فيه Shortage = 6 وحدات."
        },
        {
          h: "2. Simultaneous Shifts (The 'Uncertain' Rule)",
          en: "When BOTH D and S shift together: ONE variable (P* or Q*) is certain, and the OTHER is ALWAYS <strong>Uncertain (?)</strong> unless shift sizes are given!",
          ar: "لو الطلب والعرض اتحركوا في نفس الاتجاه (الاتنين يمين أو الاتنين شمال) ← <strong>Q* مؤكدة و P* Uncertain</strong>. لو عكس بعض ← <strong>P* مؤكدة و Q* Uncertain</strong>.",
          ex: "مثال: D ↑ و S ↑ مع بعض ← Q* تزيد حتماً (↑) لكن P* غير مؤكدة (Uncertain)."
        },
        {
          h: "3. Binding Price Ceiling vs. Price Floor",
          en: "<strong>Ceiling</strong> binds ONLY below P* (causes Shortage + Black Market; Fix: Shift S Right via subsidy/imports). <strong>Floor</strong> binds ONLY above P* (causes Surplus; Fix: Gov buys surplus → Shift D Right).",
          ar: "السقف (Ceiling) عشان يشتغل لازم يكون <strong>تحت P*</strong> (لو فوق P* يبقى Non-binding ومالوش تأثير). والأرضية (Floor) لازم تكون <strong>فوق P*</strong>.",
          ex: "مثال: Minimum Wage = Binding Price Floor above equilibrium wage → Labor Surplus (Unemployment)."
        }
      ],
      rules: [
        "قاعدة الامتحان 1: سقف سعري فوق التوازن = <strong>Ineffective / Non-binding</strong>. أرضية سعرية تحت التوازن = <strong>Non-binding</strong>.",
        "قاعدة الامتحان 2: أي سؤال فيه <strong>Both D and S shift</strong> → لازم تكتب واحدة أكيدة والتانية <strong>Uncertain</strong>!",
        "قاعدة الامتحان 3: علاج عجز الـ Ceiling = <strong>Shift Supply Right</strong> | علاج فائض الـ Floor = <strong>Shift Demand Right</strong>."
      ],
      mcq: {
        q: "Quick Check: If BOTH Demand increases and Supply decreases simultaneously, what happens to P* and Q*?",
        opts: ["A) P* rises, Q* is uncertain", "B) P* is uncertain, Q* rises", "C) Both P* and Q* rise", "D) P* falls, Q* is uncertain"],
        ans: 0,
        fb: "الإجابة الصحيحة A: زيادة الطلب ونقص العرض الاتنين بيرفعوا P*، لكن تأثيرهم على Q* متعاكس فتبقى Q* Uncertain!"
      }
    },
    ch4: {
      story: "تخيل صيدلية رفعت سعر الأنسولين 20%؛ المريض مضطر يشتريه برضو فالكمية تقريباً ما بتقلش ← ده <strong>Inelastic</strong> والإيراد الكلي (TR) بيزيد! لكن لو مطعم بيتزا رفع السعر 20% والناس راحت لمطاعم تانية فالكمية وقعت 50% ← ده <strong>Elastic</strong> والإيراد الكلي (TR) بيقل!",
      parts: [
        {
          h: "1. Midpoint PED Formula",
          en: "<strong>PED = [(Q₂ − Q₁) ÷ ((Q₁+Q₂)/2)] ÷ [(P₂ − P₁) ÷ ((P₁+P₂)/2)]</strong>. Always negative; we take |PED| to classify.",
          ar: "بنستخدم دايماً قانون المنتصف (Midpoint) عشان النتيجة ما تتغيرش سواء السعر زاد أو قل، وبناخد القيمة المطلقة |PED|.",
          ex: "مثال: |PED| > 1 = Elastic (منحنى مفرود Flat) | |PED| < 1 = Inelastic (منحنى واقف Steep) | |PED| = 1 = Unit Elastic."
        },
        {
          h: "2. Total Revenue (TR = P × Q) Golden Rule",
          en: "<strong>Elastic (|PED| > 1):</strong> P & TR move in OPPOSITE directions (P↓ ⇒ TR↑). <strong>Inelastic (|PED| < 1):</strong> P & TR move in SAME direction (P↑ ⇒ TR↑). <strong>Unit (=1):</strong> TR stays constant.",
          ar: "عايز تزود الإيراد؟ لو السلعة مرنة (ليها بدائل كتير) <strong>اعمل خصم (P↓)</strong>. لو غير مرنة (ضرورية) <strong>ارفع السعر (P↑)</strong>.",
          ex: "فخ امتحان: على منحنى طلب خطي مستقيم، المرونة بتتغير! فوق المنتصف Elastic، عند المنتصف Unit، تحت المنتصف Inelastic."
        },
        {
          h: "3. IED (Income) & CPED (Cross-Price) Signs",
          en: "<strong>IED:</strong> (+) Normal (0<IED<1 Necessity, IED>1 Luxury) | (−) Inferior. <strong>CPED:</strong> (+) Substitutes | (−) Complements | (0) Unrelated.",
          ar: "في IED و CPED <strong>الإشارة (+ أو −) هي أهم حاجة!</strong> اوعى تشيل الإشارة السالبة فيهم!",
          ex: "مثال: CPED = +1.4 ← Substitutes (بديلتان) | CPED = −0.8 ← Complements (مكملتان) | IED = −0.5 ← Inferior."
        }
      ],
      rules: [
        "قاعدة الامتحان 1: <strong>Vertical Demand</strong> = Perfectly Inelastic (|PED| = 0) | <strong>Horizontal Demand</strong> = Perfectly Elastic (|PED| = ∞).",
        "قاعدة الامتحان 2: في الـ <strong>IED</strong> و<strong>CPED</strong> بنحتفظ بالإشارة الموجبة أو السالبة (عكس PED اللي بناخد قيمتها المطلقة).",
        "قاعدة الامتحان 3: <strong>PES</strong> (مرونة العرض) دايماً موجبة، وبتبقى أعلى كل ما الوقت يكون أطول (Long Run)."
      ],
      mcq: {
        q: "Quick Check: If a store lowers the price of headphones and its Total Revenue INCREASES, demand for headphones is:",
        opts: ["A) Inelastic (|PED| < 1)", "B) Elastic (|PED| > 1)", "C) Unit Elastic (|PED| = 1)", "D) Perfectly Inelastic (|PED| = 0)"],
        ans: 1,
        fb: "الإجابة الصحيحة B: السعر نزل والإيراد زاد (اتجاهين عكس بعض) ⇒ الطلب مرن Elastic (|PED| > 1)."
      }
    },
    ch5: {
      story: "تخيل مطعم بيتزا فيه فرن واحد ثابت (<strong>Fixed Input = Capital</strong>). لما تشغّل أول عامل وعامل تاني، الإنتاج بيطير بسبب التخصص. لكن لما تحشر 10 عمال قدام فرن واحد، هيخبطوا في بعض وإنتاج كل عامل جديد يبدأ يقل! ده بالظبط <strong>Law of Diminishing Marginal Returns</strong>.",
      parts: [
        {
          h: "1. Short Run vs. Long Run & TP, AP, MP",
          en: "<strong>Short Run:</strong> At least ONE input is fixed (Capital). <strong>Long Run:</strong> ALL inputs are variable.<br><strong>AP = TP ÷ L</strong> | <strong>MP = ΔTP ÷ ΔL</strong>.",
          ar: "الأجل القصير فيه عنصر واحد ثابت على الأقل، والطويل كله متغير. الناتج المتوسط AP = الإجمالي ÷ عدد العمال، والحدي MP = الزيادة في الإنتاج لما نزود عامل واحد.",
          ex: "مثال: لو 3 عمال بينتجوا 60 و4 عمال بينتجوا 72 ← MP للعامل الرابع = (72 − 60) ÷ 1 = 12، و AP = 72 ÷ 4 = 18."
        },
        {
          h: "2. Golden Relationship: MP vs. AP & TP",
          en: "When <strong>MP > AP</strong> ⇒ AP rises. When <strong>MP < AP</strong> ⇒ AP falls. <strong>MP cuts AP at AP maximum!</strong> When <strong>MP = 0</strong> ⇒ TP is at its MAXIMUM!",
          ar: "الـ MP عامل زي درجة آخر امتحان ليك: لو أعلى من معدلك (AP) بترفعه، ولو أقل منه بتنزله، وبتقطعه عند أعلى قمة ليه. ولما MP يوصل صفر ← الإنتاج الكلي TP بيكون في أقصى قمة!",
          ex: "لو MP بقى سالب (< 0) ← الإنتاج الكلي TP بيبدأ يقل فعلياً (Stage III — خسارة ومرفوضة)."
        },
        {
          h: "3. Three Stages of Production",
          en: "<strong>Stage I:</strong> AP rising (0 to AP max). <strong>Stage II (Rational Zone):</strong> From AP max (MP=AP) until MP = 0 (TP max). <strong>Stage III:</strong> MP < 0 (TP falling).",
          ar: "أي شركة عاقلة بتشتغل دايماً في <strong>Stage II (المرحلة التانية)</strong> بس — لا الأولى ولا التالتة!",
          ex: "قاعدة سريعة: Diminishing Marginal Returns يبدأ أول ما <strong>MP يبدأ يقل</strong> (مش لما TP يقل!)."
        }
      ],
      rules: [
        "قاعدة الامتحان 1: <strong>TP reaches Maximum</strong> بالظبط لما <strong>MP = 0</strong>.",
        "قاعدة الامتحان 2: <strong>MP intersects AP</strong> عند <strong>Maximum AP</strong>.",
        "قاعدة الامتحان 3: المنطقة الاقتصادية الرشيدة للشركة هي <strong>Stage II فقط</strong>."
      ],
      mcq: {
        q: "Quick Check: Total Product (TP) reaches its maximum point when:",
        opts: ["A) AP is at its maximum", "B) MP is at its maximum", "C) MP equals zero (MP = 0)", "D) MP is negative"],
        ans: 2,
        fb: "الإجابة الصحيحة C: أول ما MP = 0 يكون TP وصل لأعلى قمة ليه (نهاية Stage II)."
      }
    },
    ch6: {
      story: "تخيل فتحت كافيه وإيجاره 10,000 جنيه في الشهر (<strong>TFC ثابت</strong> حتى لو ما بعتش ولا كوباية، يعني عند Q=0: TC = TFC!). لكن البن واللبن والأكواب دول <strong>TVC متغيرة</strong> بتزيد مع كل كوباية تبيعها. مجموع الاتنين هو <strong>TC = TFC + TVC</strong>.",
      parts: [
        {
          h: "1. Total Costs (TFC, TVC, TC) & At Q = 0 Trick",
          en: "<strong>TC = TFC + TVC</strong>. At <strong>Q = 0</strong>: TVC = 0, so <strong>TC = TFC</strong>! TFC stays constant at every output level.",
          ar: "أهم خدعة في مسائل الجدول: بص على صف <strong>Q = 0</strong> — الرقم اللي تحت TC هو نفسه <strong>TFC</strong> لكل الجدول كله!",
          ex: "مثال: لو عند Q=0 كان TC = 100، وعند Q=5 كان TC = 260 ← يبقى TFC = 100 و TVC = 260 − 100 = 160."
        },
        {
          h: "2. Per-Unit Costs (AFC, AVC, ATC, MC)",
          en: "<strong>AFC = TFC ÷ Q</strong> (always falls!) | <strong>AVC = TVC ÷ Q</strong> | <strong>ATC = TC ÷ Q = AFC + AVC</strong> | <strong>MC = ΔTC ÷ ΔQ = ΔTVC ÷ ΔQ</strong>.",
          ar: "الـ AFC بيقل دايماً كل ما الإنتاج يزيد (عشان بنقسم رقم ثابت على Q أكبر)، وعشان كده المسافة الرأسية بين ATC و AVC بتصغر كل ما Q تزيد!",
          ex: "ملاحظة مهمة: <strong>MC</strong> ما بتتأثرش بالـ TFC أبداً — بتيجي من تغير TVC أو TC فقط."
        },
        {
          h: "3. MC Cuts ATC & AVC at Their Minimums",
          en: "<strong>MC < ATC</strong> ⇒ ATC falls | <strong>MC > ATC</strong> ⇒ ATC rises | <strong>MC cuts BOTH AVC and ATC at their exact minimum points!</strong>",
          ar: "منحنيات MC و AVC و ATC كلها شكلها U-shaped بسبب قانون تناقص الغلة. والـ MC عامل زي المغناطيس: بيقطع AVC و ATC عند أقل نقطة في كل واحد فيهم.",
          ex: "تذكّر: Explicit Costs (فلوس بتدفعها فعلاً) + Implicit Costs (تكلفة الفرصة لمواردك) = Economic Cost."
        }
      ],
      rules: [
        "قاعدة الامتحان 1: <strong>At Q = 0 → TC = TFC</strong> و <strong>TVC = 0</strong>.",
        "قاعدة الامتحان 2: المسافة الرأسية بين <strong>ATC</strong> و<strong>AVC</strong> تساوي <strong>AFC</strong> وتقل باستمرار مع زيادة Q.",
        "قاعدة الامتحان 3: <strong>MC</strong> يقطع كل من <strong>AVC</strong> و<strong>ATC</strong> عند أقل نقطة (Minimum) لكل منهما."
      ],
      mcq: {
        q: "Quick Check: If a firm produces 0 units and its Total Cost is $200, what is its Total Fixed Cost (TFC) when it produces 10 units?",
        opts: ["A) $0", "B) $20", "C) $200", "D) $2,000"],
        ans: 2,
        fb: "الإجابة الصحيحة C ($200): عند Q = 0 يكون TC = TFC = $200، والـ TFC يفضل ثابت عند أي كمية إنتاج!"
      }
    }
  };

  function renderStudyModeGuideHtml(chId, chNum) {
    const g = STUDY_MODE_GUIDES[chId];
    if (!g) return "";
    return `
      <div class="sm-guide-card" id="smGuideCard">
        <div class="sm-guide-head">
          <div>
            <span class="sm-guide-badge">✨ STUDY MODE GUIDE · CHAPTER ${chNum}</span>
            <div class="sm-guide-title" dir="rtl" style="text-align:right;">الشرح التفاعلي الكامل بأسلوب Study Mode (مثال واقعي + قواعد الامتحان + اختبار فوري)</div>
          </div>
        </div>
        <div class="sm-guide-body">
          <div class="sm-story-box" dir="rtl">
            <div class="sm-box-kicker">💡 افهم الفكرة بمثال من الواقع الأول</div>
            <div class="sm-story-text">${g.story}</div>
          </div>
          <div class="sm-parts-grid">
            ${g.parts.map((p) => `
              <div class="sm-part-card">
                <div class="sm-part-h" dir="ltr">${p.h}</div>
                <div class="sm-part-en" dir="ltr">${p.en}</div>
                <div class="sm-part-ar" dir="rtl">${p.ar}</div>
                <div class="sm-part-ex" dir="auto">${p.ex}</div>
              </div>
            `).join("")}
          </div>
          <div class="sm-rules-box" dir="rtl">
            <div class="sm-box-kicker">🎯 قواعد الامتحان الذهبية (احفظها زي اسمك)</div>
            <ul class="sm-rules-list">
              ${g.rules.map((r) => `<li>${r}</li>`).join("")}
            </ul>
          </div>
          <div class="sm-mcq-box" data-sm-ans="${g.mcq.ans}" data-sm-fb="${escapeHtml(g.mcq.fb)}">
            <div class="sm-mcq-q" dir="ltr">${g.mcq.q}</div>
            <div class="sm-mcq-opts" dir="ltr">
              ${g.mcq.opts.map((opt, idx) => `<button class="sm-mcq-opt" type="button" data-sm-opt="${idx}">${escapeHtml(opt)}</button>`).join("")}
            </div>
            <div class="sm-mcq-fb hidden" id="smMcqFb" dir="rtl"></div>
          </div>
        </div>
      </div>`;
  }

  function renderChapters() {
    const ch = DATA.chapters[state.chapterIdx];
    const isDone = !!state.completed[ch.id];
    const mmOpened = aiIsAdmin || !!(state.openedMindMaps && state.openedMindMaps[ch.id]);
    const hasNextCh = state.chapterIdx < DATA.chapters.length - 1;
    const nextLabel = hasNextCh ? `Next Chapter (Ch ${DATA.chapters[state.chapterIdx + 1].num}) →` : "Formulas & Traps →";
    const lockedLabel = hasNextCh ? `🔒 Next Chapter (Ch ${DATA.chapters[state.chapterIdx + 1].num})` : "🔒 Formulas & Traps";

    appRoot.innerHTML = `
      <div class="ch-tabs" id="chTabs">
        ${DATA.chapters.map((c, i) => `<button class="ch-tab ${i === state.chapterIdx ? "active" : ""}" data-idx="${i}">Ch ${c.num}: ${c.titleEn.split(",")[0]}</button>`).join("")}
      </div>

      <div class="section-head">
        <div>
          <div class="sh-kicker">CHAPTER ${ch.num} • ${ch.lectures.toUpperCase()}</div>
          <div class="sh-title">${ch.titleEn}</div>
          <div class="ar-only" dir="rtl" style="font-size:12.5px;color:#94A3B8;margin-top:2px;text-align:left;">${ch.titleAr}</div>
        </div>
        <div id="chHeadStatus">${isDone ? `<span class="done-badge">✓ Completed</span>` : `<div class="sh-en">${ch.lectures}</div>`}</div>
      </div>

      <div class="ch-body">${renderStudyModeGuideHtml(ch.id, ch.num)}${ch.bodyHtml}</div>

      <div class="self-check-card">
        <div class="sc-head">
          <strong>Chapter ${ch.num} Quick Self-Check • Active Recall</strong>
          <button class="btn-secondary" id="toggleScAnsBtn" style="padding:5px 11px;font-size:12px;">Show Answers</button>
        </div>
        <div class="sc-q">☐ ${ch.selfCheck.q1}</div>
        <div class="sc-q">☐ ${ch.selfCheck.q2}</div>
        <div class="sc-ans hidden" id="scAnsBox">${escapeHtml(ch.selfCheck.answers)}</div>
      </div>

      <div class="bottom-nav-bar">
        <button class="btn-secondary" id="prevChBtn" ${state.chapterIdx === 0 ? "disabled style='opacity:0.4;cursor:default;'" : ""}>← Previous Chapter</button>
        <div class="bottom-nav-actions">
          <button class="btn-secondary btn-done ${isDone ? "is-done" : ""}" id="markChDoneBtn">${isDone ? "✓ Completed" : "Mark Complete"}</button>
          <button class="btn-primary" id="openChMmBtn">⑂ Open Ch ${ch.num} Mind Map →</button>
          <button class="btn-secondary ${mmOpened ? "" : "btn-locked"}" id="nextChBtn" ${mmOpened ? "" : `disabled title="Open Ch ${ch.num} Mind Map first to unlock"`}>${mmOpened ? nextLabel : lockedLabel}</button>
        </div>
        ${mmOpened ? "" : `<div class="next-lock-note">🔒 Open Ch ${ch.num} Mind Map first to unlock ${hasNextCh ? `Chapter ${DATA.chapters[state.chapterIdx + 1].num}` : "Formulas & Traps"}<span class="ar-only" dir="rtl"> — افتح الخريطة الذهنية للشابتر أولاً لفتح الخطوة التالية</span></div>`}
      </div>`;

    document.querySelectorAll("#smGuideCard [data-sm-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const box = btn.closest(".sm-mcq-box");
        if (!box) return;
        const picked = Number(btn.dataset.smOpt);
        const ans = Number(box.dataset.smAns);
        const fb = box.dataset.smFb || "";
        box.querySelectorAll("[data-sm-opt]").forEach((b) => {
          b.disabled = true;
          const bi = Number(b.dataset.smOpt);
          if (bi === ans) b.classList.add("is-right");
          else if (bi === picked) b.classList.add("is-wrong");
        });
        const fbEl = box.querySelector("#smMcqFb");
        if (fbEl) {
          fbEl.textContent = (picked === ans ? "✅ ممتاز! " : "❌ قريبة! ") + fb;
          fbEl.classList.remove("hidden");
        }
        if (picked === ans) {
          burstConfettiAtRect(btn.getBoundingClientRect(), { count: 24, spread: 80, speedMin: 3.5, speedMax: 8 });
        }
      });
    });

    document.querySelectorAll("#chTabs .ch-tab").forEach((b) => {
      b.addEventListener("click", () => {
        state.chapterIdx = Number(b.dataset.idx);
        aiSelectedSectionKey = null;
        saveState();
        renderChapters();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    document.getElementById("openChMmBtn").addEventListener("click", () => setView("mindmaps", { mindmapIdx: state.chapterIdx }));
    document.getElementById("markChDoneBtn").addEventListener("click", (e) => {
      const nextDone = !state.completed[ch.id];
      state.completed[ch.id] = nextDone;
      saveState();
      updateProgressUI();
      e.currentTarget.classList.toggle("is-done", nextDone);
      e.currentTarget.textContent = nextDone ? "✓ Completed" : "Mark Complete";
      const stEl = document.getElementById("chHeadStatus");
      if (stEl) stEl.innerHTML = nextDone ? `<span class="done-badge">✓ Completed</span>` : `<div class="sh-en">${ch.lectures}</div>`;
      if (nextDone) {
        e.currentTarget.classList.remove("done-pop");
        void e.currentTarget.offsetWidth;
        e.currentTarget.classList.add("done-pop");
        celebrateSectionComplete(`Chapter ${ch.num} Completed!`, `أحسنت! خلّصت الفصل ${ch.num}`, e.currentTarget);
      }
    });
    document.getElementById("toggleScAnsBtn").addEventListener("click", (e) => {
      const box = document.getElementById("scAnsBox");
      const hidden = box.classList.toggle("hidden");
      e.target.textContent = hidden ? "Show Answers" : "Hide Answers";
    });
    const prev = document.getElementById("prevChBtn");
    const next = document.getElementById("nextChBtn");
    if (state.chapterIdx > 0) prev.addEventListener("click", () => { state.chapterIdx--; aiSelectedSectionKey = null; saveState(); renderChapters(); window.scrollTo({ top: 0, behavior: "smooth" }); });
    if (mmOpened) {
      next.addEventListener("click", () => {
        if (hasNextCh) {
          state.chapterIdx++;
          aiSelectedSectionKey = null;
          saveState();
          renderChapters();
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          setView("cheatsheet");
        }
      });
    }
    syncAiTutorUI();
  }

  // ==================== VIEW 3: 1:1 NOTEBOOKLM INTERACTIVE MIND MAPS ====================
  const SVG_NS = "http://www.w3.org/2000/svg";
  let _mmMeasureCtx = null;
  function measureMmText(str, font) {
    if (!_mmMeasureCtx) {
      const c = document.createElement("canvas");
      _mmMeasureCtx = c.getContext("2d");
    }
    _mmMeasureCtx.font = font;
    return _mmMeasureCtx.measureText(str).width;
  }

  function initMindMapExpandState(mmObj, mode = "default") {
    const map = {};
    function walk(node) {
      if (mode === "all") map[node.id] = true;
      else map[node.id] = node.depth === 0;
      (node.children || []).forEach(walk);
    }
    walk(mmObj.tree);
    mmExpanded[mmObj.id] = map;
  }

  function areAllExpanded(mmObj) {
    const expMap = mmExpanded[mmObj.id] || {};
    let hasCollapsedBranch = false;
    function walk(node) {
      if (node.children && node.children.length > 0) {
        if (!expMap[node.id]) hasCollapsedBranch = true;
        node.children.forEach(walk);
      }
    }
    walk(mmObj.tree);
    return !hasCollapsedBranch;
  }

  function formatNodeLines(node) {
    const joined = node.en.join(" ").replace(/\s+/g, " ").trim();
    const maxChars = node.depth < 3 ? 34 : 46;
    if (joined.length <= maxChars) return [joined];
    // Keep original line splits if clean, else wrap neatly
    if (node.en.length <= 2 && node.en.every((l) => l.length <= maxChars + 6)) return node.en;
    const words = joined.split(" ");
    const lines = [];
    let cur = "";
    words.forEach((w) => {
      if (cur && (cur.length + 1 + w.length) > maxChars) {
        lines.push(cur);
        cur = w;
      } else {
        cur = cur ? cur + " " + w : w;
      }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  function computeNlmLayout(mmObj) {
    if (!mmExpanded[mmObj.id]) initMindMapExpandState(mmObj, "default");
    const expMap = mmExpanded[mmObj.id];
    const padX = 18;
    const circleGap = 10;
    const circleR = 12;
    const linkSpan = 72; // NotebookLM horizontal Bezier curve span
    const showAr = !state.hideAr;

    const visibleNodes = [];
    const visibleLinks = [];
    const visibleLeaves = [];

    function measureNode(node) {
      const lines = formatNodeLines(node);
      const enSize = node.depth === 0 ? 16 : (node.depth === 1 ? 15 : (node.depth === 2 ? 14.2 : 13.5));
      const arSize = 12;
      const enFont = `500 ${enSize}px "Readex Pro", sans-serif`;
      const arFont = `400 ${arSize}px "Readex Pro", sans-serif`;
      const maxEnW = Math.max(...lines.map((l) => measureMmText(l, enFont)), 40);
      const hasAr = showAr && !!node.ar;
      const arW = hasAr ? Math.ceil(measureMmText(node.ar, arFont) * 1.1) : 0;
      const textW = Math.ceil(Math.max(maxEnW, arW));
      const rectW = textW + padX * 2;
      const lineStep = enSize + 5;
      const rectH = hasAr
        ? Math.max(60, Math.round(22 + lines.length * lineStep + 21))
        : Math.max(46, Math.round(22 + lines.length * lineStep));
      const circleOffset = textW + padX + circleGap + circleR; // relative to node x (where text starts at x=0, rect starts at x=-18)
      return { lines, enSize, arSize, hasAr, textW, rectW, rectH, lineStep, circleOffset };
    }

    // Build visible hierarchy
    function build(node, parentItem, topBranchIdx) {
      const hasChildren = !!(node.children && node.children.length > 0);
      const isOpen = hasChildren && !!expMap[node.id];
      const m = measureNode(node);
      const item = {
        node,
        id: node.id,
        depth: node.depth,
        hasChildren,
        isOpen,
        parent: parentItem,
        topBranchIdx,
        ...m,
        x: 0,
        y: 0,
        children: [],
      };
      visibleNodes.push(item);
      if (isOpen) {
        item.children = node.children.map((c, idx) => build(c, item, node.depth === 0 ? idx : topBranchIdx));
        item.children.forEach((ch) => visibleLinks.push({ source: item, target: ch }));
      } else {
        visibleLeaves.push(item);
      }
      return item;
    }

    const rootItem = build(mmObj.tree, null, 0);

    // Assign X per depth using max column width so each level aligns cleanly like NotebookLM
    const maxRightByDepth = {};
    visibleNodes.forEach((it) => {
      const extent = it.hasChildren ? (it.circleOffset + circleR) : (it.textW + padX);
      maxRightByDepth[it.depth] = Math.max(maxRightByDepth[it.depth] || 0, extent);
    });
    const colStartX = { 0: 0 };
    for (let d = 1; d <= 4; d++) {
      const prevMax = maxRightByDepth[d - 1] || 180;
      colStartX[d] = colStartX[d - 1] + prevMax + linkSpan + padX;
    }
    visibleNodes.forEach((it) => { it.x = colStartX[it.depth] || 0; });

    // Assign Y to leaves with generous NotebookLM breathing room
    const leafGap = showAr ? 18 : 16;
    const groupGap = showAr ? 28 : 24;
    let curY = 0;
    let prevGroup = null;
    visibleLeaves.forEach((leaf) => {
      if (prevGroup !== null) curY += leaf.topBranchIdx !== prevGroup ? groupGap : leafGap;
      leaf.y = curY + leaf.rectH / 2;
      curY += leaf.rectH;
      prevGroup = leaf.topBranchIdx;
    });

    // Center parents over their children
    function centerParents(it) {
      if (it.children.length) {
        it.children.forEach(centerParents);
        it.y = (it.children[0].y + it.children[it.children.length - 1].y) / 2;
      }
    }
    centerParents(rootItem);

    // Fix any vertical overlap on internal levels
    for (const d of [2, 1]) {
      const levelArr = visibleNodes.filter((it) => it.depth === d);
      for (let i = 1; i < levelArr.length; i++) {
        const minY = levelArr[i - 1].y + levelArr[i - 1].rectH / 2 + levelArr[i].rectH / 2 + 14;
        if (levelArr[i].y < minY) levelArr[i].y = minY;
      }
    }
    if (rootItem.children.length) {
      rootItem.y = (rootItem.children[0].y + rootItem.children[rootItem.children.length - 1].y) / 2;
    }

    // Center whole tree around y = 0 (like NotebookLM!)
    const rootYOffset = rootItem.y;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    visibleNodes.forEach((it) => {
      it.y -= rootYOffset;
      minX = Math.min(minX, it.x - padX);
      const rightEdge = it.hasChildren ? (it.x + it.circleOffset + circleR + 6) : (it.x + it.textW + padX);
      maxX = Math.max(maxX, rightEdge);
      minY = Math.min(minY, it.y - it.rectH / 2);
      maxY = Math.max(maxY, it.y + it.rectH / 2);
    });

    return {
      rootItem,
      nodes: visibleNodes,
      links: visibleLinks,
      bounds: { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY },
    };
  }

  function nlmBezier(sx, sy, tx, ty) {
    const mx = (sx + tx) / 2;
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${mx.toFixed(1)} ${sy.toFixed(1)}, ${mx.toFixed(1)} ${ty.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
  }

  function renderMindMaps() {
    const mm = DATA.mindmaps[state.mindmapIdx];
    const ch = DATA.chapters[state.mindmapIdx];
    if (ch) {
      if (!state.openedMindMaps) state.openedMindMaps = {};
      if (!state.openedMindMaps[ch.id]) {
        state.openedMindMaps[ch.id] = true;
        saveState();
      }
    }
    const isDone = !!(ch && state.completed[ch.id]);
    const hasNextCh = state.mindmapIdx < DATA.chapters.length - 1;
    const nextChObj = hasNextCh ? DATA.chapters[state.mindmapIdx + 1] : null;

    appRoot.innerHTML = `
      <div class="ch-tabs" id="mmTabs">
        ${DATA.mindmaps.map((m, i) => `<button class="ch-tab ${i === state.mindmapIdx ? "active" : ""}" data-idx="${i}">Chapter ${m.num} Map</button>`).join("")}
      </div>

      <div class="section-head">
        <div>
          <div class="sh-kicker">INTERACTIVE NOTEBOOKLM MIND MAP • CHAPTER ${mm.num}</div>
          <div class="sh-title">${mm.titleEn}</div>
          <div class="ar-only" dir="rtl" style="font-size:12.5px;color:#94A3B8;margin-top:2px;text-align:left;">${mm.titleAr}</div>
        </div>
        <div class="sh-en">Click any node or &gt; arrow to expand</div>
      </div>

      <div class="mm-stage" id="mmStage" dir="ltr" tabindex="0" aria-label="Interactive mindmap tree">
        <svg id="mmSvg" dir="ltr" direction="ltr" role="tree">
          <g id="mmViewport">
            <g id="mmLinksLayer"></g>
            <g id="mmNodesLayer"></g>
          </g>
        </svg>

        <div class="nlm-stage-hint">Click nodes or &lt; / &gt; to expand · Drag to pan · Scroll to zoom</div>

        <div class="nlm-controls">
          <button class="nlm-fab" id="mmToggleAllBtn" type="button" title="Expand all nodes" aria-label="Expand or collapse all nodes">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" id="mmToggleAllIco">
              <polyline points="7 15 12 20 17 15"></polyline>
              <polyline points="7 9 12 4 17 9"></polyline>
            </svg>
          </button>
          <div class="nlm-zoom-pill">
            <button class="nlm-zoom-btn" id="mmZoomIn" type="button" title="Zoom in" aria-label="Zoom in">+</button>
            <button class="nlm-zoom-btn" id="mmZoomOut" type="button" title="Zoom out" aria-label="Zoom out">−</button>
          </div>
          <button class="nlm-fab" id="mmFitBtn" type="button" title="Fit & center view" aria-label="Fit view">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3"></path>
            </svg>
          </button>
          <button class="nlm-fab" id="mmDownloadBtn" type="button" title="Download mindmap as PNG" aria-label="Download mindmap as image">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </button>
        </div>
      </div>

      <div class="bottom-nav-bar">
        <button class="btn-secondary" id="backToChBtn">← Back to Chapter ${mm.num}</button>
        <div class="bottom-nav-actions">
          <button class="btn-secondary btn-done ${isDone ? "is-done" : ""}" id="mmMarkDoneBtn">${isDone ? "✓ Completed" : "Mark Complete"}</button>
          <button class="btn-primary" id="mmNextChBtn">${hasNextCh ? `Next: Chapter ${nextChObj.num} →` : "Next: Formulas & Traps →"}</button>
        </div>
      </div>`;

    document.querySelectorAll("#mmTabs .ch-tab").forEach((b) => {
      b.addEventListener("click", () => {
        state.mindmapIdx = Number(b.dataset.idx);
        saveState();
        renderMindMaps();
      });
    });
    document.getElementById("backToChBtn").addEventListener("click", () => {
      setView("chapters", { chapterIdx: state.mindmapIdx });
    });
    document.getElementById("mmMarkDoneBtn").addEventListener("click", (e) => {
      if (!ch) return;
      const nextDone = !state.completed[ch.id];
      state.completed[ch.id] = nextDone;
      saveState();
      updateProgressUI();
      e.currentTarget.classList.toggle("is-done", nextDone);
      e.currentTarget.textContent = nextDone ? "✓ Completed" : "Mark Complete";
      if (nextDone) {
        e.currentTarget.classList.remove("done-pop");
        void e.currentTarget.offsetWidth;
        e.currentTarget.classList.add("done-pop");
        celebrateSectionComplete(`Chapter ${mm.num} Completed!`, `أحسنت! خلّصت الفصل ${mm.num}`, e.currentTarget);
      }
    });
    document.getElementById("mmNextChBtn").addEventListener("click", () => {
      if (hasNextCh) {
        setView("chapters", { chapterIdx: state.mindmapIdx + 1 });
      } else {
        setView("cheatsheet");
      }
    });

    const stage = document.getElementById("mmStage");
    const svgEl = document.getElementById("mmSvg");
    const viewport = document.getElementById("mmViewport");
    const linksLayer = document.getElementById("mmLinksLayer");
    const nodesLayer = document.getElementById("mmNodesLayer");
    const toggleAllBtn = document.getElementById("mmToggleAllBtn");
    const toggleAllIco = document.getElementById("mmToggleAllIco");

    const nodeEls = new Map();
    const linkEls = new Map();
    const prevPos = new Map();
    let currentLayout = null;
    let animFrame = null;
    let camAnimFrame = null;

    function applyTransform() {
      viewport.setAttribute("transform", `translate(${mmTransform.x.toFixed(1)}, ${mmTransform.y.toFixed(1)}) scale(${mmTransform.scale.toFixed(3)})`);
    }

    function computeFocusTransform(focusItem, layout) {
      const rect = stage.getBoundingClientRect();
      const sw = rect.width || 960;
      const sh = rect.height || 580;

      // Collect the focused node + all visible descendants in its branch
      const branch = [focusItem];
      const descendantIds = new Set([focusItem.id]);
      let added = true;
      while (added) {
        added = false;
        layout.nodes.forEach((n) => {
          if (n.parent && descendantIds.has(n.parent.id) && !descendantIds.has(n.id)) {
            descendantIds.add(n.id);
            branch.push(n);
            added = true;
          }
        });
      }

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      branch.forEach((n) => {
        const left = n.x - 18;
        const right = n.x - 18 + n.rectW + (n.hasChildren ? 28 : 0);
        const top = n.y - n.rectH / 2;
        const bottom = n.y + n.rectH / 2;
        if (left < minX) minX = left;
        if (right > maxX) maxX = right;
        if (top < minY) minY = top;
        if (bottom > maxY) maxY = bottom;
      });

      const bw = Math.max(maxX - minX, 1);
      const bh = Math.max(maxY - minY, 1);
      const padLeft = 44, padRight = 84, padY = 48;
      const availW = Math.max(200, sw - padLeft - padRight);
      const availH = Math.max(200, sh - padY * 2);
      const sc = Math.max(0.62, Math.min(1.08, Math.min(availW / bw, availH / bh)));
      const cx = minX + bw / 2;
      const cy = minY + bh / 2;
      return {
        scale: sc,
        x: (sw - 32) / 2 - cx * sc,
        y: sh / 2 - cy * sc,
      };
    }

    function computeFitTransform(bounds) {
      const rect = stage.getBoundingClientRect();
      const sw = rect.width || 960;
      const sh = rect.height || 580;
      const padLeft = 42, padRight = 84, padY = 42;
      const availW = Math.max(200, sw - padLeft - padRight);
      const availH = Math.max(200, sh - padY * 2);
      const sc = Math.max(0.45, Math.min(1.06, Math.min(availW / Math.max(bounds.w, 1), availH / Math.max(bounds.h, 1))));
      const cx = bounds.minX + bounds.w / 2;
      const cy = bounds.minY + bounds.h / 2;
      return {
        scale: sc,
        x: (sw - 34) / 2 - cx * sc,
        y: sh / 2 - cy * sc,
      };
    }

    function animateCameraTo(target, duration = 420) {
      if (camAnimFrame) cancelAnimationFrame(camAnimFrame);
      if (duration <= 0) {
        mmTransform = { ...target };
        applyTransform();
        return;
      }
      const start = { ...mmTransform };
      const t0 = performance.now();
      function step(now) {
        const raw = Math.min(1, (now - t0) / duration);
        const e = 1 - Math.pow(1 - raw, 3); // easeOutCubic
        mmTransform.x = start.x + (target.x - start.x) * e;
        mmTransform.y = start.y + (target.y - start.y) * e;
        mmTransform.scale = start.scale + (target.scale - start.scale) * e;
        applyTransform();
        if (raw < 1) camAnimFrame = requestAnimationFrame(step);
        else camAnimFrame = null;
      }
      camAnimFrame = requestAnimationFrame(step);
    }

    function syncToggleAllIcon() {
      const allOpen = areAllExpanded(mm);
      toggleAllBtn.title = allOpen ? "Collapse all nodes" : "Expand all nodes";
      toggleAllIco.innerHTML = allOpen
        ? `<polyline points="7 20 12 15 17 20"></polyline><polyline points="7 4 12 9 17 4"></polyline>`
        : `<polyline points="7 15 12 20 17 15"></polyline><polyline points="7 9 12 4 17 9"></polyline>`;
    }

    function buildNodeElement(it) {
      const g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("class", "nlm-node" + (!it.hasChildren && mmActiveLeaf === it.id ? " nlm-active" : ""));
      g.setAttribute("data-depth", String(Math.min(it.depth, 3)));
      g.setAttribute("data-node-id", it.id);
      g.setAttribute("data-has-children", it.hasChildren ? "1" : "0");
      g.setAttribute("role", "treeitem");

      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("rx", "8");
      rect.setAttribute("ry", "8");
      rect.setAttribute("x", "-18");
      rect.setAttribute("y", (-it.rectH / 2).toFixed(1));
      rect.setAttribute("width", String(it.rectW));
      rect.setAttribute("height", String(it.rectH));
      g.appendChild(rect);

      const cx = (it.textW / 2).toFixed(1);
      const arGap = 19;
      const totalBlockH = (it.lines.length - 1) * it.lineStep + (it.hasAr ? arGap : 0);
      const firstY = -totalBlockH / 2;
      it.lines.forEach((line, idx) => {
        const t = document.createElementNS(SVG_NS, "text");
        t.setAttribute("x", cx);
        t.setAttribute("y", (firstY + idx * it.lineStep).toFixed(1));
        t.setAttribute("fill", "#FFFFFF");
        t.setAttribute("font-size", String(it.enSize));
        t.setAttribute("font-weight", "500");
        t.setAttribute("text-anchor", "middle");
        t.setAttribute("dominant-baseline", "central");
        t.setAttribute("direction", "ltr");
        t.setAttribute("unicode-bidi", "isolate");
        t.textContent = line;
        g.appendChild(t);
      });
      if (it.hasAr) {
        const ta = document.createElementNS(SVG_NS, "text");
        ta.setAttribute("class", "mm-ar-text");
        ta.setAttribute("x", cx);
        ta.setAttribute("y", (firstY + (it.lines.length - 1) * it.lineStep + arGap).toFixed(1));
        ta.setAttribute("fill", "#D1DCE6");
        ta.setAttribute("font-size", String(it.arSize));
        ta.setAttribute("font-weight", "400");
        ta.setAttribute("text-anchor", "middle");
        ta.setAttribute("dominant-baseline", "central");
        ta.setAttribute("direction", "rtl");
        ta.setAttribute("unicode-bidi", "isolate");
        ta.textContent = it.node.ar;
        g.appendChild(ta);
      }

      if (it.hasChildren) {
        const c = document.createElementNS(SVG_NS, "circle");
        c.setAttribute("r", "12");
        c.setAttribute("cx", String(it.circleOffset));
        c.setAttribute("cy", "0");
        c.setAttribute("data-toggle-id", it.id);
        g.appendChild(c);

        const sym = document.createElementNS(SVG_NS, "text");
        sym.setAttribute("class", "nlm-expand-sym");
        sym.setAttribute("x", String(it.circleOffset));
        sym.setAttribute("y", "0.8");
        sym.setAttribute("fill", "#FFFFFF");
        sym.setAttribute("font-size", "17");
        sym.setAttribute("font-weight", "400");
        sym.setAttribute("text-anchor", "middle");
        sym.setAttribute("dominant-baseline", "central");
        sym.textContent = it.isOpen ? "<" : ">";
        g.appendChild(sym);
      }

      g.addEventListener("click", (e) => {
        e.stopPropagation();
        if (it.hasChildren) {
          const nextOpen = !mmExpanded[mm.id][it.id];
          mmExpanded[mm.id][it.id] = nextOpen;
          mmActiveLeaf = it.id;
          updateTree(it.id, true, true, nextOpen ? "focus" : "fit");
        } else {
          mmActiveLeaf = mmActiveLeaf === it.id ? null : it.id;
          nodeEls.forEach((el, nid) => el.classList.toggle("nlm-active", nid === mmActiveLeaf));
          if (mmActiveLeaf && currentLayout) {
            const target = currentLayout.nodes.find((n) => n.id === it.id);
            if (target) {
              const rect = stage.getBoundingClientRect();
              const sw = rect.width || 960;
              const sh = rect.height || 580;
              const sc = Math.max(mmTransform.scale, 0.96);
              const cx = target.x - 18 + target.rectW / 2;
              animateCameraTo({ scale: sc, x: (sw - 32) / 2 - cx * sc, y: sh / 2 - target.y * sc }, 420);
            }
          }
        }
      });

      return g;
    }

    function updateTree(originId = null, shouldFit = true, animate = true, cameraMode = "fit") {
      if (animFrame) cancelAnimationFrame(animFrame);
      const layout = computeNlmLayout(mm);
      currentLayout = layout;
      syncToggleAllIcon();

      const newNodeMap = new Map(layout.nodes.map((it) => [it.id, it]));
      const newLinkMap = new Map(layout.links.map((lk) => [`${lk.source.id}->${lk.target.id}`, lk]));

      const fallbackOrigin = prevPos.get(originId) || prevPos.get(mm.tree.id) || { x: layout.rootItem.x, y: layout.rootItem.y, circleOffset: layout.rootItem.circleOffset };
      const targetOrigin = newNodeMap.get(originId) || layout.rootItem;

      // 1. Prepare animating nodes
      const animNodes = [];
      layout.nodes.forEach((it) => {
        let el = nodeEls.get(it.id);
        let from;
        if (!el) {
          el = buildNodeElement(it);
          nodesLayer.appendChild(el);
          nodeEls.set(it.id, el);
          const parentPrev = (it.parent && prevPos.get(it.parent.id)) || fallbackOrigin;
          from = { x: parentPrev.x + (parentPrev.circleOffset || 100) * 0.4, y: parentPrev.y, op: 0 };
        } else {
          const sym = el.querySelector(".nlm-expand-sym");
          if (sym) sym.textContent = it.isOpen ? "<" : ">";
          const p = prevPos.get(it.id) || { x: it.x, y: it.y };
          from = { x: p.x, y: p.y, op: 1 };
        }
        animNodes.push({ id: it.id, el, from, to: { x: it.x, y: it.y, op: 1 }, removing: false, circleOffset: it.circleOffset });
      });

      // Exiting nodes retract cleanly into origin parent
      const exitingNodeIds = [];
      nodeEls.forEach((el, id) => {
        if (!newNodeMap.has(id)) {
          exitingNodeIds.push(id);
          const p = prevPos.get(id) || { x: targetOrigin.x, y: targetOrigin.y };
          animNodes.push({
            id, el,
            from: { x: p.x, y: p.y, op: 1 },
            to: { x: targetOrigin.x + (targetOrigin.circleOffset || 100) * 0.35, y: targetOrigin.y, op: 0 },
            removing: true,
          });
        }
      });

      // 2. Prepare animating links
      const animLinks = [];
      layout.links.forEach((lk) => {
        const key = `${lk.source.id}->${lk.target.id}`;
        let pathEl = linkEls.get(key);
        const toPts = { sx: lk.source.x + lk.source.circleOffset, sy: lk.source.y, tx: lk.target.x - 18, ty: lk.target.y, op: 1 };
        let fromPts;
        if (!pathEl) {
          pathEl = document.createElementNS(SVG_NS, "path");
          pathEl.setAttribute("class", "nlm-link");
          pathEl.setAttribute("data-depth", String(Math.min(lk.source.depth, 3)));
          linksLayer.appendChild(pathEl);
          linkEls.set(key, pathEl);
          const sp = prevPos.get(lk.source.id) || fallbackOrigin;
          const ox = sp.x + (sp.circleOffset || 0);
          fromPts = { sx: ox, sy: sp.y, tx: ox, ty: sp.y, op: 0 };
        } else {
          const sp = prevPos.get(lk.source.id) || { x: lk.source.x, y: lk.source.y, circleOffset: lk.source.circleOffset };
          const tp = prevPos.get(lk.target.id) || { x: lk.target.x, y: lk.target.y };
          fromPts = { sx: sp.x + sp.circleOffset, sy: sp.y, tx: tp.x - 18, ty: tp.y, op: 1 };
        }
        animLinks.push({ key, el: pathEl, from: fromPts, to: toPts, removing: false });
      });

      const exitingLinkKeys = [];
      linkEls.forEach((pathEl, key) => {
        if (!newLinkMap.has(key)) {
          exitingLinkKeys.push(key);
          const [sid, tid] = key.split("->");
          const sp = prevPos.get(sid) || { x: targetOrigin.x, y: targetOrigin.y, circleOffset: targetOrigin.circleOffset };
          const tp = prevPos.get(tid) || { x: targetOrigin.x, y: targetOrigin.y };
          const tx = targetOrigin.x + targetOrigin.circleOffset;
          animLinks.push({
            key, el: pathEl,
            from: { sx: sp.x + sp.circleOffset, sy: sp.y, tx: tp.x - 18, ty: tp.y, op: 1 },
            to: { sx: tx, sy: targetOrigin.y, tx, ty: targetOrigin.y, op: 0 },
            removing: true,
          });
        }
      });

      // Save new positions for next animation
      prevPos.clear();
      layout.nodes.forEach((it) => prevPos.set(it.id, { x: it.x, y: it.y, circleOffset: it.circleOffset }));

      const duration = animate ? 520 : 0;
      const t0 = performance.now();

      function drawFrame(now) {
        const raw = duration <= 0 ? 1 : Math.min(1, (now - t0) / duration);
        const e = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2; // easeInOutCubic

        animNodes.forEach((n) => {
          const x = n.from.x + (n.to.x - n.from.x) * e;
          const y = n.from.y + (n.to.y - n.from.y) * e;
          const op = n.from.op + (n.to.op - n.from.op) * e;
          n.el.setAttribute("transform", `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);
          n.el.setAttribute("opacity", op.toFixed(3));
        });

        animLinks.forEach((l) => {
          const sx = l.from.sx + (l.to.sx - l.from.sx) * e;
          const sy = l.from.sy + (l.to.sy - l.from.sy) * e;
          const tx = l.from.tx + (l.to.tx - l.from.tx) * e;
          const ty = l.from.ty + (l.to.ty - l.from.ty) * e;
          const op = l.from.op + (l.to.op - l.from.op) * e;
          l.el.setAttribute("d", nlmBezier(sx, sy, tx, ty));
          l.el.setAttribute("opacity", op.toFixed(3));
        });

        if (raw < 1) {
          animFrame = requestAnimationFrame(drawFrame);
        } else {
          animFrame = null;
          exitingNodeIds.forEach((id) => {
            const el = nodeEls.get(id);
            if (el) el.remove();
            nodeEls.delete(id);
          });
          exitingLinkKeys.forEach((key) => {
            const el = linkEls.get(key);
            if (el) el.remove();
            linkEls.delete(key);
          });
        }
      }

      if (duration <= 0) drawFrame(t0);
      else animFrame = requestAnimationFrame(drawFrame);

      if (shouldFit) {
        if (cameraMode === "focus" && targetOrigin) {
          animateCameraTo(computeFocusTransform(targetOrigin, layout), animate ? 480 : 0);
        } else {
          animateCameraTo(computeFitTransform(layout.bounds), animate ? 440 : 0);
        }
      }
    }

    // Drag to pan + 2-finger pinch zoom
    const activePtrs = new Map();
    let dragging = false, startX = 0, startY = 0, origX = 0, origY = 0, pinchStartDist = 0, pinchStartScale = 1;
    stage.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".nlm-node") || e.target.closest(".nlm-controls")) return;
      if (camAnimFrame) { cancelAnimationFrame(camAnimFrame); camAnimFrame = null; }
      activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      stage.setPointerCapture(e.pointerId);
      if (activePtrs.size === 1) {
        dragging = true; startX = e.clientX; startY = e.clientY; origX = mmTransform.x; origY = mmTransform.y;
      } else if (activePtrs.size === 2) {
        dragging = false;
        const pts = Array.from(activePtrs.values());
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        pinchStartScale = mmTransform.scale;
      }
    });
    stage.addEventListener("pointermove", (e) => {
      if (!activePtrs.has(e.pointerId)) return;
      activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePtrs.size === 2) {
        const pts = Array.from(activePtrs.values());
        mmTransform.scale = Math.max(0.3, Math.min(2.2, pinchStartScale * (Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / pinchStartDist)));
        applyTransform();
      } else if (dragging) {
        mmTransform.x = origX + (e.clientX - startX);
        mmTransform.y = origY + (e.clientY - startY);
        applyTransform();
      }
    });
    const endPtr = (e) => { activePtrs.delete(e.pointerId); if (activePtrs.size < 2) dragging = false; };
    stage.addEventListener("pointerup", endPtr);
    stage.addEventListener("pointercancel", endPtr);

    // Cursor-centered smooth wheel zoom
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (camAnimFrame) { cancelAnimationFrame(camAnimFrame); camAnimFrame = null; }
      const rect = stage.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      const nextScale = Math.max(0.32, Math.min(2.2, mmTransform.scale * factor));
      const ratio = nextScale / mmTransform.scale;
      mmTransform.x = mx - (mx - mmTransform.x) * ratio;
      mmTransform.y = my - (my - mmTransform.y) * ratio;
      mmTransform.scale = nextScale;
      applyTransform();
    }, { passive: false });

    // Floating NotebookLM controls
    toggleAllBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const nextMode = areAllExpanded(mm) ? "collapse" : "all";
      initMindMapExpandState(mm, nextMode);
      updateTree(mm.tree.id, true, true);
    });
    function zoomByCenter(factor) {
      const rect = stage.getBoundingClientRect();
      const cx = rect.width / 2, cy = rect.height / 2;
      const nextScale = Math.max(0.32, Math.min(2.2, mmTransform.scale * factor));
      const ratio = nextScale / mmTransform.scale;
      animateCameraTo({
        scale: nextScale,
        x: cx - (cx - mmTransform.x) * ratio,
        y: cy - (cy - mmTransform.y) * ratio,
      }, 220);
    }
    document.getElementById("mmZoomIn").addEventListener("click", (e) => { e.stopPropagation(); zoomByCenter(1.22); });
    document.getElementById("mmZoomOut").addEventListener("click", (e) => { e.stopPropagation(); zoomByCenter(0.82); });
    document.getElementById("mmFitBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (currentLayout) animateCameraTo(computeFitTransform(currentLayout.bounds), 320);
    });

    // Download PNG (just like NotebookLM's download button!)
    document.getElementById("mmDownloadBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!currentLayout) return;
      const b = currentLayout.bounds;
      const pad = 40;
      const expW = Math.ceil(b.w + pad * 2);
      const expH = Math.ceil(b.h + pad * 2);
      const clone = svgEl.cloneNode(true);
      clone.setAttribute("xmlns", SVG_NS);
      clone.setAttribute("width", String(expW));
      clone.setAttribute("height", String(expH));
      clone.setAttribute("viewBox", `${(b.minX - pad).toFixed(1)} ${(b.minY - pad).toFixed(1)} ${expW} ${expH}`);
      const vp = clone.querySelector("#mmViewport");
      if (vp) vp.setAttribute("transform", "translate(0,0) scale(1)");

      const styleTag = document.createElementNS(SVG_NS, "style");
      styleTag.textContent = `
        svg { background: #22262b; font-family: "Readex Pro", system-ui, sans-serif; }
        .nlm-link { fill: none; stroke-width: 2px; stroke-linecap: round; }
        .nlm-link[data-depth="0"] { stroke: #9aa4f4; }
        .nlm-link[data-depth="1"] { stroke: #9fb9d6; }
        .nlm-link[data-depth="2"] { stroke: #87c5b8; }
        .nlm-link[data-depth="3"] { stroke: #82d3a1; }
        .nlm-node[data-depth="0"] rect, .nlm-node[data-depth="0"] circle { fill: #4e5166; }
        .nlm-node[data-depth="1"] rect, .nlm-node[data-depth="1"] circle { fill: #424b54; }
        .nlm-node[data-depth="2"] rect, .nlm-node[data-depth="2"] circle { fill: #31423e; }
        .nlm-node[data-depth="3"] rect, .nlm-node[data-depth="3"] circle { fill: #365241; }
      `;
      clone.insertBefore(styleTag, clone.firstChild);
      const bgRect = document.createElementNS(SVG_NS, "rect");
      bgRect.setAttribute("x", String(b.minX - pad));
      bgRect.setAttribute("y", String(b.minY - pad));
      bgRect.setAttribute("width", String(expW));
      bgRect.setAttribute("height", String(expH));
      bgRect.setAttribute("fill", "#22262b");
      clone.insertBefore(bgRect, vp);

      const svgBlob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const dpr = 2;
        const canvas = document.createElement("canvas");
        canvas.width = expW * dpr;
        canvas.height = expH * dpr;
        const ctx = canvas.getContext("2d");
        ctx.scale(dpr, dpr);
        ctx.fillStyle = "#22262b";
        ctx.fillRect(0, 0, expW, expH);
        ctx.drawImage(img, 0, 0, expW, expH);
        URL.revokeObjectURL(url);
        const a = document.createElement("a");
        a.download = `FIN101-Chapter-${mm.num}-MindMap.png`;
        a.href = canvas.toDataURL("image/png");
        a.click();
      };
      img.src = url;
    });

    // Initial crisp render (Root open, Level 1 collapsed, centered like NotebookLM!)
    updateTree(mm.tree.id, true, false);
  }

  // ==================== VIEW 4: CHEAT SHEET & LIVE MIDPOINT CALCULATOR ====================
  function renderCheatSheet() {
    const isDone = !!state.completed.cheat;
    appRoot.innerHTML = `
      <div class="section-head">
        <div>
          <div class="sh-kicker">CHEAT SHEET • LIVE CALCULATOR • TOP 12 EXAM TRAPS</div>
          <div class="sh-title">Master Formula Bank, Midpoint Calculator &amp; Top 12 Traps</div>
          <div class="ar-only" dir="rtl" style="font-size:12.5px;color:#94A3B8;margin-top:2px;text-align:left;">ورقة القوانين الذهبية وحاسبة المرونات وأشهر 12 فخ بالامتحان</div>
        </div>
        <div class="sh-en">Stacked Formulas + Midpoint Tool<br>+ Myth vs. Reality Traps Matrix</div>
      </div>

      <div class="calc-card">
        <div class="card-title" style="margin-bottom:6px;border-bottom:none;padding-bottom:0;">
          <span>Live Midpoint Elasticity Calculator <span class="ar-only" dir="rtl" style="color:var(--muted);font-weight:400;font-size:12px;margin-left:6px;">· حاسبة المرونات الفورية</span></span>
          <span class="tag">INTERACTIVE TOOL</span>
        </div>
        <div class="calc-grid">
          <div class="calc-field">
            <label>Elasticity Type</label>
            <select id="calcType">
              <option value="PED">PED (Own Price)</option>
              <option value="IED">IED (Income)</option>
              <option value="CPED">CPED (Cross Price)</option>
              <option value="PES">PES (Supply)</option>
            </select>
          </div>
          <div class="calc-field"><label id="lblX1">P₁ (Old Price)</label><input type="number" step="any" id="calcX1" value="5" /></div>
          <div class="calc-field"><label id="lblX2">P₂ (New Price)</label><input type="number" step="any" id="calcX2" value="4.5" /></div>
          <div class="calc-field"><label>Q₁ (Old Qty)</label><input type="number" step="any" id="calcQ1" value="100" /></div>
          <div class="calc-field"><label>Q₂ (New Qty)</label><input type="number" step="any" id="calcQ2" value="120" /></div>
        </div>
        <div class="calc-result" id="calcOutput"></div>
        <div class="calc-presets">
          <button class="mm-btn" data-preset="pizza">Pizza PED (Final Rev)</button>
          <button class="mm-btn" data-preset="carrot">Carrot IED (Mid 2)</button>
          <button class="mm-btn" data-preset="sony">Sony / Panasonic CPED</button>
          <button class="mm-btn" data-preset="supply">Supply Elasticity PES</button>
        </div>
      </div>

      <div class="ch-body">${DATA.cheatA}</div>
      <div class="ch-body" style="margin-top:16px;">${DATA.cheatB}</div>

      <div class="bottom-nav-bar">
        <button class="btn-secondary" id="cheatPrevBtn">← Back to Ch 06 Mind Map</button>
        <div class="bottom-nav-actions">
          <button class="btn-secondary btn-done ${isDone ? "is-done" : ""}" id="cheatDoneBtn">${isDone ? "✓ Completed" : "Mark Complete"}</button>
          <button class="btn-primary" id="cheatNextBtn">Next: Quiz &amp; Problems (113) →</button>
        </div>
      </div>`;

    document.getElementById("cheatPrevBtn").addEventListener("click", () => setView("mindmaps", { mindmapIdx: DATA.mindmaps.length - 1 }));
    document.getElementById("cheatDoneBtn").addEventListener("click", (e) => {
      const nextDone = !state.completed.cheat;
      state.completed.cheat = nextDone;
      saveState();
      updateProgressUI();
      e.currentTarget.classList.toggle("is-done", nextDone);
      e.currentTarget.textContent = nextDone ? "✓ Completed" : "Mark Complete";
      if (nextDone) {
        e.currentTarget.classList.remove("done-pop");
        void e.currentTarget.offsetWidth;
        e.currentTarget.classList.add("done-pop");
        celebrateSectionComplete("Formulas & Traps Mastered!", "ممتاز! خلّصت ورقة القوانين والفخاخ", e.currentTarget);
      }
    });
    document.getElementById("cheatNextBtn").addEventListener("click", () => setView("quiz"));

    const sel = document.getElementById("calcType");
    const x1El = document.getElementById("calcX1");
    const x2El = document.getElementById("calcX2");
    const q1El = document.getElementById("calcQ1");
    const q2El = document.getElementById("calcQ2");
    const out = document.getElementById("calcOutput");

    function updateCalc() {
      const typ = sel.value;
      document.getElementById("lblX1").textContent = typ === "IED" ? "I₁ (Old Income)" : (typ === "CPED" ? "Py₁ (Other P₁)" : "P₁ (Old Price)");
      document.getElementById("lblX2").textContent = typ === "IED" ? "I₂ (New Income)" : (typ === "CPED" ? "Py₂ (Other P₂)" : "P₂ (New Price)");

      const x1 = parseFloat(x1El.value), x2 = parseFloat(x2El.value);
      const q1 = parseFloat(q1El.value), q2 = parseFloat(q2El.value);
      if ([x1, x2, q1, q2].some(isNaN) || x2 === x1 || (q1 + q2) === 0) {
        out.innerHTML = `<span style="color:var(--coral);">Enter two distinct prices/incomes and positive quantities to calculate.</span>`;
        return;
      }
      const dq = q2 - q1, dx = x2 - x1, sx = x1 + x2, sq = q1 + q2;
      const val = (dq / dx) * (sx / sq);
      const valStr = (val > 0 ? "+" : "") + val.toFixed(2);

      let badge = "", enNote = "", arNote = "";
      if (typ === "PED") {
        const av = Math.abs(val), tr1 = x1 * q1, tr2 = x2 * q2;
        if (av > 1.001) {
          badge = `<span class="b-pill b-info">Elastic (|PED| = ${av.toFixed(2)} &gt; 1)</span>`;
          enNote = `Elastic demand: Price and Total Revenue move in OPPOSITE directions (TR: $${tr1.toFixed(0)} → $${tr2.toFixed(0)}).`;
          arNote = `طلب مرن: الإيراد الكلي تغيّر من $${tr1.toFixed(0)} إلى $${tr2.toFixed(0)} (علاقة عكسية مع السعر).`;
        } else if (av < 0.999) {
          badge = `<span class="b-pill b-warn">Inelastic (|PED| = ${av.toFixed(2)} &lt; 1)</span>`;
          enNote = `Inelastic demand: Price and Total Revenue move in the SAME direction (TR: $${tr1.toFixed(0)} → $${tr2.toFixed(0)}).`;
          arNote = `طلب غير مرن: الإيراد الكلي تغيّر من $${tr1.toFixed(0)} إلى $${tr2.toFixed(0)} (علاقة طردية مع السعر).`;
        } else {
          badge = `<span class="b-pill b-up">Unit Elastic (|PED| = 1)</span>`;
          enNote = `Unit elastic demand: Total Revenue stays constant at $${tr1.toFixed(0)}.`;
          arNote = `مرونة أحادية: الإيراد الكلي ثابت عند $${tr1.toFixed(0)}.`;
        }
      } else if (typ === "IED") {
        if (val < 0) { badge = `<span class="b-pill b-down">Inferior Good (&lt; 0)</span>`; enNote = "Negative IED ⇒ Inferior good (demand falls as income rises)."; arNote = "سالبة ← سلعة رديئة (الطلب عليها يقل لما الدخل يزيد)."; }
        else if (val <= 1) { badge = `<span class="b-pill b-info">Normal Necessity (0 &lt; IED &lt; 1)</span>`; enNote = "Positive IED between 0 and 1 ⇒ Normal Necessity good."; arNote = "موجبة وأقل من 1 ← سلعة عادية ضرورية."; }
        else { badge = `<span class="b-pill b-up">Normal Luxury (&gt; 1)</span>`; enNote = "Positive IED > 1 ⇒ Normal Luxury good."; arNote = "موجبة وأكبر من 1 ← سلعة عادية كمالية."; }
      } else if (typ === "CPED") {
        if (val > 0) { badge = `<span class="b-pill b-up">Substitutes (+)</span>`; enNote = "Positive CPED ⇒ Substitutes."; arNote = "موجبة ← سلعتان بديلتان (Substitutes)."; }
        else if (val < 0) { badge = `<span class="b-pill b-down">Complements (−)</span>`; enNote = "Negative CPED ⇒ Complements."; arNote = "سالبة ← سلعتان مكملتان (Complements)."; }
        else { badge = `<span class="b-pill b-warn">Unrelated (0)</span>`; enNote = "Zero CPED ⇒ Unrelated / Independent goods."; arNote = "صفر ← سلعتان مستقلتان تماماً."; }
      } else {
        if (val > 1.001) { badge = `<span class="b-pill b-up">Elastic Supply (&gt; 1)</span>`; enNote = "Elastic supply (storable / long run)."; arNote = "عرض مرن (سلع صناعية قابلة للتخزين / أجل طويل)."; }
        else if (val < 0.999) { badge = `<span class="b-pill b-warn">Inelastic Supply (&lt; 1)</span>`; enNote = "Inelastic supply (perishable / short run)."; arNote = "عرض غير مرن (سلع زراعية سريعة التلف / أجل قصير)."; }
        else { badge = `<span class="b-pill b-info">Unit Elastic Supply (= 1)</span>`; enNote = "Unit elastic supply (ray through the origin)."; arNote = "عرض أحادي المرونة (يمر بنقطة الأصل)."; }
      }

      out.innerHTML = `
        <div>
          <span class="f-pill">${typ} = <span class="frac"><span class="num">${dq}</span><span class="den">${dx}</span></span> × <span class="frac"><span class="num">${sx}</span><span class="den">${sq}</span></span> = <strong>${valStr}</strong></span>
          <div style="font-size:12.5px;color:#CBD5E1;margin-top:6px;">${enNote}</div>
          <div class="ar-line" style="direction:rtl;text-align:right;font-size:12.5px;color:#A7B0C0;margin-top:3px;">${arNote}</div>
        </div>
        <div>${badge}</div>`;
    }

    [sel, x1El, x2El, q1El, q2El].forEach((el) => el.addEventListener("input", updateCalc));
    document.querySelectorAll("[data-preset]").forEach((b) => {
      b.addEventListener("click", () => {
        const p = b.dataset.preset;
        if (p === "pizza") { sel.value = "PED"; x1El.value = 5; x2El.value = 4.5; q1El.value = 100; q2El.value = 120; }
        if (p === "carrot") { sel.value = "IED"; x1El.value = 3000; x2El.value = 5000; q1El.value = 15; q2El.value = 10; }
        if (p === "sony") { sel.value = "CPED"; x1El.value = 2000; x2El.value = 1500; q1El.value = 2800; q2El.value = 1900; }
        if (p === "supply") { sel.value = "PES"; x1El.value = 10; x2El.value = 14; q1El.value = 50; q2El.value = 70; }
        updateCalc();
      });
    });
    updateCalc();
  }

  // ==================== VIEW 5: INTERACTIVE QUIZ (52 MCQ + 44 T/F) ====================
  function getSpoilerFreeHint(item) {
    const tag = (item.tag || "").toLowerCase();
    const raw = ((item.qHtml || item.stmtHtml || "") + " " + (item.extraHtml || "")).replace(/<[^>]+>/g, " ").toLowerCase();

    if (tag.includes("ppc") || raw.includes("ppc") || raw.includes("production possibilit") || raw.includes("frontier")) {
      return {
        en: "On PPC = efficient · Inside = unemployment · Outside = unattainable.",
        ar: "على المنحنى = كفاءة · داخله = بطالة · خارجه = مستحيل حالياً.",
      };
    }
    if (tag.includes("scope") || raw.includes("micro") || raw.includes("macro")) {
      return {
        en: "Single market/firm = Micro · National aggregate (GDP, inflation) = Macro.",
        ar: "سوق واحد أو شركة = جزئي (Micro) · اقتصاد قومي (GDP/تضخم) = كلي (Macro).",
      };
    }
    if (tag.includes("intro") || raw.includes("opportunity cost") || raw.includes("scarcity") || raw.includes("entrepreneur") || raw.includes("factor")) {
      return {
        en: "Opp. cost = next-best alternative forgone · Land→Rent, Labor→Wages, Capital→Interest, Entrep.→Profit.",
        ar: "الفرصة البديلة = أفضل بديل تم التخلي عنه · أرض←إيجار، عمل←أجر، رأس مال←فائدة، تنظيم←ربح.",
      };
    }
    if (tag.includes("related") || raw.includes("substitute") || raw.includes("complement") || raw.includes("cross")) {
      return {
        en: "Substitutes: CPED > 0 (same dir.) · Complements: CPED < 0 (opposite) · Unrelated = 0.",
        ar: "البدائل: مرونة تقاطعية موجبة · المكملات: سالبة · المستقلة: صفر.",
      };
    }
    if (tag.includes("income") || raw.includes("inferior") || raw.includes("normal good") || raw.includes("luxury") || raw.includes("necessity") || raw.includes("ied")) {
      return {
        en: "Normal: IED > 0 (0–1 Necessity, >1 Luxury) · Inferior: IED < 0.",
        ar: "عادية: مرونة دخل موجبة (ضرورية <1، كمالية >1) · رديئة: سالبة.",
      };
    }
    if (tag.includes("tr") || raw.includes("total revenue")) {
      return {
        en: "Elastic (|PED|>1): P & TR opposite · Inelastic (<1): same · Unit (=1): constant.",
        ar: "مرن: السعر والإيراد عكسي · غير مرن: طردي · أحادي: ثابت.",
      };
    }
    if (tag.includes("elast") || raw.includes("elasticit") || raw.includes("midpoint") || raw.includes("pes") || raw.includes("ped")) {
      return {
        en: "Two prices/qtys ⇒ Midpoint formula · Ready % ⇒ %ΔQ ÷ %ΔP · Compare |E| to 1.",
        ar: "سعرين وكميتين ← قانون المنتصف · نسب جاهزة ← %ΔQ ÷ %ΔP.",
      };
    }
    if (tag.includes("controls") || raw.includes("ceiling") || raw.includes("floor") || raw.includes("minimum wage") || raw.includes("black market")) {
      return {
        en: "Binding Ceiling = BELOW P* (shortage) · Binding Floor / Min. Wage = ABOVE P* (surplus).",
        ar: "السقف الفعّال تحت التوازن (عجز) · الأرضية الفعّالة فوق التوازن (فائض/بطالة).",
      };
    }
    if (tag.includes("equil") || tag.includes("shifts") || raw.includes("equilibrium") || raw.includes("shortage") || raw.includes("surplus") || raw.includes("simultaneous")) {
      return {
        en: "D right ⇒ P*↑ Q*↑ · S right ⇒ P*↓ Q*↑ · Double shift ⇒ one variable is uncertain.",
        ar: "طلب يمين ← P*↑ Q*↑ · عرض يمين ← P*↓ Q*↑ · انتقال مزدوج ← أحدهما غير مؤكد.",
      };
    }
    if (tag.includes("demand") || tag.includes("supply") || tag.includes("trap") || raw.includes("movement along") || raw.includes("shift")) {
      return {
        en: "Own price ⇒ movement ALONG curve · Any non-price factor ⇒ SHIFT of curve.",
        ar: "سعر السلعة نفسها ← تحرك على المنحنى · أي عامل آخر ← انتقال المنحنى.",
      };
    }
    if (tag.includes("mirror") || raw.includes("inverse") || raw.includes("mirror")) {
      return {
        en: "Min MC mirrors Max MP · Min AVC mirrors Max AP.",
        ar: "أدنى MC تقابل أقصى MP · وأدنى AVC تقابل أقصى AP.",
      };
    }
    if (tag.includes("prod") || raw.includes("marginal product") || raw.includes("diminishing") || raw.includes("stage") || raw.includes("tp") || raw.includes("mp")) {
      return {
        en: "Diminishing returns starts after Max MP · Stage I ends at Max AP · Stage II at Max TP (MP=0).",
        ar: "تناقص الغلة بعد أقصى MP · المرحلة 1 تنتهي عند أقصى AP · و2 عند أقصى TP.",
      };
    }
    if (tag.includes("cost") || raw.includes("atc") || raw.includes("avc") || raw.includes("afc") || raw.includes("tfc") || raw.includes("marginal cost") || raw.includes("mc")) {
      return {
        en: "At Q=0, TC = TFC · AFC always falls (not U-shaped) · Rising MC cuts Min AVC first, then Min ATC.",
        ar: "عند Q=0 تكون TC=TFC · AFC ينحدر دائماً · MC يقطع أدنى AVC أولاً ثم ATC.",
      };
    }
    return {
      en: "Check movement vs. shift, formula sign, or short-run definition.",
      ar: "راجع الفرق بين التحرك والانتقال أو إشارة القانون قبل الاختيار.",
    };
  }

  let _dockScrollBound = false;
  let _dockLastScrollY = 0;

  function syncFixedBottomGap() {
    if (window.innerWidth > 960) {
      document.documentElement.style.setProperty("--vv-bottom-gap", "0px");
      return;
    }
    let probe = document.getElementById("vvBottomProbe");
    if (!probe) {
      probe = document.createElement("div");
      probe.id = "vvBottomProbe";
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:1px;pointer-events:none;visibility:hidden;z-index:-1;";
      document.body.appendChild(probe);
    }
    let dvhProbe = document.getElementById("vvDvhProbe");
    if (!dvhProbe) {
      dvhProbe = document.createElement("div");
      dvhProbe.id = "vvDvhProbe";
      dvhProbe.setAttribute("aria-hidden", "true");
      dvhProbe.style.cssText = "position:fixed;left:0;top:0;width:1px;height:100dvh;pointer-events:none;visibility:hidden;z-index:-1;";
      document.body.appendChild(dvhProbe);
    }
    let svhProbe = document.getElementById("vvSvhProbe");
    if (!svhProbe) {
      svhProbe = document.createElement("div");
      svhProbe.id = "vvSvhProbe";
      svhProbe.setAttribute("aria-hidden", "true");
      svhProbe.style.cssText = "position:fixed;left:0;top:0;width:1px;height:100svh;pointer-events:none;visibility:hidden;z-index:-1;";
      document.body.appendChild(svhProbe);
    }
    const probeBottom = probe.getBoundingClientRect().bottom;
    const dvhH = dvhProbe.getBoundingClientRect().height || window.innerHeight;
    const svhH = svhProbe.getBoundingClientRect().height || dvhH;
    const vv = window.visualViewport;
    const vvBottom = vv ? (vv.offsetTop + vv.height) : window.innerHeight;
    const atTop = (window.scrollY || 0) < 48;
    const visibleBottom = atTop
      ? Math.min(window.innerHeight || dvhH, dvhH, svhH, vvBottom)
      : Math.min(window.innerHeight || dvhH, dvhH, vvBottom);
    const rawGap = Math.max(0, Math.round(probeBottom - visibleBottom));
    // Compensate collapsible mobile browser bottom toolbars (0..150px); ignore virtual keyboard (>150px)
    const toolbarGap = rawGap <= 150 ? rawGap : 0;
    document.documentElement.style.setProperty("--vv-bottom-gap", toolbarGap + "px");
  }

  function bindBottomBarScrollAutoHide() {
    if (_dockScrollBound) return;
    _dockScrollBound = true;
    _dockLastScrollY = window.scrollY || 0;
    syncFixedBottomGap();
    setTimeout(syncFixedBottomGap, 250);
    window.addEventListener("resize", syncFixedBottomGap, { passive: true });
    window.addEventListener("orientationchange", () => setTimeout(syncFixedBottomGap, 220), { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncFixedBottomGap, { passive: true });
      window.visualViewport.addEventListener("scroll", syncFixedBottomGap, { passive: true });
    }
    let ticking = false;
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        syncFixedBottomGap();
        const dock = document.getElementById("quizBottomBar");
        if (!dock) return;
        const y = Math.max(0, window.scrollY || 0);
        const dy = y - _dockLastScrollY;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        if (y < 48 || (maxScroll > 120 && y >= maxScroll - 24)) {
          dock.classList.remove("dock-hidden");
          document.body.classList.remove("dock-is-hidden");
        } else if (dy > 8) {
          dock.classList.add("dock-hidden");
          document.body.classList.add("dock-is-hidden");
        } else if (dy < -6) {
          dock.classList.remove("dock-hidden");
          document.body.classList.remove("dock-is-hidden");
        }
        _dockLastScrollY = y;
      });
    }, { passive: true });
  }

  function ensureBottomBarDock(mode, ariaLabel) {
    bindBottomBarScrollAutoHide();
    let dock = document.getElementById("quizBottomBar");
    if (!dock) {
      dock = document.createElement("nav");
      dock.id = "quizBottomBar";
      dock.className = "quiz-bottom-bar";
      document.body.appendChild(dock);
    }
    dock.dataset.mode = mode;
    dock.setAttribute("aria-label", ariaLabel);
    dock.classList.remove("dock-hidden");
    document.body.classList.remove("dock-is-hidden");
    _dockLastScrollY = window.scrollY || 0;
    document.body.classList.add("has-quiz-dock");
    return dock;
  }

  function renderStudyBottomBar() {
    const allKeys = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "cheat", "quiz", "mock"];
    const chKeys = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6"];
    const doneAll = allKeys.filter((k) => state.completed[k]).length;
    const doneCh = chKeys.filter((k) => state.completed[k]).length;
    const openedMm = chKeys.filter((k) => state.openedMindMaps && state.openedMindMaps[k]).length;
    const v = state.view;

    const dock = ensureBottomBarDock("study", "Study sections navigation");
    dock.innerHTML = `
      <button class="qbb-tab ${v === "overview" ? "active" : ""}" data-bview="overview" type="button">
        <span class="qbb-ico">◈</span>
        <span class="qbb-lbl">Home</span>
        <span class="qbb-cnt">${doneAll}/${allKeys.length}</span>
      </button>
      <button class="qbb-tab ${v === "chapters" ? "active" : ""}" data-bview="chapters" type="button">
        <span class="qbb-ico">▤</span>
        <span class="qbb-lbl">Chapters</span>
        <span class="qbb-cnt">${doneCh}/6</span>
      </button>
      <button class="qbb-tab ${v === "mindmaps" ? "active" : ""}" data-bview="mindmaps" type="button">
        <span class="qbb-ico">⑂</span>
        <span class="qbb-lbl">Mind Maps</span>
        <span class="qbb-cnt">${openedMm}/6</span>
      </button>
      <button class="qbb-tab ${v === "cheatsheet" ? "active" : ""}" data-bview="cheatsheet" type="button">
        <span class="qbb-ico">∑</span>
        <span class="qbb-lbl">Formulas</span>
        <span class="qbb-cnt">${state.completed.cheat ? "✓ Done" : "Laws & Traps"}</span>
      </button>`;
    dock.querySelectorAll("[data-bview]").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.bview));
    });
  }

  function renderQuiz(preserveScroll = false) {
    if (!state.aiGrades) state.aiGrades = {};
    if (!state.aiDrafts) state.aiDrafts = {};
    const validTabs = ["mcq", "tf", "problems", "result"];
    const activeTab = validTabs.includes(state.quizTab) ? state.quizTab : "mcq";
    const prevScrollY = preserveScroll ? window.scrollY : null;

    let mcqOk = 0, mcqBad = 0, mcqAns = 0;
    DATA.mcqs.forEach((m) => {
      if (state.mcqAnswers[m.num] !== undefined) {
        mcqAns++;
        if (state.mcqAnswers[m.num] === m.answer) mcqOk++; else mcqBad++;
      }
    });
    let tfOk = 0, tfBad = 0, tfAns = 0;
    DATA.tfs.forEach((t) => {
      if (state.tfAnswers[t.num] !== undefined) {
        tfAns++;
        if (state.tfAnswers[t.num] === t.isTrue) tfOk++; else tfBad++;
      }
    });

    const PROB_TOTAL = 17;
    function getAiProblemStats() {
      let count = 0, sum = 0, gradedMax = 0;
      Object.entries(state.aiGrades || {}).forEach(([k, g]) => {
        if ((k.startsWith("prob_") || k.startsWith("sg_")) && g) {
          count++;
          sum += Number(g.score) || 0;
          gradedMax += Number(g.maxScore) || 10;
        }
      });
      return { count, sum, gradedMax, totalMax: PROB_TOTAL * 10 };
    }
    const aiStats = getAiProblemStats();

    const totalQ = DATA.mcqs.length + DATA.tfs.length;
    const totalOk = mcqOk + tfOk;
    const totalBad = mcqBad + tfBad;
    const totalAns = mcqAns + tfAns;
    const totalPct = Math.round((totalOk / totalQ) * 100);

    const isMcq = activeTab === "mcq";
    const isTf = activeTab === "tf";
    const isProb = activeTab === "problems";
    const isResult = activeTab === "result";

    const curList = isMcq ? DATA.mcqs : DATA.tfs;
    const curOk = isMcq ? mcqOk : tfOk;
    const curBad = isMcq ? mcqBad : tfBad;
    const curAns = isMcq ? mcqAns : tfAns;
    const curRem = curList.length - curAns;

    const filteredMcqs = DATA.mcqs.filter((item) => {
      const u = state.mcqAnswers[item.num];
      if (state.quizFilter === "unanswered") return u === undefined;
      if (state.quizFilter === "wrong") return u !== undefined && u !== item.answer;
      return true;
    });
    const filteredTfs = DATA.tfs.filter((item) => {
      const u = state.tfAnswers[item.num];
      if (state.quizFilter === "unanswered") return u === undefined;
      if (state.quizFilter === "wrong") return u !== undefined && u !== item.isTrue;
      return true;
    });

    function switchQuizTab(tabName) {
      state.quizTab = tabName;
      state.quizFilter = "all";
      aiSelectedSectionKey = null;
      saveState();
      renderQuiz(false);
      syncAiTutorUI();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function renderBottomBarDock() {
      const st = getAiProblemStats();
      const dock = ensureBottomBarDock("quiz", "Quiz sections navigation");
      dock.innerHTML = `
        <button class="qbb-tab ${activeTab === "mcq" ? "active" : ""}" data-qtab="mcq" type="button">
          <span class="qbb-ico">A</span>
          <span class="qbb-lbl">MCQs</span>
          <span class="qbb-cnt">${mcqAns}/${DATA.mcqs.length}</span>
        </button>
        <button class="qbb-tab ${activeTab === "tf" ? "active" : ""}" data-qtab="tf" type="button">
          <span class="qbb-ico">✓✗</span>
          <span class="qbb-lbl">True / False</span>
          <span class="qbb-cnt">${tfAns}/${DATA.tfs.length}</span>
        </button>
        <button class="qbb-tab ${activeTab === "problems" ? "active" : ""}" data-qtab="problems" type="button">
          <span class="qbb-ico">✨</span>
          <span class="qbb-lbl">Problems</span>
          <span class="qbb-cnt">${st.count}/${PROB_TOTAL}</span>
        </button>
        <button class="qbb-tab ${activeTab === "result" ? "active" : ""}" data-qtab="result" type="button">
          <span class="qbb-ico">🏆</span>
          <span class="qbb-lbl">Final Result</span>
          <span class="qbb-cnt">${totalOk}/${totalQ}</span>
        </button>`;
      dock.querySelectorAll("[data-qtab]").forEach((btn) => {
        btn.addEventListener("click", () => switchQuizTab(btn.dataset.qtab));
      });
    }

    const doResetAll = () => {
      state.mcqAnswers = {};
      state.tfAnswers = {};
      Object.keys(state.aiGrades || {}).forEach((k) => {
        if (k.startsWith("prob_") || k.startsWith("sg_")) {
          delete state.aiGrades[k];
          delete state.aiDrafts[k];
        }
      });
      saveState();
      renderQuiz(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    if (isMcq || isTf) {
      appRoot.innerHTML = `
        <div class="section-head">
          <div>
            <div class="sh-kicker">${isMcq ? "TAB 1 OF 4 • 52 MULTIPLE CHOICE QUESTIONS" : "TAB 2 OF 4 • 44 TRUE OR FALSE QUESTIONS"}</div>
            <div class="sh-title">${isMcq ? "Part 1: 52 Multiple Choice Questions (MCQs)" : "Part 2: 44 True / False Questions"}</div>
            <div class="ar-only" dir="rtl" style="font-size:12.5px;color:#94A3B8;margin-top:2px;text-align:left;">${isMcq ? "الجزء الأول: 52 سؤال اختيارات — محاولة واحدة لكل سؤال + تلميح مختصر" : "الجزء الثاني: 44 سؤال صح وغلط — محاولة واحدة لكل سؤال + تلميح مختصر"}</div>
          </div>
          <div class="sh-en">One Attempt Per Question<br>Switch Tabs Using the Bottom Bar</div>
        </div>

        <div class="quiz-bar">
          <div class="quiz-stats">
            <span class="q-stat ok">✓ Correct: ${curOk}</span>
            <span class="q-stat bad">✗ Wrong: ${curBad}</span>
            <span class="q-stat rem">Left: ${curRem}</span>
          </div>
          <div class="mm-btn-group">
            <button class="mm-btn ${state.quizFilter === "all" ? "primary" : ""}" data-qf="all">All (${curList.length})</button>
            <button class="mm-btn ${state.quizFilter === "unanswered" ? "primary" : ""}" data-qf="unanswered">Unanswered (${curRem})</button>
            <button class="mm-btn ${state.quizFilter === "wrong" ? "primary" : ""}" data-qf="wrong">Wrong (${curBad})</button>
            <button class="mm-btn" id="resetCurTabBtn">Reset Tab</button>
          </div>
        </div>

        <div class="q-list" id="quizTabList"></div>

        <div class="bottom-nav-bar">
          <button class="btn-secondary" id="qTabPrevBtn">${isMcq ? "← Previous: Formulas & Traps" : "← Back to Part 1: 52 MCQs"}</button>
          <div class="bottom-nav-actions">
            <button class="btn-primary" id="qTabNextBtn">${isMcq ? "Next: Part 2 (44 True / False) →" : "Next: Part 3 (17 Problems & Graphs) →"}</button>
          </div>
        </div>`;

      document.querySelectorAll("[data-qf]").forEach((b) => {
        b.addEventListener("click", () => { state.quizFilter = b.dataset.qf; saveState(); renderQuiz(false); });
      });
      document.getElementById("resetCurTabBtn").addEventListener("click", () => {
        if (isMcq) state.mcqAnswers = {}; else state.tfAnswers = {};
        saveState();
        renderQuiz(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      document.getElementById("qTabPrevBtn").addEventListener("click", () => {
        if (isMcq) setView("cheatsheet"); else switchQuizTab("mcq");
      });
      document.getElementById("qTabNextBtn").addEventListener("click", () => {
        switchQuizTab(isMcq ? "tf" : "problems");
      });

      const container = document.getElementById("quizTabList");
      const activeItems = isMcq ? filteredMcqs : filteredTfs;
      if (!activeItems.length) {
        container.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);">No questions match this filter right now.</div>`;
      } else {
        activeItems.forEach((item) => {
          const u = isMcq ? state.mcqAnswers[item.num] : state.tfAnswers[item.num];
          const answered = u !== undefined;
          const isRight = answered && (isMcq ? u === item.answer : u === item.isTrue);
          const card = document.createElement("div");
          card.className = "quiz-card" + (answered ? (isRight ? " answered-ok" : " answered-bad") : "");
          const hint = getSpoilerFreeHint(item);

          if (isMcq) {
            const longOpt = item.options.some((o) => o.html.replace(/<[^>]+>/g, "").length > 42);
            const statusPrefix = answered ? (isRight ? "✓ Correct — " : `✗ You picked ${u} • Correct `) : "";
            card.innerHTML = `
              <div class="quiz-head"><span class="q-badge">Q${String(item.num).padStart(2, "0")}</span><span class="q-tag-txt">${escapeHtml(item.tag)}</span></div>
              <div class="quiz-stem">${item.qHtml}</div>
              ${item.extraHtml ? `<div class="quiz-extra">${item.extraHtml}</div>` : ""}
              <div class="opt-grid ${longOpt ? "single-col" : ""}">
                ${item.options.map((o) => {
                  let cls = "";
                  if (answered) {
                    if (o.letter === u && isRight) cls = "selected-ok";
                    else if (o.letter === u && !isRight) cls = "selected-bad";
                    else if (o.letter === item.answer) cls = "reveal-ok";
                  }
                  return `<button class="opt-btn ${cls}" data-pick="${o.letter}" ${answered ? "disabled" : ""}><span class="opt-circle">${o.letter}</span><span>${o.html}</span></button>`;
                }).join("")}
              </div>
              ${!answered ? `
                <button class="peek-btn hint-toggle-btn" type="button">💡 Show Hint</button>
                <div class="hint-drawer hidden">
                  <div class="hint-en"><strong>Hint:</strong> ${escapeHtml(hint.en)}</div>
                  <div class="ar-line">${escapeHtml(hint.ar)}</div>
                </div>` : `
                <div class="exp-drawer">
                  <div class="exp-ans">${statusPrefix}Answer: ${item.answer}</div>
                  <div>${item.expEnHtml}</div>
                  ${item.expArHtml ? `<div class="ar-line">${item.expArHtml}</div>` : ""}
                </div>`}`;

            card.querySelectorAll("[data-pick]").forEach((btn) => {
              btn.addEventListener("click", () => {
                if (state.mcqAnswers[item.num] !== undefined) return;
                const wasRight = btn.dataset.pick === item.answer;
                const rect = btn.getBoundingClientRect();
                state.mcqAnswers[item.num] = btn.dataset.pick;
                saveState();
                syncScoreToTracker();
                const nowMcqAns = Object.keys(state.mcqAnswers).length;
                const nowMcqOk = DATA.mcqs.filter((m) => state.mcqAnswers[m.num] === m.answer).length;
                renderQuiz(true);
                if (wasRight) burstConfettiAtRect(rect, { count: 32, spread: 100, speedMin: 4.0, speedMax: 9.2, lift: 1.4 });
                if (nowMcqAns === DATA.mcqs.length) {
                  celebrateSectionComplete(`All 52 MCQs Done! Score: ${nowMcqOk} / 52`, `عاش! خلصت الاختيارات — نتيجتك ${nowMcqOk} من 52`, null);
                }
              });
            });
          } else {
            const statusPrefix = answered ? (isRight ? "✓ Correct — " : "✗ Incorrect • Correct ") : "";
            card.innerHTML = `
              <div class="quiz-head"><span class="q-badge">T/F ${String(item.num).padStart(2, "0")}</span><span class="q-tag-txt">${escapeHtml(item.tag)}</span></div>
              <div class="quiz-stem">${item.stmtHtml}</div>
              <div class="tf-btn-row">
                <button class="tf-btn ${answered ? (u === true ? (isRight ? "selected-ok" : "selected-bad") : (item.isTrue ? "reveal-ok" : "")) : ""}" data-tf="true" ${answered ? "disabled" : ""}>True ✓</button>
                <button class="tf-btn ${answered ? (u === false ? (isRight ? "selected-ok" : "selected-bad") : (!item.isTrue ? "reveal-ok" : "")) : ""}" data-tf="false" ${answered ? "disabled" : ""}>False ✗</button>
              </div>
              ${!answered ? `
                <button class="peek-btn hint-toggle-btn" type="button">💡 Show Hint</button>
                <div class="hint-drawer hidden">
                  <div class="hint-en"><strong>Hint:</strong> ${escapeHtml(hint.en)}</div>
                  <div class="ar-line">${escapeHtml(hint.ar)}</div>
                </div>` : `
                <div class="exp-drawer">
                  <div class="exp-ans">${statusPrefix}Answer: ${item.isTrue ? "True" : "False"}</div>
                  <div>${item.expEnHtml}</div>
                  ${item.expArHtml ? `<div class="ar-line">${item.expArHtml}</div>` : ""}
                </div>`}`;

            card.querySelectorAll("[data-tf]").forEach((btn) => {
              btn.addEventListener("click", () => {
                if (state.tfAnswers[item.num] !== undefined) return;
                const pickedVal = btn.dataset.tf === "true";
                const wasRight = pickedVal === item.isTrue;
                const rect = btn.getBoundingClientRect();
                state.tfAnswers[item.num] = pickedVal;
                saveState();
                syncScoreToTracker();
                const nowTfAns = Object.keys(state.tfAnswers).length;
                const nowTfOk = DATA.tfs.filter((t) => state.tfAnswers[t.num] === t.isTrue).length;
                renderQuiz(true);
                if (wasRight) burstConfettiAtRect(rect, { count: 32, spread: 100, speedMin: 4.0, speedMax: 9.2, lift: 1.4 });
                if (nowTfAns === DATA.tfs.length) {
                  celebrateSectionComplete(`All 44 T/F Done! Score: ${nowTfOk} / 44`, `عاش! خلصت الصح والغلط — نتيجتك ${nowTfOk} من 44`, null);
                }
              });
            });
          }

          const hintBtn = card.querySelector(".hint-toggle-btn");
          if (hintBtn) {
            hintBtn.addEventListener("click", () => {
              const box = card.querySelector(".hint-drawer");
              const isHidden = box.classList.toggle("hidden");
              hintBtn.textContent = isHidden ? "💡 Show Hint" : "💡 Hide Hint";
            });
          }
          container.appendChild(card);
        });
      }
    } else if (isProb) {
      appRoot.innerHTML = `
        <div class="section-head">
          <div>
            <div class="sh-kicker">TAB 3 OF 4 • AI-GRADED WRITTEN PROBLEMS &amp; 9 GRAPHS</div>
            <div class="sh-title">Part 3: 8 Problems (Tables &amp; Elasticity) + 9 Show Graphically</div>
            <div class="ar-only" dir="rtl" style="font-size:12.5px;color:#94A3B8;margin-top:2px;text-align:left;">اكتب إجابتك بالإنجليزي فقط تحت أي مسألة أو رسمة وخلي الـ AI يصححها ويكشف الحل النموذجي</div>
          </div>
          <button class="btn-secondary" id="toggleProbSolBtn">${state.hideProbSols ? "👁 Show All Model Solutions" : "🔒 Hide Solutions (Exam Mode)"}</button>
        </div>

        <div class="ch-body" id="probWrap">${DATA.problemsHtml}</div>

        <div class="bottom-nav-bar">
          <button class="btn-secondary" id="probTabPrevBtn">← Back to Part 2: True / False</button>
          <div class="bottom-nav-actions">
            <button class="btn-primary" id="probTabNextBtn">View Final Result (Tab 4) →</button>
          </div>
        </div>`;

      document.getElementById("toggleProbSolBtn").addEventListener("click", () => {
        state.hideProbSols = !state.hideProbSols;
        saveState();
        renderQuiz(true);
      });
      document.getElementById("probTabPrevBtn").addEventListener("click", () => switchQuizTab("tf"));
      document.getElementById("probTabNextBtn").addEventListener("click", () => switchQuizTab("result"));

      const wrap = document.getElementById("probWrap");
      const probCards = Array.from(wrap.querySelectorAll(".card.card-ltr, .sg-card"));
      const PROB_PROMPTS = [
        { q: "(a) Fill in the missing TP, AP, and MP values in the short-run production schedule (L = 0..7). (b) Identify after which worker diminishing marginal returns sets in.", hintEn: "AP = TP ÷ L · MP = ΔTP ÷ ΔL · Diminishing returns begins right after Max MP.", hintAr: "AP = TP ÷ L · MP = ΔTP ÷ ΔL · تناقص الغلة يبدأ مباشرة بعد أقصى MP." },
        { q: "Complete the short-run cost schedule for Q = 0..5 given: Q=0 (TVC=0, TC=50); Q=1 (TVC=20, TC=70); Q=2 (TC=100, MC=30); Q=3 (TVC=90, AVC=30, MC=40); Q=4 (TC=190, AFC=12.50, ATC=47.50); Q=5 (TC=290, MC=100).", hintEn: "At Q=0, TC = TFC (same in every row) · TC = TFC + TVC · MC = ΔTC ÷ ΔQ.", hintAr: "عند Q=0 تكون TC=TFC (ثابتة في كل الصفوف) · TC = TFC + TVC · MC = ΔTC ÷ ΔQ." },
        { q: "(1) Income +10% ⇒ Qd +22%: find IED & classify. (2) Pizza P drops $5 → $4.50, Qd rises 100 → 120: find Midpoint PED, classify & TR effect. (3) Sony P drops $2000 → $1500, Panasonic Qd falls 2800 → 1900: find Midpoint CPED & relationship.", hintEn: "Ready % ⇒ %ΔQ ÷ %ΔI · Two prices/qtys ⇒ Midpoint (ΔQ/ΔP)×((P₁+P₂)/(Q₁+Q₂)).", hintAr: "نسب جاهزة ← %ΔQ ÷ %ΔI · سعرين وكميتين ← قانون المنتصف." },
        { q: "(A) Income rises $3,000 → $5,000: Carrots Qd 15→10, Meat Qd 5→8, Milk Qd 10→11. Compute Midpoint IED & classify each good. (B) State the CPED sign rule for substitutes, complements, and unrelated goods.", hintEn: "IED < 0 Inferior · 0 < IED < 1 Necessity · IED > 1 Luxury · CPED > 0 Substitutes · < 0 Complements.", hintAr: "IED سالبة رديئة · موجبة <1 ضرورية · >1 كمالية · CPED موجبة بدائل · سالبة مكملات." },
        { q: "Given Books Market (P: Qd, Qs): $4:(135,26), $5:(104,53), $6:(81,81), $7:(68,98), $8:(53,110), $9:(39,121). (a) Find equilibrium P* & Q*. (b) At P=$5 what occurs & by how much? (c) At P=$8 what occurs?", hintEn: "Equilibrium where Qd = Qs · Below P* ⇒ Shortage (Qd − Qs) · Above P* ⇒ Surplus (Qs − Qd).", hintAr: "التوازن عند Qd = Qs · تحت التوازن عجز (Qd − Qs) · فوقه فائض (Qs − Qd)." },
        { q: "Classify as Microeconomics or Macroeconomics: (1) Store cuts prices, (2) National unemployment rate, (3) Firm hires workers, (4) Egypt GDP growth, (5) Family buys smaller car due to fuel price, (6) National inflation rate.", hintEn: "Single firm, household, or market = Micro · National GDP, inflation, unemployment = Macro.", hintAr: "شركة أو فرد أو سوق واحد = جزئي (Micro) · تضخم وبطالة وGDP = كلي (Macro)." },
        { q: "Given Q=0 (TC=100); Q=1 (TVC=40); Q=2 (MC=30); Q=3 (AVC=30); Q=4 (TC=240). Compute TFC, TVC, TC, AFC, AVC, ATC, and MC for all rows.", hintEn: "Start at Q=0 ⇒ TFC = 100 in all rows · Use TVC = AVC × Q and TC_new = TC_old + MC.", hintAr: "ابدأ من Q=0 لتجد TFC=100 في كل الصفوف · TVC = AVC × Q · TC = TFC + TVC." },
        { q: "(A) Supply price rises $10 → $14 & Qs rises 50 → 70. Compute Midpoint PES & classify. (B) If demand is Inelastic (|PED| = 0.6), should the seller raise or cut price to boost Total Revenue?", hintEn: "Midpoint PES = (ΔQs/ΔP)×((P₁+P₂)/(Qs₁+Qs₂)) · Inelastic demand ⇒ P & TR move in SAME direction.", hintAr: "قانون المنتصف لمرونة العرض · في الطلب غير المرن يتحرك السعر والإيراد في نفس الاتجاه." },
      ];

      let probCounter = 0;
      probCards.forEach((cardEl, idx) => {
        const isGraph = cardEl.classList.contains("sg-card");
        const cid = isGraph ? `sg_${idx}` : `prob_${idx}`;
        const titleEl = cardEl.querySelector(".card-title span") || cardEl.querySelector(".q-num");
        const stemEl = cardEl.querySelector(".q-stem");
        const titleText = ((titleEl ? titleEl.textContent : `Item ${idx + 1}`) + (stemEl ? " — " + stemEl.textContent : "")).replace(/\s+/g, " ").trim();
        const fullCardText = cardEl.textContent.replace(/\s+/g, " ").trim();
        const savedGrade = state.aiGrades[cid];
        const savedDraft = state.aiDrafts[cid] || "";
        const shouldHideSolution = state.hideProbSols && !savedGrade;

        let hintEn = "Name which curve(s) shift, shift direction (right/left or binding ceiling/floor), and exact effect on P* & Q*.";
        let hintAr = "حدد المنحنى الذي ينتقل واتجاه الانتقال (أو السقف/الأرضية) وأثره على سعر وكمية التوازن.";

        let solWrapper = null;
        if (isGraph) {
          solWrapper = cardEl.querySelector(".sg-body");
          if (solWrapper) {
            solWrapper.classList.add("sol-content");
            if (shouldHideSolution) solWrapper.classList.add("hidden");
          }
        } else {
          const meta = PROB_PROMPTS[probCounter] || null;
          probCounter++;
          if (meta) { hintEn = meta.hintEn; hintAr = meta.hintAr; }
          const cardTitleNode = cardEl.querySelector(".card-title");
          const childrenToWrap = Array.from(cardEl.children).filter((ch) => ch !== cardTitleNode);
          solWrapper = document.createElement("div");
          solWrapper.className = "sol-content" + (shouldHideSolution ? " hidden" : "");
          childrenToWrap.forEach((ch) => solWrapper.appendChild(ch));
          if (meta) {
            const promptBox = document.createElement("div");
            promptBox.className = "prob-clean-prompt";
            promptBox.innerHTML = `<strong>Question:</strong> ${escapeHtml(meta.q)}`;
            cardEl.appendChild(promptBox);
          }
          cardEl.appendChild(solWrapper);
        }

        const panel = document.createElement("div");
        panel.className = "ai-grader-wrap";
        panel.innerHTML = `
          <div class="ai-grader-top">
            <button class="ai-toggle-btn" type="button">
              <span>✨ ${savedGrade ? "Edit Answer / Re-Grade with AI" : (isGraph ? "Write Your Shift & P*/Q* Comment — Grade with AI" : "Write Your Solution — Grade with AI")}</span>
              ${savedGrade ? `<span class="ai-mini-pill ${savedGrade.verdict === "correct" ? "ok" : (savedGrade.verdict === "partial" ? "part" : "bad")}">${savedGrade.score}/${savedGrade.maxScore}</span>` : ""}
            </button>
            <button class="peek-btn hint-toggle-btn" type="button" style="margin-top:0;">💡 Show Hint</button>
          </div>
          <div class="hint-drawer hidden">
            <div class="hint-en"><strong>Hint:</strong> ${escapeHtml(hintEn)}</div>
            <div class="ar-line">${escapeHtml(hintAr)}</div>
          </div>
          <div class="ai-grader-body ${savedGrade ? "" : "hidden"}">
            <textarea class="ai-input" rows="${isGraph ? 3 : 4}" placeholder="${isGraph ? "Write in English only — e.g.: Supply shifts RIGHT (S1 → S2) due to lower input cost. As a result, Equilibrium Price (P*) FALLS and Equilibrium Quantity (Q*) RISES." : "Write your answer in English only (numbers, formula steps, and classification)..."}">${escapeHtml(savedDraft)}</textarea>
            <div class="ai-btn-row">
              <button class="btn-primary ai-submit-btn" type="button">✨ Grade with AI (/10)</button>
              <span class="ai-status-txt"></span>
            </div>
            <div class="ai-res-slot">${renderAiResultHtml(savedGrade)}</div>
          </div>`;

        const toggleBtn = panel.querySelector(".ai-toggle-btn");
        const hintBtn = panel.querySelector(".hint-toggle-btn");
        const hintBox = panel.querySelector(".hint-drawer");
        const bodyEl = panel.querySelector(".ai-grader-body");
        const inputEl = panel.querySelector(".ai-input");
        const submitBtn = panel.querySelector(".ai-submit-btn");
        const statusEl = panel.querySelector(".ai-status-txt");
        const resSlot = panel.querySelector(".ai-res-slot");

        hintBtn.addEventListener("click", () => {
          const isHidden = hintBox.classList.toggle("hidden");
          hintBtn.textContent = isHidden ? "💡 Show Hint" : "💡 Hide Hint";
        });
        toggleBtn.addEventListener("click", () => {
          bodyEl.classList.toggle("hidden");
          if (!bodyEl.classList.contains("hidden")) inputEl.focus();
        });
        inputEl.addEventListener("input", () => {
          state.aiDrafts[cid] = inputEl.value;
          saveState();
        });
        submitBtn.addEventListener("click", async () => {
          const ans = inputEl.value.trim();
          if (ans.length < 3) {
            statusEl.textContent = "Write your answer in English first.";
            statusEl.style.color = "var(--coral)";
            return;
          }
          if (/[\u0600-\u06FF]/.test(ans)) {
            statusEl.innerHTML = 'Please write your answer in <strong>English only</strong> (the exam is in English). <span class="ar-only" dir="rtl">— اكتب إجابتك بالإنجليزي فقط لأن الامتحان بالإنجليزي.</span>';
            statusEl.style.color = "var(--amber)";
            return;
          }
          submitBtn.disabled = true;
          submitBtn.textContent = "⏳ Grading with AI...";
          statusEl.textContent = "";
          try {
            const result = await requestAIGrade({
              title: titleText.slice(0, 260),
              question: titleText.slice(0, 1200),
              modelAnswer: fullCardText.slice(0, 2800),
              studentAnswer: ans,
              maxScore: 10,
            });
            state.aiGrades[cid] = result;
            state.aiDrafts[cid] = ans;
            saveState();
            syncScoreToTracker();
            resSlot.innerHTML = renderAiResultHtml(result);
            renderBottomBarDock();
            if (solWrapper) solWrapper.classList.remove("hidden");
            if (result.score >= 8) {
              burstConfettiAtRect(submitBtn.getBoundingClientRect(), { count: 36, spread: 105, speedMin: 4.2, speedMax: 9.8, lift: 1.5 });
            }
          } catch (err) {
            statusEl.textContent = err.message || "Could not grade right now.";
            statusEl.style.color = "var(--coral)";
          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "✨ Grade with AI (/10)";
          }
        });

        cardEl.appendChild(panel);
      });
    } else if (isResult) {
      const aiPct = aiStats.gradedMax > 0 ? Math.round((aiStats.sum / aiStats.gradedMax) * 100) : 0;
      const combinedMax = totalQ + aiStats.totalMax;
      const combinedScore = totalOk + aiStats.sum;
      const combinedPct = Math.round((combinedScore / combinedMax) * 100);
      const mcqPct = Math.round((mcqOk / DATA.mcqs.length) * 100);
      const tfPct = Math.round((tfOk / DATA.tfs.length) * 100);

      appRoot.innerHTML = `
        <div class="section-head">
          <div>
            <div class="sh-kicker">TAB 4 OF 4 • UNIFIED FINAL RESULT DASHBOARD</div>
            <div class="sh-title">Final Score Summary — MCQs, True/False &amp; AI Problems</div>
            <div class="ar-only" dir="rtl" style="font-size:12.5px;color:#94A3B8;margin-top:2px;text-align:left;">إجمالي نتيجتك الكاملة في الاختيارات والصح والغلط والمسائل المصحّحة بالذكاء الاصطناعي</div>
          </div>
          <button class="btn-secondary" id="resetAllResBtn">↻ Reset All Attempts</button>
        </div>

        <div class="final-score-card" id="quizFinalScore" style="margin-top:0;">
          <div class="fsc-head">
            <div>
              <div class="fsc-kicker">OVERALL PERFORMANCE <span class="ar-only" dir="rtl">• التقييم الإجمالي</span></div>
              <div class="fsc-title">Objective: ${totalOk} / ${totalQ} (${totalPct}%) · AI Written: ${aiStats.sum} / ${aiStats.totalMax}</div>
              <div class="ar-only" dir="rtl" style="font-size:12px;color:#94A3B8;margin-top:2px;text-align:left;">تم حل ${totalAns} من ${totalQ} سؤال موضوعي + تصحيح ${aiStats.count} من ${PROB_TOTAL} مسألة ورسمة بالـ AI</div>
            </div>
          </div>
          <div class="fsc-grid">
            <div class="fsc-box fsc-clickable" id="resGoMcq">
              <div class="fsc-lbl">Tab 1: 52 MCQs</div>
              <div class="fsc-val">${mcqOk} <span>/ ${DATA.mcqs.length}</span></div>
              <div class="fsc-sub">${mcqAns}/${DATA.mcqs.length} answered · ${mcqPct}%</div>
            </div>
            <div class="fsc-box fsc-clickable" id="resGoTf">
              <div class="fsc-lbl">Tab 2: 44 True / False</div>
              <div class="fsc-val">${tfOk} <span>/ ${DATA.tfs.length}</span></div>
              <div class="fsc-sub">${tfAns}/${DATA.tfs.length} answered · ${tfPct}%</div>
            </div>
            <div class="fsc-box fsc-total fsc-clickable" id="resGoProb">
              <div class="fsc-lbl">Tab 3: 17 AI Problems</div>
              <div class="fsc-val">${aiStats.sum} <span>/ ${aiStats.totalMax}</span></div>
              <div class="fsc-sub">${aiStats.count}/${PROB_TOTAL} graded${aiStats.count ? ` · ${aiPct}% avg` : ""}</div>
            </div>
          </div>
          <div class="fsc-bar"><div class="fsc-bar-fill" style="width:${combinedPct}%;"></div></div>
          <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:12px;color:var(--muted);">
            <span>Wrong objective answers to review: <strong style="color:var(--coral);">${totalBad}</strong></span>
            <span>Combined mastery: <strong style="color:var(--sage);">${combinedPct}%</strong></span>
          </div>
        </div>

        <div class="bottom-nav-bar">
          <button class="btn-secondary" id="resPrevBtn">← Back to Part 3: Problems</button>
          <div class="bottom-nav-actions">
            <button class="btn-secondary btn-done ${state.completed.quiz ? "is-done" : ""}" id="quizDoneBtn">${state.completed.quiz ? "✓ Completed" : "Mark Complete"}</button>
            <button class="btn-primary" id="quizNextBtn">Next: Mock Final Exam (60m) →</button>
          </div>
        </div>`;

      document.getElementById("resetAllResBtn").addEventListener("click", doResetAll);
      document.getElementById("resGoMcq").addEventListener("click", () => switchQuizTab("mcq"));
      document.getElementById("resGoTf").addEventListener("click", () => switchQuizTab("tf"));
      document.getElementById("resGoProb").addEventListener("click", () => switchQuizTab("problems"));
      document.getElementById("resPrevBtn").addEventListener("click", () => switchQuizTab("problems"));
      document.getElementById("quizDoneBtn").addEventListener("click", (e) => {
        const nextDone = !state.completed.quiz;
        state.completed.quiz = nextDone;
        saveState();
        updateProgressUI();
        e.currentTarget.classList.toggle("is-done", nextDone);
        e.currentTarget.textContent = nextDone ? "✓ Completed" : "Mark Complete";
        if (nextDone) {
          e.currentTarget.classList.remove("done-pop");
          void e.currentTarget.offsetWidth;
          e.currentTarget.classList.add("done-pop");
          celebrateSectionComplete("Quiz & Problems Completed!", "عاش! خلّصت بنك الأسئلة والمسائل بالكامل", e.currentTarget);
        }
      });
      document.getElementById("quizNextBtn").addEventListener("click", () => setView("mock"));
    }

    renderBottomBarDock();
    if (prevScrollY !== null) {
      window.scrollTo({ top: prevScrollY, behavior: "instant" });
    }
  }

  // ==================== AI GRADER HELPERS ====================
  async function requestAIGrade(payload) {
    const res = await fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Grading failed (${res.status})`);
    }
    return data;
  }

  function formatAiLines(text) {
    return String(text || "")
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line) => `<div class="ai-step-line">${escapeHtml(line)}</div>`)
      .join("");
  }

  function renderAiResultHtml(res) {
    if (!res) return "";
    const cls = res.verdict === "correct" ? "ai-ok" : (res.verdict === "partial" ? "ai-part" : "ai-bad");
    const icon = res.verdict === "correct" ? "✓" : (res.verdict === "partial" ? "◐" : "✗");
    const provLbl = res.provider === "rubric" ? "Instant Rubric" : "ChatGPT Tutor";
    const hasRich = !!(res.stepByStepEn || res.whatWasRight || res.mistakes || res.examTip);

    if (!hasRich) {
      return `
        <div class="ai-result-box ${cls}">
          <div class="ai-res-head">
            <span class="ai-score-pill">${icon} Score: ${res.score} / ${res.maxScore}</span>
            <span class="ai-prov-tag">${escapeHtml(provLbl)}</span>
          </div>
          <div class="ai-fb-en">${escapeHtml(res.feedbackEn || "")}</div>
          ${res.feedbackAr ? `<div class="ar-line ai-fb-ar">${escapeHtml(res.feedbackAr)}</div>` : ""}
        </div>`;
    }

    const stepsEn = res.stepByStepEn || res.feedbackEn || "";
    const stepsAr = res.stepByStepAr || res.feedbackAr || "";
    return `
      <div class="ai-result-box ${cls}">
        <div class="ai-res-head">
          <span class="ai-score-pill">${icon} Score: ${res.score} / ${res.maxScore}</span>
          <span class="ai-prov-tag">${escapeHtml(provLbl)}</span>
        </div>
        ${res.whatWasRight ? `
          <div class="ai-sec ai-sec-ok">
            <div class="ai-sec-title">✓ What You Got Right</div>
            <div class="ai-sec-body">${escapeHtml(res.whatWasRight)}</div>
          </div>` : ""}
        ${res.mistakes ? `
          <div class="ai-sec ai-sec-bad">
            <div class="ai-sec-title">✗ What Needs Fixing</div>
            <div class="ai-sec-body">${escapeHtml(res.mistakes)}</div>
          </div>` : ""}
        ${res.correctAnswer ? `
          <div class="ai-sec ai-sec-ans">
            <div class="ai-sec-title">✅ Complete Correct Answer (Exam-Ready)</div>
            <div class="ai-steps-list">${formatAiLines(res.correctAnswer)}</div>
          </div>` : ""}
        ${stepsEn ? `
          <div class="ai-sec ai-sec-steps">
            <div class="ai-sec-title">📘 Teacher's Step-by-Step Explanation</div>
            <div class="ai-steps-list">${formatAiLines(stepsEn)}</div>
          </div>` : ""}
        ${stepsAr ? `
          <div class="ar-line ai-sec ai-sec-ar" dir="rtl">
            <div class="ai-sec-title">💡 شرح خطوة بخطوة</div>
            <div class="ai-steps-list">${formatAiLines(stepsAr)}</div>
          </div>` : ""}
        ${res.examTip ? `
          <div class="ai-exam-tip">
            <strong>🎯 Exam Tip:</strong> ${escapeHtml(res.examTip)}
          </div>` : ""}
      </div>`;
  }

  // ==================== VIEW 7: FULL 60-MIN MOCK FINAL EXAM ====================
  function formatClock(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function renderMockExam(preserveScroll = false) {
    const prevScrollY = preserveScroll ? window.scrollY : null;
    if (!state.aiGrades) state.aiGrades = {};
    if (!state.aiDrafts) state.aiDrafts = {};
    let mcqScore = 0, tfScore = 0;
    const mcqPickedCount = Object.keys(state.mockMcq).length;
    const tfPickedCount = Object.keys(state.mockTf).length;
    const totalPickedCount = mcqPickedCount + tfPickedCount;
    DATA.mock.mcqs.forEach((m) => { if (state.mockMcq[m.num] === m.answer) mcqScore++; });
    DATA.mock.tfs.forEach((tf) => { if (state.mockTf[tf.num] === tf.isTrue) tfScore++; });
    const objScore = mcqScore + tfScore;
    const objPct = Math.round((objScore / 16) * 100);
    const wKeys = ["mock_secC", "mock_secD", "mock_secE"];
    const writtenGradedCount = wKeys.filter((k) => !!state.aiGrades[k]).length;
    const writtenScore = wKeys.reduce((acc, k) => acc + (state.aiGrades[k]?.score || 0), 0);
    const grandTotal = objScore + writtenScore;
    const grandPct = Math.round((grandTotal / 40) * 100);

    appRoot.innerHTML = `
      <div class="section-head">
        <div>
          <div class="sh-kicker">FULL 60-MINUTE MOCK FINAL EXAM • EDIT ANSWERS BEFORE GRADING</div>
          <div class="sh-title">Full 60-Minute Mock Final Exam — Real Exam Simulation</div>
          <div class="ar-only" dir="rtl" style="font-size:12.5px;color:#94A3B8;margin-top:2px;text-align:left;">نموذج امتحان فاينال تجريبي كامل — تقدر تغيّر إجاباتك بحرية لحد ما تضغط تصحيح</div>
        </div>
        <div class="sh-en">Objective (16 Marks • Editable Until Graded)<br>+ Written Rubric (24 Marks) = 40 Marks</div>
      </div>

      <div class="timer-bar">
        <div style="display:flex;align-items:center;gap:14px;">
          <span class="timer-clock" id="mockClock">${formatClock(timerSeconds)}</span>
          <span style="font-size:12.5px;color:var(--muted);">60-Minute Exam Countdown Timer · ${totalPickedCount} / 16 Answered</span>
        </div>
        <div class="mm-btn-group">
          <button class="btn-primary" id="startTimerBtn">${timerRunning ? "Pause Timer" : "Start Timer"}</button>
          <button class="btn-secondary" id="resetMockBtn">Reset Exam</button>
        </div>
      </div>

      ${state.mockGraded ? `
        <div class="mock-score-banner">
          <strong>Final Objective Score: ${objScore} / 16 (${objPct}%)</strong>
          <span style="color:var(--muted);margin-left:10px;">— MCQs: ${mcqScore}/8 · True/False: ${tfScore}/8 · Add your Written Section (/24) for total / 40.</span>
        </div>` : ""}

      <div class="card card-ltr">
        <div class="card-title"><span>Section A: Multiple Choice Questions (8 Marks)</span> <span class="tag">${mcqPickedCount} / 8 ${state.mockGraded ? "GRADED" : "ANSWERED"}</span></div>
        <div class="q-list" id="mockMcqList"></div>
      </div>

      <div class="card card-ltr">
        <div class="card-title"><span>Section B: True or False (8 Marks)</span> <span class="tag">${tfPickedCount} / 8 ${state.mockGraded ? "GRADED" : "ANSWERED"}</span></div>
        <div class="q-list" id="mockTfList"></div>
      </div>

      <div style="text-align:center;margin:16px 0;">
        <button class="btn-primary" id="gradeMockBtn" style="padding:11px 28px;font-size:14px;">${state.mockGraded ? `✓ Graded — Final Objective Score: ${objScore} / 16 (${objPct}%)` : `✓ Grade Objective Section (${totalPickedCount} / 16 Answered)`}</button>
      </div>

      <div class="card card-ltr">
        <div class="card-title"><span>Section C, D &amp; E: Written Section — AI Graded (24 Marks)</span> <span class="tag">${writtenScore} / 24 AI MARKS</span></div>
        <div class="c-stack">
          <div class="c-box">
            <div class="c-en"><strong>Section C (8 Marks — Short-Run Cost Table):</strong> Given Q=0 (TVC=0, TC=60); Q=1 (TVC=30); Q=2 (TC=110); Q=3 (AVC=30); Q=4 (MC=50). Compute TFC, TVC, TC, AFC, AVC, ATC, and MC for all rows!</div>
            <div class="c-ar">أكمل جدول التكاليف القصيرة بالكامل ثم اضغط تصحيح بالذكاء الاصطناعي.</div>
            <button class="peek-btn hint-toggle-btn mock-hint-btn" type="button">💡 Show Hint</button>
            <div class="hint-drawer hidden"><div class="hint-en"><strong>Hint:</strong> At Q=0, TC = TFC (constant in all rows) · TVC = AVC × Q · TC = TFC + TVC.</div><div class="ar-line">عند Q=0 تكون TC=TFC (ثابتة في كل الصفوف) · TVC = AVC × Q · TC = TFC + TVC.</div></div>
            <textarea class="ai-input" data-mock-w="mock_secC" rows="3" placeholder="Example: TFC=60 all rows. Q1: TC=90, MC=30...">${escapeHtml(state.aiDrafts.mock_secC || "")}</textarea>
            <div class="ai-btn-row"><button class="btn-primary mock-ai-btn" data-sec="mock_secC" type="button">✨ Grade Section C with AI (/8)</button><span class="ai-status-txt" id="st_mock_secC"></span></div>
            <div id="res_mock_secC">${renderAiResultHtml(state.aiGrades.mock_secC)}</div>
          </div>
          <div class="c-box">
            <div class="c-en"><strong>Section D (8 Marks — Elasticity):</strong> (D1) Headphones P drops $40 → $30, Qd rises 100 → 140. Find Midpoint PED, classify, and state TR effect. (D2) Income +20% ⇒ Organic juice +30%, Instant noodles −10%. Find both IEDs &amp; classify.</div>
            <div class="c-ar">احسب مرونة الطلب السعرية بقانون المنتصف ومرونة الدخل مع التصنيف ثم اضغط تصحيح.</div>
            <button class="peek-btn hint-toggle-btn mock-hint-btn" type="button">💡 Show Hint</button>
            <div class="hint-drawer hidden"><div class="hint-en"><strong>Hint:</strong> D1: Midpoint (ΔQ/ΔP)×((P₁+P₂)/(Q₁+Q₂)) · D2: IED = %ΔQd ÷ %ΔI (>1 Luxury, &lt;0 Inferior).</div><div class="ar-line">D1 بقانون المنتصف · D2 بقسمة %ΔQd على %ΔI (>1 كمالية، سالبة رديئة).</div></div>
            <textarea class="ai-input" data-mock-w="mock_secD" rows="3" placeholder="Write your PED, TR effect, and both IED values + classifications...">${escapeHtml(state.aiDrafts.mock_secD || "")}</textarea>
            <div class="ai-btn-row"><button class="btn-primary mock-ai-btn" data-sec="mock_secD" type="button">✨ Grade Section D with AI (/8)</button><span class="ai-status-txt" id="st_mock_secD"></span></div>
            <div id="res_mock_secD">${renderAiResultHtml(state.aiGrades.mock_secD)}</div>
          </div>
          <div class="c-box">
            <div class="c-en"><strong>Section E (8 Marks — Show Graphically + Full Comment):</strong> (E1) Lower battery manufacturing costs in Electric Cars market. (E2) Study shows almonds boost memory WHILE drought destroys almond farms.</div>
            <div class="c-ar">اكتب اتجاه انتقال المنحنيات والتعليق الكامل على أثر سعر وكمية التوازن.</div>
            <button class="peek-btn hint-toggle-btn mock-hint-btn" type="button">💡 Show Hint</button>
            <div class="hint-drawer hidden"><div class="hint-en"><strong>Hint:</strong> Input costs shift Supply · Double opposite shifts (D right + S left) ⇒ P* sure, Q* uncertain.</div><div class="ar-line">تكلفة المدخلات تنقل العرض · والانتقال المتعاكس يحدد السعر ويجعل الكمية غير مؤكدة.</div></div>
            <textarea class="ai-input" data-mock-w="mock_secE" rows="3" placeholder="E1: Supply shifts... P*..., Q*... | E2: Demand shifts... & Supply shifts...">${escapeHtml(state.aiDrafts.mock_secE || "")}</textarea>
            <div class="ai-btn-row"><button class="btn-primary mock-ai-btn" data-sec="mock_secE" type="button">✨ Grade Section E with AI (/8)</button><span class="ai-status-txt" id="st_mock_secE"></span></div>
            <div id="res_mock_secE">${renderAiResultHtml(state.aiGrades.mock_secE)}</div>
          </div>
        </div>
        ${(state.mockGraded || writtenGradedCount > 0) ? `
          <button class="btn-secondary" id="toggleWrittenKeyBtn" style="margin-top:12px;">Show Written Model Answers (C, D, E)</button>
          <div class="sc-ans hidden" id="writtenKeyBox">
            <div><strong>Sec C (Cost Table):</strong> TFC = 60 all rows | Q1: TVC=30, TC=90, AFC=60, AVC=30, ATC=90, MC=30 | Q2: TVC=50, TC=110, AFC=30, AVC=25, ATC=55, MC=20 | Q3: TVC=90, TC=150, AFC=20, AVC=30, ATC=50, MC=40 | Q4: TVC=140, TC=200, AFC=15, AVC=35, ATC=50, MC=50.</div>
            <div style="margin-top:6px;"><strong>Sec D:</strong> D1: PED = (40/−10)×(70/240) = −1.17 (Elastic, |PED| &gt; 1 ⇒ TR rises $4,000 → $4,200) | D2: Juice IED = +30%/+20% = +1.5 (Normal Luxury); Noodles IED = −10%/+20% = −0.5 (Inferior).</div>
            <div style="margin-top:6px;"><strong>Sec E:</strong> E1: Lower input cost shifts S RIGHT (S₁ → S₂) ⇒ P* FALLS, Q* RISES | E2: D shifts RIGHT &amp; S shifts LEFT ⇒ P* DEFINITELY RISES, Q* is UNCERTAIN!</div>
          </div>` : `<div style="margin-top:10px;font-size:12px;color:var(--muted);">🔒 Model answers unlock automatically after you grade your written section or objective exam.</div>`}
      </div>

      ${(state.mockGraded || writtenGradedCount > 0) ? `
        <div class="final-score-card" id="mockFinalScore">
          <div class="fsc-head">
            <div>
              <div class="fsc-kicker">MOCK EXAM FINAL RESULT <span class="ar-only" dir="rtl">• النتيجة الإجمالية للامتحان التجريبي</span></div>
              <div class="fsc-title">${writtenGradedCount > 0 ? `Total Final Exam Score: ${grandTotal} / 40 (${grandPct}%)` : `Final Objective Score: ${objScore} / 16 (${objPct}%)`}</div>
              <div class="ar-only" dir="rtl" style="font-size:12px;color:#94A3B8;margin-top:2px;text-align:left;">الاختياري والصح والغلط: ${objScore}/16 • المقالي بالـ AI: ${writtenScore}/24 • الإجمالي: ${grandTotal}/40</div>
            </div>
            <button class="btn-secondary" id="resetMockBottomBtn" style="padding:7px 13px;font-size:12px;">↻ Retake Exam</button>
          </div>
          <div class="fsc-grid">
            <div class="fsc-box">
              <div class="fsc-lbl">Objective (A + B)</div>
              <div class="fsc-val">${objScore} <span>/ 16</span></div>
              <div class="fsc-sub">MCQ ${mcqScore}/8 · T/F ${tfScore}/8</div>
            </div>
            <div class="fsc-box">
              <div class="fsc-lbl">Written AI (C + D + E)</div>
              <div class="fsc-val">${writtenScore} <span>/ 24</span></div>
              <div class="fsc-sub">${writtenGradedCount} / 3 sections graded</div>
            </div>
            <div class="fsc-box fsc-total">
              <div class="fsc-lbl">Grand Total</div>
              <div class="fsc-val">${grandTotal} <span>/ 40</span></div>
              <div class="fsc-sub">${grandPct}% overall score</div>
            </div>
          </div>
          <div class="fsc-bar"><div class="fsc-bar-fill" style="width:${writtenGradedCount > 0 ? grandPct : objPct}%;"></div></div>
        </div>` : ""}

      <div class="bottom-nav-bar">
        <button class="btn-secondary" id="mockPrevBtn">← Previous: Quiz &amp; Problems (113)</button>
        <div class="bottom-nav-actions">
          <button class="btn-secondary btn-done ${state.completed.mock ? "is-done" : ""}" id="mockDoneBtn">${state.completed.mock ? "✓ Completed" : "Mark Complete"}</button>
          <button class="btn-primary" id="mockHomeBtn">◈ Back to Overview &amp; Plan</button>
        </div>
      </div>`;

    const mList = document.getElementById("mockMcqList");
    const letters = ["A", "B", "C", "D"];
    DATA.mock.mcqs.forEach((m) => {
      const picked = state.mockMcq[m.num];
      const locked = state.mockGraded;
      const div = document.createElement("div");
      div.className = "quiz-card" + (state.mockGraded ? (picked === m.answer ? " answered-ok" : " answered-bad") : "");
      div.innerHTML = `
        <div class="quiz-stem"><span class="q-badge" style="margin-right:6px;">M${m.num}</span> ${escapeHtml(m.stem)}</div>
        <div class="opt-grid">
          ${m.options.map((opt, idx) => {
            const L = letters[idx];
            let cls = "";
            if (state.mockGraded) {
              if (L === picked && L === m.answer) cls = "selected-ok";
              else if (L === picked && L !== m.answer) cls = "selected-bad";
              else if (L === m.answer) cls = "reveal-ok";
            } else if (L === picked) cls = "picked-locked";
            return `<button class="opt-btn ${cls}" data-m="${m.num}" data-l="${L}" ${locked ? "disabled" : ""}><span class="opt-circle">${L}</span><span>${escapeHtml(opt)}</span></button>`;
          }).join("")}
        </div>`;
      div.querySelectorAll("[data-l]").forEach((b) => {
        b.addEventListener("click", () => {
          if (state.mockGraded) return;
          state.mockMcq[m.num] = b.dataset.l;
          saveState();
          renderMockExam(true);
        });
      });
      mList.appendChild(div);
    });

    const tList = document.getElementById("mockTfList");
    DATA.mock.tfs.forEach((tf) => {
      const picked = state.mockTf[tf.num];
      const locked = state.mockGraded;
      const div = document.createElement("div");
      div.className = "quiz-card" + (state.mockGraded ? (picked === tf.isTrue ? " answered-ok" : " answered-bad") : "");
      div.innerHTML = `
        <div class="quiz-stem"><span class="q-badge" style="margin-right:6px;">T${tf.num}</span> ${escapeHtml(tf.stmt)}</div>
        <div class="tf-btn-row">
          <button class="tf-btn ${state.mockGraded ? (picked === true ? (tf.isTrue ? "selected-ok" : "selected-bad") : (tf.isTrue ? "reveal-ok" : "")) : (picked === true ? "picked-locked" : "")}" data-v="true" ${locked ? "disabled" : ""}>True ✓</button>
          <button class="tf-btn ${state.mockGraded ? (picked === false ? (!tf.isTrue ? "selected-ok" : "selected-bad") : (!tf.isTrue ? "reveal-ok" : "")) : (picked === false ? "picked-locked" : "")}" data-v="false" ${locked ? "disabled" : ""}>False ✗</button>
        </div>`;
      div.querySelectorAll("[data-v]").forEach((b) => {
        b.addEventListener("click", () => {
          if (state.mockGraded) return;
          state.mockTf[tf.num] = b.dataset.v === "true";
          saveState();
          renderMockExam(true);
        });
      });
      tList.appendChild(div);
    });

    document.getElementById("startTimerBtn").addEventListener("click", () => {
      timerRunning = !timerRunning;
      if (timerRunning && !timerInterval) {
        timerInterval = setInterval(() => {
          if (!timerRunning) return;
          if (timerSeconds > 0) timerSeconds--;
          const cl = document.getElementById("mockClock");
          if (cl) cl.textContent = formatClock(timerSeconds);
        }, 1000);
      }
      renderMockExam();
    });
    document.getElementById("gradeMockBtn").addEventListener("click", (e) => {
      state.mockGraded = true; timerRunning = false; state.completed.mock = true;
      saveState(); updateProgressUI(); syncScoreToTracker();
      let sc = 0;
      DATA.mock.mcqs.forEach((m) => { if (state.mockMcq[m.num] === m.answer) sc++; });
      DATA.mock.tfs.forEach((tf) => { if (state.mockTf[tf.num] === tf.isTrue) sc++; });
      renderMockExam();
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (sc >= 10) {
        celebrateSectionComplete(`Mock Exam Graded: ${sc} / 16!`, `عاش! نتيجتك في الاختياري والصح والغلط: ${sc} من 16`, null);
      }
    });
    const doResetMock = () => {
      state.mockMcq = {}; state.mockTf = {}; state.mockGraded = false;
      wKeys.forEach((k) => { delete state.aiGrades[k]; delete state.aiDrafts[k]; });
      timerSeconds = 60 * 60; timerRunning = false;
      saveState(); renderMockExam();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    document.getElementById("resetMockBtn").addEventListener("click", doResetMock);
    const resetMockBottom = document.getElementById("resetMockBottomBtn");
    if (resetMockBottom) resetMockBottom.addEventListener("click", doResetMock);

    const MOCK_WRITTEN_RUBRIC = {
      mock_secC: {
        title: "Mock Section C: Short-Run Cost Table (8 Marks)",
        question: "Given Q=0 (TVC=0, TC=60); Q=1 (TVC=30); Q=2 (TC=110); Q=3 (AVC=30); Q=4 (MC=50). Compute TFC, TVC, TC, AFC, AVC, ATC, and MC for all rows.",
        modelAnswer: "TFC=60 all rows. Q1: TVC=30, TC=90, AFC=60, AVC=30, ATC=90, MC=30. Q2: TVC=50, TC=110, AFC=30, AVC=25, ATC=55, MC=20. Q3: TVC=90, TC=150, AFC=20, AVC=30, ATC=50, MC=40. Q4: TVC=140, TC=200, AFC=15, AVC=35, ATC=50, MC=50.",
      },
      mock_secD: {
        title: "Mock Section D: Elasticity Problems (8 Marks)",
        question: "D1: Headphones P drops $40 to $30, Qd rises 100 to 140 (Midpoint PED, classify, TR effect). D2: Income +20% => Organic juice +30%, Instant noodles -10% (both IEDs & classify).",
        modelAnswer: "D1: Midpoint PED = (40/-10)*(70/240) = -1.17 (Elastic, |PED|>1 => TR rises from $4,000 to $4,200). D2: Juice IED = +30%/+20% = +1.5 (Normal Luxury); Noodles IED = -10%/+20% = -0.5 (Inferior Good).",
      },
      mock_secE: {
        title: "Mock Section E: Show Graphically + Comment (8 Marks)",
        question: "E1: Lower battery manufacturing costs in Electric Cars market. E2: Study shows almonds boost memory WHILE drought destroys almond farms.",
        modelAnswer: "E1: Lower input cost shifts Supply RIGHT (S1->S2) => Equilibrium Price P* FALLS and Equilibrium Quantity Q* RISES. E2: Demand shifts RIGHT AND Supply shifts LEFT => P* DEFINITELY RISES, Q* is UNCERTAIN.",
      },
    };

    document.querySelectorAll("[data-mock-w]").forEach((ta) => {
      ta.addEventListener("input", () => {
        state.aiDrafts[ta.dataset.mockW] = ta.value;
        saveState();
      });
    });
    document.querySelectorAll(".mock-ai-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sec = btn.dataset.sec;
        const ta = document.querySelector(`[data-mock-w="${sec}"]`);
        const stEl = document.getElementById(`st_${sec}`);
        const ans = (ta ? ta.value : "").trim();
        if (ans.length < 3) {
          if (stEl) { stEl.textContent = "Write your answer in English first."; stEl.style.color = "var(--coral)"; }
          return;
        }
        if (/[\u0600-\u06FF]/.test(ans)) {
          if (stEl) {
            stEl.innerHTML = 'Please write your answer in <strong>English only</strong> (the exam is in English). <span class="ar-only" dir="rtl">— اكتب إجابتك بالإنجليزي فقط لأن الامتحان بالإنجليزي.</span>';
            stEl.style.color = "var(--amber)";
          }
          return;
        }
        btn.disabled = true;
        btn.textContent = "⏳ Grading...";
        if (stEl) stEl.textContent = "";
        try {
          const rub = MOCK_WRITTEN_RUBRIC[sec];
          const res = await requestAIGrade({ ...rub, studentAnswer: ans, maxScore: 8 });
          state.aiGrades[sec] = res;
          state.aiDrafts[sec] = ans;
          saveState();
          const rect = btn.getBoundingClientRect();
          renderMockExam();
          if (res.score >= 6) {
            burstConfettiAtRect(rect, { count: 34, spread: 100, speedMin: 4.2, speedMax: 9.5, lift: 1.5 });
          }
        } catch (err) {
          if (stEl) { stEl.textContent = err.message || "Error grading."; stEl.style.color = "var(--coral)"; }
          btn.disabled = false;
          btn.textContent = "✨ Grade with AI (/8)";
        }
      });
    });
    const wKeyBtn = document.getElementById("toggleWrittenKeyBtn");
    if (wKeyBtn) {
      wKeyBtn.addEventListener("click", (e) => {
        const box = document.getElementById("writtenKeyBox");
        const hidden = box.classList.toggle("hidden");
        e.target.textContent = hidden ? "Show Written Model Answers (C, D, E)" : "Hide Written Model Answers";
      });
    }
    document.querySelectorAll(".mock-hint-btn").forEach((hb) => {
      hb.addEventListener("click", () => {
        const box = hb.nextElementSibling;
        if (!box) return;
        const isHidden = box.classList.toggle("hidden");
        hb.textContent = isHidden ? "💡 Show Hint" : "💡 Hide Hint";
      });
    });
    document.getElementById("mockPrevBtn").addEventListener("click", () => setView("quiz"));
    document.getElementById("mockDoneBtn").addEventListener("click", (e) => {
      const nextDone = !state.completed.mock;
      state.completed.mock = nextDone;
      saveState();
      updateProgressUI();
      e.currentTarget.classList.toggle("is-done", nextDone);
      e.currentTarget.textContent = nextDone ? "✓ Completed" : "Mark Complete";
      if (nextDone) {
        e.currentTarget.classList.remove("done-pop");
        void e.currentTarget.offsetWidth;
        e.currentTarget.classList.add("done-pop");
        celebrateSectionComplete("Mock Final Exam Completed!", "أحسنت! خلّصت الامتحان التجريبي", e.currentTarget);
      }
    });
    document.getElementById("mockHomeBtn").addEventListener("click", () => setView("overview"));
    if (prevScrollY !== null) {
      window.scrollTo({ top: prevScrollY, behavior: "instant" });
    }
  }

  function render() {
    if (state.view === "problems") {
      state.view = "quiz";
      state.quizTab = "problems";
      document.querySelectorAll("[data-view]").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === "quiz"));
    }
    if (state.view === "overview") renderOverview();
    else if (state.view === "chapters") renderChapters();
    else if (state.view === "mindmaps") renderMindMaps();
    else if (state.view === "cheatsheet") renderCheatSheet();
    else if (state.view === "quiz") renderQuiz();
    else if (state.view === "mock") renderMockExam();
    if (state.view !== "quiz") renderStudyBottomBar();
    syncAiTutorUI();
    triggerViewAnim();
  }

  // ==================== AI STUDY TUTOR SIDE DRAWER (10 Qs / CHAPTER) ====================
  const AI_CHAT_STORE_KEY = "fin101_ai_chat_v1";
  const AI_CHAT_LIMIT = 10;
  const AI_CHAT_DAY_MS = 24 * 60 * 60 * 1000;
  let aiChatOpen = false;
  let aiChatSending = false;
  let aiHistoryOpen = false;
  let aiSelectedSectionKey = null; // null = follow current page automatically

  function loadAiChatStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(AI_CHAT_STORE_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }
  function saveAiChatStore(obj) {
    try { localStorage.setItem(AI_CHAT_STORE_KEY, JSON.stringify(obj)); } catch {}
  }

  function getCurrentTutorContext() {
    const v = state.view;
    let sectionKey = v || "overview";
    let pageTitle = "FIN101 Overview & Study Plan";
    if (v === "chapters") {
      const ch = DATA.chapters[state.chapterIdx] || DATA.chapters[0];
      sectionKey = ch ? ch.id : "ch1";
      pageTitle = ch ? `Chapter ${ch.num}: ${ch.titleEn || ch.title || ""}`.replace(/:\s*$/, "") : "Chapters";
    } else if (v === "mindmaps") {
      const mm = DATA.mindmaps[state.mindmapIdx] || DATA.mindmaps[0];
      sectionKey = `ch${state.mindmapIdx + 1}`;
      pageTitle = mm ? `Mind Map · Ch ${mm.num}` : "Mind Maps";
    } else if (v === "cheatsheet") {
      sectionKey = "cheatsheet";
      pageTitle = "Formulas & Exam Traps";
    } else if (v === "quiz") {
      sectionKey = `quiz_${state.quizTab || "mcq"}`;
      pageTitle = `Quiz & Problems (${(state.quizTab || "mcq").toUpperCase()})`;
    } else if (v === "mock") {
      sectionKey = "mock";
      pageTitle = "Mock Final Exam (60m)";
    }
    const rawText = (appRoot ? appRoot.innerText : "").replace(/\s+/g, " ").trim().slice(0, 3400);
    return { sectionKey, pageTitle, pageContext: rawText };
  }

  function baseSectionKey(sectionKey) {
    return String(sectionKey || "general").split("__")[0] || "general";
  }

  function loadDeletedChatMap() {
    try {
      const raw = JSON.parse(localStorage.getItem("fin101_chat_deleted_v1") || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }

  function saveDeletedChatMap(map) {
    try {
      localStorage.setItem("fin101_chat_deleted_v1", JSON.stringify(map || {}));
    } catch {}
  }

  const _deletingChatKeys = new Set();

  function getSectionChatData(sectionKey) {
    const store = loadAiChatStore();
    const now = Date.now();
    let entry = store[sectionKey];
    if (!entry || (entry.resetAt && now > entry.resetAt)) {
      entry = { used: 0, resetAt: now + AI_CHAT_DAY_MS, messages: [] };
      store[sectionKey] = entry;
      saveAiChatStore(store);
    }
    const qKey = baseSectionKey(sectionKey);
    const qEntry = store[qKey] || entry;
    const usedCount = (qEntry.resetAt && now > qEntry.resetAt) ? 0 : (Number(qEntry.used) || 0);
    return { store, entry, remaining: Math.max(0, AI_CHAT_LIMIT - usedCount) };
  }

  const CHATGPT_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z"/></svg>`;

  function ensureAiTutorDom() {
    if (document.getElementById("aiTutorFab")) return;

    const fab = document.createElement("button");
    fab.id = "aiTutorFab";
    fab.className = "ai-tutor-fab";
    fab.type = "button";
    fab.innerHTML = `<span class="ai-gpt-ico">${CHATGPT_SVG}</span><span class="ai-fab-lbl">Ask ChatGPT</span><span class="ai-tutor-fab-badge" id="aiFabBadge">10</span>`;
    document.body.appendChild(fab);

    const bd = document.createElement("div");
    bd.id = "aiDrawerBackdrop";
    bd.className = "ai-drawer-backdrop";
    document.body.appendChild(bd);

    const drawer = document.createElement("aside");
    drawer.id = "aiTutorDrawer";
    drawer.className = "ai-tutor-drawer";
    drawer.setAttribute("aria-label", "ChatGPT");
    drawer.innerHTML = `
      <div class="ai-resize-handle" id="aiResizeHandle" title="Drag to resize · Drag all the way left for full screen · Drag right to close · Double-click to reset" aria-label="Resize ChatGPT panel"></div>
      <div class="ai-drawer-head">
        <div class="ai-drawer-head-top">
          <div class="ai-drawer-title">
            <button class="ai-drawer-icon-btn" id="aiHistoryBtn" type="button" title="Recents (Past chats)" aria-label="Recents">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
            </button>
            <button class="ai-drawer-icon-btn" id="aiNewChatBtn" type="button" title="New chat" aria-label="New chat">
              <svg width="15.5" height="15.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
            <div class="ai-title-stack">
              <div class="ai-title-row"><span class="ai-head-logo">${CHATGPT_SVG}</span><span>ChatGPT</span></div>
              <div class="ai-ctx-sub" id="aiCtxPill">FIN101 Study Hub</div>
            </div>
          </div>
          <div class="ai-drawer-head-btns">
            <span class="ai-quota-pill" id="aiQuotaPill">10/10</span>
            <button class="ai-drawer-icon-btn" id="aiExpandDrawerBtn" type="button" title="Full screen" aria-label="Toggle full screen">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
            </button>
            <button class="ai-drawer-icon-btn del-btn" id="aiClearChatBtn" type="button" title="Delete chat" aria-label="Delete chat">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
            <button class="ai-drawer-icon-btn ai-close-btn" id="aiCloseDrawerBtn" type="button" title="Close ChatGPT" aria-label="Close ChatGPT">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
      </div>
      <div class="ai-history-panel hidden" id="aiHistoryPanel"></div>
      <div class="ai-drawer-msgs" id="aiDrawerMsgs"></div>
      <form class="ai-drawer-form" id="aiChatForm">
        <div class="ai-model-popover hidden" id="aiModelPopover" role="menu" aria-label="Select AI Model"></div>
        <div class="ai-composer">
          <textarea id="aiChatInput" class="ai-drawer-input" rows="1" dir="auto" placeholder="Ask ChatGPT"></textarea>
          <button id="aiModelPickerBtn" class="ai-model-pill-btn hidden" type="button" aria-haspopup="menu" aria-expanded="false" title="Switch AI Model">
            <span id="aiModelPillLbl">Auto</span>
            <svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <button id="aiChatSendBtn" class="ai-drawer-send" type="submit" aria-label="Send message">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
          </button>
        </div>
        <div class="ai-drawer-note">
          <span id="aiNoteTxt">ChatGPT · 10 questions per chapter</span>
        </div>
      </form>`;
    document.body.appendChild(drawer);

    function syncMobileDrawerViewport() {
      if (!aiChatOpen || window.innerWidth > 640) {
        drawer.style.height = "";
        drawer.style.top = "";
        drawer.style.bottom = "";
        drawer.classList.remove("kb-open");
        return;
      }
      const vv = window.visualViewport;
      if (vv) {
        const h = Math.max(260, Math.round(vv.height));
        const top = Math.max(0, Math.round(vv.offsetTop));
        const kbOpen = (window.innerHeight - vv.height) > 110 || document.activeElement === document.getElementById("aiChatInput");
        drawer.style.height = h + "px";
        drawer.style.top = top + "px";
        drawer.style.bottom = "auto";
        drawer.classList.toggle("kb-open", kbOpen);
        if (kbOpen) {
          const msgsEl = document.getElementById("aiDrawerMsgs");
          if (msgsEl && (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 80) {
            msgsEl.scrollTop = msgsEl.scrollHeight;
          }
        }
      } else {
        const kbOpen = document.activeElement === document.getElementById("aiChatInput");
        drawer.classList.toggle("kb-open", kbOpen);
      }
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncMobileDrawerViewport);
      window.visualViewport.addEventListener("scroll", syncMobileDrawerViewport);
    }
    window.addEventListener("resize", syncMobileDrawerViewport);

    function loadChatUiPrefs() {
      try {
        const raw = JSON.parse(localStorage.getItem("fin101_chat_ui_v1") || "{}");
        return raw && typeof raw === "object" ? raw : {};
      } catch {
        return {};
      }
    }
    function saveChatUiPrefs(patch) {
      try {
        const cur = loadChatUiPrefs();
        localStorage.setItem("fin101_chat_ui_v1", JSON.stringify({ ...cur, ...patch }));
      } catch {}
    }

    function restoreChatScrollNow() {
      const msgsEl = document.getElementById("aiDrawerMsgs");
      if (!msgsEl) return;
      const key = msgsEl.dataset.activeKey || aiSelectedSectionKey || getCurrentTutorContext().sectionKey;
      const saved = _chatScrollMap[key];
      if (typeof saved === "number") {
        msgsEl.scrollTop = saved;
      }
    }

    function setDrawerOpen(open) {
      if (!open) {
        const msgsEl = document.getElementById("aiDrawerMsgs");
        if (msgsEl) {
          const key = msgsEl.dataset.activeKey || aiSelectedSectionKey || getCurrentTutorContext().sectionKey;
          if (key) {
            _chatScrollMap[key] = msgsEl.scrollTop;
            saveChatScrollMap();
          }
        }
        if (aiDrawerExpanded) {
          setDrawerExpanded(false);
        }
      }
      aiChatOpen = open;
      saveChatUiPrefs({ open: !!open, expanded: open ? aiDrawerExpanded : false, selectedKey: aiSelectedSectionKey || null });
      drawer.classList.toggle("open", open);
      bd.classList.toggle("open", open);
      document.body.classList.toggle("ai-drawer-open", open);
      if (open) {
        if (window.innerWidth > 960 && !state.sidebarCollapsed) {
          state.sidebarCollapsed = true;
          saveState();
          syncSidebarState();
        }
        syncAiTutorUI();
        syncMobileDrawerViewport();
        syncNetworkChatStore();
        requestAnimationFrame(() => {
          restoreChatScrollNow();
          setTimeout(restoreChatScrollNow, 60);
        });
        if (window.innerWidth > 640) {
          setTimeout(() => document.getElementById("aiChatInput")?.focus({ preventScroll: true }), 180);
        }
      } else {
        document.getElementById("aiChatInput")?.blur();
        syncMobileDrawerViewport();
      }
      if (window.innerWidth > 960 && state.view === "mindmaps") {
        setTimeout(() => {
          const fitBtn = document.getElementById("mmFitBtn");
          if (fitBtn) fitBtn.click();
        }, 320);
      }
    }
    window._fin101CloseAiDrawer = () => {
      if (aiChatOpen) setDrawerOpen(false);
    };
    window._fin101OpenAiDrawer = (expanded = false) => {
      if (!aiChatOpen) setDrawerOpen(true);
      if (expanded && window.innerWidth > 640) setDrawerExpanded(true);
    };
    window._fin101SaveChatUiPrefs = saveChatUiPrefs;

    let aiDrawerExpanded = false;
    let aiDrawerWidth = Number(loadChatUiPrefs().width) || 420;
    function applyDrawerWidth(px, persist = false) {
      const clamped = Math.max(320, Math.min(window.innerWidth, Math.round(px)));
      aiDrawerWidth = clamped;
      document.documentElement.style.setProperty("--ai-drawer-w", clamped + "px");
      if (persist) saveChatUiPrefs({ width: clamped });
    }
    if (window.innerWidth > 960 && aiDrawerWidth >= 320 && aiDrawerWidth < window.innerWidth - 60) {
      applyDrawerWidth(aiDrawerWidth, false);
    }

    function setDrawerExpanded(expanded) {
      aiDrawerExpanded = !!expanded && window.innerWidth > 640;
      saveChatUiPrefs({ expanded: aiDrawerExpanded });
      drawer.classList.toggle("expanded", aiDrawerExpanded);
      if (!aiDrawerExpanded && window.innerWidth > 960) {
        const w = Math.max(340, Math.min(window.innerWidth - 260, aiDrawerWidth || 420));
        applyDrawerWidth(w, false);
      }
      const expBtn = document.getElementById("aiExpandDrawerBtn");
      if (expBtn) {
        expBtn.classList.toggle("active", aiDrawerExpanded);
        expBtn.title = aiDrawerExpanded ? "Exit full screen" : "Full screen";
        expBtn.innerHTML = aiDrawerExpanded
          ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
          : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
      }
    }

    document.getElementById("aiExpandDrawerBtn").addEventListener("click", () => setDrawerExpanded(!aiDrawerExpanded));

    // Flexible drag-to-resize left edge (widen, auto full-screen before chapter cramps, shrink, or drag right to close!)
    const resizeHandle = document.getElementById("aiResizeHandle");
    if (resizeHandle) {
      const MIN_CHAPTER_W = 520;
      let resizing = false;
      let lastDragW = aiDrawerWidth;
      resizeHandle.addEventListener("pointerdown", (e) => {
        if (window.innerWidth <= 960) return;
        e.preventDefault();
        resizing = true;
        lastDragW = aiDrawerExpanded ? window.innerWidth : aiDrawerWidth;
        document.body.classList.add("ai-resizing");
        resizeHandle.setPointerCapture(e.pointerId);
      });
      resizeHandle.addEventListener("pointermove", (e) => {
        if (!resizing) return;
        const maxSplitW = Math.max(360, window.innerWidth - MIN_CHAPTER_W);
        const rawW = window.innerWidth - e.clientX;
        lastDragW = rawW;
        if (rawW > maxSplitW) {
          if (!aiDrawerExpanded) setDrawerExpanded(true);
        } else {
          if (aiDrawerExpanded) {
            aiDrawerExpanded = false;
            drawer.classList.remove("expanded");
            saveChatUiPrefs({ expanded: false });
          }
          const clamped = Math.max(240, Math.min(maxSplitW, Math.round(rawW)));
          document.documentElement.style.setProperty("--ai-drawer-w", clamped + "px");
        }
      });
      const finishResize = (e) => {
        if (!resizing) return;
        resizing = false;
        document.body.classList.remove("ai-resizing");
        try { resizeHandle.releasePointerCapture(e.pointerId); } catch {}
        const maxSplitW = Math.max(360, window.innerWidth - MIN_CHAPTER_W);
        if (lastDragW < 220) {
          applyDrawerWidth(420, true);
          if (aiDrawerExpanded) setDrawerExpanded(false);
          setDrawerOpen(false);
        } else if (lastDragW > maxSplitW) {
          setDrawerExpanded(true);
        } else {
          const finalW = Math.max(320, Math.min(maxSplitW, Math.round(lastDragW)));
          setDrawerExpanded(false);
          applyDrawerWidth(finalW, true);
        }
        if (state.view === "mindmaps") {
          setTimeout(() => document.getElementById("mmFitBtn")?.click(), 120);
        }
      };
      resizeHandle.addEventListener("pointerup", finishResize);
      resizeHandle.addEventListener("pointercancel", finishResize);
      resizeHandle.addEventListener("dblclick", () => {
        setDrawerExpanded(false);
        applyDrawerWidth(420, true);
      });
    }

    fab.addEventListener("click", () => setDrawerOpen(!aiChatOpen));
    bd.addEventListener("click", () => setDrawerOpen(false));
    document.getElementById("aiCloseDrawerBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (aiDrawerExpanded) setDrawerExpanded(false);
      setDrawerOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && aiChatOpen) {
        if (aiDrawerExpanded) setDrawerExpanded(false);
        else setDrawerOpen(false);
      }
    });

    function startNewChat() {
      const ctx = getCurrentTutorContext();
      const activeKey = aiSelectedSectionKey || ctx.sectionKey;
      const { entry } = getSectionChatData(activeKey);
      // If current chat is already empty, just close Recents and focus input
      if (!entry.messages.length) {
        aiHistoryOpen = false;
        syncAiTutorUI();
        document.getElementById("aiChatInput")?.focus();
        return;
      }
      const newKey = `${ctx.sectionKey}__${Date.now().toString(36)}`;
      aiSelectedSectionKey = newKey;
      aiHistoryOpen = false;
      _lastRenderedChatSig = "";
      syncAiTutorUI();
      document.getElementById("aiChatInput")?.focus();
    }
    window._fin101StartNewChat = startNewChat;

    document.getElementById("aiNewChatBtn").addEventListener("click", () => startNewChat());

    document.getElementById("aiHistoryBtn").addEventListener("click", () => {
      aiHistoryOpen = !aiHistoryOpen;
      syncAiTutorUI();
    });

    async function deleteChatSection(targetKey) {
      if (!targetKey) return;
      _deletingChatKeys.add(targetKey);
      const now = Date.now();
      const delMap = loadDeletedChatMap();
      delMap[targetKey] = now;
      saveDeletedChatMap(delMap);

      const store = loadAiChatStore();
      if (targetKey.includes("__")) {
        delete store[targetKey];
      } else if (store[targetKey]) {
        store[targetKey].messages = [];
        store[targetKey].clearedAt = now;
        store[targetKey].updatedAt = now;
      }
      saveAiChatStore(store);

      if (aiSelectedSectionKey === targetKey) {
        aiSelectedSectionKey = null;
      }
      delete _chatScrollMap[targetKey];
      _lastRenderedChatSig = "";
      syncAiTutorUI();

      try {
        await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "clear", sectionKey: targetKey }),
        });
      } catch {
        // Keep local deletion tombstone even if offline
      } finally {
        _deletingChatKeys.delete(targetKey);
      }
    }
    window._fin101DeleteChatSection = deleteChatSection;

    document.getElementById("aiClearChatBtn").addEventListener("click", () => {
      const ctx = getCurrentTutorContext();
      const targetKey = aiSelectedSectionKey || ctx.sectionKey;
      const { entry } = getSectionChatData(targetKey);
      if (!entry.messages.length) return;
      aiHistoryOpen = false;
      deleteChatSection(targetKey);
    });

    const inputEl = document.getElementById("aiChatInput");
    inputEl.addEventListener("focus", () => {
      syncMobileDrawerViewport();
      setTimeout(syncMobileDrawerViewport, 120);
      setTimeout(syncMobileDrawerViewport, 320);
    });
    inputEl.addEventListener("blur", () => {
      setTimeout(syncMobileDrawerViewport, 120);
    });
    inputEl.addEventListener("input", () => {
      const hasAr = /[\u0600-\u06FF]/.test(inputEl.value);
      inputEl.dir = hasAr ? "rtl" : "ltr";
      inputEl.style.height = "auto";
      inputEl.style.height = Math.min(window.innerWidth <= 640 ? 102 : 124, Math.max(36, inputEl.scrollHeight)) + "px";
      const sBtn = document.getElementById("aiChatSendBtn");
      if (sBtn) sBtn.disabled = aiChatSending || inputEl.disabled || !inputEl.value.trim();
    });
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendAiChatQuestion(inputEl.value);
      }
    });
    document.getElementById("aiChatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      sendAiChatQuestion(inputEl.value);
    });

    const msgsElInit = document.getElementById("aiDrawerMsgs");
    let _scrollSaveTimer = null;
    if (msgsElInit) {
      msgsElInit.addEventListener("scroll", () => {
        if (!aiChatOpen) return;
        const key = msgsElInit.dataset.activeKey;
        if (key) {
          _chatScrollMap[key] = msgsElInit.scrollTop;
          clearTimeout(_scrollSaveTimer);
          _scrollSaveTimer = setTimeout(saveChatScrollMap, 120);
        }
      }, { passive: true });
    }
    window.addEventListener("pagehide", () => {
      if (msgsElInit && aiChatOpen && msgsElInit.dataset.activeKey) {
        _chatScrollMap[msgsElInit.dataset.activeKey] = msgsElInit.scrollTop;
        saveChatScrollMap();
      }
    });
  }

  function cleanLatexToPlain(raw) {
    let s = String(raw || "");
    s = s.replace(/\\(?:text|mathrm|mathbf|textbf)\{([^{}]*)\}/g, "$1");
    for (let k = 0; k < 2; k++) {
      s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1) ÷ ($2)");
    }
    s = s
      .replace(/\\Delta\b/g, "Δ")
      .replace(/\\times\b/g, "×")
      .replace(/\\div\b/g, "÷")
      .replace(/\\rightarrow\b|\\to\b/g, "→")
      .replace(/\\Rightarrow\b/g, "⇒")
      .replace(/\\leftarrow\b/g, "←")
      .replace(/\\le\b|\\leq\b/g, "≤")
      .replace(/\\ge\b|\\geq\b/g, "≥")
      .replace(/\\neq\b/g, "≠")
      .replace(/\\infty\b/g, "∞")
      .replace(/\\approx\b/g, "≈")
      .replace(/\\cdot\b/g, "·")
      .replace(/_\{([^{}]+)\}/g, " ($1)")
      .replace(/\^\{([^{}]+)\}/g, "^$1")
      .replace(/\\\(|\\\)/g, "")
      .replace(/\\\[|\\\]/g, "");
    return s;
  }

  function formatInlineMd(raw) {
    return escapeHtml(cleanLatexToPlain(raw || ""))
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  function renderChatVisualGraph(graphId) {
    const id = String(graphId || "").toLowerCase();
    const wrap = (title, sub, svg) => `
      <div class="ai-chat-visual-card" dir="ltr">
        <div class="ai-vis-head">
          <span class="ai-vis-title">${title}</span>
          <span class="ai-vis-sub">${sub}</span>
        </div>
        <div class="ai-vis-body">${svg}</div>
      </div>`;

    if (id === "scarcity_chain") {
      return wrap(
        "Economic Problem & 4 Factors of Production",
        "Ch 01 · Scarcity Chain & Factor Incomes",
        `<svg viewBox="0 0 420 195" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="8" y="14" width="88" height="38" rx="10" fill="rgba(59,130,246,0.16)" stroke="#60A5FA" stroke-width="1.3"/>
          <text x="52" y="31" text-anchor="middle" fill="#E2E8F0" font-size="9.5" font-weight="700">Limited</text>
          <text x="52" y="43" text-anchor="middle" fill="#93C5FD" font-size="9">Resources</text>
          <path d="M99 33 H114" stroke="#64748B" stroke-width="1.6" stroke-linecap="round"/><path d="M111 29 L116 33 L111 37" stroke="#64748B" stroke-width="1.5" fill="none"/>
          <rect x="118" y="14" width="82" height="38" rx="10" fill="rgba(244,63,94,0.16)" stroke="#FB7185" stroke-width="1.3"/>
          <text x="159" y="31" text-anchor="middle" fill="#FFE4E6" font-size="10" font-weight="700">Scarcity</text>
          <text x="159" y="43" text-anchor="middle" fill="#FDA4AF" font-size="8.5">الندرة</text>
          <path d="M203 33 H218" stroke="#64748B" stroke-width="1.6" stroke-linecap="round"/><path d="M215 29 L220 33 L215 37" stroke="#64748B" stroke-width="1.5" fill="none"/>
          <rect x="222" y="14" width="76" height="38" rx="10" fill="rgba(245,158,11,0.16)" stroke="#FBBF24" stroke-width="1.3"/>
          <text x="260" y="31" text-anchor="middle" fill="#FEF3C7" font-size="10" font-weight="700">Choice</text>
          <text x="260" y="43" text-anchor="middle" fill="#FDE68A" font-size="8.5">الاختيار</text>
          <path d="M301 33 H316" stroke="#64748B" stroke-width="1.6" stroke-linecap="round"/><path d="M313 29 L318 33 L313 37" stroke="#64748B" stroke-width="1.5" fill="none"/>
          <rect x="320" y="14" width="92" height="38" rx="10" fill="rgba(16,185,129,0.16)" stroke="#34D399" stroke-width="1.3"/>
          <text x="366" y="31" text-anchor="middle" fill="#D1FAE5" font-size="9.2" font-weight="700">Opportunity</text>
          <text x="366" y="43" text-anchor="middle" fill="#6EE7B7" font-size="9">Cost</text>
          <text x="210" y="76" text-anchor="middle" fill="#94A3B8" font-size="9.5" font-weight="600">4 FACTORS OF PRODUCTION → FACTOR INCOMES</text>
          <rect x="10" y="88" width="94" height="92" rx="11" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)"/>
          <text x="57" y="111" text-anchor="middle" fill="#34D399" font-size="11" font-weight="700">Land</text>
          <text x="57" y="126" text-anchor="middle" fill="#94A3B8" font-size="8.5">Natural gifts</text>
          <rect x="28" y="142" width="58" height="22" rx="7" fill="rgba(52,211,153,0.16)"/>
          <text x="57" y="156" text-anchor="middle" fill="#6EE7B7" font-size="9.5" font-weight="700">Rent</text>
          <rect x="112" y="88" width="94" height="92" rx="11" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)"/>
          <text x="159" y="111" text-anchor="middle" fill="#60A5FA" font-size="11" font-weight="700">Labour</text>
          <text x="159" y="126" text-anchor="middle" fill="#94A3B8" font-size="8.5">Human effort</text>
          <rect x="130" y="142" width="58" height="22" rx="7" fill="rgba(96,165,250,0.16)"/>
          <text x="159" y="156" text-anchor="middle" fill="#93C5FD" font-size="9.5" font-weight="700">Wages</text>
          <rect x="214" y="88" width="94" height="92" rx="11" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)"/>
          <text x="261" y="111" text-anchor="middle" fill="#FBBF24" font-size="11" font-weight="700">Capital</text>
          <text x="261" y="126" text-anchor="middle" fill="#94A3B8" font-size="8.5">Tools &amp; machines</text>
          <rect x="232" y="142" width="58" height="22" rx="7" fill="rgba(251,191,36,0.16)"/>
          <text x="261" y="156" text-anchor="middle" fill="#FDE68A" font-size="9.5" font-weight="700">Interest</text>
          <rect x="316" y="88" width="94" height="92" rx="11" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)"/>
          <text x="363" y="111" text-anchor="middle" fill="#C084FC" font-size="10" font-weight="700">Entrepreneur</text>
          <text x="363" y="126" text-anchor="middle" fill="#94A3B8" font-size="8.5">Risk &amp; innovation</text>
          <rect x="334" y="142" width="58" height="22" rx="7" fill="rgba(192,132,252,0.16)"/>
          <text x="363" y="156" text-anchor="middle" fill="#E9D5FF" font-size="9.5" font-weight="700">Profit</text>
        </svg>`
      );
    }

    if (id === "ppc_points") {
      return wrap(
        "Production Possibility Curve (PPC / PPF)",
        "Bowed-out = Increasing Opportunity Cost",
        `<svg viewBox="0 0 380 205" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="48" y1="22" x2="48" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <line x1="48" y1="176" x2="345" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <text x="48" y="14" text-anchor="middle" fill="#94A3B8" font-size="10" font-weight="600">Machines (Y)</text>
          <text x="322" y="193" text-anchor="middle" fill="#94A3B8" font-size="10" font-weight="600">Food (X)</text>
          <path d="M48 40 Q 210 44, 260 176" stroke="#60A5FA" stroke-width="2.8" fill="none"/>
          <circle cx="152" cy="64" r="5" fill="#34D399"/><text x="162" y="61" fill="#6EE7B7" font-size="9.5" font-weight="700">B (On PPC: Efficient)</text>
          <circle cx="215" cy="112" r="5" fill="#34D399"/><text x="225" y="114" fill="#6EE7B7" font-size="9.5" font-weight="700">C (Efficient)</text>
          <circle cx="122" cy="132" r="5" fill="#FBBF24"/><text x="131" y="136" fill="#FDE68A" font-size="9.5" font-weight="700">M (Inside: Inefficient)</text>
          <circle cx="272" cy="62" r="5" fill="#FB7185"/><text x="281" y="59" fill="#FDA4AF" font-size="9.5" font-weight="700">N (Outside:</text>
          <text x="281" y="71" fill="#FDA4AF" font-size="9">Unattainable)</text>
        </svg>`
      );
    }

    if (id === "ppc_growth") {
      return wrap(
        "Economic Growth & PPC Shifts",
        "More Resources / Better Tech → Outward Shift",
        `<svg viewBox="0 0 380 205" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="46" y1="22" x2="46" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <line x1="46" y1="176" x2="345" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <text x="46" y="14" text-anchor="middle" fill="#94A3B8" font-size="10" font-weight="600">Good Y</text>
          <text x="328" y="193" text-anchor="middle" fill="#94A3B8" font-size="10" font-weight="600">Good X</text>
          <path d="M46 68 Q 165 72, 206 176" stroke="#60A5FA" stroke-width="2.4" fill="none"/>
          <text x="180" y="168" fill="#93C5FD" font-size="9.5" font-weight="700">PPC₁</text>
          <path d="M46 34 Q 225 40, 286 176" stroke="#34D399" stroke-width="2.8" stroke-dasharray="5 3" fill="none"/>
          <text x="292" y="166" fill="#6EE7B7" font-size="9.5" font-weight="700">PPC₂ (Growth)</text>
          <path d="M46 105 Q 118 108, 146 176" stroke="#FB7185" stroke-width="2" stroke-dasharray="4 3" fill="none"/>
          <text x="72" y="155" fill="#FDA4AF" font-size="8.8" font-weight="600">Inward (Loss)</text>
          <path d="M168 95 L212 72" stroke="#34D399" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M204 70 L214 71 L209 80" stroke="#34D399" stroke-width="2" fill="none"/>
        </svg>`
      );
    }

    if (id === "demand_shift") {
      return wrap(
        "Demand: Movement Along vs. Shift",
        "Price → Movement Along · Non-Price → Shift Right/Left",
        `<svg viewBox="0 0 380 200" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="46" y1="20" x2="46" y2="172" stroke="#64748B" stroke-width="1.6"/>
          <line x1="46" y1="172" x2="345" y2="172" stroke="#64748B" stroke-width="1.6"/>
          <text x="36" y="28" fill="#94A3B8" font-size="10" font-weight="700">P</text>
          <text x="336" y="188" fill="#94A3B8" font-size="10" font-weight="700">Q</text>
          <line x1="120" y1="36" x2="236" y2="156" stroke="#60A5FA" stroke-width="2.6"/>
          <text x="240" y="160" fill="#93C5FD" font-size="10" font-weight="700">D₁</text>
          <line x1="178" y1="36" x2="294" y2="156" stroke="#34D399" stroke-width="2.6" stroke-dasharray="5 3"/>
          <text x="298" y="160" fill="#6EE7B7" font-size="10" font-weight="700">D₂ (Increase)</text>
          <line x1="68" y1="36" x2="180" y2="156" stroke="#FB7185" stroke-width="2.2" stroke-dasharray="4 3"/>
          <text x="64" y="31" fill="#FDA4AF" font-size="9.5" font-weight="700">D₃ (Decrease)</text>
          <path d="M162 78 H212" stroke="#34D399" stroke-width="2" stroke-linecap="round"/><path d="M206 74 L214 78 L206 82" stroke="#34D399" stroke-width="1.8" fill="none"/>
          <path d="M150 96 H108" stroke="#FB7185" stroke-width="2" stroke-linecap="round"/><path d="M114 92 L106 96 L114 100" stroke="#FB7185" stroke-width="1.8" fill="none"/>
        </svg>`
      );
    }

    if (id === "supply_shift") {
      return wrap(
        "Supply: Movement Along vs. Shift",
        "Lower Input Cost / Better Tech → Shift Right (S₂)",
        `<svg viewBox="0 0 380 200" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="46" y1="20" x2="46" y2="172" stroke="#64748B" stroke-width="1.6"/>
          <line x1="46" y1="172" x2="345" y2="172" stroke="#64748B" stroke-width="1.6"/>
          <text x="36" y="28" fill="#94A3B8" font-size="10" font-weight="700">P</text>
          <text x="336" y="188" fill="#94A3B8" font-size="10" font-weight="700">Q</text>
          <line x1="116" y1="156" x2="240" y2="36" stroke="#60A5FA" stroke-width="2.6"/>
          <text x="244" y="38" fill="#93C5FD" font-size="10" font-weight="700">S₁</text>
          <line x1="174" y1="156" x2="298" y2="36" stroke="#34D399" stroke-width="2.6" stroke-dasharray="5 3"/>
          <text x="302" y="38" fill="#6EE7B7" font-size="10" font-weight="700">S₂ (Increase)</text>
          <line x1="66" y1="156" x2="188" y2="36" stroke="#FB7185" stroke-width="2.2" stroke-dasharray="4 3"/>
          <text x="164" y="29" fill="#FDA4AF" font-size="9.5" font-weight="700">S₃ (Decrease)</text>
          <path d="M180 96 H228" stroke="#34D399" stroke-width="2" stroke-linecap="round"/><path d="M222 92 L230 96 L222 100" stroke="#34D399" stroke-width="1.8" fill="none"/>
          <path d="M168 78 H126" stroke="#FB7185" stroke-width="2" stroke-linecap="round"/><path d="M132 74 L124 78 L132 82" stroke="#FB7185" stroke-width="1.8" fill="none"/>
        </svg>`
      );
    }

    if (id === "equilibrium") {
      return wrap(
        "Market Equilibrium, Surplus & Shortage",
        "Qd = Qs at E(P*, Q*)",
        `<svg viewBox="0 0 380 205" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="48" y1="20" x2="48" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <line x1="48" y1="176" x2="345" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <text x="38" y="28" fill="#94A3B8" font-size="10" font-weight="700">P</text>
          <text x="336" y="191" fill="#94A3B8" font-size="10" font-weight="700">Q</text>
          <line x1="88" y1="34" x2="292" y2="164" stroke="#60A5FA" stroke-width="2.6"/>
          <text x="298" y="166" fill="#93C5FD" font-size="10" font-weight="700">D</text>
          <line x1="88" y1="164" x2="292" y2="34" stroke="#34D399" stroke-width="2.6"/>
          <text x="298" y="38" fill="#6EE7B7" font-size="10" font-weight="700">S</text>
          <line x1="48" y1="99" x2="190" y2="99" stroke="#FBBF24" stroke-width="1.4" stroke-dasharray="4 3"/>
          <line x1="190" y1="99" x2="190" y2="176" stroke="#FBBF24" stroke-width="1.4" stroke-dasharray="4 3"/>
          <circle cx="190" cy="99" r="5.5" fill="#FBBF24"/>
          <text x="30" y="103" fill="#FDE68A" font-size="10" font-weight="700">P*</text>
          <text x="190" y="191" text-anchor="middle" fill="#FDE68A" font-size="10" font-weight="700">Q*</text>
          <text x="204" y="102" fill="#FDE68A" font-size="9.5" font-weight="700">E (Qd = Qs)</text>
          <line x1="126" y1="58" x2="254" y2="58" stroke="#FB7185" stroke-width="1.8"/>
          <text x="190" y="51" text-anchor="middle" fill="#FDA4AF" font-size="9.2" font-weight="700">SURPLUS (Qs &gt; Qd) → P ↓</text>
          <line x1="126" y1="140" x2="254" y2="140" stroke="#C084FC" stroke-width="1.8"/>
          <text x="190" y="155" text-anchor="middle" fill="#E9D5FF" font-size="9.2" font-weight="700">SHORTAGE (Qd &gt; Qs) → P ↑</text>
        </svg>`
      );
    }

    if (id === "price_controls") {
      return wrap(
        "Binding Price Ceiling vs. Price Floor",
        "Ceiling below P* → Shortage · Floor above P* → Surplus",
        `<svg viewBox="0 0 380 205" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="48" y1="20" x2="48" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <line x1="48" y1="176" x2="345" y2="176" stroke="#64748B" stroke-width="1.6"/>
          <line x1="88" y1="34" x2="292" y2="164" stroke="#60A5FA" stroke-width="2.3"/>
          <line x1="88" y1="164" x2="292" y2="34" stroke="#34D399" stroke-width="2.3"/>
          <circle cx="190" cy="99" r="4.5" fill="#94A3B8"/><text x="200" y="102" fill="#CBD5E1" font-size="9">E (P*)</text>
          <line x1="48" y1="60" x2="310" y2="60" stroke="#FBBF24" stroke-width="2.2" stroke-dasharray="6 3"/>
          <text x="255" y="53" fill="#FDE68A" font-size="9.5" font-weight="700">Price Floor → SURPLUS</text>
          <line x1="48" y1="138" x2="310" y2="138" stroke="#FB7185" stroke-width="2.2" stroke-dasharray="6 3"/>
          <text x="250" y="152" fill="#FDA4AF" font-size="9.5" font-weight="700">Price Ceiling → SHORTAGE</text>
        </svg>`
      );
    }

    if (id === "elasticity") {
      return wrap(
        "Elastic vs. Inelastic Demand & Total Revenue",
        "Flat = Elastic (|PED| > 1) · Steep = Inelastic (|PED| < 1)",
        `<svg viewBox="0 0 380 195" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="34" y1="20" x2="34" y2="155" stroke="#64748B" stroke-width="1.5"/>
          <line x1="34" y1="155" x2="176" y2="155" stroke="#64748B" stroke-width="1.5"/>
          <line x1="48" y1="62" x2="164" y2="108" stroke="#34D399" stroke-width="2.8"/>
          <text x="105" y="38" text-anchor="middle" fill="#6EE7B7" font-size="10" font-weight="700">Elastic (|PED| &gt; 1)</text>
          <text x="105" y="176" text-anchor="middle" fill="#94A3B8" font-size="9">Flat · P ↑ ⇒ TR ↓</text>
          <line x1="212" y1="20" x2="212" y2="155" stroke="#64748B" stroke-width="1.5"/>
          <line x1="212" y1="155" x2="356" y2="155" stroke="#64748B" stroke-width="1.5"/>
          <line x1="256" y1="36" x2="292" y2="144" stroke="#FB7185" stroke-width="2.8"/>
          <text x="284" y="38" text-anchor="middle" fill="#FDA4AF" font-size="10" font-weight="700">Inelastic (|PED| &lt; 1)</text>
          <text x="284" y="176" text-anchor="middle" fill="#94A3B8" font-size="9">Steep · P ↑ ⇒ TR ↑</text>
        </svg>`
      );
    }

    if (id === "production_stages") {
      return wrap(
        "Short-Run Production: TP, AP & MP (3 Stages)",
        "Stage II (Rational Zone): MP cuts AP at AP max → MP = 0",
        `<svg viewBox="0 0 380 205" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="44" y1="18" x2="44" y2="172" stroke="#64748B" stroke-width="1.5"/>
          <line x1="44" y1="150" x2="352" y2="150" stroke="#64748B" stroke-width="1.5"/>
          <rect x="165" y="22" width="102" height="128" fill="rgba(52,211,153,0.08)"/>
          <line x1="165" y1="22" x2="165" y2="172" stroke="#475569" stroke-dasharray="4 3"/>
          <line x1="267" y1="22" x2="267" y2="172" stroke="#475569" stroke-dasharray="4 3"/>
          <text x="104" y="36" text-anchor="middle" fill="#94A3B8" font-size="9.5" font-weight="700">Stage I</text>
          <text x="216" y="36" text-anchor="middle" fill="#6EE7B7" font-size="9.5" font-weight="700">Stage II (Best)</text>
          <text x="312" y="36" text-anchor="middle" fill="#FDA4AF" font-size="9.5" font-weight="700">Stage III</text>
          <path d="M44 150 C 120 120, 175 44, 267 44 C 304 44, 330 62, 348 80" stroke="#60A5FA" stroke-width="2.5" fill="none"/>
          <text x="267" y="36" dy="19" text-anchor="middle" fill="#93C5FD" font-size="9" font-weight="700">TP max</text>
          <path d="M44 150 Q 115 74, 165 96 T 267 150 L 325 178" stroke="#FB7185" stroke-width="2.3" fill="none"/>
          <text x="112" y="88" fill="#FDA4AF" font-size="9.5" font-weight="700">MP</text>
          <path d="M44 150 Q 130 96, 165 96 Q 235 98, 336 132" stroke="#FBBF24" stroke-width="2.2" fill="none"/>
          <text x="225" y="102" fill="#FDE68A" font-size="9.5" font-weight="700">AP</text>
          <circle cx="165" cy="96" r="4" fill="#34D399"/>
          <circle cx="267" cy="150" r="4" fill="#FB7185"/>
        </svg>`
      );
    }

    if (id === "cost_curves") {
      return wrap(
        "Short-Run Cost Curves: MC, ATC & AVC",
        "MC cuts BOTH AVC and ATC at their minimum points",
        `<svg viewBox="0 0 380 200" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="46" y1="20" x2="46" y2="172" stroke="#64748B" stroke-width="1.6"/>
          <line x1="46" y1="172" x2="345" y2="172" stroke="#64748B" stroke-width="1.6"/>
          <text x="34" y="28" fill="#94A3B8" font-size="10" font-weight="700">$</text>
          <text x="336" y="188" fill="#94A3B8" font-size="10" font-weight="700">Q</text>
          <path d="M74 44 Q 186 128, 316 58" stroke="#60A5FA" stroke-width="2.5" fill="none"/>
          <text x="320" y="60" fill="#93C5FD" font-size="10" font-weight="700">ATC</text>
          <path d="M76 92 Q 165 152, 316 94" stroke="#FBBF24" stroke-width="2.4" fill="none"/>
          <text x="320" y="96" fill="#FDE68A" font-size="10" font-weight="700">AVC</text>
          <path d="M78 134 Q 130 162, 168 122 T 274 28" stroke="#FB7185" stroke-width="2.8" fill="none"/>
          <text x="278" y="32" fill="#FDA4AF" font-size="10" font-weight="700">MC</text>
          <circle cx="176" cy="121" r="4.5" fill="#34D399"/>
          <circle cx="204" cy="91" r="4.5" fill="#34D399"/>
        </svg>`
      );
    }

    return "";
  }

  function formatChatMessageHtml(text) {
    const normalized = String(text || "")
      .replace(/\r\n/g, "\n")
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `\n[[MATH:${cleanLatexToPlain(inner).replace(/\s+/g, " ").trim()}]]\n`);
    const lines = normalized.split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i].trim();
      if (!line || /^[-_*]{3,}$/.test(line) || line === "\\[" || line === "\\]") {
        i++;
        continue;
      }

      // Clean math formula box
      const mMatch = line.match(/^\[\[MATH:([\s\S]+)\]\]$/);
      if (mMatch) {
        out.push(`<div class="ai-math-box">${escapeHtml(mMatch[1])}</div>`);
        i++;
        continue;
      }

      // Inline Study-Mode visual diagram tag: [[GRAPH:ppc_points]]
      const gMatch = line.match(/^\[\[GRAPH:([a-z0-9_]+)\]\]$/i);
      if (gMatch) {
        const card = renderChatVisualGraph(gMatch[1]);
        if (card) out.push(card);
        i++;
        continue;
      }

      // Parse Markdown pipe table cleanly if an LLM ever outputs one
      if (line.startsWith("|") && line.includes("|")) {
        const tblLines = [];
        while (i < lines.length && lines[i].trim().includes("|")) {
          tblLines.push(lines[i].trim());
          i++;
        }
        const rows = tblLines
          .filter((l) => !/^\|?[\s:|-]+\|?$/.test(l))
          .map((l) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
        if (rows.length) {
          const head = rows[0];
          const body = rows.slice(1);
          out.push(
            `<div class="ai-tbl-wrap"><table class="ai-tbl"><thead><tr>${head.map((c) => `<th>${formatInlineMd(c)}</th>`).join("")}</tr></thead>` +
            (body.length ? `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${formatInlineMd(c)}</td>`).join("")}</tr>`).join("")}</tbody>` : "") +
            `</table></div>`
          );
        }
        continue;
      }

      // Headings (### Title)
      const hMatch = line.match(/^#{1,4}\s+(.+)$/);
      if (hMatch) {
        out.push(`<div class="ai-chat-h" dir="auto">${formatInlineMd(hMatch[1])}</div>`);
        i++;
        continue;
      }

      // Bullet list (- item or * item or • item)
      if (/^[-*•]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
          i++;
        }
        out.push(`<ul class="ai-chat-ul" dir="auto">${items.map((it) => `<li dir="auto">${formatInlineMd(it)}</li>`).join("")}</ul>`);
        continue;
      }

      // Numbered list (1. item)
      if (/^\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
          i++;
        }
        out.push(`<ol class="ai-chat-ol" dir="auto">${items.map((it) => `<li dir="auto">${formatInlineMd(it)}</li>`).join("")}</ol>`);
        continue;
      }

      // Normal paragraph
      out.push(`<p class="ai-chat-p" dir="auto">${formatInlineMd(line)}</p>`);
      i++;
    }

    return out.join("") || escapeHtml(cleanLatexToPlain(text || ""));
  }

  const _chatScrollMap = (() => {
    try {
      const raw = JSON.parse(localStorage.getItem("fin101_chat_scroll_v1") || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  })();
  function saveChatScrollMap() {
    try {
      localStorage.setItem("fin101_chat_scroll_v1", JSON.stringify(_chatScrollMap));
    } catch {}
  }
  let _lastRenderedChatSig = "";
  let aiIsAdmin = false;
  let aiHasUnlimited = false;
  let aiAdminModels = [];
  let aiSelectedModel = localStorage.getItem("fin101_admin_model") || "auto";
  let aiEditingMsgIdx = null;

  function syncAiTutorUI(forceScrollBottom = false) {
    ensureAiTutorDom();
    const pageCtx = getCurrentTutorContext();
    const activeKey = aiSelectedSectionKey || pageCtx.sectionKey;
    const { store, entry, remaining } = getSectionChatData(activeKey);
    const activeTitle = (aiSelectedSectionKey && entry.title) ? entry.title : pageCtx.pageTitle;
    const isUnlim = aiIsAdmin || aiHasUnlimited;

    const badge = document.getElementById("aiFabBadge");
    if (badge) {
      if (isUnlim) {
        badge.textContent = "∞";
        badge.className = "ai-tutor-fab-badge vip";
      } else {
        const curPageRem = getSectionChatData(pageCtx.sectionKey).remaining;
        badge.textContent = `${curPageRem}`;
        badge.className = "ai-tutor-fab-badge" + (curPageRem === 0 ? " empty" : curPageRem <= 3 ? " low" : "");
      }
    }
    const ctxPill = document.getElementById("aiCtxPill");
    if (ctxPill) ctxPill.textContent = activeTitle;
    const qPill = document.getElementById("aiQuotaPill");
    if (qPill) {
      if (isUnlim) {
        qPill.textContent = "∞ VIP";
        qPill.className = "ai-quota-pill vip";
      } else {
        qPill.textContent = `${remaining}/${AI_CHAT_LIMIT}`;
        qPill.className = "ai-quota-pill" + (remaining === 0 ? " empty" : remaining <= 3 ? " low" : "");
      }
    }

    // Admin-only iPhone iOS glass model popover inside composer
    const modelBtn = document.getElementById("aiModelPickerBtn");
    const modelLbl = document.getElementById("aiModelPillLbl");
    const modelPop = document.getElementById("aiModelPopover");
    if (modelBtn && modelPop) {
      const showPicker = !!(aiIsAdmin && aiAdminModels.length);
      modelBtn.classList.toggle("hidden", !showPicker);
      if (showPicker) {
        if (!aiAdminModels.some((m) => m.id === aiSelectedModel)) {
          aiSelectedModel = "auto";
          localStorage.setItem("fin101_admin_model", "auto");
        }
        const curModel = aiAdminModels.find((m) => m.id === aiSelectedModel) || aiAdminModels[0];
        if (modelLbl) modelLbl.textContent = curModel ? curModel.label : "Auto";

        if (!modelBtn.dataset.bound) {
          modelBtn.dataset.bound = "1";
          modelBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const isOpen = !modelPop.classList.contains("hidden");
            modelPop.classList.toggle("hidden", isOpen);
            modelBtn.classList.toggle("open", !isOpen);
            modelBtn.setAttribute("aria-expanded", String(!isOpen));
          });
          document.addEventListener("click", (e) => {
            if (!modelPop.classList.contains("hidden") && !modelPop.contains(e.target) && !modelBtn.contains(e.target)) {
              modelPop.classList.add("hidden");
              modelBtn.classList.remove("open");
              modelBtn.setAttribute("aria-expanded", "false");
            }
          });
        }

        modelPop.innerHTML = aiAdminModels.map((m) => {
          const active = m.id === aiSelectedModel;
          return `
            <button class="ai-model-opt ${active ? "active" : ""}" type="button" role="menuitemradio" aria-checked="${active}" data-mid="${escapeHtml(m.id)}">
              <span>${escapeHtml(m.label)}</span>
              ${active ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>` : ""}
            </button>`;
        }).join("");
        modelPop.querySelectorAll("[data-mid]").forEach((opt) => {
          opt.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            aiSelectedModel = opt.dataset.mid || "auto";
            localStorage.setItem("fin101_admin_model", aiSelectedModel);
            modelPop.classList.add("hidden");
            modelBtn.classList.remove("open");
            modelBtn.setAttribute("aria-expanded", "false");
            syncAiTutorUI();
          });
        });
      } else {
        modelPop.classList.add("hidden");
      }
    }

    const histBtn = document.getElementById("aiHistoryBtn");
    if (histBtn) histBtn.classList.toggle("active", aiHistoryOpen);

    // Render Past Chats History Panel
    const histPanel = document.getElementById("aiHistoryPanel");
    if (histPanel) {
      histPanel.classList.toggle("hidden", !aiHistoryOpen);
      if (aiHistoryOpen) {
        const chats = Object.entries(store)
          .filter(([, v]) => v && Array.isArray(v.messages) && v.messages.length > 0)
          .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));

        histPanel.innerHTML = `
          <div class="ai-hist-head">
            <span>Recents</span>
            <div style="display:flex;gap:6px;align-items:center;">
              <button class="ai-hist-cur-btn" id="aiHistNewChatBtn" type="button">+ New Chat</button>
              ${aiSelectedSectionKey && aiSelectedSectionKey !== pageCtx.sectionKey ? `<button class="ai-hist-cur-btn" id="aiBackToPageChatBtn" type="button">Current Page</button>` : ""}
            </div>
          </div>
          ${!chats.length
            ? `<div class="ai-hist-empty">No chats</div>`
            : `<div class="ai-hist-list">${chats.map(([k, v]) => {
                const lastUser = [...v.messages].reverse().find((m) => m.role === "user") || v.messages[v.messages.length - 1];
                const preview = (lastUser?.content || "").replace(/\s+/g, " ").slice(0, 58);
                const title = v.title || k.toUpperCase();
                const isAct = k === activeKey;
                return `
                  <div class="ai-hist-row">
                    <button class="ai-hist-item ${isAct ? "active" : ""}" data-hkey="${escapeHtml(k)}" type="button">
                      <div class="ai-hist-top">
                        <strong>${escapeHtml(title)}</strong>
                        <span>${v.messages.length}</span>
                      </div>
                      <div class="ai-hist-prev">${escapeHtml(preview)}</div>
                    </button>
                    <button class="ai-hist-del-btn" data-hdel="${escapeHtml(k)}" type="button" title="Delete chat" aria-label="Delete chat">
                      <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                    </button>
                  </div>`;
              }).join("")}</div>`}`;

        const newChatBtn = document.getElementById("aiHistNewChatBtn");
        if (newChatBtn) {
          newChatBtn.addEventListener("click", () => {
            if (window._fin101StartNewChat) window._fin101StartNewChat();
          });
        }
        const curBtn = document.getElementById("aiBackToPageChatBtn");
        if (curBtn) {
          curBtn.addEventListener("click", () => {
            aiSelectedSectionKey = null;
            aiHistoryOpen = false;
            syncAiTutorUI();
          });
        }
        histPanel.querySelectorAll("[data-hkey]").forEach((btn) => {
          btn.addEventListener("click", () => {
            aiSelectedSectionKey = btn.dataset.hkey === pageCtx.sectionKey ? null : btn.dataset.hkey;
            aiHistoryOpen = false;
            syncAiTutorUI();
          });
        });
        histPanel.querySelectorAll("[data-hdel]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const k = btn.dataset.hdel;
            if (window._fin101DeleteChatSection) window._fin101DeleteChatSection(k);
          });
        });
      }
    }

    const inputEl = document.getElementById("aiChatInput");
    const sendBtn = document.getElementById("aiChatSendBtn");
    const noteEl = document.getElementById("aiNoteTxt");
    const isBlockedByQuota = !isUnlim && remaining <= 0;
    const disabled = isBlockedByQuota || aiChatSending;
    if (inputEl) {
      inputEl.disabled = isBlockedByQuota;
      inputEl.placeholder = isBlockedByQuota
        ? "Chapter limit reached (10/10)"
        : "Ask ChatGPT";
    }
    if (sendBtn) sendBtn.disabled = disabled || !(inputEl && inputEl.value.trim());
    if (noteEl) {
      if (aiIsAdmin) {
        const picked = aiAdminModels.find((m) => m.id === aiSelectedModel);
        noteEl.textContent = `Admin VIP · Unlimited · ${picked ? picked.label : "All Models Unlocked"}`;
      } else if (aiHasUnlimited) {
        noteEl.textContent = "ChatGPT · Unlimited VIP Access";
      } else {
        noteEl.textContent = remaining <= 0
          ? "Chapter limit reached (10/10) · switch chapter"
          : `ChatGPT · ${remaining} of ${AI_CHAT_LIMIT} left on this chapter`;
      }
    }

    const msgsEl = document.getElementById("aiDrawerMsgs");
    if (!msgsEl) return;

    const lastMsg = entry.messages[entry.messages.length - 1];
    const chatSig = `${activeKey}|${activeTitle}|${entry.messages.length}|${lastMsg ? `${lastMsg.role}:${String(lastMsg.content || "").length}` : ""}|${aiChatSending ? 1 : 0}|${aiIsAdmin ? 1 : 0}|${aiHasUnlimited ? 1 : 0}`;
    if (chatSig === _lastRenderedChatSig && !forceScrollBottom) {
      return;
    }

    const prevKey = msgsEl.dataset.activeKey;
    if (prevKey) _chatScrollMap[prevKey] = msgsEl.scrollTop;
    const wasNearBottom = (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 80;
    const savedScroll = _chatScrollMap[activeKey];
    msgsEl.dataset.activeKey = activeKey;
    _lastRenderedChatSig = chatSig;

    if (!entry.messages.length) {
      delete _chatScrollMap[activeKey];
      msgsEl.innerHTML = `
        <div class="ai-welcome">
          <div class="ai-welcome-logo">${CHATGPT_SVG}</div>
          <div class="ai-welcome-title">What’s on your mind today?</div>
          <div class="ai-welcome-sub">${escapeHtml(activeTitle)}</div>
          <div class="ai-welcome-cards">
            <button class="ai-prompt-card" type="button" data-ask="Explain this page simply in clear bullet points.">
              <svg class="ai-pc-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>
              <span>Explain this page simply</span>
            </button>
            <button class="ai-prompt-card" type="button" data-ask="اشرحلي الجزء ده ببساطة بالمصري مع مثال سريع">
              <svg class="ai-pc-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              <span>اشرحلي الجزء ده ببساطة بالمصري</span>
            </button>
            <button class="ai-prompt-card" type="button" data-ask="What are the top exam traps in this section?">
              <svg class="ai-pc-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <span>Top exam traps in this chapter</span>
            </button>
          </div>
        </div>`;
      msgsEl.querySelectorAll("[data-ask]").forEach((btn) => {
        btn.addEventListener("click", () => sendAiChatQuestion(btn.dataset.ask));
      });
    } else {
      msgsEl.innerHTML = entry.messages.map((m, idx) => {
        const isAr = /[\u0600-\u06FF]/.test(m.content || "");
        if (m.role === "user") {
          return `
            <div class="ai-user-turn">
              <div class="ai-msg user ${isAr ? "rtl" : ""}" dir="${isAr ? "rtl" : "ltr"}">${escapeHtml(m.content || "")}</div>
              <div class="ai-msg-actions user-actions">
                ${aiIsAdmin ? `
                <button class="ai-copy-btn" type="button" data-edit-idx="${idx}" title="Edit & re-ask (Admin only)">
                  <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  <span>Edit</span>
                </button>` : ""}
                ${isUnlim ? `
                <button class="ai-copy-btn" type="button" data-del-turn-idx="${idx}" title="Delete this question & reply">
                  <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                  <span>Delete</span>
                </button>` : ""}
                <button class="ai-copy-btn" type="button" data-copy-idx="${idx}" title="Copy message">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  <span>Copy</span>
                </button>
              </div>
            </div>`;
        }
        const bodyHtml = formatChatMessageHtml(m.content);
        return `
          <div class="ai-gpt-turn ${isAr ? "rtl" : ""}" dir="${isAr ? "rtl" : "ltr"}">
            <div class="ai-gpt-turn-head"><span class="ai-gpt-mini">${CHATGPT_SVG}</span><span>ChatGPT</span></div>
            <div class="ai-msg assistant ${isAr ? "rtl" : ""}" dir="${isAr ? "rtl" : "ltr"}">${bodyHtml}</div>
            <div class="ai-msg-actions ${isAr ? "rtl" : ""}">
              <button class="ai-copy-btn" type="button" data-copy-idx="${idx}" title="Copy message">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                <span>Copy</span>
              </button>
            </div>
          </div>`;
      }).join("");
      msgsEl.querySelectorAll("[data-del-turn-idx]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!(aiIsAdmin || aiHasUnlimited) || aiChatSending) return;
          const idx = Number(btn.dataset.delTurnIdx);
          const fresh = getSectionChatData(activeKey);
          if (!Number.isInteger(idx) || idx < 0 || idx >= fresh.entry.messages.length) return;
          _deletingChatKeys.add(activeKey);
          const removeCount =
            fresh.entry.messages[idx]?.role === "user" && fresh.entry.messages[idx + 1]?.role === "assistant"
              ? 2
              : 1;
          fresh.entry.messages.splice(idx, removeCount);
          const now = Date.now();
          fresh.entry.updatedAt = now;
          fresh.entry.clearedAt = now;
          fresh.store[activeKey] = fresh.entry;
          saveAiChatStore(fresh.store);
          _lastRenderedChatSig = "";
          syncAiTutorUI();
          try {
            await fetch("/api/chat", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "delete_turn", sectionKey: activeKey, index: idx }),
            });
          } catch {}
          finally {
            _deletingChatKeys.delete(activeKey);
          }
        });
      });
      msgsEl.querySelectorAll("[data-edit-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!aiIsAdmin || aiChatSending) return;
          const idx = Number(btn.dataset.editIdx);
          const msg = entry.messages[idx];
          if (!msg || !msg.content) return;
          aiEditingMsgIdx = idx;
          const inp = document.getElementById("aiChatInput");
          if (inp) {
            inp.value = msg.content;
            inp.dir = /[\u0600-\u06FF]/.test(msg.content) ? "rtl" : "ltr";
            inp.style.height = "auto";
            inp.style.height = Math.min(window.innerWidth <= 640 ? 102 : 124, Math.max(36, inp.scrollHeight)) + "px";
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
            const sBtn = document.getElementById("aiChatSendBtn");
            if (sBtn) sBtn.disabled = false;
          }
          const note = document.getElementById("aiNoteTxt");
          if (note) note.textContent = "Editing your question · Press Send to re-ask";
        });
      });
      msgsEl.querySelectorAll("[data-copy-idx]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const msg = entry.messages[Number(btn.dataset.copyIdx)];
          if (!msg || !msg.content) return;
          try {
            await navigator.clipboard.writeText(msg.content);
          } catch {
            const ta = document.createElement("textarea");
            ta.value = msg.content;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
          }
          const lbl = btn.querySelector("span");
          btn.classList.add("copied");
          if (lbl) lbl.textContent = "✓ Copied";
          setTimeout(() => {
            btn.classList.remove("copied");
            if (lbl) lbl.textContent = "Copy";
          }, 1500);
        });
      });
      if (aiChatSending) {
        msgsEl.innerHTML += `
          <div class="ai-gpt-turn">
            <div class="ai-gpt-turn-head"><span class="ai-gpt-mini">${CHATGPT_SVG}</span><span>ChatGPT</span></div>
            <div class="ai-msg assistant ai-typing"><span></span><span></span><span></span></div>
          </div>`;
      }
      if (forceScrollBottom || (savedScroll === undefined && wasNearBottom)) {
        msgsEl.scrollTop = msgsEl.scrollHeight;
        _chatScrollMap[activeKey] = msgsEl.scrollTop;
      } else if (typeof savedScroll === "number") {
        msgsEl.scrollTop = savedScroll;
      }
    }
  }

  async function sendAiChatQuestion(rawText) {
    const q = String(rawText || "").trim();
    if (!q || aiChatSending) return;
    const pageCtx = getCurrentTutorContext();
    const targetKey = aiSelectedSectionKey || pageCtx.sectionKey;
    const { store, entry, remaining } = getSectionChatData(targetKey);
    if (!aiIsAdmin && !aiHasUnlimited && remaining <= 0) {
      syncAiTutorUI();
      return;
    }

    const inputEl = document.getElementById("aiChatInput");
    if (inputEl) {
      inputEl.value = "";
      inputEl.dir = "auto";
      inputEl.style.height = "auto";
    }

    const targetTitle = (aiSelectedSectionKey && entry.title) ? entry.title : pageCtx.pageTitle;
    if (aiIsAdmin && typeof aiEditingMsgIdx === "number" && aiEditingMsgIdx >= 0 && aiEditingMsgIdx < entry.messages.length) {
      entry.messages = entry.messages.slice(0, aiEditingMsgIdx);
    }
    aiEditingMsgIdx = null;
    const historyPayload = entry.messages.slice(-4).map((m) => ({ role: m.role, content: m.content }));
    const delMap = loadDeletedChatMap();
    if (delMap[targetKey]) {
      delete delMap[targetKey];
      saveDeletedChatMap(delMap);
    }
    entry.title = targetTitle;
    entry.updatedAt = Date.now();
    entry.messages.push({ role: "user", content: q });
    store[targetKey] = entry;
    saveAiChatStore(store);

    aiHistoryOpen = false;
    aiChatSending = true;
    syncAiTutorUI(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionKey: targetKey,
          pageTitle: targetTitle,
          pageContext: baseSectionKey(targetKey) === pageCtx.sectionKey ? pageCtx.pageContext : targetTitle,
          question: q,
          history: historyPayload,
          ...(aiIsAdmin ? { modelId: aiSelectedModel } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      const fresh = getSectionChatData(targetKey);
      fresh.entry.title = targetTitle;
      fresh.entry.updatedAt = Date.now();
      if (!res.ok) {
        if (typeof data.remaining === "number") {
          fresh.entry.used = Math.max(fresh.entry.used || 0, AI_CHAT_LIMIT - data.remaining);
        }
        fresh.entry.messages.push({
          role: "assistant",
          content: `⚠️ ${data.error || "Could not answer right now. Please try again."}`,
        });
        fresh.store[targetKey] = fresh.entry;
        saveAiChatStore(fresh.store);
      } else {
        const fullReply = data.reply || "Here's an explanation of this topic.";
        fresh.entry.used = typeof data.remaining === "number"
          ? Math.max(0, AI_CHAT_LIMIT - data.remaining)
          : (fresh.entry.used || 0) + 1;
        fresh.entry.messages.push({
          role: "assistant",
          content: fullReply,
          provider: "ChatGPT",
        });
        fresh.store[targetKey] = fresh.entry;
        saveAiChatStore(fresh.store);

        // Smooth ChatGPT word-by-word streaming animation
        const msgsEl = document.getElementById("aiDrawerMsgs");
        const isCurrentChat = msgsEl && msgsEl.dataset.activeKey === targetKey;
        if (isCurrentChat) {
          const typingTurn = msgsEl.querySelector(".ai-typing")?.closest(".ai-gpt-turn");
          const isAr = /[\u0600-\u06FF]/.test(fullReply);
          const streamTurn = typingTurn || document.createElement("div");
          streamTurn.className = `ai-gpt-turn ${isAr ? "rtl" : ""}`;
          streamTurn.dir = isAr ? "rtl" : "ltr";
          streamTurn.innerHTML = `
            <div class="ai-gpt-turn-head"><span class="ai-gpt-mini">${CHATGPT_SVG}</span><span>ChatGPT</span></div>
            <div class="ai-msg assistant ${isAr ? "rtl" : ""}" dir="${isAr ? "rtl" : "ltr"}"></div>`;
          if (!typingTurn) msgsEl.appendChild(streamTurn);
          const msgBody = streamTurn.querySelector(".ai-msg.assistant");
          const tokens = fullReply.match(/\S+\s*/g) || [fullReply];
          const stepSize = tokens.length > 140 ? 3 : tokens.length > 70 ? 2 : 1;
          let idx = 0;
          let built = "";
          await new Promise((resolve) => {
            function tick() {
              if (!document.body.contains(msgBody)) { resolve(); return; }
              const nearBottom = (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 90;
              for (let s = 0; s < stepSize && idx < tokens.length; s++, idx++) {
                built += tokens[idx];
              }
              const done = idx >= tokens.length;
              const safeBuilt = done ? built : built.replace(/\[\[GRAPH:[^\]]*$/i, "");
              msgBody.innerHTML = formatChatMessageHtml(safeBuilt) + (done ? "" : `<span class="ai-stream-cursor" aria-hidden="true"></span>`);
              if (nearBottom) {
                msgsEl.scrollTop = msgsEl.scrollHeight;
                _chatScrollMap[targetKey] = msgsEl.scrollTop;
              }
              if (done) {
                resolve();
              } else {
                setTimeout(tick, 24);
              }
            }
            tick();
          });
        }
      }
    } catch {
      const fresh = getSectionChatData(targetKey);
      fresh.entry.messages.push({
        role: "assistant",
        content: "⚠️ Connection error — please check your internet and try again.",
      });
      fresh.store[targetKey] = fresh.entry;
      saveAiChatStore(fresh.store);
    } finally {
      aiChatSending = false;
      _lastRenderedChatSig = "";
      syncAiTutorUI(false);
    }
  }

  let _netChatSyncing = false;
  async function syncNetworkChatStore() {
    if (_netChatSyncing || aiChatSending || _deletingChatKeys.size > 0) return;
    _netChatSyncing = true;
    try {
      const res = await fetch("/api/chat", { method: "GET", cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data || !data.sections || typeof data.sections !== "object") return;
      if (_deletingChatKeys.size > 0) return;

      const prevAdmin = aiIsAdmin;
      aiHasUnlimited = !!data.unlimited;
      aiIsAdmin = !!data.isAdmin;
      if (aiIsAdmin && Array.isArray(data.models) && data.models.length) {
        aiAdminModels = data.models;
      } else if (!aiIsAdmin) {
        aiAdminModels = [];
      }
      if (prevAdmin !== aiIsAdmin && state.view === "chapters") {
        renderChapters();
      }

      const localStore = loadAiChatStore();
      const localDelMap = loadDeletedChatMap();
      const remoteDelMap = (data.deletedKeys && typeof data.deletedKeys === "object") ? data.deletedKeys : {};
      const remoteQuotaResetAt = Number(data.quotaResetAt) || 0;
      const localQuotaResetAt = Number(localStorage.getItem("fin101_quota_reset_at") || 0);
      const now = Date.now();
      let remoteSections = data.sections;

      // If admin reset this network's quota, zero out any stale local usage older than the reset
      if (remoteQuotaResetAt > localQuotaResetAt) {
        for (const loc of Object.values(localStore)) {
          if (loc && typeof loc === "object" && (Number(loc.updatedAt) || 0) <= remoteQuotaResetAt) {
            loc.used = 0;
            loc.resetAt = now + AI_CHAT_DAY_MS;
          }
        }
        try { localStorage.setItem("fin101_quota_reset_at", String(remoteQuotaResetAt)); } catch {}
      }

      // Apply remote deletion tombstones to localStore first
      for (const [dk, ts] of Object.entries(remoteDelMap)) {
        const delTs = Number(ts) || 0;
        const loc = localStore[dk];
        if (loc && (Number(loc.updatedAt) || 0) <= delTs) {
          if (dk.includes("__")) delete localStore[dk];
          else {
            loc.messages = [];
            loc.clearedAt = Math.max(Number(loc.clearedAt) || 0, delTs);
          }
        }
        if (delTs > (Number(localDelMap[dk]) || 0)) localDelMap[dk] = delTs;
      }
      saveDeletedChatMap(localDelMap);

      // Check if this device has local chats/quota not yet persisted on the network Blob
      const needsUpload = Object.entries(localStore).some(([k, loc]) => {
        if (!loc || (loc.resetAt && now > loc.resetAt)) return false;
        const tombstone = Math.max(Number(localDelMap[k]) || 0, Number(remoteDelMap[k]) || 0);
        if (tombstone && (Number(loc.updatedAt) || 0) <= tombstone) return false;
        const rem = remoteSections[k];
        const quotaAllowed = !remoteQuotaResetAt || (Number(loc.updatedAt) || 0) > remoteQuotaResetAt;
        const locUsed = quotaAllowed ? (Number(loc.used) || 0) : 0;
        const locMsgs = Array.isArray(loc.messages) ? loc.messages.length : 0;
        if (!rem) return locUsed > 0 || locMsgs > 0;
        if ((Number(rem.clearedAt) || 0) >= (Number(loc.updatedAt) || 0)) return false;
        return locUsed > (Number(rem.used) || 0) || locMsgs > (Array.isArray(rem.messages) ? rem.messages.length : 0);
      });

      if (needsUpload) {
        const upRes = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "sync", sections: localStore }),
        });
        if (upRes.ok) {
          const upData = await upRes.json().catch(() => null);
          if (upData && upData.sections && typeof upData.sections === "object") {
            remoteSections = upData.sections;
          }
        }
      }

      const merged = { ...localStore };
      for (const [k, remote] of Object.entries(remoteSections)) {
        if (!remote || typeof remote !== "object") continue;
        const localDelTs = Number(localDelMap[k]) || 0;
        if (localDelTs && (Number(remote.updatedAt) || 0) <= localDelTs) continue;
        const local = merged[k] || {};
        const remoteCleared = Number(remote.clearedAt) || 0;
        const localCleared = Number(local.clearedAt) || 0;
        const useRemoteMsgs = Array.isArray(remote.messages)
          ? (localCleared > (Number(remote.updatedAt) || 0) ? [] : remote.messages)
          : (local.messages || []);
        const localUsedVal = (remoteQuotaResetAt && (Number(local.updatedAt) || 0) <= remoteQuotaResetAt)
          ? 0
          : (Number(local.used) || 0);
        merged[k] = {
          used: Math.max(localUsedVal, Number(remote.used) || 0),
          resetAt: remote.resetAt || local.resetAt || (Date.now() + AI_CHAT_DAY_MS),
          title: remote.title || local.title || "",
          updatedAt: Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0),
          clearedAt: Math.max(localCleared, remoteCleared),
          messages: useRemoteMsgs,
        };
      }
      saveAiChatStore(merged);
      syncAiTutorUI();
    } catch {
      // Ignore network errors so offline study still works
    } finally {
      _netChatSyncing = false;
    }
  }

  window.addEventListener("focus", () => syncNetworkChatStore());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncNetworkChatStore();
  });

  let _scoreSyncTimer = null;

  function computeLiveScoresPayload() {
    let mcqOk = 0, mcqAns = 0;
    DATA.mcqs.forEach((m) => {
      if (state.mcqAnswers && state.mcqAnswers[m.num] !== undefined) {
        mcqAns++;
        if (state.mcqAnswers[m.num] === m.answer) mcqOk++;
      }
    });
    let tfOk = 0, tfAns = 0;
    DATA.tfs.forEach((t) => {
      if (state.tfAnswers && state.tfAnswers[t.num] !== undefined) {
        tfAns++;
        if (state.tfAnswers[t.num] === t.isTrue) tfOk++;
      }
    });
    let aiScore = 0, aiGraded = 0;
    Object.entries(state.aiGrades || {}).forEach(([k, g]) => {
      if ((k.startsWith("prob_") || k.startsWith("sg_")) && g) {
        aiGraded++;
        aiScore += Number(g.score) || 0;
      }
    });
    let mockOk = 0;
    DATA.mock.mcqs.forEach((m) => { if (state.mockMcq && state.mockMcq[m.num] === m.answer) mockOk++; });
    DATA.mock.tfs.forEach((t) => { if (state.mockTf && state.mockTf[t.num] === t.isTrue) mockOk++; });
    return {
      mcqOk,
      mcqAns,
      tfOk,
      tfAns,
      aiScore,
      aiGraded,
      mockOk,
      mockGraded: !!state.mockGraded,
    };
  }

  function getTrackingMeta() {
    const chKeys = ["ch1", "ch2", "ch3", "ch4", "ch5", "ch6"];
    const completed = chKeys.filter((k) => state.completed && state.completed[k]).length;
    const visitedSet = new Set(chKeys.filter((k) => state.completed && state.completed[k]));
    if (state.openedMindMaps) {
      chKeys.forEach((k) => { if (state.openedMindMaps[k]) visitedSet.add(k); });
    }
    if (state.view === "chapters" && Number.isInteger(state.chapterIdx)) {
      visitedSet.add(`ch${state.chapterIdx + 1}`);
    }
    if (state.view === "mindmaps" && Number.isInteger(state.mindmapIdx)) {
      visitedSet.add(`ch${state.mindmapIdx + 1}`);
    }
    const v = state.view || "overview";
    let currentView = "Home";
    if (v === "chapters") currentView = `Chapter 0${(state.chapterIdx || 0) + 1}`;
    else if (v === "mindmaps") currentView = `Mind Map Ch 0${(state.mindmapIdx || 0) + 1}`;
    else if (v === "cheatsheet") currentView = "Formulas";
    else if (v === "quiz") currentView = `Quiz (${(state.quizTab || "mcq").toUpperCase()})`;
    else if (v === "mock") currentView = "Mock Exam";
    return {
      page: location.pathname + (location.hash || ""),
      currentView,
      chaptersVisited: [...visitedSet],
      chaptersCompleted: completed,
    };
  }

  let _activeSecondsBuf = 0;
  let _lastTickMs = Date.now();
  setInterval(() => {
    const now = Date.now();
    if (document.visibilityState === "visible") {
      const delta = Math.round((now - _lastTickMs) / 1000);
      if (delta > 0 && delta <= 10) _activeSecondsBuf += delta;
    }
    _lastTickMs = now;
  }, 5000);

  function flushDurationSeconds() {
    const sec = _activeSecondsBuf;
    _activeSecondsBuf = 0;
    return sec;
  }

  function sendPresenceBeacon(eventType, tabOpen) {
    try {
      const meta = getTrackingMeta();
      const payload = JSON.stringify({
        event: eventType,
        tabOpen,
        durationSec: flushDurationSeconds(),
        ...meta,
        scores: computeLiveScoresPayload(),
      });
      if (eventType === "leave" && navigator.sendBeacon) {
        navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
        return;
      }
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch {}
  }

  function syncScoreToTracker() {
    clearTimeout(_scoreSyncTimer);
    _scoreSyncTimer = setTimeout(() => {
      sendPresenceBeacon("score", true);
    }, 650);
  }

  let _initialTrackDone = false;
  async function trackVisitAndCheckBlock() {
    _initialTrackDone = true;
    try {
      const payload = computeLiveScoresPayload();
      const hasProgress = payload.mcqAns > 0 || payload.tfAns > 0 || payload.aiGraded > 0 || payload.mockGraded;
      const meta = getTrackingMeta();
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "visit",
          tabOpen: true,
          durationSec: 0,
          ...meta,
          scores: hasProgress ? payload : undefined,
        }),
      });
      if (res.status === 403) {
        const data = await res.json().catch(() => ({}));
        const dock = document.getElementById("quizBottomBar");
        if (dock) dock.remove();
        document.body.innerHTML = `
          <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#0F0F0F;color:#E2E8F0;font-family:'Readex Pro',sans-serif;text-align:center;">
            <div style="max-width:440px;padding:28px 24px;border-radius:18px;background:#15171D;border:1px solid rgba(248,113,113,0.4);box-shadow:0 24px 60px rgba(0,0,0,0.6);">
              <div style="font-size:38px;margin-bottom:10px;">🚫</div>
              <h1 style="font-size:20px;color:#FFFFFF;margin-bottom:8px;">Access Restricted (403)</h1>
              <p style="font-size:13.5px;color:#94A3B8;line-height:1.6;margin-bottom:12px;">${escapeHtml(data.reason || "Your IP address has been blocked by the site administrator.")}</p>
              ${data.ip ? `<div style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(248,113,113,0.14);color:#FCA5A5;font-family:monospace;font-size:12px;">IP: ${escapeHtml(data.ip)}</div>` : ""}
            </div>
          </div>`;
        return;
      }

      // Live heartbeat every 60s while tab is visible + instant leave beacon when tab closes
      setInterval(() => {
        if (document.visibilityState === "visible") {
          sendPresenceBeacon("heartbeat", true);
        }
      }, 60000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
          sendPresenceBeacon("leave", false);
        } else {
          _lastTickMs = Date.now();
          sendPresenceBeacon("heartbeat", true);
        }
      });
      window.addEventListener("pagehide", () => sendPresenceBeacon("leave", false));
    } catch {
      // Ignore network errors so offline study still works
    }
  }

  syncArabicToggle();
  syncSidebarState();
  updateProgressUI();
  // === TEXT SELECTION -> FLOATING "ASK CHATGPT" iOS PILL (CHAPTERS + INSIDE CHATGPT REPLIES) ===
  (function initSelectionAskPill() {
    let pop = null;
    let selectedQuote = "";
    let selTimer = null;

    function ensurePop() {
      if (pop) return pop;
      pop = document.createElement("button");
      pop.id = "aiSelAskPop";
      pop.type = "button";
      pop.className = "ai-sel-ask-pop hidden";
      pop.innerHTML = `<span class="ai-sel-ico">${CHATGPT_SVG}</span><span>Ask ChatGPT</span>`;
      const triggerAsk = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const quote = selectedQuote;
        hidePop();
        try { window.getSelection()?.removeAllRanges(); } catch {}
        if (!quote) return;
        ensureAiTutorDom();
        if (window._fin101OpenAiDrawer) window._fin101OpenAiDrawer(false);
        setTimeout(() => {
          const inp = document.getElementById("aiChatInput");
          if (!inp) return;
          const quoted = `"${quote}"\n`;
          inp.value = inp.value.trim() ? `${inp.value.trim()}\n${quoted}` : quoted;
          inp.dir = /[\u0600-\u06FF]/.test(inp.value) ? "rtl" : "ltr";
          inp.style.height = "auto";
          inp.style.height = Math.min(window.innerWidth <= 640 ? 102 : 124, Math.max(36, inp.scrollHeight)) + "px";
          inp.focus();
          inp.setSelectionRange(inp.value.length, inp.value.length);
          const sBtn = document.getElementById("aiChatSendBtn");
          if (sBtn) sBtn.disabled = aiChatSending || inp.disabled || !inp.value.trim();
        }, 90);
      };
      pop.addEventListener("mousedown", (e) => e.preventDefault());
      pop.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch") triggerAsk(e);
      });
      pop.addEventListener("click", triggerAsk);
      document.body.appendChild(pop);
      return pop;
    }

    function hidePop() {
      selectedQuote = "";
      if (pop) pop.classList.add("hidden");
    }

    function updatePopFromSelection() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        hidePop();
        return;
      }
      const txt = sel.toString().replace(/\s+/g, " ").trim();
      if (txt.length < 2) {
        hidePop();
        return;
      }
      const anchorEl = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
      const msgsEl = document.getElementById("aiDrawerMsgs");
      const inStudy = !!(anchorEl && appRoot && appRoot.contains(anchorEl));
      const inChat = !!(anchorEl && msgsEl && msgsEl.contains(anchorEl));
      if (!inStudy && !inChat) {
        hidePop();
        return;
      }
      if (anchorEl.closest("input, textarea, button, select")) {
        hidePop();
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        hidePop();
        return;
      }
      selectedQuote = txt.slice(0, 420);
      const el = ensurePop();
      el.classList.remove("hidden");
      const popW = el.offsetWidth || 142;
      const popH = el.offsetHeight || 38;
      const isMobile = window.innerWidth <= 768 || window.matchMedia("(pointer: coarse)").matches;
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.left + rect.width / 2 - popW / 2));
      let top;
      if (isMobile) {
        // On phones, Android/iOS native "Copy | Select All" toolbar sits ABOVE selection,
        // so always place Ask ChatGPT cleanly BELOW the selection (with extra clearance for touch handles).
        const belowTop = rect.bottom + 24;
        const maxBottom = window.innerHeight - popH - (inChat ? 96 : 100);
        top = belowTop <= maxBottom ? belowTop : Math.max(72, maxBottom);
      } else {
        top = rect.top > popH + 16 ? rect.top - popH - 10 : Math.min(window.innerHeight - popH - 14, rect.bottom + 12);
      }
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
    }

    const scheduleCheck = () => {
      clearTimeout(selTimer);
      selTimer = setTimeout(updatePopFromSelection, 100);
    };
    document.addEventListener("mouseup", scheduleCheck);
    document.addEventListener("touchend", scheduleCheck, { passive: true });
    document.addEventListener("selectionchange", scheduleCheck);
    window.addEventListener("scroll", hidePop, { passive: true });
  })();

  const validViews = ["overview", "chapters", "mindmaps", "cheatsheet", "quiz", "problems", "mock"];
  const hashView = (location.hash || "").replace(/^#/, "").trim();
  const initialView = validViews.includes(hashView) ? hashView : state.view;
  setView(initialView);
  maybeShowLangModal();
  trackVisitAndCheckBlock();
  syncNetworkChatStore();
  // Restore ChatGPT drawer open/expanded state across page refresh
  try {
    const savedChatUi = JSON.parse(localStorage.getItem("fin101_chat_ui_v1") || "{}");
    if (savedChatUi && savedChatUi.selectedKey) {
      aiSelectedSectionKey = savedChatUi.selectedKey;
    }
    if (savedChatUi && savedChatUi.open) {
      ensureAiTutorDom();
      if (window._fin101OpenAiDrawer) {
        window._fin101OpenAiDrawer(!!savedChatUi.expanded);
      }
    }
  } catch {}
})();
