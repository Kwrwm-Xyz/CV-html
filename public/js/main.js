// Shared behaviour for every page: mobile nav, footer year, skill bars, print button.
document.addEventListener('DOMContentLoaded', () => {
  // Footer year
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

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
