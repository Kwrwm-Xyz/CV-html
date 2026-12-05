// Shared behaviour for every page: mobile nav, footer year, skill bars, print button.
document.addEventListener('DOMContentLoaded', () => {
  // Footer year
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // Clouds: several clouds of different sizes drifting slowly across the sky
  const rnd = (min, max) => min + Math.random() * (max - min);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.top-container, .sky-page').forEach((sky) => {
    sky.querySelectorAll('.cloud').forEach((c) => c.remove());
    const small = window.innerWidth < 680;
    const isHero = sky.classList.contains('top-container');
    const count = small ? 3 : 5;
    // On the hero, measure where the name and mountain are (relative to the hero)
    const skyTop = sky.getBoundingClientRect().top;
    const relTop = (sel, edge) => {
      const el = sky.querySelector(sel);
      return el ? el.getBoundingClientRect()[edge] - skyTop : 0;
    };
    const nameBottom = relTop('h1', 'bottom');
    const mountainTop = relTop('.mountain', 'top');
    for (let i = 0; i < count; i++) {
      const depth = Math.random();                       // 0 = far, 1 = near
      const w = (small ? 90 : 130) + depth * (small ? 70 : 140);
      const h = w * 0.39;                                // cloud.png aspect ratio
      let top;
      if (!isHero) top = `${rnd(0, 12)}%`;
      // first cloud: only its upper part drifts behind the bottom of the name
      else if (i === 0) top = `${nameBottom - h * rnd(0.25, 0.4)}px`;
      // the rest drift around the mountain peak and pass behind it
      else top = `${mountainTop - h * 0.6 + rnd(0, small ? 60 : 110)}px`;
      const dur = 140 - depth * 60;                      // near clouds move faster
      const cloud = document.createElement('img');
      cloud.src = 'images/cloud.png';
      cloud.alt = '';
      cloud.className = 'cloud';
      cloud.setAttribute('aria-hidden', 'true');
      cloud.style.setProperty('--w', `${w}px`);
      cloud.style.setProperty('--o', (0.7 + depth * 0.3).toFixed(2));
      cloud.style.setProperty('--dur', `${dur}s`);
      // spread clouds evenly across the sky so it never looks empty
      const vw = window.innerWidth;
      // name cloud starts somewhere under the name; others spread across the sky
      const spot = isHero && i === 0 ? (vw * rnd(0.2, 0.5) + 320) / (vw + 360) : (i + rnd(0, 0.6)) / count;
      cloud.style.setProperty('--delay', `${-spot * dur}s`);
      cloud.style.setProperty('--top', top);
      if (calm) cloud.style.left = `${rnd(0, 80)}%`;
      sky.prepend(cloud);
    }
  });

  // Flying birds: silhouettes with flapping wings that cross the sky
  const WINGS_UP = 'M50,34 C42,20 26,6 4,2 C18,14 30,30 46,40 L54,40 C70,30 82,14 96,2 C74,6 58,20 50,34 Z';
  const WINGS_LEVEL = 'M50,34 C40,28 24,24 2,26 C18,32 32,38 46,40 L54,40 C68,38 82,32 98,26 C76,24 60,28 50,34 Z';
  const WINGS_DOWN = 'M50,34 C42,38 30,48 14,58 C26,54 36,46 46,40 L54,40 C64,46 74,54 86,58 C70,48 58,38 50,34 Z';
  const rand = (min, max) => min + Math.random() * (max - min);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('.sky-birds').forEach((sky) => {
    const count = window.innerWidth < 680 ? 4 : 7;
    for (let i = 0; i < count; i++) {
      const depth = Math.random();                 // 0 = far away, 1 = close
      const size = 24 + depth * 26;                // closer birds are bigger
      const dur = 38 - depth * 16;                 // ...and cross faster
      const flap = rand(0.45, 0.75) - depth * 0.1; // seconds per wing beat

      const bird = document.createElement('div');
      bird.className = 'bird';
      bird.style.top = `${rand(2, 11)}%`;
      bird.style.opacity = (0.45 + depth * 0.45).toFixed(2);
      bird.style.setProperty('--size', `${size}px`);
      bird.style.setProperty('--dur', `${dur}s`);
      bird.style.setProperty('--delay', `${-rand(0, dur)}s`);
      bird.style.setProperty('--bob', `${rand(2.5, 4.5)}s`);
      if (reduceMotion) bird.style.left = `${rand(5, 90)}%`;

      bird.innerHTML = `
        <svg viewBox="0 0 100 60" aria-hidden="true">
          <path fill="currentColor" d="${WINGS_LEVEL}">
            ${reduceMotion ? '' : `<animate attributeName="d" dur="${flap.toFixed(2)}s" begin="-${rand(0, 1).toFixed(2)}s"
              repeatCount="indefinite" values="${WINGS_UP};${WINGS_LEVEL};${WINGS_DOWN};${WINGS_LEVEL};${WINGS_UP}"/>`}
          </path>
          <ellipse cx="50" cy="39" rx="7" ry="3.5" fill="currentColor"/>
          <circle cx="58.5" cy="37" r="3" fill="currentColor"/>
          <path d="M44,38 L35,35.5 L37,41.5 Z" fill="currentColor"/>
        </svg>`;
      sky.appendChild(bird);
    }
  });

  // Mobile navigation toggle
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => links.classList.remove('open'))
    );
  }

  // Animate skill bars when they scroll into view
  const skills = document.querySelectorAll('.skill');
  const fill = (el) => { el.querySelector('.bar i').style.width = `${el.dataset.level}%`; };
  skills.forEach((el) => { el.querySelector('span').dataset.pct = `${el.dataset.level}%`; });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          fill(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });
    skills.forEach((s) => observer.observe(s));
  } else {
    skills.forEach(fill);
  }

  // "Download CV" → browser print dialog (Save as PDF)
  const printBtn = document.getElementById('printCv');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      skills.forEach(fill);
      window.print();
    });
  }
});
