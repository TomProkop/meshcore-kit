// Browsers keep the page for ten minutes, GitHub Pages does not allow to change it. After
// a new version is published, the old one replaces itself, unless somebody already works with it.
const version = () => document.querySelector('script[type=module][src]')?.getAttribute('src');
const address = () => location.href.split('#')[0];
let isUsed = false;

async function update() {
  if (isUsed || document.hidden) return;
  try {
    const page = address();
    const html = await (await fetch(page, { cache: 'no-cache' })).text();
    const [, latest] = html.match(/<script type="module"[^>]* src="([^"]+)"/) ?? [];
    // Only once for each version, if the browser gave the old one again. The address changes
    // when a position from the link is found, a new start would not know it any more.
    if (isUsed || address() !== page || !latest || latest === version() || sessionStorage.updatedTo === latest) return;
    sessionStorage.updatedTo = latest;
    location.reload();
  } catch {} // offline or without storage the old version works too
}

export function keepUpdated() {
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { isUsed = true; }, { once: true, capture: true });
  addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', update);
}
