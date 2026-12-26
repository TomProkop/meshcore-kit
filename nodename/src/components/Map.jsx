import L from 'leaflet';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTexts } from '../texts.js';
import { Button } from './Button.jsx';

const CLOSE = 14; // from this zoom the places around are apart from each other
const BLUE = '#1d5fae';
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

// "Center" is the country, "view" where to go, "point" the pin and "places" the
// offered names. Children are in the corner of the map. With "onEnlarge" it is
// only a preview that leads back to the whole map.
export function Map({ center, view, point, places, isHidden, onPick, onChoose, onEnlarge, children }) {
  const t = useTexts();
  const container = useRef(null);
  const [layers, setLayers] = useState(null);
  const pick = useEffectEvent(onPick);
  const choose = useEffectEvent(onChoose);

  useEffect(() => {
    // The canvas also takes clicks next to a point, a finger is not accurate.
    const map = L.map(container.current, { renderer: L.canvas({ tolerance: 8 }) });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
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

    const size = new ResizeObserver(() => map.invalidateSize());
    size.observe(container.current);
    setLayers({ map, pin, corner: corner.getContainer(), places: L.layerGroup().addTo(map) });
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

  // The preview has the pin in the middle, the map comes back as it was.
  const isPreview = Boolean(onEnlarge);
  useEffect(() => {
    if (!layers || !isPreview) return;
    const zoom = layers.map.getZoom();
    layers.map.setView(point, zoom, { animate: false });
    return () => { layers.map.setView(point, zoom, { animate: false }); };
  }, [layers, isPreview]);

  useEffect(() => {
    if (!layers) return;
    layers.places.clearLayers();
    for (const place of places.filter(({ at }) => at)) {
      const { at, label, isChosen } = place;
      L.circleMarker(at, { color: BLUE, radius: isChosen ? 8 : 6, weight: 2, fillColor: isChosen ? BLUE : '#fff', fillOpacity: 1, bubblingMouseEvents: false })
        .addTo(layers.places)
        .bindTooltip(document.createTextNode(label), { permanent: isChosen, direction: 'bottom', offset: [0, 6] })
        .on('click', () => choose(place));
      if (isChosen && !layers.map.getBounds().contains(at)) layers.map.fitBounds([point, at], { padding: [40, 40] });
    }
  }, [layers, point, places]);

  return (
    <div className={isPreview ? 'map preview' : 'map'} hidden={isHidden}>
      <div ref={container} className="canvas" inert={isPreview} />
      {isPreview && <Button icon="enlarge" className="enlarge" onClick={onEnlarge}>{t('search.map')}</Button>}
      {layers && createPortal(children, layers.corner)}
    </div>
  );
}
