gsap.registerPlugin(DrawSVGPlugin, ScrollToPlugin);

/**
 * Hero choreography rebuilt from parameters read off gsap.com's own bundle
 * (/tf-assets/index-*.js). Timings, eases, staggers and positions are the
 * site's real values; the SVG flair and typeface are our own.
 */
const watchPreferredMotion = (callback) => {
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', callback);
};

class HomeHero {
  constructor(block) {
    this.block = block;
    this.DOM = {
      heading1: block.querySelector('.home-hero__animate'),
      heading2: block.querySelector('.home-hero__anything'),
      button: block.querySelector('.home-hero__button'),
      squiggle: block.querySelector('#home-hero-squiggle'),
    };
    this.selector = {
      animate: gsap.utils.selector(this.DOM.heading1),
      anything: gsap.utils.selector(this.DOM.heading2),
    };
    this.defaults = { ease: 'power2.out', duration: 0.6 };

    this.createTimeline();
    this.initSquiggleMouseMovement();
    this.bindButton();
  }

  /* CTA scrolls smoothly down to the carousel (screen 2). */
  bindButton() {
    const target = document.querySelector('[data-block="car-gallery"]');
    if (!this.DOM.button || !target) return;
    this.DOM.button.addEventListener('click', (e) => {
      e.preventDefault();
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      gsap.to(window, {
        duration: reduce ? 0 : 1,
        ease: 'power2.inOut',
        scrollTo: { y: target, autoKill: false },
      });
    });
  }

  initSquiggleMouseMovement() {
    let winW, winH;
    const measure = () => {
      winW = window.innerWidth;
      winH = window.innerHeight;
    };
    measure();

    const toX = gsap.quickTo(this.DOM.squiggle, 'xPercent', { duration: 1, ease: 'power3' });
    const toY = gsap.quickTo(this.DOM.squiggle, 'yPercent', { duration: 1, ease: 'power3' });
    const toRotation = gsap.quickTo(this.DOM.squiggle, 'rotation', { duration: 1, ease: 'power3' });

    window.addEventListener('resize', measure);
    window.addEventListener('mousemove', (e) => {
      const x = gsap.utils.mapRange(0, winW, -20, 20, e.x);
      const y = gsap.utils.mapRange(0, winH, -20, 20, e.y);
      // rotation flips sign across the middle of the viewport
      const tilt = gsap.utils.clamp(-1, 1, gsap.utils.mapRange(winW * 0.25, winW * 0.75, 1, -1, e.x));
      toRotation(y * tilt);
      toX(x);
      toY(y);
    });
  }

  /* char1 — A: glyph rises, then the clip itself tumbles on rotationX */
  char1() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const clip = this.selector.animate('.a > span');
    const glyph = this.selector.animate('.a > span > span');

