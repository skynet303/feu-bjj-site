/*
 * FEU BJJ Portugal edition (Pinhal Novo, Palmela): Português de Portugal, gi-white + black-belt theme.
 * Loaded instead of js/brand/default.js by feu.html (and dist/feu-bjj/index.html).
 */
window.BJJ = window.BJJ || {};

window.BJJ.brand = {
  hideCredits: true,
  id: 'feu',
  name: 'FEU BJJ',
  tagline: 'Treino em Casa',
  taglines: { shop: 'Loja Oficial', techniques: 'Técnicas' }, // line under the logo per page (nav key)
  locale: 'pt-PT',
  voiceLang: 'pt-PT',
  theme: 'feu',
  logo: 'assets/brand/feu/logo.png',
  heroLogo: 'assets/brand/feu/logo-hero.png',
  // transparent padding baked around the mark (fractions of the mark height, scripts/brand_assets.py)
  heroLogoPad: { top: 0.06, bottom: 0.18, x: 0.12 },
  logoOnDark: 'assets/brand/feu/logo-on-dark.png',
  title: 'FEU BJJ Portugal · Treino em Casa',
  storagePrefix: 'feu.',
  sw: 'sw.js',
  hideCompare: true,
  // the academy's own page (the free class, timetable, prices, where we are), from this one: the logo,
  // the shop's last card and the students' door lead back there
  siteUrl: 'landing/index.html',
  // Students' area (js/core/access.js): the home training and the settings open with the academy's
  // password, for its students and the Mestre; the shop stays open. Only the hash of the (temporary)
  // password is here: BJJ.access.hash('<password>'), lower-cased; the password itself is in
  // docs/app/area-de-alunos.md.
  access: { hash: '8a5e8a8d2b8fe', open: ['loja'] },
  // living gi-fabric background: threads ink in around the mouse and sparse crossings light up
  // as stars, tracing a fading constellation along the path (js/ui/fabric.js). No zoom - a
  // magnifying lens made the threads slide under the cursor and felt dizzy.
  fabric: { radius: 58, life: 900, ink: 'rgba(60, 40, 20, 0.045)', star: 'rgba(150, 24, 18, 0.12)' },
  // Loading screen: the master's stance bounce, played once from a sprite sheet
  // (regenerate with scripts/make_intro_sprite.py - it prints these numbers)
  splash: {
    sprite: 'assets/brand/feu/intro-master.jpg',
    frames: 28,
    cols: 7,
    frameW: 360,
    frameH: 640,
    frameMs: 100,
    logo: 'assets/brand/feu/logo-on-black.png',
    logoPad: 0.08,
    title: 'FEU BJJ Portugal',
    subtitle: 'Treino em Casa',
  },
  confetti: ['#d90e14', '#b00b10', '#0a0a0a', '#f6f2eb', '#ffffff', '#c9a227'],
  // Category dots: readable on both the gi-white pages and the black training screen.
  categoryColors: {
    guard: '#d90e14',
    passing: '#c08a1e',
    submissions: '#8c4a9e',
    takedowns: '#3a6ea5',
    escapes: '#3f8f5a',
    movement: '#1f8a8a',
  },
  links: [
    { label: 'Instagram @feu_jiujitsu_portugal', url: 'https://www.instagram.com/feu_jiujitsu_portugal' },
    { label: 'Rua Infante Dom Henrique 123, Pinhal Novo', url: 'https://www.google.com/maps/search/?api=1&query=Rua+Infante+Dom+Henrique+123%2C+2955-401+Pinhal+Novo' },
  ],
  // "A academia" section on the Sessões page (js/ui/academy.js): timetable in Lisbon time,
  // contacts, address and the head instructor. Times are 24h, days 1 = Monday ... 7 = Sunday.
  academy: {
    instructor: { name: 'Carlos Prates', belt: 'black' },
    address: {
      street: 'Rua Infante Dom Henrique 123',
      town: '2955-401 Pinhal Novo',
      note: 'Em frente ao forno (padaria)',
      maps: 'https://www.google.com/maps/search/?api=1&query=Rua+Infante+Dom+Henrique+123%2C+2955-401+Pinhal+Novo',
    },
    phones: ['+351 913 239 696', '+351 910 057 761'],
    instagram: { handle: '@feu_jiujitsu_portugal', url: 'https://www.instagram.com/feu_jiujitsu_portugal' },
    timeZone: 'Europe/Lisbon',
    classes: [
      { days: [1, 3, 5], start: '21:00', end: '22:30' },
      { days: [2, 4], start: '07:00', end: '08:00' },
    ],
  },
  // Brand copy - overrides the generic pt-PT strings.
  strings: {
    'home.pill': 'FEU BJJ Portugal · Pinhal Novo',
    'home.title': () => 'Treina em casa. <span class="grad">Volta ao tatami mais forte.</span>',
    'home.lead': ({ drills, minutes }) =>
      `${drills} exercícios de jiu-jitsu sem equipamento para os alunos da FEU BJJ Portugal treinarem fora das aulas. Sessões de ${minutes} minutos que seguem sozinhas até ao fim: vídeo do movimento, dicas, cronómetro, sons e treinador por voz. Nenhuma ronda se repete.`,
    'footer.made':
      'Feito com ❤️ para os alunos da FEU BJJ, para treinarem fora do tatami. Em caso de dúvida sobre um movimento, pergunta ao teu professor na próxima aula.',
    'access.lead':
      'O treino em casa (sessões, técnicas e biblioteca de exercícios) é para os alunos e o Mestre da FEU. Entra com a palavra-passe da academia.',
    'access.wrong': 'Palavra-passe errada. Pede-a ao Mestre ou na academia.',
  },
};
