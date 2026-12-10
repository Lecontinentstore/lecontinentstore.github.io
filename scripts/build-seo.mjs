import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://lecontinentstore.com';
const catalog = 'maillots.html';
const directory = 'maillots';
const generated = '<!-- Généré par scripts/build-seo.mjs -->';
// Fins de ligne Windows ramenées à \n : même résultat sur un PC Windows que sur GitHub.
const read = file => readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n');
const write = (file, content) => writeFileSync(join(root, file), content, 'utf8');
const escape = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const jsonLd = value => `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, '\\u003c')}</script>`;
const eur = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const euros = price => `${eur.format(price)} €`;

const window = {};
runInNewContext(read('produits.js'), { window }, { filename: 'produits.js', timeout: 1000 });
const catalogue = window.PRODUITS;
if (!Array.isArray(catalogue) || !catalogue.length) throw new Error('Catalogue vide ou invalide');
const standardPrice = Number(read('app.js').match(/\bconst PRIX = (\d+(?:\.\d+)?),/)?.[1]);
if (!Number.isFinite(standardPrice)) throw new Error('Prix standard introuvable dans app.js');

const groups = new Map([
  ['afrique', "Sélections d’Afrique"], ['europe', "Sélections d’Europe"],
  ['ameriques', 'Sélections des Amériques'], ['asie', 'Sélections d’Asie et du Moyen-Orient'],
  ['club', 'Clubs'], ['retro', 'Maillots rétro'], ['veste', 'Vestes'],
  ['enfant', 'Ensembles enfant (4 à 14 ans)'], ['bebe', 'Bodys bébé (0 à 24 mois)'],
]);
const names = { enfant: 'Ensemble enfant', bebe: 'Body bébé' };
const seen = new Set();
const products = catalogue.map(product => {
  const { img, pays, version, cat, region, desc, photo, promo, prix, tags = [] } = product;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(img) || seen.has(img)) throw new Error(`Identifiant invalide ou dupliqué : ${img}`);
  seen.add(img);
  const variants = photo ? ['photos'] : ['detoures', 'maillots', 'photos'];
  const image = variants.map(folder => `img/${folder}/${img}.webp`).find(path => existsSync(join(root, path)));
  if (!image) throw new Error(`Image introuvable : ${img}`);
  const group = cat || region;
  const price = promo || prix || standardPrice;
  if (!groups.has(group) || !pays || !Number.isFinite(price) || price <= 0) throw new Error(`Données invalides : ${img}`);
  // vestes : « Veste Brésil rose » (la version commence déjà par « Veste »)
  const name = cat === 'veste' ? `Veste ${pays} ${version.replace(/^Veste /, '')}`
    : [names[cat] || 'Maillot', pays, version].filter(Boolean).join(' ');
  const description = desc || `${name}, dans le rayon « ${groups.get(group)} » du Continent Store à Paris 10e. Contactez la boutique pour connaître les tailles disponibles.`;
  const route = `/${directory}/${img}.html`;
  const message = cat === 'veste' ? `Bonjour, je veux la ${name.charAt(0).toLowerCase()}${name.slice(1)} (${euros(price)}). Elle est disponible ?`
    : `Bonjour, je veux le ${name.charAt(0).toLowerCase()}${name.slice(1)} (${euros(price)}). Il est disponible ?`;
  return {
    img, group, name, description, hasDescription: Boolean(desc), image, route, price, promo,
    normalPrice: prix || standardPrice, special: tags.includes('special'),
    imageSrc: `/${image}${photo ? `?v=${photo}` : ''}`,
    orderUrl: `https://wa.me/33751221206?text=${encodeURIComponent(message)}`,
    url: origin + route,
  };
});

const template = read('scripts/catalogue.template.html');
const catalogStyle = template.match(/<style>\n([\s\S]+?)<\/style>/)[1];
const priceMarkup = p => `<p class="pr">${p.promo ? `<s>${euros(p.normalPrice)}</s> ` : ''}<b>${euros(p.price)}</b>${p.promo ? ' <em>promo</em>' : ''}${p.special ? ' · édition spéciale' : ''}</p>`;
const imageMarkup = (p, lazy = false) => `<img src="${p.imageSrc}" alt="${escape(p.name)}" width="300" height="300"${lazy ? ' loading="lazy"' : ''}>`;
const whatsapp = p => `<a href="${escape(p.orderUrl)}" rel="nofollow">Commander sur WhatsApp</a>`;

