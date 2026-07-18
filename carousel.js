/* ══════════════════════════════════════════════════════════════════════
   Screen 2 — 3D cylinder carousel, ported from cobloc.archi
   (wp-content/themes/solanum/public/build/frontend/js/946.<hash>.js)

   The original runs no GSAP here at all: it is a hand-rolled rAF loop with
   frame-rate-independent lerps writing CSS custom properties. Ported as
   such — swapping in tweens would change the feel. GSAP only drives the
   detail expand at the bottom, which is our own addition.
   ══════════════════════════════════════════════════════════════════════ */

// ── CONFIG: lifted verbatim from the "project" variant of their frozen
// config object (946.js). Every number below is theirs, not a guess.
const CFG = Object.freeze({
  radiusVw: 140,
  radiusVwMax: 300,
  perspectiveVw: 140,
  perspectiveRadiusRatio: 0.98,
  cardWidthVw: 68,
  cardWidthVwMin: 52,
  cardWidthVwMaxRatio: 0.78,
  // OURS, not cobloc's: on a narrow portrait phone the count-relative shrink
  // leaves the 16:9 card tiny (52vw -> ~110px tall on a 375px screen, drowning
  // in vertical space). Below mobileMaxWidth we override card WIDTH to a fixed
  // vw so cards read big; aspect stays 16:9 (radius recomputes from the wider
  // card, so rim spacing is unchanged). Desktop path is untouched.
  mobileMaxWidth: 768,
  mobileCardWidthVw: 84,
  referenceProjectCount: 6,
  cardAngularGap: 0.2,
  speed: 0.8,
  autoSpeedMin: 0.01,
  autoSpeedPow: 1.4,
  scrollTiltFactor: 5,
  scrollTiltMin: -4,
  scrollTiltLerp: 0.1,
  scrollTiltDeadZone: 0.06,
  // scroll-driven spin (extracted, "project" variant of 946.js): each scroll
  // event nudges rotation directly — see applyScrollImpulse(). This is what
  // makes the wheel spin while the page scrolls and settle to the slow base
  // spin when it stops; our port had dropped it.
  scrollImpulseFactor: 0.038,
  scrollImpulsePow: 0.82,
  scrollVelNorm: 3.5,
  scrollVelSampleDecay: 0.84,
  dragThreshold: 8,
  dragMultiplier: 0.52,
  dragFollowLerp: 0.26,
  dragVelocitySmoothing: 0.22,
  velocityDecay: 0.96,
  dragToFullTurnVw: 150,
  dragHoverDisableAfterDragMs: 650,
  dragSqueezeBase: 0.3,
  dragSqueezeMax: 0.5,
  dragSqueezeVelRef: 22,
  squeezeLerp: 0.2,
  // OURS, not theirs: cobloc ships imageOversize 1, which leaves the photo
  // exactly as wide as its frame — so a cardW-relative parallax has nowhere to
  // slide and drags the card's own background in at the leading edge. Either
  // their parallax is not cardW-relative or the shipped config disables it; we
  // could not read 946.js closely enough to tell. Widening the photo buys the
  // slack the parallax needs. See the clamp in render().
  imageOversize: 1.2,
  parallaxStrength: 0.3,
  minScale: 0.46,
  scalePow: 1,
  scaleFalloffDeg: 120,
  backfaceFadeStart: 72,
  backfaceFadeEnd: 180,
  sideFadeStart: 48,
  sideFadeMinAlpha: 0.12,
  hoverScaleMult: 1,
  lerpHov: 0.2,
  minFrameMs: 8,
  maxFrameMs: 34,
  introDurationMs: 1450,
  introWheelStartScale: 0.02,
  introSpinSpeed: 6.5,
  introSpinHoldRatio: 0.62,
  introOpacityLead: 0.28,
  autoSpeedLerp: 0.14,
  introSpinSpeedLerp: 0.1,
});

// Their write-threshold epsilons — keep the style writes from thrashing.
const EPS_OPACITY = 0.004;
const EPS_SCALE = 0.002;
const EPS_PARALLAX = 0.5;
const EPS_TILT = 0.015;
const Z_FRONT = 9999;
const DEG = Math.PI / 180;
// Their inline literal from the native-scroll fallback (946.js): the raw
// window-scroll delta is scaled by this before becoming a spin impulse.
const SCROLL_NATIVE_MULT = 1.6;
// OURS: a category click doesn't exist on cobloc (its categories drive a barba
// route), so direction and timing are our call. Two rules the user asked for:
// turn the same way as the main spin — always decreasing rotation, i.e. right
// to left — and always take the SAME time, so a far card just spins faster.
// Fixed-duration tween, not a lerp that slows as it lands. Easy to tune.
const CAT_SPIN_DURATION = 1.0;
const CAT_SPIN_EASE = "power2.inOut";

