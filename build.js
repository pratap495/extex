const fs = require('node:fs');
const path = require('node:path');
fs.mkdirSync('dist/assets', { recursive: true });
fs.cpSync(path.resolve('assets/website-photos'), path.resolve('dist/assets/website-photos'), { recursive: true });
// Remove old generated files so deleted pages cannot remain reachable locally.
for (const name of fs.readdirSync('dist')) {
  if (name.endsWith('.html')) fs.rmSync(path.join('dist', name), { force: true });
}
const pages = ['index.html', 'about.html', 'blogs.html', 'gallery.html', 'aluminium-profile-selection.html', 'aluminium-extrusion-explained.html', 'custom-aluminium-profile-design.html', 'aluminium-profile-cutting-guide.html', ...require('./generate-pages.js')];
for (const name of [...pages, 'styles.css', 'fonts.css']) fs.copyFileSync(name, path.join('dist', name));
const assetUrl = (device, area, key) => {
  const directory = path.join('assets', 'website-photos', device, area);
  const extension = ['.jpg', '.jpeg', '.png', '.webp'].find(ext => fs.existsSync(path.join(directory, key + ext)));
  return extension ? `assets/website-photos/${device}/${area}/${key}${extension}` : null;
};
function responsiveImage(imageTag, area, key) {
  const mobile = assetUrl('mobile', area, key);
  const tablet = assetUrl('tablet', area, key);
  const desktop = assetUrl('desktop', area, key);
  if (!mobile || !tablet || !desktop) return imageTag;
  const className = imageTag.match(/\bclass=(['"])(.*?)\1/i)?.[2] || '';
  const pictureClass = `${className} responsive-photo`.trim();
  const image = imageTag.replace(/\bsrc=(['"])[^'"]*\1/i, `src="${desktop}"`);
  return `<picture class="${pictureClass}"><source media="(max-width: 600px)" srcset="${mobile}"><source media="(max-width: 1024px)" srcset="${tablet}">${image}</picture>`;
}
function replaceClassImage(html, className, area, key, index = 0) {
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`<img\\b(?=[^>]*\\bclass=(['"])[^'"]*\\b${escaped}\\b[^'"]*\\1)[^>]*>`, 'gi');
  let current = 0;
  return html.replace(pattern, image => current++ === index ? responsiveImage(image, area, key) : image);
}
function replaceIdImage(html, id, area, key) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(id="${escaped}"[\\s\\S]{0,1600}?)(<img\\b[^>]*>)`, 'i');
  return html.replace(pattern, (match, prefix, image) => prefix + responsiveImage(image, area, key));
}
const productPhotoNumbers = {profiles:'1',pipes:'2',tubes:'3',rods:'4',plates:'5',railing:'6',motors:'7','floor-strips':'8','office-partition':'9',extrusions:'10',industrial:'11','solar-sections':'12'};
const pageBanners = {index:'01',about:'02',products:'03',capabilities:'04','partners-procurement':'05','sales-marketing':'06',gallery:'07'};
for (const page of pages) {
  const output = path.join('dist', page);
  let html = fs.readFileSync(output, 'utf8');
  html = html.replace(/styles\.css(?:\?v=[^"']*)?/g, 'styles.css?v=20261201-34');
  html = html.replace(/assets\/homepage\.js(?:\?v=[^"']*)?/g, 'assets/homepage.js?v=20261201-1');
  html = html.replace(/(>[^<]*?) \?(?=<\/a>)/g, '$1 &#8599;').replace(/(<span\b[^>]*>)\?(<\/span>)/g, '$1&#8599;$2');
  const slug = path.basename(page, '.html');
  if (['partners-procurement', 'sales-marketing'].includes(slug)) html = html.replace('<body', '<body data-partners-page="true"');
  if (productPhotoNumbers[slug]) html = html.replace('<body', '<body data-product-detail="true"');
  const banner = pageBanners[slug] || (productPhotoNumbers[slug] ? '03' : '');
  if (banner) html = replaceClassImage(html, slug === 'index' ? 'hero-image' : 'about-hero-image', 'banners', banner);
  html = html.replace(/(<a class="logo"[^>]*>)(<img\b[^>]*>)(<\/a>)/i, (match, open, image, close) => open + responsiveImage(image, 'logos', 'logo') + close);
  html = html.replace(/(<div class="container footer-contact">[\s\S]{0,300}?<a\b[^>]*>)(<img\b[^>]*>)(<\/a>)/i, (match, open, image, close) => open + responsiveImage(image, 'logos', 'logo') + close);
  if (slug === 'index') {
    for (const device of ['desktop','tablet','mobile']) {
      html = html.replaceAll(`assets/about-home-${device}.jpg`, assetUrl(device, 'home', 'about-us'));
    }
    for (const [id, number] of Object.entries(productPhotoNumbers)) html = replaceIdImage(html, `home-product-${id}`, 'products', number);
    for (const [position, key] of ['1-discuss-your-requirements','2-explore-design-materials','3-manufacturing-fabrication'].entries()) {
      const pattern = /(<article class="process-card[\s\S]*?<div class="ribbon-image">)(<img\b[^>]*>)/g;
      let current = 0;
      html = html.replace(pattern, (match, prefix, image) => current++ === position ? prefix + responsiveImage(image, 'home-process', key) : match);
    }
  }
  if (slug === 'products') {
    for (const [id, number] of Object.entries({...productPhotoNumbers, solar:'12'})) html = replaceIdImage(html, id, 'products', number);
  }
  if (productPhotoNumbers[slug]) html = replaceClassImage(html, 'detail-main-image', 'products', productPhotoNumbers[slug]);
  if (slug === 'capabilities') {
    for (const [id, number] of Object.entries({cutting:'1',fabrication:'2','profile-design':'3',extrusion:'4','custom-manufacturing':'5'})) html = replaceIdImage(html, id, 'capabilities', number);
  }
  if (slug === 'about') html = replaceClassImage(html, 'company-main-image', 'company', 'about-us');
  if (slug === 'partners-procurement') html = replaceClassImage(html, 'business-image', 'partners', 'partners-procurement');
  if (slug === 'partners-procurement') html = html.replace(/(<div class="reveal">)([\s\S]*?)(<picture\b[^>]*>[\s\S]*?<img\b[^>]*class="business-image"[^>]*>[\s\S]*?<\/picture>)/, '$1$3$2');
  if (slug === 'sales-marketing') html = replaceClassImage(html, 'business-image', 'sales', 'sales-marketing');
  if (slug === 'sales-marketing') html = html.replace(/(<div class="reveal">)([\s\S]*?)(<picture\b[^>]*>[\s\S]*?<img\b[^>]*class="business-image"[^>]*>[\s\S]*?<\/picture>)/, '$1$3$2');
  fs.writeFileSync(output, html);
}
// Keep a clean, dedicated About route as well as the direct about.html file.
// This prevents an About navigation from resolving to the homepage on static hosts.
fs.mkdirSync(path.join('dist', 'about'), { recursive: true });
const aboutRouteHtml = fs.readFileSync(path.join('dist', 'about.html'), 'utf8').replace('<head>', '<head><base href="/">');
fs.writeFileSync(path.join('dist', 'about', 'index.html'), aboutRouteHtml);
fs.mkdirSync(path.join('dist', 'login'), { recursive: true });
const loginRouteHtml = fs.readFileSync('login.html', 'utf8').replace('<head>', '<head><base href="/">');
fs.writeFileSync(path.join('dist', 'login', 'index.html'), loginRouteHtml);
fs.copyFileSync('assets/homepage.js', 'dist/assets/homepage.js');
fs.cpSync('assets/hero-videos', 'dist/assets/hero-videos', { recursive: true });
for (const name of ['favicon.ico', 'favicon.png']) { fs.copyFileSync(path.join('assets', name), path.join('dist', name)); fs.copyFileSync(path.join('assets', name), path.join('dist/assets', name)); }
// Remove the obsolete browser entrypoint from earlier local builds.
fs.rmSync('dist/app.js', { force: true });
const html = pages.map(name => fs.readFileSync(name, 'utf8')).join('\n');
const css = fs.readFileSync('styles.css', 'utf8');
const assets = new Set([...`${html}\n${css}`.matchAll(/assets\/([\w.-]+\.(?:webp|jpe?g|png|gif|svg))/gi)].map(match => match[1]));
for (const name of assets) fs.copyFileSync(path.join('assets', name), path.join('dist/assets', name));
for (const name of fs.readdirSync('assets').filter(name => name.endsWith('.ttf'))) fs.copyFileSync(path.join('assets', name), path.join('dist/assets', name));
console.log(`Built ${pages.length} pages with ${assets.size} local image assets in dist/.`);