mkdirSync(join(root, directory), { recursive: true });
for (const file of readdirSync(join(root, directory))) {
  if (file.endsWith('.html') && !seen.has(file.slice(0, -5)) && read(`${directory}/${file}`).includes(generated)) {
    unlinkSync(join(root, directory, file));
  }
}

for (const p of products) {
  const meta = `${p.name} · ${euros(p.price)}. Photo, détails et commande auprès du Continent Store à Paris 10e.`;
  const offer = { '@type': 'Offer', url: p.url, price: p.price, priceCurrency: 'EUR', seller: { '@type': 'Organization', name: 'Le Continent Store' } };
  const schema = {
    '@context': 'https://schema.org', '@type': 'Product', sku: p.img, name: p.name,
    description: p.description, image: [`${origin}/${p.image}`], url: p.url, offers: offer,
  };
  write(p.route.slice(1), `<!doctype html>
${generated}
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(p.name)} · Le Continent Store</title>
<meta name="description" content="${escape(meta)}">
<link rel="canonical" href="${p.url}">
<meta property="og:url" content="${p.url}">
<meta property="og:title" content="${escape(p.name)}">
<meta property="og:description" content="${escape(meta)}">
<meta property="og:image" content="${origin}/${p.image}">
<link rel="icon" type="image/png" href="/img/logo/favicon.png">
<style>
${catalogStyle}.product{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px;max-width:820px}.product article{display:contents}.product img{max-width:420px}
</style>
${jsonLd(schema)}
</head>
<body>
<header><nav aria-label="Fil d’Ariane"><a href="/">Le Continent Store</a><a href="/${catalog}">Tous les maillots</a></nav></header>
<main>
<h1>${escape(p.name)}</h1>
<div class="product"><article>
${imageMarkup(p)}
<div>
${priceMarkup(p)}
<p>${escape(p.description)}</p>
<p>Disponibilité et tailles à confirmer auprès de la boutique.</p>
<p><a href="/?maillot=${p.img}#pays">Voir les tailles et les options dans la boutique</a></p>
<p>${whatsapp(p)}</p>
</div>
</article></div>
</main>
<footer><p>Le Continent Store · 45 rue du Château d’Eau, 75010 Paris</p></footer>
</body>
</html>
`);
}

const sections = [...groups].map(([group, label], index) => {
  const items = products.filter(p => p.group === group);
  const cards = items.map(p => `<article>${imageMarkup(p, true)}
<h3><a href="${p.route}">${escape(p.name)}</a></h3>${priceMarkup(p)}${p.hasDescription ? `<p class="d">${escape(p.description)}</p>` : ''}${whatsapp(p)}</article>`).join('\n');
  return `<section id="s${index}"><h2>${escape(label)} (${items.length})</h2><div class="g">\n${cards}\n</div></section>`;
});
const list = {
  '@context': 'https://schema.org', '@type': 'ItemList', name: 'Catalogue du Continent Store',
  numberOfItems: products.length,
  itemListElement: products.map((p, index) => ({ '@type': 'ListItem', position: index + 1, url: p.url })),
};
write(catalog, template.replaceAll('@@COUNT@@', String(products.length))
  .replace('@@ITEM_LIST@@', () => jsonLd(list))
  .replace('@@NAV@@', () => [...groups.values()].map((label, index) => `<a href="#s${index}">${escape(label)}</a>`).join(''))
  .replace('@@CATALOGUE@@', () => sections.join('\n')));

// Les pages qui commencent par « _ » (brouillons comme _proto.html) ne vont pas dans le sitemap.
const nonPublic = /^(?:404|google[0-9a-f]+|_.*)\.html$/i;
const pages = readdirSync(root).filter(file => file.endsWith('.html') && !nonPublic.test(file)).sort()
  .map(file => file === 'index.html' ? '/' : `/${file}`);
const routes = [...pages, ...products.map(p => p.route).sort()];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map(route => `  <url><loc>${escape(origin + route)}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`${pages.length} pages publiques, ${products.length} produits, ${routes.length} URL dans le sitemap.`);