    tl.set(clip, { transformOrigin: '50% 100%' });
    tl.from(glyph, { yPercent: 100 });
    tl.from(clip, { rotationX: -180, ease: 'back.out(1.7)', duration: 1 }, '-=.4');
    return tl;
  }

  /* char2 — n: circles rise and vanish, windmill flies in from off-screen, glyph flips */
  char2() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const circles = this.selector.animate('.home-hero__flair--circles');
    const circlesSvg = this.selector.animate('.home-hero__flair--circles svg');
    const windmill = this.selector.animate('.home-hero__flair--windmill');
    const wrap = this.selector.animate('.n > span > span');
    const faces = this.selector.animate('.n > span > span > span');

    tl.set(faces[1], { autoAlpha: 1 });
    tl.set(circles, { autoAlpha: 1, yPercent: 100 });
    tl.from(circlesSvg, { scale: 0, ease: 'back.out(1.7)' });
    tl.to(circles, { yPercent: -200, autoAlpha: 0, duration: 1.5, ease: 'power4.out' });
    tl.from(wrap, { yPercent: 100, duration: 0.4 }, '<');
    tl.from(windmill, { x: () => window.innerWidth / -2, rotationZ: -360, duration: 1 }, '<');
    tl.from(faces[0], { rotationY: -180, duration: 0.3 }, '+=.4');
    tl.to(faces[1], { rotationY: 180, duration: 0.3 }, '<');
    tl.to(windmill, { rotationZ: 90, duration: 0.3, repeat: -1, repeatDelay: 1 }, '<');
    return tl;
  }

  /* char3 — i: drops in from above */
  char3() {
    return gsap.from(this.selector.animate('.i > span'), {
      yPercent: -100,
      ease: 'back.out(1.4)',
      duration: 1,
    });
  }

  /* char4 — m: slides in from the left (nested into char5) */
  char4() {
    return gsap.from(this.selector.animate('.m > span'), { xPercent: -100, ...this.defaults });
  }

  /* char5 — a: star sweeps in, hands off to the m, then drops out of frame */
  char5() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const letter = this.selector.animate('.a2');
    const star = this.selector.animate('.home-hero__flair--star');
    const starSvg = this.selector.animate('.home-hero__flair--star svg');
    const glyph = this.selector.animate('.a2 > span > span');

    tl.set(star, { xPercent: -150, autoAlpha: 1 });
    tl.from(starSvg, { scale: 0, duration: 0.4 });
    tl.add(this.char4(), '+=.6');
    tl.to(star, { xPercent: 0 }, '<');
    tl.set(letter, { overflow: 'hidden' });
    tl.to(star, { yPercent: 130, ease: 'power2.in' }, '+=.5');
    tl.from(glyph, { yPercent: 100 }, '-=.3');
    tl.to(starSvg, { rotationZ: 360, ease: 'none', repeat: 2, duration: 2 }, 0);
    return tl;
  }

  /* char6 — t: the slot machine. 1-0-0 rolls through the window, then the t lands */
  char6() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const glyph = this.selector.animate('.t > span > span')[0];
    const both = this.selector.animate('.t > span > span');
    const digits = this.selector.animate('.t > span > span > span');

    tl.set(both, { autoAlpha: 1 });
    tl.from(digits[0], { yPercent: 100, duration: 0.4 }, '<');
    tl.fromTo(
      [digits[1], digits[2]],
      { yPercent: 100 },
      { yPercent: -100, duration: 0.9, stagger: 0.1, ease: 'power2.inOut' },
      '+=.2'
    );
    tl.to(digits[0], { yPercent: -100 }, '-=.6');
    tl.from(glyph, { yPercent: 100, duration: 0.9 }, '<');
    tl.add(this.char7(), '<');
    return tl;
  }

  /* char7 — e: rises alongside the t */
  char7() {
    return gsap.from(this.selector.animate('.e > span'), { yPercent: 100, duration: 0.9 });
  }

  /* char8to9 — A and n of "Anything": two stacked copies roll past each other */
  char8to9() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const first = this.selector.anything('.a span:first-of-type, .n span:first-of-type');
    const last = this.selector.anything('.a span:last-of-type, .n span:last-of-type');

    tl.fromTo(
      last,
      { yPercent: 100 },
      { keyframes: { yPercent: [100, 0, 100, 0], ease: 'power1.out' }, duration: 3, stagger: 0.4 }
    );
    tl.fromTo(
      first,
      { yPercent: -100 },
      { keyframes: { yPercent: [-100, -100, 20, -100], ease: 'power1.out' }, duration: 3, stagger: 0.4 },
      '<'
    );
    return tl;
  }

  /* char10 — y: 3D flip in from nothing */
  char10() {
    return gsap.from(this.selector.anything('.y > span'), {
      rotationY: -180,
      duration: 1,
      scale: 0,
    });
  }

  /* char11 — t: the bolt draws itself, flickers out, and the t pops in */
  char11() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const bolt = this.selector.anything('.home-hero__flair--bolt');
    const boltPath = this.selector.anything('.home-hero__flair--bolt #bolt-path');
    const boltRect = this.selector.anything('.home-hero__flair--bolt #bolt-rect');
    const glyph = this.selector.anything('.t span');

    tl.set(bolt, { autoAlpha: 1 });
    tl.from(boltPath, { drawSVG: '0', duration: 1, ease: 'power3.inOut' });
    tl.from(boltRect, { yPercent: 100, transformOrigin: '50% 100%', duration: 3.5, ease: 'power4.out' }, '<.5');
    tl.from(bolt, { keyframes: { scale: [1, 1.1, 0.6, 0.7, 0.2, 0.3, 0], duration: 2 } }, '-=2');
    tl.from(glyph, { scale: 0, ease: 'back.out(1.4)' }, '<.5');
    return tl;
  }

  /* char12 — h: the worm tumbles in and the glyph drops behind it */
  char12() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const worm = this.selector.anything('.home-hero__flair--worm img');
    const glyph = this.selector.anything('.h span span');

    tl.from(worm, { autoAlpha: 0, duration: 1.5, yPercent: 100, rotationZ: 180, ease: 'back.out(1.6)' });
    tl.from(glyph, { yPercent: -100 }, '<.2');
    return tl;
  }

  /* char13 — i: spins in, then idles on an endless yoyo forever after */
  char13() {
    const tl = gsap.timeline({ defaults: this.defaults });
    const glyph = this.selector.anything('.i > span');

    tl.from(glyph, { autoAlpha: 0, duration: 0.1 }, '<');
    tl.from(glyph, { rotationX: -450, duration: 1.3 }, '<.14');
    tl.add(this.char14(), '<+=.5');
    tl.to(glyph, {
      rotationX: 540,
      duration: 1.5,
      repeat: -1,
      repeatDelay: 3,
      yoyo: true,
      yoyoEase: 'power2.out',
    }, '+=2');
    return tl;
  }

  /* char14 — n: slides in from the left */
  char14() {
    const tl = gsap.timeline({ defaults: this.defaults });
    tl.from(this.selector.anything('.n2 span'), { xPercent: -100 });
    return tl;
  }

  /* char15 — g: elastic settle, the last letter to land */
  char15() {
    const tl = gsap.timeline({ defaults: this.defaults });
    tl.from(this.selector.anything('.g span'), {
      autoAlpha: 0,
      rotationZ: -120,
      duration: 2,
      ease: 'elastic.out(1, 0.4)',
    }, '<.6');
    return tl;
  }

  buttonIn() {
    return gsap.from(this.DOM.button, { autoAlpha: 0, yPercent: 30, ...this.defaults });
  }

  /* Master timeline. Positions are absolute seconds — the letters deliberately overlap. */
  createTimeline() {
    const tl = gsap.timeline({ id: 'home-hero', defaults: this.defaults });
    tl.set([this.DOM.heading1, this.DOM.heading2], { autoAlpha: 1 });

    watchPreferredMotion(() => {
      tl.add(this.char1());
      tl.add(this.char2(), 0.4);
      tl.add(this.char3(), 1);
      tl.add(this.char5(), 0.8);
      tl.add(this.char6(), 1.1);
      tl.add(this.char8to9(), 1.5);
      tl.add(this.char10(), 1.7);
      tl.add(this.char11(), 2);
      tl.add(this.char12(), 1.9);
      tl.add(this.char13(), 2.4);
      tl.add(this.char15(), 2.2);
      tl.add(this.buttonIn(), 1);
    });
  }
}

// Start only once the webfont is in — otherwise the first paint uses fallback
// metrics and every glyph jumps when Space Grotesk swaps in mid-animation.
const start = () =>
  document.querySelectorAll('[data-block="home-hero"]').forEach((block) => new HomeHero(block));

if (document.fonts) {
  document.fonts.ready.then(start);
} else {
  window.addEventListener('load', start);
}
