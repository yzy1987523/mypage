// ───────────────────────────────────────────────────────────────────
// Project data + DOM hydration.
// Each project has a title, description, link, and a media preview slot
// (we render a CSS-animated gradient as a stand-in for a real video).
// ───────────────────────────────────────────────────────────────────

export const PROJECTS = [
  {
    num: '01',
    title: 'Aurora Chain',
    desc: 'A consumer-grade on-chain social graph built on a custom rollup. Shipped a creator dashboard used by 12k+ creators in beta.',
    link: '#',
    media: {
      // 3 colour stops drive the placeholder gradient animation
      stops: ['#cdd3df', '#A0A5B1', '#8a90a0'],
      label: 'Aurora Chain · demo reel',
    },
  },
  {
    num: '02',
    title: 'Tundra Pay',
    desc: 'Cross-border settlement layer for emerging markets. Reduced average transaction cost by 73% versus the prior provider.',
    link: '#',
    media: {
      stops: ['#b6bcc9', '#A0A5B1', '#9aa1af'],
      label: 'Tundra Pay · flow walkthrough',
    },
  },
  {
    num: '03',
    title: 'Polaris Studio',
    desc: 'Design system and component library for a portfolio of crypto products. Adopted across four internal teams within six weeks.',
    link: '#',
    media: {
      stops: ['#d4dae6', '#A0A5B1', '#8a91a1'],
      label: 'Polaris Studio · system tour',
    },
  },
];

/**
 * Hydrate project sections with data.
 * - Sets text content for title / desc / num / link
 * - Renders the placeholder media gradient into each .project-media slot
 */
export function hydrateProjects() {
  const cards = document.querySelectorAll('[data-project-card]');
  cards.forEach((card, idx) => {
    const project = PROJECTS[idx];
    if (!project) return;

    const titleEl = card.querySelector('[data-project-title]');
    const descEl = card.querySelector('[data-project-desc]');
    const linkEl = card.querySelector('[data-project-link]');
    const numEl = card.querySelector('.project-num');
    const mediaEl = card.querySelector('[data-project-media]');

    if (titleEl) titleEl.textContent = project.title;
    if (descEl) descEl.textContent = project.desc;
    if (linkEl) {
      linkEl.href = project.link;
      linkEl.setAttribute('aria-label', `Open ${project.title} case study`);
    }
    if (numEl) numEl.textContent = project.num;

    if (mediaEl) {
      const { stops, label } = project.media;
      mediaEl.style.setProperty('--c1', stops[0]);
      mediaEl.style.setProperty('--c2', stops[1]);
      mediaEl.style.setProperty('--c3', stops[2]);
      mediaEl.innerHTML = `
        <span class="media-grid"></span>
        <span class="media-glow"></span>
        <span class="media-label">${label}</span>
      `;
    }
  });
}