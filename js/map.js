import * as S from './store.js';

let map, group, fitted = false;

export function initMap(el, onSelect) {
  fitted = false;
  map = L.map(el).setView([53.12, 18.0], 12);
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  const orto = L.tileLayer.wms('https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/StandardResolution',
    { layers: 'Raster', format: 'image/jpeg', maxZoom: 20, attribution: '© GUGiK Geoportal' });
  L.control.layers({ 'Mapa OSM': osm, 'Ortofotomapa (Geoportal)': orto }).addTo(map);

  group = new L.FeatureGroup().addTo(map);
  map.addControl(new L.Control.Draw({
    edit: false,
    draw: { polygon: { allowIntersection: false, shapeOptions: { color: '#4ade80' } },
            polyline: false, rectangle: true, circle: false, marker: false, circlemarker: false }
  }));

  map.on(L.Draw.Event.CREATED, e => {
    const gj = e.layer.toGeoJSON();
    const ha = turf.area(gj) / 10000;
    const name = prompt(`Nazwa pola (${ha.toFixed(2)} ha):`, `Pole ${S.get().fields.length + 1}`);
    if (!name) return;
    S.addField({ name, geometry: gj.geometry, area: +ha.toFixed(2) });
  });

  draw(onSelect);
  S.onChange(() => { if (document.getElementById('map')) draw(onSelect); });
  return map;
}

function draw(onSelect) {
  group.clearLayers();
  S.get().fields.forEach(f => {
    const c = S.CROPS[f.crop] || '#22d3ee';
    const layer = L.geoJSON(f.geometry, { style: { color: c, weight: 2, fillOpacity: .35 } });
    layer.bindTooltip(`${f.name} • ${f.area} ha • ${f.crop}`, { sticky: true });
    layer.on('click', () => { window.agroCtx.selected = f.id; onSelect && onSelect(f.id); });
    group.addLayer(layer);
  });
  if (group.getLayers().length && !fitted) { fitted = true; map.fitBounds(group.getBounds(), { padding: [40, 40] }); }
}

export const zoomTo = id => {
  const f = S.get().fields.find(x => x.id === id);
  if (f && map && document.getElementById('map')) map.fitBounds(L.geoJSON(f.geometry).getBounds(), { maxZoom: 17 });
};
