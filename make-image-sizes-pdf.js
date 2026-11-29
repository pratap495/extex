const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');

const audit = JSON.parse(fs.readFileSync('image-sizes-audit.json', 'utf8'));
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanSize = value => String(value).replace(/[^\x00-\x7F]+/g, 'x');
const title = file => file === 'index.html' ? 'Home' : file.replace('.html', '').split('-').map(s => s[0].toUpperCase() + s.slice(1)).join(' ');
function label(img) {
  const selector = `${img.cls} ${img.parent}`;
  if (/hero-image/.test(selector)) return 'Page banner';
  if (/company-detail-image/.test(selector)) return 'Overlapping detail photo';
  if (/company-main-image|about-main|detail-main-image|business-image/.test(selector)) return 'Main content photo';
  if (/product-image/.test(selector)) return 'Product photo';
  if (/capability/.test(selector)) return 'Service photo';
  if (/industry-card/.test(selector)) return 'Industry photo';
  if (/ribbon-image/.test(selector)) return 'Process photo';
  if (/why-layout/.test(selector)) return 'Benefits photo';
  if (/company-why-visual/.test(selector)) return 'Equipment photo';
  if (/logo/.test(selector)) return /ftrlogo/.test(img.src) ? 'Footer logo' : 'Header logo';
  return 'Gallery photo';
}
function card(img, desktop, tablet, mobile) {
  const imagePath = path.resolve(img.src);
  if (!imagePath.startsWith(process.cwd() + path.sep) || !fs.existsSync(imagePath)) throw new Error(`Missing image: ${img.src}`);
  const mime = path.extname(imagePath) === '.png' ? 'image/png' : 'image/webp';
  const data = fs.readFileSync(imagePath).toString('base64');
  const rows = [desktop, tablet, mobile].map((size, i) => {
    const dimensions = String(size).match(/\d+/g).map(Number);
    return `<tr><th>${['Desktop','Tablet','Mobile'][i]}</th><td>${escape(cleanSize(size))}</td><td>${dimensions.map(n => n * 2).join(' x ')}</td></tr>`;
  }).join('');
  const warning = label(img) === 'Benefits photo' ? '<p class="warning">Tall layout crop: review composition before creating artwork. These export sizes are 2x references.</p>' : '';
  return `<article><div class="preview"><img src="data:${mime};base64,${data}"></div><div class="info"><h2>${escape(label(img))}</h2><p class="filename">${escape(path.basename(img.src))}</p><table><thead><tr><th>Device</th><th>Display (px)</th><th>Export at 2x (px)</th></tr></thead><tbody>${rows}</tbody></table>${warning}</div></article>`;
}
const sheets = [];
const common = audit['about.html'];
const logos = common['1440'].map((img, i) => ({img,i})).filter(({img}) => /logo/.test(img.src));
sheets.push({name:'Shared logos', cards:logos.map(({img,i}) => card(img,common['1440'][i].size,common['768'][i].size,common['390'][i].size))});
const files = Object.keys(audit).filter(f => f !== 'login.html').sort((a,b) => a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b));
for (const file of files) {
  const sizes = audit[file];
  const seen = new Set();
  const cards = [];
  sizes['1440'].forEach((img,i) => {
    if (/logo/.test(img.src)) return;
    const key = `${img.src}|${label(img)}`;
    if (seen.has(key)) return;
    seen.add(key);
    let dimensions = [sizes['1440'][i].size,sizes['768'][i].size,sizes['390'][i].size];
    if (img.cls === 'hero-image') dimensions = ['1440 x 850','768 x 840','390 x 563'];
    cards.push(card(img,...dimensions));
  });
  for (let i=0; i<cards.length; i+=4) sheets.push({name:title(file),file,continued:i>0,cards:cards.slice(i,i+4)});
}
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Extek Profiles - Image Sizes</title><style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;color:#263b45;font-family:Arial,sans-serif;font-size:11px}.sheet{break-after:page}.sheet:last-child{break-after:auto}header{border-bottom:3px solid #86c659;padding-bottom:12px;margin-bottom:14px}.brand{text-transform:uppercase;font-weight:700;letter-spacing:2px;font-size:10px;color:#648544}h1{font-size:25px;margin:8px 0}header p{margin:5px 0;color:#657079;line-height:1.5}article{display:flex;gap:14px;border:1px solid #dce5d7;border-radius:10px;padding:12px;margin-bottom:12px;height:196px;break-inside:avoid}.preview{width:180px;flex-shrink:0;background:#f1f4ee;border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden}.preview img{max-width:100%;max-height:155px;object-fit:contain}.info{flex:1;min-width:0}h2{font-size:16px;margin:5px 0 7px}.filename{font-size:10px;color:#6f7880;overflow-wrap:anywhere;margin:0 0 12px}table{border-collapse:collapse;width:100%;font-size:10px}th,td{padding:5px 3px;border-bottom:1px solid #e9ece6;text-align:left}th{font-weight:normal;width:auto;color:#66727b}td{font-weight:700;white-space:nowrap}.note{font-size:10px;color:#657079;margin-top:7px;line-height:1.5}
.warning{font-size:9px;color:#805313;margin-top:7px;line-height:1.4}.instructions p{font-size:14px;line-height:1.7;margin:15px 0}.instructions h2{margin-top:24px}</style></head><body><section class="sheet instructions"><header><div class="brand">Extek Profiles / Image Size Guide</div><h1>Replacement image instructions</h1><p>For the digital marketing and design team</p></header><h2>Display size and export resolution</h2><p>Each image has two measurements: its displayed width x height on the website, and a recommended export resolution at 2x that size for sharper viewing. All measurements are in pixels. These are design targets, not mandatory upload dimensions.</p><p>Example: a photo displayed at 594 x 430 px has a recommended export of 1188 x 860 px. Create from a sufficiently detailed original; enlarging a small image does not add detail.</p><h2>Desktop, tablet and mobile crops</h2><p>The current website uses the same source image across devices and crops it to fill each image area. Separate exports for every device are optional and require website integration if used. Supply one high-resolution original with enough space around the main subject for all required crops. Keep essential subjects, logos and embedded text away from crop edges.</p><h2>Special case: Home Benefits photos</h2><p>The very tall desktop and tablet measurements come from the current layout. Their 2x export dimensions are reference values. Review a crop preview before commissioning artwork; a high-resolution original must retain the subject in both tall desktop/tablet crops and the wider mobile crop.</p><h2>Scope of the measurements</h2><p>Display sizes were rechecked against the local project at screen widths of 1440, 768 and 390 px. Layout heights can vary with screen size, text and fonts. Previews show the existing source images to identify what to replace. Preserve logo proportions; use vector logo artwork when available.</p></section>${sheets.map(s => `<section class="sheet"><header><div class="brand">Extek Profiles / Image Size Guide</div><h1>${escape(s.name)}${s.continued?' (continued)':''}</h1><p>${s.file?escape(s.file)+' &bull; ':''}Desktop: 1440 px screen &nbsp; | &nbsp; Tablet: 768 px screen &nbsp; | &nbsp; Mobile: 390 px screen</p></header>${s.cards.join('')}<p class="note">All dimensions are width x height in pixels. Display = website size; Export at 2x = recommended creation resolution, not a mandatory upload size. The same image is resized and cropped across devices. Preview shows the source image. Layout-dependent heights can vary with text and fonts. Shared logos are shown once; login and reference pages are excluded.</p></section>`).join('')}</body></html>`;
(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  try {
    const page = await browser.newPage();
    await page.setViewportSize({width:688,height:1010});
    await page.setContent(html,{waitUntil:'load'});
    const broken = await page.locator('img').evaluateAll(images => images.filter(i => !i.complete || !i.naturalWidth).length);
    if (broken) throw new Error(`${broken} image previews failed to load`);
    const overflow = await page.evaluate(() => ({
      sheets: [...document.querySelectorAll('.sheet')].filter(el => el.getBoundingClientRect().height > 1009).length,
      cards: [...document.querySelectorAll('.info')].filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).length
    }));
    if (overflow.sheets || overflow.cards) throw new Error(`PDF layout overflow: ${JSON.stringify(overflow)}`);
    await page.pdf({path:'image-sizes-with-previews.pdf',format:'A4',printBackground:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="font-family:Arial;font-size:9px;color:#78816f;width:100%;text-align:center">Extek Profiles &nbsp; | &nbsp; <span class="pageNumber"></span> / <span class="totalPages"></span></div>',margin:{top:'14mm',bottom:'16mm',left:'14mm',right:'14mm'}});
    console.log(`Created image-sizes-with-previews.pdf: ${sheets.length + 1} pages, all image previews loaded.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error);process.exitCode=1; });