// ── content: ours. Swap `img` for a real file and the placeholder drops out.
// Photos: Unsplash, 1600x900 (see the note in CLAUDE.md on card render width).
// Unsplash License — free for commercial use, no attribution required.
const CARS = [
  {
    title: "Velocita GT3 Evo",
    year: "2025",
    cats: ["track"],
    img: "images/velocita-gt3-evo.jpg",
    specs: [["0–100", "2.8 s"], ["Power", "640 hp"], ["Weight", "1 245 kg"]],
    text: "Homologated for GT3 and barely civil on the road. A flat-plane V8 behind the seats, a rear wing sized by the rulebook rather than by taste.",
  },
  {
    title: "Nero Hypersport",
    year: "2024",
    cats: ["hypercar"],
    img: "images/nero-hypersport.jpg",
    specs: [["0–100", "2.3 s"], ["Power", "1 500 hp"], ["Top", "420 km/h"]],
    text: "Quad-turbo W16, carbon monocoque, and a rear diffuser that does more for the lap time than the engine cover suggests.",
  },
  {
    title: "Dune Runner RS",
    year: "2025",
    cats: ["rally"],
    img: "images/dune-runner-rs.jpg",
    specs: [["0–100", "3.4 s"], ["Power", "480 hp"], ["Travel", "280 mm"]],
    text: "Raised, skid-plated, and geared for gravel. The flat-six stays, the ride height does not.",
  },
  {
    title: "Strada STO",
    year: "2024",
    cats: ["track", "hypercar"],
    img: "images/strada-sto.jpg",
    specs: [["0–100", "3.0 s"], ["Power", "640 hp"], ["Downforce", "420 kg"]],
    text: "A road car assembled around a race car's aero map. Cofango hood, magnesium wheels, no pretence of a back seat.",
  },
  {
    title: "Aria Roadster 33",
    year: "2026",
    cats: ["roadster"],
    img: "images/aria-roadster-33.jpg",
    specs: [["0–100", "3.1 s"], ["Power", "620 hp"], ["Roof", "None"]],
    text: "Thirty-three built, none with a roof. Aluminium body over a bonded chassis, tuned for the sound as much as the speed.",
  },
  {
    title: "Continentale GT",
    year: "2025",
    cats: ["gt"],
    img: "images/continentale-gt.jpg",
    specs: [["0–100", "3.6 s"], ["Power", "550 hp"], ["Range", "780 km"]],
    text: "Built to cross a continent between breakfast and dinner. Twin-turbo V8, adaptive air springs, and a boot that takes real luggage.",
  },
  {
    title: "Vision Zero",
    year: "2027",
    cats: ["concept"],
    img: "images/vision-zero.jpg",
    specs: [["0–100", "1.9 s"], ["Power", "1 900 hp"], ["Battery", "120 kWh"]],
    text: "Four motors, no gearbox, and a drag coefficient of 0.19. A design study that keeps threatening to reach production.",
  },
  {
    title: "Tributo V8",
    year: "2024",
    cats: ["gt", "track"],
    img: "images/tributo-v8.jpg",
    specs: [["0–100", "2.9 s"], ["Power", "720 hp"], ["Redline", "8 000"]],
    text: "The last of the naturally aspirated grand tourers, kept alive one emissions cycle at a time.",
  },
  {
    title: "Alba Speedster",
    year: "2025",
    cats: ["roadster"],
    img: "images/alba-speedster.jpg",
    specs: [["0–100", "3.8 s"], ["Power", "460 hp"], ["Weight", "1 180 kg"]],
    text: "No roof, no windscreen, no apologies. A speedster in the literal sense — two humps behind the headrests and a helmet in the boot.",
  },
  {
    title: "Verde Corsa RS",
    year: "2026",
    cats: ["track"],
    img: "images/verde-corsa-rs.jpg",
    specs: [["0–100", "3.2 s"], ["Power", "510 hp"], ["Downforce", "310 kg"]],
    text: "Painted the one green the factory will not repeat. Roll cage welded in, air conditioning deleted, lap time quoted before the price.",
  },
  {
    title: "Nordkap Rallye",
    year: "2024",
    cats: ["rally"],
    img: "images/nordkap-rallye.jpg",
    specs: [["0–100", "4.1 s"], ["Power", "380 hp"], ["Studs", "384"]],
    text: "Built for the winter stages above the Arctic Circle, where grip is a rumour and the pace notes are written in the dark.",
  },
  {
    title: "Aether One",
    year: "2027",
    cats: ["concept"],
    img: "images/aether-one.jpg",
    specs: [["0–100", "2.1 s"], ["Power", "1 200 hp"], ["Drag", "0.21"]],
    text: "Shown once, under a single light, with the doors welded shut. The company insists it is a styling exercise and keeps building more of them.",
  },
  {
    title: "Lusso Berlinetta",
    year: "2025",
    cats: ["gt", "roadster"],
    img: "images/lusso-berlinetta.jpg",
    specs: [["0–100", "3.5 s"], ["Power", "580 hp"], ["Range", "690 km"]],
    text: "A berlinetta in the old sense: two seats, a long bonnet, and enough boot for a weekend that turns into a fortnight.",
  },
  {
    title: "Tempesta Veloce",
    year: "2026",
    cats: ["hypercar", "track"],
    img: "images/tempesta-veloce.jpg",
    specs: [["0–100", "2.4 s"], ["Power", "1 350 hp"], ["Top", "390 km/h"]],
    text: "Twin-turbo V12 with a hybrid axle up front. The active aero rearranges itself twice a lap and nobody in the cabin notices.",
  },
];

// Category → section tint. The *mechanic* (centred card recolours the page)
// is theirs; the palette is ours — cobloc's is a light pastel set that would
// fight screen 1's near-black.
const CAT_TINT = Object.freeze({
  hypercar: "#141014",
  gt: "#101216",
  track: "#16110e",
  roadster: "#0e1614",
  rally: "#16140e",
  concept: "#0e1016",
});

