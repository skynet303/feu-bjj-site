/*
 * FEU BJJ Portugal - Loja (shop) catalogue. Prices are mock/indicative (EUR); change them here.
 * Each line is one kimono: the set (jacket + pants) plus each piece on its own. A set always
 * costs less than its two pieces bought separately (scripts/verify_plan.cjs checks it).
 * Orders open WhatsApp with the item and size filled in - `whatsapp` is the academy number
 * (international format, digits only).
 */
window.BJJ = window.BJJ || {};

(() => {
  const DIR = 'assets/brand/feu/shop/';
  const ADULT = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
  const KIDS = ['M00', 'M0', 'M1', 'M2', 'M3', 'M4'];

  const line = (id, audience, color, prices) => ({
    id,
    audience,
    color,
    sizes: audience === 'kids' ? KIDS : ADULT,
    set: { price: prices.set, image: `${DIR}set-${id}.jpg`, cutout: `${DIR}set-${id}-transparent.png` },
    jacket: { price: prices.jacket, image: `${DIR}gi-${id}-jacket.png` },
    pants: { price: prices.pants, image: `${DIR}gi-${id}-pants.png` },
  });

  window.BJJ.brand.shop = {
    currency: 'EUR',
    whatsapp: '351913239696',
    maxSetPrice: 55,
    lines: [
      line('black-adult', 'adult', 'black', { set: 55, jacket: 36, pants: 26 }),
      line('white-adult', 'adult', 'white', { set: 52, jacket: 34, pants: 24 }),
      line('pink-kids', 'kids', 'pink', { set: 45, jacket: 29, pants: 21 }),
      line('white-kids', 'kids', 'white', { set: 42, jacket: 27, pants: 19 }),
    ],
    // indicative IBJJF-style size chart
    sizeGuide: {
      adult: [
        ['A0', '150-160 cm', '45-55 kg'],
        ['A1', '160-170 cm', '55-70 kg'],
        ['A2', '170-180 cm', '70-85 kg'],
        ['A3', '180-188 cm', '85-100 kg'],
        ['A4', '188-195 cm', '100-115 kg'],
        ['A5', '195+ cm', '115+ kg'],
      ],
      kids: [
        ['M00', '95-110 cm', '15-20 kg'],
        ['M0', '110-120 cm', '20-25 kg'],
        ['M1', '120-130 cm', '25-30 kg'],
        ['M2', '130-140 cm', '30-38 kg'],
        ['M3', '140-150 cm', '38-45 kg'],
        ['M4', '150-160 cm', '45-55 kg'],
      ],
    },
  };
})();
