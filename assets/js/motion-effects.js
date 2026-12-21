import { animate, hover, spring, stagger } from './vendor/motion.js';

// Optional enhancement. The final pose and all content are present in HTML/CSS.
const rest = 'rotateX(11deg) rotateY(-16deg) rotateZ(-10deg)';
const soft = { type: spring, visualDuration: .32, bounce: .1 };

function instrument(scene, signal) {
  const dial = scene.querySelector('.dial');
  const plates = [...dial.querySelectorAll('img')];
  const glint = document.createElement('span');
  glint.className = 'glint';
  dial.append(glint);
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let visible = false, assembled = false, frame = 0, reset;
  let assembly = [];

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    assembly.forEach(animation => animation.complete());
    assembly = [];
    reset?.stop();
    dial.style.removeProperty('transform');
    glint.style.removeProperty('transform');
  }
  function show() {
    if (assembled || !visible || document.hidden) return;
    assembled = true;
    const compact = !fine.matches || scene.clientWidth < 380;
    assembly = plates.map((plate, i) => {
      const turn = [25, -48, 16][i] * (compact ? .56 : 1);
      const depth = compact ? 0 : [0, 40, 85][i];
      return animate(plate, { transform: [
        'translateZ(' + depth + 'px) rotate(' + turn + 'deg) scale(1.035)',
        'translateZ(0px) rotate(0deg) scale(1)'
      ] }, { duration: 1.52, delay: i * .1, ease: [.18, .72, .12, 1] });
    });
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) show();
    else settle();
  });
  observer.observe(scene);
  document.addEventListener('visibilitychange', () => document.hidden ? settle() : show(), { signal });

  let x, y;
  scene.addEventListener('pointermove', event => {
    if (!fine.matches || !visible || event.pointerType === 'touch') return;
    x = event.clientX;
    y = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      reset?.stop();
      const bounds = scene.getBoundingClientRect();
      const u = (x - bounds.left) / bounds.width - .5;
      const v = (y - bounds.top) / bounds.height - .5;
      dial.style.transform = 'rotateX(' + (11 - v * 10) + 'deg) rotateY(' + (-16 + u * 13) + 'deg) rotateZ(-10deg)';
      glint.style.transform = 'translate(' + u * 18 + '%, ' + v * 16 + '%)';
    });
  }, { signal, passive: true });
  scene.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!visible || !fine.matches) return;
    reset = animate(dial, { transform: rest }, soft);
    glint.style.removeProperty('transform');
  }, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    settle();
    glint.remove();
  });
}

export function enhance(signal) {
  const scene = document.querySelector('.instrument');
  if (scene && 'IntersectionObserver' in window) instrument(scene, signal);
  const active = new Set();
  function play(nodes, frames, options) {
    const animation = animate(nodes, frames, options);
    active.add(animation);
    animation.then(() => active.delete(animation));
  }
  function enter(nodes, delay = 0) {
    play(nodes, { opacity: [.66, 1], transform: ['translateY(7px)', 'translateY(0px)'] },
      { duration: .24, ease: [.2, .78, .35, 1], delay });
  }
  document.querySelector('[data-menu]')?.addEventListener('menu:open', event => {
    enter(event.target.querySelectorAll('li'), stagger(.025));
  }, { signal });
  document.addEventListener('calculation:change', event => enter(event.target), { signal });
  document.addEventListener('toggle', event => {
    if (event.target.matches('.schedule-day[open]')) enter(event.target.querySelector('ol'));
  }, { signal, capture: true });
  const books = document.querySelectorAll('.book');
  const stopHover = books.length && hover(books, book => {
    const cover = book.querySelector('img');
    play(cover, { transform: 'rotateY(-13deg) translateY(-5px)' }, soft);
    return () => play(cover, { transform: 'rotateY(0deg) translateY(0px)' }, soft);
  });
  let observer;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target);
        enter(entry.target);
      }
    }, { rootMargin: '0px 0px -5%' });
    document.querySelectorAll('[data-reveal]').forEach(node => observer.observe(node));
  }
  signal.addEventListener('abort', () => {
    observer?.disconnect();
    if (stopHover) stopHover();
    for (const animation of active) animation.complete();
    books.forEach(book => book.querySelector('img').style.removeProperty('transform'));
  });
}
