const targets = '[data-motion="hero-copy"], [data-motion="hero-visual"], [data-motion="section"], [data-motion="section-item"]';
const formatCount = new Intl.NumberFormat('en-US');
const countDuration = 740;
const countInterval = 1000 / 30;

function animateCounts(group, onFinish) {
  const entries = Array.from(group.querySelectorAll('[data-count]'), (node) => {
    const finalText = node.textContent.trim();
    const total = Number(finalText.replaceAll(',', ''));
    const start = Math.floor(total * 0.7);
    const base = node.ownerDocument.createElement('span');
    const display = node.ownerDocument.createElement('span');
    base.setAttribute('data-count-base', '');
    base.textContent = finalText;
    display.setAttribute('data-count-current', '');
    display.setAttribute('aria-hidden', 'true');
    display.textContent = formatCount.format(start);
    node.replaceChildren(base, display);
    return { node, display, finalText, total, start };
  });

  let started;
  let updated = -Infinity;
  let frame = requestAnimationFrame(tick);

  function finish() {
    cancelAnimationFrame(frame);
    for (const { node, finalText } of entries) node.textContent = finalText;
    onFinish(finish);
  }

  function tick(now) {
    started ??= now;
    const progress = (now - started) / countDuration;
    if (progress >= 1) {
      finish();
      return;
    }
    if (now - updated >= countInterval) {
      const fraction = 1 - (1 - progress) ** 3;
      for (const { display, total, start } of entries) {
        display.textContent = formatCount.format(Math.round(start + (total - start) * fraction));
      }
      updated = now;
    }
    frame = requestAnimationFrame(tick);
  }

  return finish;
}

export function initMotion(root = document) {
  const elements = [...root.querySelectorAll(targets)];
  const prompt = root.querySelector?.('.terminal-idle');
  const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const activeCounts = new Set();
  const observer = typeof globalThis.IntersectionObserver === 'function'
    ? new IntersectionObserver(onIntersection, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
    : null;

  for (const group of root.querySelectorAll('[data-motion-stagger]')) {
    const items = group.querySelectorAll('[data-motion="section-item"]');
    items.forEach((item, index) => item.style.setProperty('--motion-delay', `${Math.min(index * 30, 120)}ms`));
  }

  function onIntersection(entries) {
    if (preference?.matches || root.hidden) return;
    for (const { target, isIntersecting } of entries) {
      if (target === prompt) {
        prompt.toggleAttribute('data-cursor-visible', isIntersecting);
        continue;
      }
      if (!isIntersecting || target.hasAttribute('data-motion-state')) continue;
      observer.unobserve(target);
      target.setAttribute('data-motion-state', 'entering');
      if (target.hasAttribute('data-count-group')) {
        activeCounts.add(animateCounts(target, (finish) => activeCounts.delete(finish)));
      }
    }
  }

  function observePending() {
    if (!observer || root.hidden) return;
    if (prompt) observer.observe(prompt);
    for (const element of elements) {
      if (!element.hasAttribute('data-motion-state')) observer.observe(element);
    }
  }

  function finishCounts() {
    for (const finish of activeCounts) finish();
  }

  function suspend() {
    observer?.disconnect();
    prompt?.removeAttribute('data-cursor-visible');
    finishCounts();
  }

  function showImmediately() {
    suspend();
    for (const element of elements) element.setAttribute('data-motion-state', 'complete');
  }

  function onPreferenceChange(event) {
    if (event.matches) showImmediately();
    else observePending();
  }

  function onVisibilityChange() {
    if (root.hidden) suspend();
    else if (!preference?.matches) observePending();
  }

  function onAnimationEnd(event) {
    if (event.target.getAttribute('data-motion-state') === 'entering') {
      event.target.setAttribute('data-motion-state', 'complete');
    }
  }

  root.addEventListener('animationend', onAnimationEnd);
  root.addEventListener('visibilitychange', onVisibilityChange);
  preference?.addEventListener('change', onPreferenceChange);
  if (preference?.matches) showImmediately();
  else observePending();

  return () => {
    showImmediately();
    preference?.removeEventListener('change', onPreferenceChange);
    root.removeEventListener('animationend', onAnimationEnd);
    root.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