// ── helpers, ported ────────────────────────────────────────────────────
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// wrap to (-180, 180]
function normDeg(deg) {
  let t = deg % 360;
  if (t > 180) t -= 360;
  if (t <= -180) t += 360;
  return t;
}

// frame-rate-independent lerp: `n` is the frame factor (dt / 16.67ms)
const lerp = (from, to, amount, frames) =>
  from + (to - from) * (1 - Math.pow(1 - amount, frames));

const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

/**
 * Card box, wheel radius and perspective for the current viewport.
 * Ported from their I() — including the count-relative shrink (`c`) that
 * pulls cards in as the deck grows past referenceProjectCount.
 */
function computeLayout(count, viewportW) {
  const n = viewportW;
  const s = Math.max(1, count);
  const a = CFG.referenceProjectCount;
  const l = clamp(s / a, 1, 5);
  const c = Math.pow(l, -0.38);

  let cardW = clamp(
    (n * CFG.cardWidthVw * c) / 100,
    (n * CFG.cardWidthVwMin) / 100,
    (n * CFG.cardWidthVw) / 100
  );
  cardW = Math.min(cardW, (n * CFG.cardWidthVwMaxRatio) / Math.pow(l, 0.22));
  let cardH = (9 * cardW) / 16;

  // Mobile override (ours): a fixed, larger card width so phones don't get the
  // count-shrunk sliver. Must land before the radius math below — a wider card
  // needs a wider rim, and that formula reads cardW.
  if (n <= CFG.mobileMaxWidth) {
    cardW = (n * CFG.mobileCardWidthVw) / 100;
    cardH = (9 * cardW) / 16;
  }

  const gap = CFG.cardAngularGap;
  // radius that keeps neighbouring cards from intersecting, +6% slack
  let radius = Math.max(
    (n * CFG.radiusVw) / 100,
    ((cardW + cardW * gap) /
      (2 * Math.max(Math.sin(Math.PI / Math.max(s, 1)), 0.06))) *
      1.06
  );
  const radiusMax = (n * CFG.radiusVwMax) / 100;
  if (radius > radiusMax) {
    radius = radiusMax;
    const fitted =
      (2 * radius * Math.max(Math.sin(Math.PI / s), 0.06)) / (1 + gap);
    if (fitted < cardW) {
      cardW = fitted;
      cardH = (9 * cardW) / 16;
    }
  }

  const radiusVw = (radius / n) * 100;
  return {
    cardW,
    cardH,
    radius,
    dragToDeg: 360 / ((n * CFG.dragToFullTurnVw) / 100),
    perspectiveVw: Math.max(
      CFG.perspectiveVw,
      radiusVw * CFG.perspectiveRadiusRatio
    ),
    minScale: Math.max(0.32, CFG.minScale * (1 - 0.04 * (l - 1))),
    scaleFalloffDeg: CFG.scaleFalloffDeg + 0.8 * Math.max(0, s - a),
    scalePow: CFG.scalePow,
    fadeStart: CFG.backfaceFadeStart,
    fadeEnd: CFG.backfaceFadeEnd,
    sideStart: CFG.sideFadeStart,
    sideMin: CFG.sideFadeMinAlpha,
  };
}

class CarCarousel {
  constructor(root) {
    this.root = root;
    this.marquee = root.querySelector(".marquee");
    this.inner = root.querySelector(".marquee__inner");
    this.categoryEls = Array.from(root.querySelectorAll(".car-gallery__category"));

    this.state = {
      rotation: 0,
      velocity: 0,
      isDragging: false,
      dragTargetRot: 0,
      lastRot: 0,
      hasMoved: false,
      autoSpeedCurrent: 0,
      scrollTiltDeg: 0,
      scrollTiltTarget: 0,
      introActive: true,
      introHasStarted: false,
      introComplete: false,
      introStartTime: 0,
      _scrollVelSample: 0,
      _scrollVelSmoothed: 0,
      _dragEndTime: 0,
    };
    this.cardStates = new Map();
    this.angles = new Map();
    this.hoveredCard = null;
    this.centered = null;
    this.paused = false;
    // while a card is expanded, the rAF loop must not fight Flip for its opacity
    this.lockedCard = null;
    this.lastCatSlug = null;
    // active GSAP tween of a category doborot; while set it owns rotation
    this._catTween = null;
    this._cache = { rot: null, tiltDeg: null, tiltScale: null };
    this._lastFrame = performance.now();

    this.buildCards();
    this.measure();
    this.bindDrag();
    this.bindFilters();
    this.bindScroll();
    this.observeIntro();

    this._onResize = () => this.measure();
    window.addEventListener("resize", this._onResize);

    this.tick = this.tick.bind(this);
    requestAnimationFrame(this.tick);
  }

