// Another tool shows the page in a frame or opens it by window.open and waits for
// the chosen name. Without such a host the page behaves as usual.
const inFrame = window.parent !== window;
const host = inFrame ? window.parent : window.opener;

export const isEmbedded = Boolean(host) && new URLSearchParams(location.search).get('embed') === '1';

export function sendName(name, { lat, lon }) {
  const round = degrees => Number(degrees.toFixed(6));
  // Any site can be the host, nothing is sent before the button is pressed.
  host.postMessage({ type: 'nodename', name, lat: round(lat), lon: round(lon) }, '*');
  if (!inFrame) window.close();
}
