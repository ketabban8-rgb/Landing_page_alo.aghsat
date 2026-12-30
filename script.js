(() => {
  const body = document.body;
  const groups = ['.plane-back', '.plane-mid', '.plane-near'].map((selector) => document.querySelector(selector));
  const chapterCount = document.querySelectorAll('[data-chapter]').length;
  const header = document.querySelector('#site-header');
  const progressBar = document.querySelector('#story-progress > span');
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const query = new URLSearchParams(window.location.search);
  const forcedReduced = query.get('reducedMotion') === '1';
  const screenshotMode = query.get('screenshot') === '1';
  const forcedProgress = query.has('p') ? Number(query.get('p')) : null;
  const isReduced = reducedQuery.matches || forcedReduced;
  const canUseScenes = window.matchMedia('(min-width: 768px)').matches && !isReduced;
  let pointerX = 0;
  let pointerY = 0;
  let ticking = false;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smooth = (value) => { const x = clamp(value, 0, 1); return x * x * (3 - 2 * x); };
  const getPhase = () => {
    if (Number.isFinite(forcedProgress)) return clamp(forcedProgress, 0, 1) * (chapterCount - 1);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp(window.scrollY / maxScroll, 0, 1) * (chapterCount - 1);
  };

  function ensureSceneLoaded(index) {
    if (!canUseScenes || index < 0 || index >= chapterCount) return;
    for (const group of groups) {
      const img = group?.querySelector(`[data-scene="${index}"] img`);
      if (!img || img.getAttribute('src')) continue;
      img.addEventListener('load', () => { if (img.decode) img.decode().catch(() => {}); }, { once: true });
      img.src = img.dataset.planeSrc;
    }
  }

  function manageTextureWindow(phase) {
    if (!canUseScenes) return;
    const current = Math.floor(phase);
    const needed = new Set([clamp(current, 0, chapterCount - 1), clamp(current + 1, 0, chapterCount - 1)]);
    groups.forEach((group) => {
      group?.querySelectorAll('.scene').forEach((scene) => {
        const index = Number(scene.dataset.scene);
        const img = scene.querySelector('img');
        if (!img) return;
        if (needed.has(index)) {
          if (!img.getAttribute('src')) ensureSceneLoaded(index);
        } else if (img.getAttribute('src')) {
          img.removeAttribute('src');
        }
      });
    });
  }

  function paint() {
    ticking = false;
    const phase = getPhase();
    const progress = phase / Math.max(1, chapterCount - 1);
    const viewport = Math.min(window.innerWidth, window.innerHeight);
    const motion = screenshotMode || isReduced || !canUseScenes ? 0 : 1;
    const px = pointerX * motion;
    const py = pointerY * motion;

    if (header) {
      const visible = forcedProgress === null ? window.scrollY > 36 : forcedProgress > .015;
      header.classList.toggle('is-visible', visible);
      header.toggleAttribute('inert', !visible);
      header.setAttribute('aria-hidden', String(!visible));
    }
    if (progressBar) progressBar.style.width = `${progress * 100}%`;

    for (let index = 0; index < chapterCount; index += 1) {
      const local = phase - index;
      let opacity = 0;
      if (local >= -.32 && local < 0) opacity = smooth((local + .32) / .32);
      else if (local >= 0 && local <= .68) opacity = 1;
      else if (local > .68 && local <= 1) opacity = 1 - smooth((local - .68) / .32);

      groups.forEach((group, planeIndex) => {
        const scene = group?.querySelector(`[data-scene="${index}"]`);
        if (!scene) return;
        scene.style.opacity = String(opacity);
        scene.classList.toggle('is-visible', opacity > .015);
        const p = clamp(local, 0, 1);
        scene.style.setProperty('--back-scale', String(1.06 + .08 * p));
        scene.style.setProperty('--mid-scale', String(1 + .25 * p));
        scene.style.setProperty('--near-scale', String(1 + .48 * p));
        scene.style.setProperty('--back-x', `${-px * .006 * viewport}px`);
        scene.style.setProperty('--mid-x', `${px * .016 * viewport}px`);
        scene.style.setProperty('--mid-y', `${-py * .012 * viewport}px`);
        scene.style.setProperty('--near-x', `${px * .027 * viewport}px`);
        scene.style.setProperty('--near-y', `${-py * .02 * viewport}px`);
        scene.style.setProperty('--mid-origin', index === 1 || index === 3 ? '100% 100%' : '0% 100%');
        scene.style.setProperty('--near-origin', index === 1 || index === 3 ? '100% 100%' : '0% 100%');
        scene.dataset.depth = String(planeIndex);
      });
    }

    if (canUseScenes) manageTextureWindow(phase);
    const currentChapter = clamp(Math.round(phase), 0, chapterCount - 1);
    document.querySelectorAll('[data-chapter]').forEach((chapter, index) => chapter.classList.toggle('is-current', index === currentChapter));
  }

  function requestPaint() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(paint);
    }
  }

  if (canUseScenes) {
    body.classList.add('has-parallax');
    manageTextureWindow(getPhase());
  } else {
    body.classList.add('static-scenes');
  }
  paint();
  window.addEventListener('scroll', requestPaint, { passive: true });
  window.addEventListener('resize', requestPaint, { passive: true });

  if (!screenshotMode && !isReduced && canUseScenes && window.matchMedia('(pointer:fine)').matches) {
    window.addEventListener('pointermove', (event) => {
      pointerX = (event.clientX / window.innerWidth - .5) * 2;
      pointerY = (event.clientY / window.innerHeight - .5) * 2;
      body.style.setProperty('--pointer-x', pointerX.toFixed(3));
      body.style.setProperty('--pointer-y', `${((pointerY + 1) / 2 * 100).toFixed(2)}%`);
      requestPaint();
    }, { passive: true });
  }

  document.querySelectorAll('.main-nav a').forEach((link) => {
    link.addEventListener('click', () => document.querySelector('#site-header')?.classList.remove('is-visible'));
  });
  reducedQuery.addEventListener?.('change', () => window.location.reload());
})();
