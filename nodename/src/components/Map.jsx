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

// The icon of a repeater on map.meshcore.io, MIT
const TOWER = '<svg viewBox="0 0 512 512"><circle cx="256" cy="256" r="256"/><path fill-rule="evenodd" d="m196.7 284l15-15c-12.5-12.5-18.7-28.7-18.7-43.6 0-16.2 6.2-32.4 18.7-43.7l-15-14.9c-16.2 16.2-24.9 37.4-24.9 58.6 0 21.2 8.7 42.4 24.9 58.6zm147.1-147.1l-15 14.9c19.9 20 29.9 47.4 29.9 73.6 0 26.2-10 53.6-29.9 73.5l15 15c24.9-24.9 36.1-56.1 36.1-88.5 0-32.4-12.5-63.6-36.1-88.5zm-162 14.9l-15-14.9c-23.7 24.9-36.1 56.1-36.1 88.5 0 32.4 12.4 63.6 36.1 88.5l15-15c-20-19.9-29.9-47.3-29.9-73.5 0-26.2 9.9-53.6 29.9-73.6zm132 132.2c16.2-16.2 25-37.4 25-58.6-1.3-21.2-8.8-42.4-25-58.6l-14.9 14.9c12.5 12.5 18.7 28.7 18.7 43.7 0 16.2-6.2 32.4-18.7 43.6zm-27.4-58.6c0-17.2-14-31.1-31.2-31.1-17.2 0-31.1 13.9-31.1 31.1 0 9.5 4.2 17.7 10.8 23.5l-42 126.1h24.9l8.4-24.9h58.2l8.2 24.9h24.9l-42-126.1c6.6-5.8 10.9-14 10.9-23.5zm-52 99.7l20.8-62.3 20.8 62.3z"/></svg>';

const positionOf = latlng => {
  const { lat, lng } = latlng.wrap();
  return { lat, lon: lng };
};

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Each label takes the first side that is free of other labels, points, the pin and
// buttons. Without one it is left out and shows only on hover. The label of
// the chosen point goes first and may cover other points.
function arrange(map, markers) {
  const canvas = map.getContainer();
  const area = canvas.getBoundingClientRect();
  if (!area.width) return;
  const boxesOf = selector => [...canvas.parentNode.querySelectorAll(selector)]
    .map(element => element.getBoundingClientRect())
    .filter(({ width }) => width);
  const taken = boxesOf('.pin, .leaflet-tooltip, .leaflet-control, .enlarge, .legend');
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

// A point with a label, "sign" is HTML of what is in the middle.
function spotMarker(at, title, className, sign, zIndexOffset) {
  const html = document.createElement('div');
  const middle = document.createElement('b');
  middle.innerHTML = sign;
  html.append(middle, Object.assign(document.createElement('span'), { textContent: title }));
  // A click on a point moves the pin as anywhere else, it does not choose a name.
  return L.marker(at, { icon: L.divIcon({ className, html, iconSize: [18, 18] }), zIndexOffset, riseOnHover: true, bubblingMouseEvents: true, keyboard: false });
}

// "Center" is the country, "view" where to go, "point" the pin, "places" the
// offered names, "label" the chosen one and "repeaters" those nearby. Children are in the corner of the map.
// With "onEnlarge" it is only a preview that leads back to the whole map, the
// chosen point is marked there.
export function Map({ center, view, point, places, repeaters, label, isHidden, onPick, onEnlarge, children }) {
  const t = useTexts();
  const container = useRef(null);
  const [layers, setLayers] = useState(null);
  const pick = useEffectEvent(onPick);

  useEffect(() => {
    const map = L.map(container.current, { zoomControl: false });
    map.attributionControl.setPrefix(false); // only the source of the map, that one is required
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
    const pin = L.marker([0, 0], { icon: PIN, draggable: true, autoPan: true, keyboard: false });
    pin.on('dragend', () => pick(positionOf(pin.getLatLng())));

    // A click always moves the pin. The first of a double click waits, that one only zooms.
    let click;
    map.on('click', ({ latlng }) => {
      clearTimeout(click);
      click = setTimeout(() => pick(positionOf(latlng), map.getZoom() < CLOSE), 250);
    });
    map.on('dblclick', () => clearTimeout(click));

    const spots = L.layerGroup().addTo(map);
    const towers = L.layerGroup().addTo(map);
    map.on('moveend', () => arrange(map, [...spots.getLayers(), ...towers.getLayers()]));
    const size = new ResizeObserver(() => map.invalidateSize());
    size.observe(container.current);
    setLayers({ map, pin, corner: corner.getContainer(), places: spots, repeaters: towers });
    return () => {
      clearTimeout(click);
      size.disconnect();
      map.remove();
    };
  }, []);

  useEffect(() => {
    if (!layers) return;
    const zoom = L.control.zoom({ zoomInTitle: t('map.zoomIn'), zoomOutTitle: t('map.zoomOut') }).addTo(layers.map);
    layers.pin.options.title = t('map.pin');
    return () => { zoom.remove(); };
  }, [layers, t]);

  const [lat, lon] = center ?? [49, 14];
  useEffect(() => {
    if (layers && !point) layers.map.setView([lat, lon], center ? 7 : 4);
  }, [layers, lat, lon, !point]);

  // From the preview it waits until the whole map is back.
  const isPreview = Boolean(onEnlarge);
  const viewed = useRef(null);
  useEffect(() => {
    if (!layers || !view || isPreview || viewed.current === view) return;
    viewed.current = view;
    layers.map.invalidateSize({ animate: false });
    layers.map.fitBounds(L.latLng(view.point).toBounds(2 * view.radius));
  }, [layers, view, isPreview]);

  useEffect(() => {
    if (!layers) return;
    if (!point) return void layers.pin.remove();
    layers.pin.setLatLng(point).addTo(layers.map);
    layers.map.panInside(point, { padding: [80, 80] });
  }, [layers, point]);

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
      spotMarker(at, title, isMarked ? 'spot chosen' : 'spot', '', isMarked ? -500 : -1000).addTo(layers.places);
    }
  }, [layers, places, isPreview]);

  useEffect(() => {
    if (!layers) return;
    layers.repeaters.clearLayers();
    for (const { at, name } of repeaters) spotMarker(at, name, 'spot repeater', TOWER, -2000).addTo(layers.repeaters);
  }, [layers, repeaters]);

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

  // The labels of the points avoid the one of the pin, so they go after it. Those
  // of the repeaters get only the room that is left.
  useEffect(() => {
    if (layers) arrange(layers.map, [...layers.places.getLayers(), ...layers.repeaters.getLayers()]);
  }, [layers, places, repeaters, label, isPreview, isHidden]);

  return (
    <div className={isPreview ? 'map preview' : 'map'} hidden={isHidden}>
      <div ref={container} className="canvas" inert={isPreview} />
      {isPreview && <Button icon="enlarge" className="enlarge" onClick={onEnlarge}>{t('search.map')}</Button>}
      {!isPreview && places.length + repeaters.length > 0 && (
        <ul className="legend">
          {places.length > 0 && <li><i className="spot"><b /></i>{t('map.spots')}</li>}
          {repeaters.length > 0 && <li><i className="spot repeater"><b dangerouslySetInnerHTML={{ __html: TOWER }} /></i>{t('map.repeaters')}</li>}
        </ul>
      )}
      {layers && createPortal(children, layers.corner)}
    </div>
  );
}
