// Another tool shows the page in a frame or opens it by window.open and waits for
// the chosen name. Without such a host the page behaves as usual.
const inFrame = window.parent !== window;
const host = inFrame ? window.parent : window.opener;

const params = new URLSearchParams(location.search);

export const isEmbedded = Boolean(host) && params.get('embed') === '1';
// A tool only for repeaters does not let people choose a room.
export const givenKind = isEmbedded ? ['repeater', 'room'].find(kind => kind === params.get('kind')) : undefined;
export const embedQuery = isEmbedded ? { embed: 1, ...givenKind && { kind: givenKind } } : {};

export function sendName(name, kind, { lat, lon }) {
  const round = degrees => Number(degrees.toFixed(6));
  // Any site can be the host, nothing is sent before the button is pressed.
  host.postMessage({ type: 'nodename', name, kind, lat: round(lat), lon: round(lon) }, '*');
  if (!inFrame) window.close();
}
