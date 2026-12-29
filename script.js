/* ==========================================================================
   C-RUNE — Interactive Behavior
   ========================================================================== */

(() => {
  "use strict";

  // 1. Swiss 12-column grid guide overlay (button + 'G' shortcut)
  const gridToggle = document.getElementById("grid-toggle");
  const setGridVisible = (visible) => {
    document.body.classList.toggle("show-grid", visible);
    if (gridToggle) {
      gridToggle.setAttribute("aria-pressed", String(visible));
    }
  };

  if (gridToggle) {
    gridToggle.addEventListener("click", () => {
      setGridVisible(!document.body.classList.contains("show-grid"));
    });
  }

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const isTyping =
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

    if (!isTyping && event.key.toLowerCase() === "g") {
      setGridVisible(!document.body.classList.contains("show-grid"));
    }
  });

  // 2. Minimalist navbar: scroll morph, progress hairline, roller & sliding indicator
  const topbar = document.getElementById("topbar");
  const brandMark = document.getElementById("brand-mark");
  const brandTrack = document.getElementById("brand-track");
  const scrollProgress = document.getElementById("scroll-progress");
  const nav = document.getElementById("primary-nav");
  const navIndicator = document.getElementById("nav-indicator");
  const navLinks = nav ? Array.from(nav.querySelectorAll(".nav-link")) : [];
  const sectionIds = ["overview", "architecture", "optimizations", "benchmarks", "security", "build", "roadmap"];
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

  let activeIndex = 0;
  let hoveredLink = null;
  let indicatorInitialized = false;

  const moveIndicator = (el) => {
    if (!nav || !navIndicator) return;
    if (!el || window.innerWidth <= 1024) {
      navIndicator.classList.add("is-hidden");
      return;
    }

    const navRect = nav.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const left = elRect.left - navRect.left;
    const width = elRect.width;

    if (!indicatorInitialized) {
      navIndicator.style.transition = "none";
      navIndicator.style.transform = `translateX(${left}px) scaleX(${width})`;
      // Force reflow once so subsequent glides animate smoothly
      void navIndicator.offsetWidth;
      navIndicator.style.transition = "";
      indicatorInitialized = true;
    } else {
      navIndicator.style.transform = `translateX(${left}px) scaleX(${width})`;
    }

    navIndicator.classList.remove("is-hidden");
    navIndicator.classList.add("is-ready");
  };

  const syncIndicatorToActive = () => {
    if (hoveredLink) {
      moveIndicator(hoveredLink);
      return;
    }
    const activeLink = navLinks.find((link) => link.classList.contains("is-active")) || null;
    moveIndicator(activeLink);
  };

  const setActiveSection = (index, triggerPulse) => {
    if (index === activeIndex) return;
    activeIndex = index;

    if (brandTrack) {
      brandTrack.style.setProperty("--active-idx", String(index));
    }

    if (triggerPulse && brandMark && topbar && topbar.classList.contains("is-scrolled")) {
      brandMark.classList.remove("is-ticking");
      void brandMark.offsetWidth;
      brandMark.classList.add("is-ticking");
    }

    const activeId = sections[index] ? sections[index].id : "overview";
    navLinks.forEach((link) => {
      link.classList.toggle("is-active", link.dataset.navSection === activeId);
    });

    syncIndicatorToActive();
  };

  let scrollTicking = false;
  const updateNavbarOnScroll = () => {
    scrollTicking = false;
    const y = window.scrollY;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;

    if (topbar) {
      topbar.classList.toggle("is-scrolled", y > 40);
    }

    if (scrollProgress) {
      scrollProgress.style.transform = `scaleX(${ratio})`;
    }

    // Active section tracking
    const triggerLine = y + Math.max(130, window.innerHeight * 0.28);
    let nextIdx = 0;

    if (maxScroll > 0 && y >= maxScroll - 24) {
      nextIdx = sections.length - 1;
    } else {
      for (let i = 0; i < sections.length; i += 1) {
        if (sections[i].offsetTop <= triggerLine) {
          nextIdx = i;
        }
      }
    }

    setActiveSection(nextIdx, true);
  };

  const requestScrollUpdate = () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateNavbarOnScroll);
    }
  };

  navLinks.forEach((link) => {
    link.addEventListener("mouseenter", () => {
      hoveredLink = link;
      moveIndicator(link);
    });
    link.addEventListener("focus", () => {
      hoveredLink = link;
      moveIndicator(link);
    });
  });

  if (nav) {
    nav.addEventListener("mouseleave", () => {
      hoveredLink = null;
      syncIndicatorToActive();
    });
    nav.addEventListener("focusout", (event) => {
      if (!nav.contains(event.relatedTarget)) {
        hoveredLink = null;
        syncIndicatorToActive();
      }
    });
  }

  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", () => {
    syncIndicatorToActive();
    requestScrollUpdate();
  }, { passive: true });

  // Initial sync after layout/fonts settle
  updateNavbarOnScroll();
  window.requestAnimationFrame(syncIndicatorToActive);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncIndicatorToActive);
  }

  // 3. Mobile navigation drawer
  const menuToggle = document.getElementById("menu-toggle");

  if (menuToggle && nav) {
    const closeMenu = () => {
      nav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
    };

    menuToggle.addEventListener("click", () => {
      const isOpen = nav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        closeMenu();
      }
    });
  }

  // 3. Architecture pipeline path filter & node inspector
  const nodeDetails = {
    http: "Crow HTTP server listens on :8080 with 8 worker threads at LogLevel::Warning. Parses { problem_id, language, code } from POST /evaluate and dispatches to JudgeEngine.",
    pool: "Lock-free SlotPool tracks all N hardware core slots in a std::atomic<uint64_t> bitmask. Threads wait on slot_mask.wait() with zero mutex contention; RAII SlotGuard guarantees wipe() + release.",
    slot: "Provisioned once in init_all(): 64 MB tmpfs (/tmp/crune_box_i, MS_NOSUID | MS_NODEV, 0700, UID 60000+i), cpuset.cpus core pinning, persistent empty netns (setns), and split compile/run cgroups.",
    cpp: "SandboxManager sends request + 5 FDs (inputs, stderr, judge_pipe, status_pipe, compile_err_pipe) over cpp_zygote_socks[i]. Stage A compiles C++20 -O2 (-fno-exceptions -fno-rtti -fno-unwind-tables) incrementally inside a pre-warmed clang::Interpreter (21 STL headers + strip_warm_includes()); Stage B forks CoW into run_cg behind go_pipe (~264–322 KB mem).",
    py: "SandboxManager sends request + 4 FDs over zygote_socks[i] and receives a pidfd (SIGCHLD-masked fork + pidfd_open). Uses gc.freeze(), DRIVER_CACHE, and direct types.ModuleType loading (~1.0 ms exec, ~514 KB mem).",
    fallback: "Java, JS, and g++ fallback spawn via clone3(CLONE_NEWPID | CLONE_NEWIPC | CLONE_NEWUTS | CLONE_INTO_CGROUP) + setns(netns) into persistent slot_i/compile with 16 KB stderr cap and 8,000 ms deadline.",
    stream: "Driver writes serialized testcase outputs to FD 3. SandboxManager polls judge_pipe[0] against the wall-time deadline and diffs bytes live in StreamComparator—firing cgroup.kill immediately on WA.",
    verdict: "Reads memory.peak, cpu.stat, and memory.events from slot_i/run via raw POSIX open()/read(), calls wipe(i) to kill stragglers and unlinkat() the tmpfs box, releases the slot, and returns { verdict, time_ms, mem_kb }."
  };

  const pathButtons = document.querySelectorAll("[data-path]");
  const pipelineNodes = document.querySelectorAll("[data-node]");
  const inspectorText = document.getElementById("inspector-text");

  pathButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const selectedPath = btn.dataset.path || "all";

      pathButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });

      pipelineNodes.forEach((node) => {
        const paths = (node.dataset.paths || "").split(" ");
        node.classList.toggle("is-dimmed", !paths.includes(selectedPath));
      });

      if (inspectorText && selectedPath !== "all" && nodeDetails[selectedPath]) {
        pipelineNodes.forEach((n) => n.classList.toggle("is-selected", n.dataset.node === selectedPath));
        inspectorText.textContent = nodeDetails[selectedPath];
      }
    });
  });

  pipelineNodes.forEach((node) => {
    node.addEventListener("click", () => {
      const key = node.dataset.node;
      pipelineNodes.forEach((n) => n.classList.toggle("is-selected", n === node));
      if (inspectorText && key && nodeDetails[key]) {
        inspectorText.textContent = nodeDetails[key];
      }
    });
  });

  // 4. Optimization log filter
  const optButtons = document.querySelectorAll("[data-opt]");
  const optBlocks = document.querySelectorAll("[data-opt-block]");
  const optDiffs = document.getElementById("opt-diffs");

  optButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.opt || "all";

      optButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });

      optBlocks.forEach((block) => {
        block.hidden = target !== "all" && block.dataset.optBlock !== target;
      });

      if (optDiffs) {
        const showDiffRow = target === "all" || target === "judge" || target === "sec";
        optDiffs.hidden = !showDiffRow;
        optDiffs.classList.toggle("is-single", target === "judge" || target === "sec");
      }

      requestScrollUpdate();
    });
  });

  // 5. Benchmark tabs
  const benchButtons = document.querySelectorAll("[data-bench]");
  const benchPanels = document.querySelectorAll("[data-bench-panel]");

  const activateBenchTab = (target) => {
    if (!target) return;
    benchButtons.forEach((b) => {
      const active = b.dataset.bench === target;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });

    benchPanels.forEach((panel) => {
      const active = panel.dataset.benchPanel === target;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
  };

  benchButtons.forEach((btn) => {
    btn.addEventListener("click", () => activateBenchTab(btn.dataset.bench));
  });

  document.querySelectorAll("[data-bench-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activateBenchTab(btn.dataset.benchJump);
      const benchSection = document.getElementById("benchmarks");
      if (benchSection) {
        benchSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // 5b. API payload tabs (/evaluate vs /submit)
  const apiTabs = document.querySelectorAll("[data-api-tab]");
  const apiPanels = document.querySelectorAll("[data-api-panel]");

  apiTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.apiTab;
      apiTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      apiPanels.forEach((panel) => {
        panel.hidden = panel.dataset.apiPanel !== target;
      });
    });
  });

  // 6. Copy buttons for build & API code blocks
  const copyButtons = document.querySelectorAll("[data-copy-target]");
  copyButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.dataset.copyTarget;
      const source = targetId ? document.getElementById(targetId) : null;
      if (!source) return;

      const text = source.innerText;
      const reset = () => {
        btn.classList.remove("is-copied");
        btn.textContent = "COPY";
      };

      try {
        await navigator.clipboard.writeText(text);
        btn.classList.add("is-copied");
        btn.textContent = "COPIED";
        setTimeout(reset, 1400);
      } catch {
        btn.textContent = "FAILED";
        setTimeout(reset, 1400);
      }
    });
  });

  // 7. Hero 3D Geodesic Sphere, Revolving Plexus Particles & Warped Lattice
  const heroWrap = document.getElementById("hero-canvas-wrap");
  const heroCanvas = document.getElementById("hero-ambient");

  if (heroWrap && heroCanvas && heroCanvas.getContext) {
    const ctx = heroCanvas.getContext("2d");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cx = 0;
    let cy = 0;
    let baseR = 160;
    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let nextWave = 2.6;

    // Smoothly damped camera tilt driven by pointer
    const pointer = { nx: 0, ny: 0, active: false, x: -9999, y: -9999 };
    const cam = { rx: 0, ry: 0 };

    // --- 3D math helpers ---
    const norm3 = (v) => {
      const len = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / len, v[1] / len, v[2] / len];
    };

    const rotEuler = (x, y, z, rx, ry, rz) => {
      // Rotate X
      const cxr = Math.cos(rx), sxr = Math.sin(rx);
      const y1 = y * cxr - z * sxr;
      const z1 = y * sxr + z * cxr;
      // Rotate Y
      const cyr = Math.cos(ry), syr = Math.sin(ry);
      const x2 = x * cyr + z1 * syr;
      const z2 = -x * syr + z1 * cyr;
      // Rotate Z
      const czr = Math.cos(rz), szr = Math.sin(rz);
      const x3 = x2 * czr - y1 * szr;
      const y3 = x2 * szr + y1 * czr;
      return [x3, y3, z2];
    };

    const FOV = 620;
    const project = (x, y, z) => {
      const depth = FOV + z;
      const scale = FOV / Math.max(120, depth);
      return {
        x: cx + x * scale,
        y: cy + y * scale,
        z,
        s: scale
      };
    };

    // --- Build subdivided geodesic icosahedron (42 vertices, 120 edges) ---
    const buildGeodesic = () => {
      const phi = (1 + Math.sqrt(5)) / 2;
      const verts = [
        [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
        [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
        [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
      ].map(norm3);

      const faces = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
      ];

      const midCache = new Map();
      const midpoint = (a, b) => {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (midCache.has(key)) return midCache.get(key);
        const va = verts[a], vb = verts[b];
        const idx = verts.length;
        verts.push(norm3([
          (va[0] + vb[0]) * 0.5,
          (va[1] + vb[1]) * 0.5,
          (va[2] + vb[2]) * 0.5
        ]));
        midCache.set(key, idx);
        return idx;
      };

      const subFaces = [];
      for (let i = 0; i < faces.length; i += 1) {
        const [a, b, c] = faces[i];
        const ab = midpoint(a, b);
        const bc = midpoint(b, c);
        const ca = midpoint(c, a);
        subFaces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
      }

      const edgeSet = new Set();
      const edges = [];
      const addEdge = (a, b) => {
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (!edgeSet.has(key)) {
          edgeSet.add(key);
          edges.push([a, b]);
        }
      };
      for (let i = 0; i < subFaces.length; i += 1) {
        const [a, b, c] = subFaces[i];
        addEdge(a, b);
        addEdge(b, c);
        addEdge(c, a);
      }
      return { verts, edges };
    };

    const geodesic = buildGeodesic();

    // --- Revolving 3D comet particles (no visible guide ring) ---
    const knotPoint = (u, rScale) => {
      const p = 2, q = 3;
      const cosQ = Math.cos(q * u);
      const r = (0.76 + 0.28 * cosQ) * rScale;
      return [
        r * Math.cos(p * u),
        r * Math.sin(p * u),
        0.34 * Math.sin(q * u) * rScale
      ];
    };

    const knotPackets = Array.from({ length: 14 }, (_, i) => ({
      u: (i / 14) * Math.PI * 2,
      speed: 0.34 + (i % 5) * 0.085,
      len: 0.22 + (i % 3) * 0.07,
      alpha: 0.5 + (i % 4) * 0.12
    }));

    // --- Orbiting 3D Plexus Nodes (dynamic call-graph constellation) ---
    const orbitNodes = Array.from({ length: 28 }, (_, i) => ({
      rFactor: 1.12 + (i % 7) * 0.14,
      angle: (i / 28) * Math.PI * 2,
      speed: (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 5) * 0.032),
      rx: 0.45 + ((i * 1.13) % Math.PI),
      ry: (i * 0.77) % Math.PI,
      phase: i * 0.9
    }));

    // --- Subtle lattice ripple waves (no visible rings drawn) ---
    const waves = [];
    const spawnWave = (ox, oy, maxR, strength) => {
      waves.push({
        x: ox,
        y: oy,
        r: 12,
        maxR,
        speed: maxR * 0.55,
        strength
      });
    };

    const resize = () => {
      const rect = heroWrap.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      heroCanvas.width = Math.floor(width * dpr);
      heroCanvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (width >= 900) {
        cx = width * 0.735;
        cy = height * 0.5;
        baseR = Math.min(width * 0.195, height * 0.31);
      } else {
        cx = width * 0.68;
        cy = height * 0.56;
        baseR = Math.min(width * 0.32, height * 0.27);
      }

      if (reducedMotion) renderFrame(0);
    };

    // --- Layer 1: Warped Swiss Orthogonal Field ---
    const drawWarpedLattice = () => {
      const pitch = width < 640 ? 48 : 56;
      const cols = Math.ceil(width / pitch) + 1;
      const rows = Math.ceil(height / pitch) + 1;
      const seg = 22;

      const displace = (px, py) => {
        let ox = px;
        let oy = py;

        // Subtle standing gravity bend around 3D core
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const pull = Math.exp(-(dist * dist) / (baseR * baseR * 5.2));
        const breathe = 6 + Math.sin(elapsed * 0.9) * 3.5;
        ox += (dx / dist) * pull * breathe;
        oy += (dy / dist) * pull * breathe;

        // Shockwave radial ripple
        for (let w = 0; w < waves.length; w += 1) {
          const wave = waves[w];
          const wdx = px - wave.x;
          const wdy = py - wave.y;
          const wd = Math.hypot(wdx, wdy) || 1;
          const band = wd - wave.r;
          if (Math.abs(band) < 90) {
            const life = Math.max(0, 1 - wave.r / wave.maxR);
            const push = Math.sin((band / 90) * Math.PI) * 14 * life * wave.strength;
            ox += (wdx / wd) * push;
            oy += (wdy / wd) * push;
          }
        }
        return [ox, oy];
      };

      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(124, 58, 237, 0.085)";
      ctx.beginPath();
      for (let r = 0; r <= rows; r += 1) {
        const y = r * pitch;
        for (let x = 0; x <= width + seg; x += seg) {
          const [dx, dy] = displace(x, y);
          if (x === 0) ctx.moveTo(dx, dy);
          else ctx.lineTo(dx, dy);
        }
      }
      for (let c = 0; c <= cols; c += 1) {
        const x = c * pitch;
        for (let y = 0; y <= height + seg; y += seg) {
          const [dx, dy] = displace(x, y);
          if (y === 0) ctx.moveTo(dx, dy);
          else ctx.lineTo(dx, dy);
        }
      }
      ctx.stroke();

      // Subtle glowing intersection ticks illuminated by waves & pointer
      for (let c = 0; c <= cols; c += 1) {
        for (let r = 0; r <= rows; r += 1) {
          const bx = c * pitch;
          const by = r * pitch;
          const [dx, dy] = displace(bx, by);
          let glow = 0.06;

          for (let w = 0; w < waves.length; w += 1) {
            const wave = waves[w];
            const wd = Math.hypot(bx - wave.x, by - wave.y);
            const band = Math.abs(wd - wave.r);
            if (band < 68) {
              const life = Math.max(0, 1 - wave.r / wave.maxR);
              glow += (1 - band / 68) * 0.42 * life * wave.strength;
            }
          }
          if (pointer.active) {
            const pd = Math.hypot(bx - pointer.x, by - pointer.y);
            if (pd < 150) glow += (1 - pd / 150) * 0.35;
          }

          if (glow > 0.08) {
            ctx.fillStyle = `rgba(167, 139, 250, ${Math.min(0.85, glow).toFixed(3)})`;
            ctx.fillRect(dx - 1, dy - 1, 2.2, 2.2);
          }
        }
      }
    };

    // --- Layer 2: Projected 3D Geodesic Sphere (42 verts, 120 depth-sorted edges) ---
    const drawGeodesicCore = () => {
      const rx = elapsed * 0.16 + cam.rx * 0.65;
      const ry = elapsed * 0.24 + cam.ry * 0.7;
      const rz = elapsed * 0.08;
      const scaleR = baseR * (0.78 + Math.sin(elapsed * 1.1) * 0.025);

      const transformed = geodesic.verts.map((v) => {
        const r = rotEuler(v[0] * scaleR, v[1] * scaleR, v[2] * scaleR, rx, ry, rz);
        return project(r[0], r[1], r[2]);
      });

      const edgeList = geodesic.edges.map(([a, b]) => ({
        pa: transformed[a],
        pb: transformed[b],
        z: (transformed[a].z + transformed[b].z) * 0.5
      }));
      edgeList.sort((e1, e2) => e2.z - e1.z);

      for (let i = 0; i < edgeList.length; i += 1) {
        const e = edgeList[i];
        const depthNorm = Math.max(0, Math.min(1, 0.55 - e.z / (scaleR * 2.1)));
        const alpha = 0.09 + depthNorm * 0.58;
        ctx.strokeStyle = depthNorm > 0.68
          ? `rgba(196, 181, 253, ${alpha.toFixed(3)})`
          : `rgba(124, 58, 237, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.7 + depthNorm * 0.75;
        ctx.beginPath();
        ctx.moveTo(e.pa.x, e.pa.y);
        ctx.lineTo(e.pb.x, e.pb.y);
        ctx.stroke();
      }

      // Crisp Swiss square vertices
      for (let i = 0; i < transformed.length; i += 1) {
        const pt = transformed[i];
        const depthNorm = Math.max(0, Math.min(1, 0.55 - pt.z / (scaleR * 2.1)));
        const sz = 1.4 + depthNorm * 2.4;
        ctx.fillStyle = depthNorm > 0.7
          ? `rgba(245, 243, 255, ${(0.45 + depthNorm * 0.5).toFixed(3)})`
          : `rgba(139, 92, 246, ${(0.18 + depthNorm * 0.5).toFixed(3)})`;
        ctx.fillRect(pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
      }
    };

    // --- Layer 6: Orbiting 3D Plexus Constellation ---
    const drawOrbitPlexus = () => {
      const world = orbitNodes.map((n) => {
        const r = baseR * n.rFactor;
        const a = n.angle + elapsed * n.speed;
        const p = rotEuler(
          Math.cos(a) * r,
          Math.sin(a) * r,
          Math.sin(a * 2 + n.phase) * r * 0.16,
          n.rx + cam.rx * 0.25,
          n.ry + cam.ry * 0.28,
          0
        );
        return { p, pr: project(p[0], p[1], p[2]) };
      });

      const maxDist = baseR * 0.88;
      ctx.lineWidth = 0.75;
      for (let i = 0; i < world.length; i += 1) {
        const wi = world[i];
        for (let j = i + 1; j < world.length; j += 1) {
          const wj = world[j];
          const d = Math.hypot(
            wi.p[0] - wj.p[0],
            wi.p[1] - wj.p[1],
            wi.p[2] - wj.p[2]
          );
          if (d < maxDist) {
            const alpha = (1 - d / maxDist) * 0.26;
            ctx.strokeStyle = `rgba(139, 92, 246, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(wi.pr.x, wi.pr.y);
            ctx.lineTo(wj.pr.x, wj.pr.y);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < world.length; i += 1) {
        const pt = world[i].pr;
        const dNorm = Math.max(0.2, Math.min(1, 0.7 - pt.z / (baseR * 3.0)));
        ctx.fillStyle = `rgba(221, 214, 254, ${(dNorm * 0.78).toFixed(3)})`;
        ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
      }
    };

    // --- Revolving 3D streaming comet particles (no underlying ring) ---
    const drawRevolvingParticles = () => {
      const rx = 0.42 + elapsed * 0.11 + cam.rx * 0.5;
      const ry = elapsed * 0.19 + cam.ry * 0.55;
      const rz = -elapsed * 0.07;
      const rScale = baseR * 1.12;

      for (let k = 0; k < knotPackets.length; k += 1) {
        const pk = knotPackets[k];
        const segs = 12;
        let prev = null;
        for (let s = 0; s <= segs; s += 1) {
          const frac = s / segs;
          const u = pk.u - pk.len * (1 - frac);
          const kp = knotPoint(u, rScale);
          const rp = rotEuler(kp[0], kp[1], kp[2], rx, ry, rz);
          const pr = project(rp[0], rp[1], rp[2]);
          if (prev) {
            ctx.strokeStyle = `rgba(196, 181, 253, ${(pk.alpha * frac * frac).toFixed(3)})`;
            ctx.lineWidth = 1 + frac * 1.2;
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(pr.x, pr.y);
            ctx.stroke();
          }
          prev = pr;
        }
        if (prev) {
          ctx.fillStyle = `rgba(245, 243, 255, ${(pk.alpha * 0.95).toFixed(3)})`;
          ctx.fillRect(prev.x - 1.5, prev.y - 1.5, 3, 3);
        }
      }
    };

    const update = (dt) => {
      elapsed += dt;

      // Damped camera tilt tracking pointer
      const targetRx = pointer.active ? (pointer.ny - 0.5) * 0.65 : Math.sin(elapsed * 0.23) * 0.14;
      const targetRy = pointer.active ? (pointer.nx - 0.5) * 0.75 : Math.cos(elapsed * 0.19) * 0.16;
      const smooth = 1 - Math.exp(-dt * 4.2);
      cam.rx += (targetRx - cam.rx) * smooth;
      cam.ry += (targetRy - cam.ry) * smooth;

      // Advance revolving particles
      for (let i = 0; i < knotPackets.length; i += 1) {
        knotPackets[i].u += knotPackets[i].speed * dt;
      }

      // Periodic subtle lattice ripple wave
      nextWave -= dt;
      if (nextWave <= 0) {
        spawnWave(cx, cy, Math.max(width, height) * 0.62, 0.72);
        nextWave = 3.2 + Math.random() * 1.4;
      }

      for (let i = waves.length - 1; i >= 0; i -= 1) {
        waves[i].r += waves[i].speed * dt;
        if (waves[i].r >= waves[i].maxR) waves.splice(i, 1);
      }
    };

    const renderFrame = (dt) => {
      if (dt > 0) update(dt);
      ctx.clearRect(0, 0, width, height);

      // Volumetric dark-violet core aura
      const glowR = baseR * 2.45;
      const g1 = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
      g1.addColorStop(0, "rgba(91, 33, 182, 0.34)");
      g1.addColorStop(0.32, "rgba(76, 29, 149, 0.18)");
      g1.addColorStop(0.68, "rgba(46, 16, 101, 0.06)");
      g1.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      // Inner crisp core glow
      const gCore = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR * 0.72);
      gCore.addColorStop(0, "rgba(139, 92, 246, 0.28)");
      gCore.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gCore;
      ctx.fillRect(0, 0, width, height);

      drawWarpedLattice();
      drawOrbitPlexus();
      drawRevolvingParticles();
      drawGeodesicCore();
    };

    const tick = (now) => {
      if (!isVisible || !isTabActive || reducedMotion) {
        rafId = 0;
        return;
      }
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotion || rafId || !isVisible || !isTabActive) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    heroWrap.addEventListener("pointermove", (event) => {
      const rect = heroWrap.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.nx = Math.max(0, Math.min(1, pointer.x / Math.max(1, rect.width)));
      pointer.ny = Math.max(0, Math.min(1, pointer.y / Math.max(1, rect.height)));
      pointer.active = true;
    }, { passive: true });

    heroWrap.addEventListener("pointerleave", () => {
      pointer.active = false;
    });

    heroWrap.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("a, button")) return;
      if (reducedMotion) return;
      const rect = heroWrap.getBoundingClientRect();
      spawnWave(event.clientX - rect.left, event.clientY - rect.top, Math.max(width, height) * 0.78, 1.0);
    });

    if ("ResizeObserver" in window) {
      new ResizeObserver(resize).observe(heroWrap);
    } else {
      window.addEventListener("resize", resize, { passive: true });
    }

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible) startLoop();
        else stopLoop();
      }, { threshold: 0.01 });
      io.observe(heroWrap);
    }

    document.addEventListener("visibilitychange", () => {
      isTabActive = !document.hidden;
      if (isTabActive) startLoop();
      else stopLoop();
    });

    resize();
    startLoop();
  }
})();
