import L from 'leaflet';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';

const CLOSE = 14; // from this zoom the places around are apart from each other
// Where a label of a point can be, the sides go before the corners.
const SIDES = ['right', 'left', 'below', 'above', 'above-right', 'below-right', 'above-left', 'below-left'];
const PIN = L.divIcon({
  className: 'pin',
  html: '<svg viewBox="0 0 28 36"><path d="M14 35C10 28 2 21 2 13.5a12 12 0 0 1 24 0C26 21 18 28 14 35z"/><circle cx="14" cy="13.5" r="4.5"/></svg>',
  iconSize: [28, 36],
  iconAnchor: [14, 35],
});

const positionOf = latlng => {
  const { lat, lng } = latlng.wrap();
  return { lat, lon: lng };
};

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Each label takes the first side that is free of other labels, points, the pin and
// buttons. Without one it is left out and shows only on hover or focus. The label of
// the chosen point goes first and may cover other points.
function arrange(map, markers) {
  const canvas = map.getContainer();
  const area = canvas.getBoundingClientRect();
  if (!area.width) return;
  const boxesOf = selector => [...canvas.parentNode.querySelectorAll(selector)]
    .map(element => element.getBoundingClientRect())
    .filter(({ width }) => width);
  const taken = boxesOf('.pin, .leaflet-tooltip, .leaflet-control, .enlarge');
  const points = boxesOf('.spot b');
  const isFree = (box, obstacles) => box.left >= area.left && box.right <= area.right && box.top >= area.top && box.bottom <= area.bottom
    && !obstacles.some(other => overlaps(box, other));
  for (const marker of markers) {
    const element = marker.getElement();
    const label = element.querySelector('span');
    const obstacles = element.classList.contains('chosen') ? taken : [...taken, ...points];
    const side = SIDES.find(side => {
      element.dataset.side = side;
      return isFree(label.getBoundingClientRect(), obstacles);
    });
    if (side) taken.push(label.getBoundingClientRect());
    else delete element.dataset.side;
  }
}

// So close around the pin that the nearest points are apart, but not so that the
// streets no longer tell where it is. All points are in, unless the far ones would
// push the near ones together. Null without points.
function zoomFor(map, point, places, margin, closest = 17) {
  const points = places.filter(({ at }) => at).map(({ at }) => at)
    .sort((a, b) => map.distance(point, a) - map.distance(point, b));
  if (!points.length) return null;
  const fit = some => {
    const around = some.flatMap(at => [at, { lat: 2 * point.lat - at.lat, lon: 2 * point.lon - at.lon }]);
    return Math.max(13, Math.min(closest, map.getBoundsZoom(L.latLngBounds(around), false, L.point(margin, margin))));
  };
  return Math.max(fit(points), fit(points.slice(0, 4)) - 1);
}