  buildCards() {
    this.cards = CARS.map((car, i) => {
      const el = document.createElement("div");
      el.className = "car-card";
      el.dataset.idx = String(i);
      el.dataset.cats = car.cats.join(",");

      const media = car.img
        ? `<img class="car-card__img" src="${car.img}" alt="${car.title}" draggable="false">`
        : `<div class="car-card__placeholder">
             <span>${car.title}</span>
             <span>16 : 9 &middot; photo pending</span>
           </div>`;

      el.innerHTML = `
        <a class="car-card__link" href="#" tabindex="-1" aria-label="${car.title}">
          <div class="car-card__media">${media}</div>
          <div class="car-card__caption">
            <span class="car-card__title">${car.title}</span>
            <span class="car-card__meta">${car.cats[0]} &middot; ${car.year}</span>
          </div>
        </a>`;

      el.style.setProperty("--imgOversize", String(CFG.imageOversize));
      this.inner.appendChild(el);
      this.cardStates.set(el, { hoverBoost: 0, squeeze: 0 });
      return el;
    });

    this.root.classList.add("intro-pending");
  }

  /** Assign each visible card an evenly spaced slot on the ring. */
  assignSlots() {
    this.visible = this.cards.filter((c) => c.style.display !== "none");
    const step = this.visible.length ? 360 / this.visible.length : 360;
    this.angles.clear();
    this.visible.forEach((card, i) => {
      const angle = i * step;
      this.angles.set(card, angle);
      card.style.setProperty("--slot-angle", `${angle}deg`);
    });
  }

  measure() {
    this.assignSlots();
    this.layout = computeLayout(this.visible.length, window.innerWidth);
    const { cardW, cardH, radius, perspectiveVw } = this.layout;

    this.marquee.style.setProperty("--perspective", `${perspectiveVw}vw`);
    this.cards.forEach((card) => {
      card.style.setProperty("--cardW", `${cardW}px`);
      card.style.setProperty("--cardH", `${cardH}px`);
      card.style.setProperty("--wheelRadius", `${radius}px`);
    });
  }

