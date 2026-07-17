/* =====================================================================
   GSAP hero — "Animate anything"
   Follows official GSAP guidance:
   - timeline + position parameter (not delay chaining)
   - SplitText plugin (free) with a manual fallback if it's unavailable
   - autoAlpha for fades, transform aliases, matchMedia for reduced motion
   - parallax via gsap.quickTo (no conflict with the float tween: parallax
     drives the outer .shape, the float drives the inner .shape__inner)
   ===================================================================== */

// Register SplitText if the plugin loaded.
const hasSplitText = typeof SplitText !== "undefined";
if (hasSplitText) gsap.registerPlugin(SplitText);

/* Fallback: split an element's text into <span class="char"> if the plugin
   is not available. Returns { chars: [...] } to mirror SplitText's shape. */
function manualSplit(el) {
  const text = el.textContent;
  el.textContent = "";
  const chars = [];
  for (const ch of text) {
    const span = document.createElement("span");
    span.className = "char";
    span.textContent = ch;
    if (ch === " ") span.style.whiteSpace = "pre";
    el.appendChild(span);
    if (ch !== " ") chars.push(span);
  }
  return { chars };
}

function getTitleChars() {
  const lines = gsap.utils.toArray(".split");
  if (hasSplitText) {
    // "words, chars" avoids odd line breaks; per-line so wave runs line-by-line.
    const split = SplitText.create(lines, { type: "words, chars", charsClass: "char" });
    return split.chars;
  }
  return lines.flatMap((line) => manualSplit(line).chars);
}

/* ---------- Floating (infinite) applied to inner layer ---------- */
function startFloating() {
  gsap.to(".shape--cross .shape__inner", {
    y: "-=15", rotation: 10,
    duration: 2.5, yoyo: true, repeat: -1, ease: "sine.inOut",
  });
  gsap.to(".shape--spring .shape__inner", {
    y: "-=15", rotation: -8,
    duration: 2.9, yoyo: true, repeat: -1, ease: "sine.inOut", delay: 0.4,
  });
}

/* ---------- Mouse parallax applied to outer layer ---------- */
function startParallax() {
  const shapes = gsap.utils.toArray(".shape").map((el) => ({
    el,
    depth: parseFloat(el.dataset.depth) || 0.05,
    xTo: gsap.quickTo(el, "x", { duration: 0.7, ease: "power3.out" }),
    yTo: gsap.quickTo(el, "y", { duration: 0.7, ease: "power3.out" }),
  }));

  // Map cursor offset from screen centre (-0.5..0.5) to a pixel shift.
  const toShift = gsap.utils.mapRange(-0.5, 0.5, -140, 140);

  window.addEventListener("mousemove", (e) => {
    const px = e.clientX / window.innerWidth - 0.5;
    const py = e.clientY / window.innerHeight - 0.5;
    shapes.forEach((s) => {
      s.xTo(toShift(px) * s.depth);
      s.yTo(toShift(py) * s.depth);
    });
  });
}

/* ---------- Build the intro timeline ---------- */
function buildIntro(chars) {
  const tl = gsap.timeline({
    defaults: { ease: "power4.out" },
    onComplete: startFloating, // start ambient float once letters have landed
  });

  // 1) Letters reveal with a 3D wave
  tl.from(chars, {
    yPercent: 120,
    opacity: 0,
    rotationX: -45,
    duration: 1,
    stagger: 0.05,
  });

  // 2) The rest fades up after the title finishes ("-=0.4" overlaps slightly)
  tl.to(
    "[data-reveal]",
    {
      autoAlpha: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.08,
      ease: "power2.out",
    },
    "-=0.4"
  );

  return tl;
}

/* ---------- Boot ---------- */
function init() {
  // Pre-state for the reveal group (data-reveal starts at opacity:0 in CSS)
  gsap.set("[data-reveal]", { y: 20 });

  const chars = getTitleChars();

  // Reveal the title container now that it's split (chars carry their own state).
  gsap.set(".title", { opacity: 1 });

  const mm = gsap.matchMedia();

  mm.add(
    {
      motionOK: "(prefers-reduced-motion: no-preference)",
      reduce: "(prefers-reduced-motion: reduce)",
    },
    (ctx) => {
      const { reduce } = ctx.conditions;

      if (reduce) {
        // Accessibility: no motion — just show everything.
        gsap.set(chars, { clearProps: "all" });
        gsap.set("[data-reveal]", { autoAlpha: 1, y: 0 });
        return;
      }

      buildIntro(chars);
      startParallax();
    }
  );
}

// Wait for fonts so SplitText measures correct glyph widths, then start.
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(init);
} else {
  window.addEventListener("load", init);
}