// "Center" is the country, "view" where to go, "point" the pin, "places" the
// offered names and "label" the chosen one. Children are in the corner of the map.
// With "onEnlarge" it is only a preview that leads back to the whole map, the
// chosen point is marked there.
export function Map({ center, view, point, places, label, isHidden, onPick, onEnlarge, children }) {
  const t = useTexts();
  const container = useRef(null);
  const [layers, setLayers] = useState(null);
  const pick = useEffectEvent(onPick);

  useEffect(() => {
    const map = L.map(container.current);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    // Also the links of the attribution leave the page in a new tab.
    map.getContainer().addEventListener('click', ({ target }) => {
      const link = target.closest('.leaflet-control-attribution a');
      if (link) Object.assign(link, { target: '_blank', rel: 'noopener' });
    }, true);
    const corner = L.control({ position: 'topright' });
    corner.onAdd = () => L.DomUtil.create('div');
    corner.addTo(map);
    L.DomEvent.disableClickPropagation(corner.getContainer());
    const pin = L.marker([0, 0], { icon: PIN, draggable: true, autoPan: true });
    pin.on('dragend', () => pick(positionOf(pin.getLatLng())));

    // A click always moves the pin. The first of a double click waits, that one only zooms.
    let click;
    map.on('click', ({ latlng }) => {
      clearTimeout(click);
      click = setTimeout(() => pick(positionOf(latlng), map.getZoom() < CLOSE), 250);
    });
    map.on('dblclick', () => clearTimeout(click));

    const spots = L.layerGroup().addTo(map);
    map.on('moveend', () => arrange(map, spots.getLayers()));
    const size = new ResizeObserver(() => map.invalidateSize());
    size.observe(container.current);
    setLayers({ map, pin, corner: corner.getContainer(), places: spots });
    return () => {
      clearTimeout(click);
      size.disconnect();
      map.remove();
    };
  }, []);

  const [lat, lon] = center ?? [49, 14];
  useEffect(() => {
    if (layers && !point) layers.map.setView([lat, lon], center ? 7 : 4);
  }, [layers, lat, lon, !point]);

  useEffect(() => {
    if (layers && view) layers.map.fitBounds(L.latLng(view.point).toBounds(2 * view.radius));
  }, [layers, view]);

  useEffect(() => {
    if (!layers) return;
    if (!point) return void layers.pin.remove();
    layers.pin.setLatLng(point).addTo(layers.map);
    layers.map.panInside(point, { padding: [80, 80] });
  }, [layers, point]);

  const isPreview = Boolean(onEnlarge);

  // The map comes closer once for each place, then it is in the hands of the user.
  const fitted = useRef(null);
  useEffect(() => {
    if (!layers || isPreview || !places.length || fitted.current === point) return;
    fitted.current = point;
    const zoom = zoomFor(layers.map, point, places, 40);
    const own = layers.map.getZoom(); // above 16 only the user gets, who clicked from close
    if (zoom) layers.map.setView(point, own > 16 ? Math.max(zoom, own) : zoom);
  }, [layers, point, places]);

  // The map comes back from the preview as it was.
  useEffect(() => {
    if (!layers || !isPreview) return;
    layers.map.invalidateSize({ animate: false }); // it has just shrunk
    const zoom = layers.map.getZoom();
    return () => { layers.map.setView(point, zoom, { animate: false }); };
  }, [layers, isPreview]);

  useEffect(() => {
    if (!layers) return;
    layers.places.clearLayers();
    const spots = new globalThis.Map(); // more names can come from one point
    for (const { at, title, isChosen } of places.filter(({ at }) => at)) {
      const key = `${at.lat},${at.lon}`;
      const isMarked = isPreview && isChosen;
      if (!spots.has(key) || isMarked) spots.set(key, { at, title, isMarked });
    }
    // The chosen one goes first, so that its label finds a place.
    for (const { at, title, isMarked } of [...spots.values()].sort((a, b) => b.isMarked - a.isMarked)) {
      const html = document.createElement('div');
      html.append(document.createElement('b'), Object.assign(document.createElement('span'), { textContent: title }));
      const icon = L.divIcon({ className: isMarked ? 'spot chosen' : 'spot', html, iconSize: [18, 18] });
      // A click on a point moves the pin as anywhere else, it does not choose a name.
      L.marker(at, { icon, zIndexOffset: isMarked ? -500 : -1000, riseOnHover: true, bubblingMouseEvents: true }).addTo(layers.places);
    }
  }, [layers, places, isPreview]);

  useEffect(() => {
    if (!layers || !label) return;
    layers.pin.bindTooltip(document.createTextNode(label), { permanent: true, direction: 'bottom', offset: [0, 4] });
    return () => { layers.pin.unbindTooltip(); };
  }, [layers, label]);

  // The preview has the pin in the middle. It shows all the points, with a chosen one
  // it comes close enough to tell it from the pin.
  useEffect(() => {
    if (!layers || !isPreview) return;
    const { map } = layers;
    const at = places.find(place => place.isChosen)?.at;
    const closest = (at ? zoomFor(map, point, [{ at }], 32, 18) : zoomFor(map, point, places, 32)) ?? map.getZoom();
    const show = zoom => map.setView(point, zoom, { animate: false });
    show(closest);
    if (!at) return;
    // Further out until the chosen point is clear of the button and has its label.
    const canvas = map.getContainer();
    const button = canvas.parentNode.querySelector('.enlarge').getBoundingClientRect();
    let labelled = null;
    for (let zoom = closest; zoom >= 13; zoom--) {
      show(zoom);
      const spot = canvas.querySelector('.chosen[data-side] b');
      if (!spot) continue;
      if (!overlaps(spot.getBoundingClientRect(), button)) return;
      labelled ??= zoom;
    }
    show(labelled ?? closest);
  }, [layers, isPreview, places, label]);

  // The labels of the points avoid the one of the pin, so they go after it.
  useEffect(() => {
    if (layers) arrange(layers.map, layers.places.getLayers());
  }, [layers, places, label, isPreview, isHidden]);

  return (
    <div className={isPreview ? 'map preview' : 'map'} hidden={isHidden}>
      <div ref={container} className="canvas" inert={isPreview} />
      {isPreview && <Button icon="enlarge" className="enlarge" onClick={onEnlarge}>{t('search.map')}</Button>}
      {layers && createPortal(children, layers.corner)}
    </div>
  );
}