  // ── intro: fires when the section is 200px from view (their margin) ──
  observeIntro() {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          this.state.introHasStarted = true;
          this.state.introStartTime = performance.now();
          this.root.classList.remove("intro-pending");
        });
      },
      { rootMargin: "200px" }
    );
    io.observe(this.root);
  }

  introProgress(now) {
    const s = this.state;
    if (s.introComplete) return 1;
    if (!s.introHasStarted) return 0;
    return easeOutCubic(
      clamp((now - s.introStartTime) / CFG.introDurationMs, 0, 1)
    );
  }

  /** Spin speed during intro: holds fast, then eases down to cruise. */
  introSpin(now) {
    const s = this.state;
    if (s.introComplete || !s.introHasStarted) return null;
    const fast = CFG.introSpinSpeed;
    const elapsed = now - s.introStartTime;
    const total = CFG.introDurationMs;
    const hold = total * CFG.introSpinHoldRatio;
    if (elapsed <= hold) return fast;
    return (
      fast + (CFG.speed - fast) * easeOutCubic((elapsed - hold) / Math.max(1, total - hold))
    );
  }

  // ── drag ──────────────────────────────────────────────────────────
  bindDrag() {
    const s = this.state;
    let startX = 0;
    let phase = "idle";
    let samples = [];

    const pageX = (e) =>
      e.pageX ?? e.touches?.[0]?.pageX ?? e.changedTouches?.[0]?.pageX ?? 0;

    const down = (e) => {
      if (this.paused) return;
      // the category row owns its own clicks
      if (e.target.closest(".car-gallery__categories-wrapper")) return;
      this._catTween?.kill(); // grabbing cancels a category doborot
      this._catTween = null;
      phase = "pending";
      startX = pageX(e);
      s.lastRot = s.rotation;
      s.hasMoved = false;
      samples = [];
    };

    const move = (e) => {
      if (phase === "idle") return;
      const dx = pageX(e) - startX;

      if (phase === "pending") {
        if (Math.abs(dx) < CFG.dragThreshold) return;
        phase = "dragging";
        s.isDragging = true;
        s.hasMoved = true;
        this.root.classList.add("dragging");
      }

      s.dragTargetRot =
        s.lastRot + dx * (this.layout.dragToDeg * CFG.dragMultiplier);

      const now = performance.now();
      samples.push({ rot: s.dragTargetRot, t: now });
      if (samples.length > 8) samples.shift();
      if (e.cancelable) e.preventDefault();
    };

    const up = (e) => {
      const wasDragging = phase === "dragging";
      if (phase === "pending" && !s.hasMoved) this.handleTap(e);

      phase = "idle";
      s.isDragging = false;
      s._dragEndTime = performance.now();
      s.lastFrameRot = s.rotation;
      s.hasMoved = false;
      this.root.classList.remove("dragging");
      if (wasDragging) samples = [];
    };

    // Bound to the section, not .marquee__inner: cards are absolutely placed
    // and overhang that box, so its own rect is not the real hit surface.
    this.root.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  /** A click that never crossed dragThreshold: expand whatever is under it. */
  handleTap(e) {
    if (this.paused) return;
    const x = e.clientX ?? e.changedTouches?.[0]?.clientX;
    const y = e.clientY ?? e.changedTouches?.[0]?.clientY;
    if (x == null) return;

    // hit-test by projected rect, front-most (smallest |angle|) wins
    let best = null;
    let bestAngle = Infinity;
    for (const card of this.visible) {
      const st = this.cardStates.get(card);
      if (!st || Math.abs(st.effectiveAngle ?? 999) > 72) continue;
      if ((st._opacityNum ?? 1) < 0.25) continue;
      const r = card.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      const a = Math.abs(st.effectiveAngle);
      if (a < bestAngle) {
        bestAngle = a;
        best = card;
      }
    }
    if (best) this.onCardActivate?.(best);
  }

  // ── category row ───────────────────────────────────────────────────
  // Measured off live cobloc: clicking a category never changes how many cards
  // are on the wheel (21 -> 21, no dim/hide). It spins the ring so a card of
  // that category lands at the front; the centred-card highlight (syncCategory)
  // then lights that category. So click = spin, and the active state is an
  // output of what's centred, never a persistent selection that removes cards.
  bindFilters() {
    this.categoryEls.forEach((el) => {
      const slug = el.dataset.category;

      el.addEventListener("click", () => this.spinToCategory(slug));

      // hover previews the set as a wireframe — purely visual, count unchanged
      el.addEventListener("mouseenter", () => {
        this.cards.forEach((c) =>
          c.classList.toggle("wireframe", !c.dataset.cats.split(",").includes(slug))
        );
      });
      el.addEventListener("mouseleave", () => {
        this.cards.forEach((c) => c.classList.remove("wireframe"));
      });
    });
  }

  /**
   * Ease the wheel so a car of this category lands at the front. Two rules the
   * user asked for, neither liftable from cobloc (it just routes away):
   *   1. Always turn the same way as the main spin — decreasing rotation, i.e.
   *      right-to-left. So each candidate's travel is measured as a POSITIVE
   *      amount in that one direction (0..360); we never take the short way back.
   *   2. Always take the same time — a fixed-duration tween, not a lerp that
   *      slows as it arrives. A far card simply spins faster.
   */
  spinToCategory(slug) {
    if (this.paused) return;
    const s = this.state;
    let bestTravel = Infinity;
    for (const card of this.visible) {
      if (!card.dataset.cats.split(",").includes(slug)) continue;
      // effective angle now = slot + rotation, wrapped into [0,360). Reaching
      // the front by DECREASING rotation costs exactly this much travel.
      let travel = ((this.angles.get(card) || 0) + s.rotation) % 360;
      if (travel < 0) travel += 360;
      if (travel < bestTravel) bestTravel = travel;
    }
    if (!isFinite(bestTravel)) return;

    const target = s.rotation - bestTravel;
    s.velocity = 0;
    this._catTween?.kill();
    this._catTween = gsap.to(s, {
      rotation: target,
      duration: CAT_SPIN_DURATION,
      ease: CAT_SPIN_EASE,
      onUpdate: () => {
        s.velocity = 0; // keep the coast loop from fighting the tween
      },
      onComplete: () => {
        this._catTween = null;
      },
    });
  }

  // ── scroll → spin + tilt ──────────────────────────────────────────
  // Ported from 946.js: every scroll event feeds applyScrollImpulse(), which
  // both samples velocity (for the tilt) and nudges rotation directly. Because
  // the nudge lands on rotation and not on velocity, the wheel spins only while
  // the page is scrolling and coasts back to the slow base spin the moment it
  // stops — the "moves on scroll, rests otherwise" feel you saw on cobloc.
  bindScroll() {
    let lastY = window.scrollY;
    this._onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (Math.abs(dy) < 0.01) return;
      this.applyScrollImpulse(SCROLL_NATIVE_MULT * dy);
    };
    window.addEventListener("scroll", this._onScroll, { passive: true });
  }

  /**
   * One scroll tick's worth of push. `raw` is the (already scaled) scroll delta;
   * only its magnitude matters — scrolling either way spins the wheel the same
   * way, exactly as the original. Mirrors their s():
   *   rotation -= |raw|^scrollImpulsePow * scrollImpulseFactor * coverage
   */
  applyScrollImpulse(raw) {
    if (this.paused) return;
    const s = this.state;
    const r = this.root.getBoundingClientRect();
    const vis = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    if (vis <= 0) return;
    const cover = clamp(vis / Math.max(r.height, 1), 0, 1);
    const mag = Math.abs(raw);

    // still feeds the scroll-tilt sampler, exactly as before
    s._scrollVelSample = clamp(mag / CFG.scrollVelNorm, 0, 1) * cover;

    // no spin push while dragging, before the intro fires, or mid-doborot
    if (s.isDragging || !s.introHasStarted || this._catTween || mag < 0.001) return;
    const impulse =
      Math.pow(mag, CFG.scrollImpulsePow) * CFG.scrollImpulseFactor * cover;
    s.rotation -= impulse;
  }

  updateTilt(frames) {
    const s = this.state;
    const r = this.root.getBoundingClientRect();
    const vh = window.innerHeight;
    const vis = Math.min(r.bottom, vh) - Math.max(r.top, 0);

    if (vis <= 0 || s.isDragging) {
      s.scrollTiltTarget = 0;
    } else {
      const half = 0.5 * vh;
      // -1..1: how far the section's centre sits from the viewport's centre
      const off = clamp((r.top + 0.5 * r.height - half) / Math.max(half, 1), -1, 1);
      const dead = CFG.scrollTiltDeadZone;
      const beyond = Math.max(0, Math.abs(off) - dead) / Math.max(1 - dead, 0.001);
      const cover = clamp(vis / Math.max(r.height, 1), 0, 1);
      const tilt = clamp(
        (0.78 * Math.pow(beyond, 1.2) + 0.22 * s._scrollVelSmoothed) *
          CFG.scrollTiltFactor *
          cover,
        0,
        Math.abs(CFG.scrollTiltMin)
      );
      s.scrollTiltTarget = -tilt;
    }

    // returning to level is allowed to be a touch snappier than leaving it
    const returning = Math.abs(s.scrollTiltTarget) < Math.abs(s.scrollTiltDeg);
    const amount = returning
      ? Math.min(1.35 * CFG.scrollTiltLerp, 0.28)
      : CFG.scrollTiltLerp;
    s.scrollTiltDeg = lerp(s.scrollTiltDeg, s.scrollTiltTarget, amount, frames);
  }

  updateRotation(frames, now) {
    const s = this.state;

    // A category doborot owns rotation while its fixed-duration tween runs — the
    // loop must not add auto-spin or velocity on top, or it would drift the
    // landing point and change the timing. A grab kills the tween (see down()).
    if (this._catTween) {
      s.velocity = 0;
      return;
    }

    const spin = this.introSpin(now);
    const target = spin != null ? spin : this.paused ? 0 : CFG.speed;
    const amount = spin != null ? CFG.introSpinSpeedLerp : CFG.autoSpeedLerp;
    s.autoSpeedCurrent = lerp(s.autoSpeedCurrent, target, amount, frames);

    if (s.isDragging) {
      const prev = s.rotation;
      s.rotation = lerp(s.rotation, s.dragTargetRot, CFG.dragFollowLerp, frames);
      const delta = (s.rotation - prev) / Math.max(frames, 0.001);
      s.velocity = clamp(0.85 * delta, -10, 10);
    } else {
      if (!this.paused) s.rotation -= (s.autoSpeedCurrent / 60) * frames;
      if (Math.abs(s.velocity) > 0.005) {
        s.rotation += s.velocity * frames;
        s.velocity *= Math.pow(CFG.velocityDecay, frames);
      } else {
        s.velocity = 0;
      }
    }
  }

  render(frames, now) {
    const s = this.state;
    const L = this.layout;
    const introOpacity = s.introComplete
      ? 1
      : clamp(
          this.introProgress(now) +
            CFG.introOpacityLead * (1 - this.introProgress(now)),
          0,
          1
        );

    // squeeze: the card frame pinches while the image counter-scales
    let squeezeTarget = 0;
    if (s.isDragging) {
      const t = Math.min(1, Math.abs(s.velocity) / CFG.dragSqueezeVelRef);
      squeezeTarget =
        CFG.dragSqueezeBase + (CFG.dragSqueezeMax - CFG.dragSqueezeBase) * t;
    }

    // wheel rotation + scroll tilt live on the shared inner wrapper
    const rotStr = `${s.rotation.toFixed(3)}deg`;
    if (this._cache.rot !== rotStr) {
      this._cache.rot = rotStr;
      this.inner.style.setProperty("--wheel-rot", rotStr);
    }
    const tiltDeg = Math.round(100 * s.scrollTiltDeg) / 100;
    const introScale = s.introComplete
      ? 1
      : CFG.introWheelStartScale +
        (1 - CFG.introWheelStartScale) * this.introProgress(now);
    const tiltScale = Math.round(1e3 * introScale) / 1e3;
    if (
      this._cache.tiltDeg == null ||
      Math.abs(tiltDeg - this._cache.tiltDeg) >= EPS_TILT ||
      this._cache.tiltScale == null ||
      Math.abs(tiltScale - this._cache.tiltScale) >= EPS_TILT
    ) {
      this._cache.tiltDeg = tiltDeg;
      this._cache.tiltScale = tiltScale;
      const parts = [];
      if (tiltScale !== 1) parts.push(`scale(${tiltScale})`);
      if (tiltDeg !== 0) parts.push(`rotateX(${tiltDeg}deg)`);
      parts.push("translateZ(0)");
      this.inner.style.transform = parts.length > 1 ? parts.join(" ") : "";
    }

    // The photo is centred and imageOversize wider than its frame, so it can
    // slide by half the excess before the frame runs out of photo. Clamping to
    // that keeps the card's background from showing at the leading edge no
    // matter what the two constants are set to.
    const slackPx = (L.cardW * (CFG.imageOversize - 1)) / 2;
    const parallaxPx = Math.min(L.cardW * CFG.parallaxStrength, slackPx);
    let front = null;
    let frontAngle = Infinity;

    for (const card of this.visible) {
      const st = this.cardStates.get(card);
      const angle = normDeg((this.angles.get(card) || 0) + s.rotation);
      st.effectiveAngle = angle;
      const abs = Math.abs(angle);
      if (abs < frontAngle) {
        frontAngle = abs;
        front = card;
      }

      // Two-stage fade: the side fade takes the card down to sideMin by
      // fadeStart, then the backface fade finishes it off by fadeEnd. The
      // curves multiply — as exclusive branches they are discontinuous, and
      // opacity snaps from sideMin back to 1 the moment abs crosses fadeStart.
      const sideFade =
        abs <= L.sideStart
          ? 1
          : 1 -
            Math.min(1, (abs - L.sideStart) / Math.max(1, L.fadeStart - L.sideStart)) *
              (1 - L.sideMin);
      const backFade =
        abs <= L.fadeStart
          ? 1
          : Math.max(0, 1 - (abs - L.fadeStart) / Math.max(1, L.fadeEnd - L.fadeStart));
      let opacity = sideFade * backFade * introOpacity;
      const locked = card === this.lockedCard;
      if (
        !locked &&
        (st._opacityNum == null || Math.abs(st._opacityNum - opacity) > EPS_OPACITY)
      ) {
        st._opacityNum = opacity;
        card.style.opacity = opacity < 0.999 ? String(opacity) : "";
      }

      const hovered = card === this.hoveredCard;
      const falloff =
        L.minScale +
        (1 - L.minScale) * Math.pow(1 - Math.min(1, abs / L.scaleFalloffDeg), L.scalePow);
      st.hoverBoost = lerp(st.hoverBoost, hovered ? 1 : 0, CFG.lerpHov, frames);
      st.squeeze = lerp(st.squeeze, squeezeTarget, CFG.squeezeLerp, frames);

      const squeezeScale = 1 - st.squeeze;
      const scale = falloff * squeezeScale * (1 + st.hoverBoost * (CFG.hoverScaleMult - 1));
      if (st._frameScale == null || Math.abs(st._frameScale - scale) > EPS_SCALE) {
        st._frameScale = scale;
        card.style.setProperty("--card-scale", scale.toFixed(4));
      }

      const media = card.querySelector(".car-card__media");
      if (media) {
        if (st._squeezeScale == null || Math.abs(st._squeezeScale - squeezeScale) > EPS_SCALE) {
          st._squeezeScale = squeezeScale;
          // counter-scale so the photo holds size while the frame crops in
          media.style.transform =
            squeezeScale < 0.999 ? `scale(${(1 / squeezeScale).toFixed(4)})` : "";
        }
        const img = media.querySelector(".car-card__img");
        if (img) {
          const px = -Math.sin(angle * DEG) * parallaxPx;
          if (st._parallaxPx == null || Math.abs(st._parallaxPx - px) > EPS_PARALLAX) {
            st._parallaxPx = px;
            img.style.transform = Math.abs(px) > 0.5 ? `translateX(${px.toFixed(1)}px)` : "";
          }
        }
      }

      const z = card === front ? String(Z_FRONT) : "";
      if (st._zIndex !== z) {
        st._zIndex = z;
        card.style.zIndex = z;
      }
    }

    this.centered = front;
    this.syncCategory(front);
  }

  /** The centred card lights its category and tints the section. */
  syncCategory(front) {
    const s = this.state;
    const busy = s.isDragging || Math.abs(s.velocity) > 1.2 || !s.introComplete;
    if (busy || !front) return;

    const slug = front.dataset.cats.split(",")[0];
    if (!slug || slug === this.lastCatSlug) return;
    this.lastCatSlug = slug;

    this.categoryEls.forEach((el) =>
      el.classList.toggle("active", el.dataset.category === slug)
    );
    this.root.style.setProperty("--cat-tint", CAT_TINT[slug] || "");
  }

  tick(now) {
    // frames = dt normalised to 60fps, clamped to their min/max frame window
    const dt = clamp(now - this._lastFrame, CFG.minFrameMs, CFG.maxFrameMs);
    this._lastFrame = now;
    const frames = dt / 16.6667;
    const s = this.state;

    s._scrollVelSmoothed = lerp(s._scrollVelSmoothed, s._scrollVelSample, 0.28, frames);
    s._scrollVelSample *= Math.pow(CFG.scrollVelSampleDecay, frames);

    this.updateTilt(frames);
    this.updateRotation(frames, now);
    this.render(frames, now);

    if (
      !s.introComplete &&
      s.introHasStarted &&
      now - s.introStartTime >= CFG.introDurationMs
    ) {
      s.introComplete = true;
      s.introActive = false;
    }

    requestAnimationFrame(this.tick);
  }
}

/* ══════════════════════════════════════════════════════════════════════
   macOS-style expand — ours. cobloc just follows the card's href through a
   Barba page transition, so there was no original to measure here.
   ══════════════════════════════════════════════════════════════════════ */

class CarDetail {
  constructor(carousel) {
    this.carousel = carousel;
    this.open = false;
    this.scrim = document.querySelector(".car-scrim");
    this.panel = document.querySelector(".car-detail");
    this.mediaBox = this.panel.querySelector(".car-detail__media");
    this.catEl = this.panel.querySelector(".car-detail__cat");
    this.titleEl = this.panel.querySelector(".car-detail__title");
    this.specsEl = this.panel.querySelector(".car-detail__specs");
    this.textEl = this.panel.querySelector(".car-detail__text");
    this.body = this.panel.querySelector(".car-detail__body");
    this.closeBtn = this.panel.querySelector(".car-detail__close");

    this.closeBtn.addEventListener("click", () => this.close());
    this.scrim.addEventListener("click", () => this.close());
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.open) this.close();
    });
  }

  // While the panel is open the page behind it must not scroll (a scrolling page
  // would also spin the wheel via bindScroll). overflow:hidden on the root locks
  // it; padding compensates the vanished scrollbar so nothing shifts sideways.
  // Later, when a card grows enough content to need its own scroll, that lives
  // inside .car-detail — this only freezes the page.
  lockScroll() {
    const root = document.documentElement;
    const sbw = window.innerWidth - root.clientWidth;
    this._ovfPrev = root.style.overflow;
    this._padPrev = root.style.paddingRight;
    if (sbw > 0) root.style.paddingRight = `${sbw}px`;
    root.style.overflow = "hidden";
  }
  unlockScroll() {
    const root = document.documentElement;
    root.style.overflow = this._ovfPrev || "";
    root.style.paddingRight = this._padPrev || "";
  }

  /**
   * Park the panel on a card's projected box without letting Flip near the card.
   *
   * Flip.fit() has to read its destination's transform, and GSAP's transform
   * cache writes a transform-origin back onto that element inline — as a 2D
   * pair, dropping any Z. Our cards ride the rim purely on the Z of their
   * origin (-wheelRadius), so a card handed to Flip.fit loses the cylinder and
   * starts pivoting around its own centre, collapsing into the middle of the
   * stage for good. Fitting to a throwaway stand-in at the same viewport rect
   * gets the same geometry with nothing written to the card.
   */
  fitPanelTo(card) {
    const r = card.getBoundingClientRect();
    const probe = document.createElement("div");
    probe.style.cssText =
      `position:fixed;left:${r.left}px;top:${r.top}px;` +
      `width:${r.width}px;height:${r.height}px;visibility:hidden;pointer-events:none;`;
    document.body.appendChild(probe);
    Flip.fit(this.panel, probe, { scale: false });
    probe.remove();
  }

  fill(car) {
    this.catEl.textContent = car.cats.join(" / ");
    this.titleEl.textContent = car.title;
    this.textEl.textContent = car.text;
    this.specsEl.innerHTML = car.specs
      .map(
        ([label, value]) => `
        <div>
          <div class="car-detail__spec-label">${label}</div>
          <div class="car-detail__spec-value">${value}</div>
        </div>`
      )
      .join("");
    this.mediaBox.innerHTML = car.img
      ? `<img src="${car.img}" alt="${car.title}">`
      : `<div class="car-card__placeholder">
           <span>${car.title}</span>
           <span>16 : 9 &middot; photo pending</span>
         </div>`;
  }

  expandFrom(card) {
    if (this.open) return;
    const car = CARS[Number(card.dataset.idx)];
    this.fill(car);
    this.open = true;
    this.carousel.paused = true;
    this.lockScroll();
    this.sourceCard = card;
    this.tl?.kill();

    this.panel.classList.add("is-open");
    this.scrim.classList.add("is-open");

    // Hand the card off to the panel within one frame. Cross-fading the two
    // instead leaves both on screen for the length of the fade — and since the
    // panel lands within a few percent of the card's own box, that reads as two
    // cards overlapping rather than as one box morphing. A Flip morph only ever
    // shows one copy: lockedCard keeps the rAF loop off this card's opacity.
    this.carousel.lockedCard = card;
    card.style.opacity = "0";

    // FLIP: park the panel on the card's projected rect, record that as the
    // "first" state, release it back to its CSS box, then play the delta.
    this.fitPanelTo(card);
    const state = Flip.getState(this.panel);
    gsap.set(this.panel, { clearProps: "width,height,top,left,transform" });

    const tl = Flip.from(state, {
      duration: 0.62,
      ease: "power3.inOut",
    });
    tl.fromTo(this.scrim, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0);
    tl.fromTo(
      this.body,
      { opacity: 0, y: 28 },
      { opacity: 1, y: 0, duration: 0.42, ease: "power2.out" },
      0.24
    );
    tl.fromTo(
      this.closeBtn,
      { opacity: 0, scale: 0.7 },
      { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.7)" },
      0.34
    );
    this.tl = tl;
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.unlockScroll();
    const card = this.sourceCard;
    // An interrupted open leaves its own tweens writing the panel's box; let
    // Flip.getState below pick the panel up wherever that left it.
    this.tl?.kill();

    const state = Flip.getState(this.panel);
    this.fitPanelTo(card);

    const tl = Flip.from(state, {
      duration: 0.5,
      ease: "power3.inOut",
      onComplete: () => {
        this.panel.classList.remove("is-open");
        this.scrim.classList.remove("is-open");
        gsap.set(this.panel, { clearProps: "width,height,top,left,transform" });
        this.carousel.paused = false;
        // The card comes back the same frame the panel goes away — again, never
        // two copies. Nulling the cache forces the loop to rewrite the opacity
        // its angle actually calls for on the next tick.
        this.carousel.lockedCard = null;
        const st = this.carousel.cardStates.get(card);
        if (st) st._opacityNum = null;
        card.style.opacity = "";
      },
    });
    tl.to(this.scrim, { opacity: 0, duration: 0.4 }, 0);
    tl.to(this.body, { opacity: 0, y: 20, duration: 0.24 }, 0);
    tl.to(this.closeBtn, { opacity: 0, scale: 0.7, duration: 0.2 }, 0);
    this.tl = tl;
  }
}

// ── boot ───────────────────────────────────────────────────────────────
function initGallery() {
  const root = document.querySelector('[data-block="car-gallery"]');
  if (!root) return;

  gsap.registerPlugin(Flip);
  const carousel = new CarCarousel(root);
  const detail = new CarDetail(carousel);
  carousel.onCardActivate = (card) => detail.expandFrom(card);
}

if (document.fonts) {
  document.fonts.ready.then(initGallery);
} else {
  window.addEventListener("load", initGallery);
}
