import { useEffect, useRef } from 'react'
import L from 'leaflet'
import '@geoman-io/leaflet-geoman-free'
import 'leaflet/dist/leaflet.css'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import type { FarmField } from '../types'

type Props = {
  fields: FarmField[]
  onFieldCreated: (field: FarmField) => void
}

function polygonArea(coords: [number, number][]) {
  const radius = 6378137
  let area = 0
  for (let i = 0; i < coords.length; i++) {
    const [lat1, lon1] = coords[i]
    const [lat2, lon2] = coords[(i + 1) % coords.length]
    area += (lon2 - lon1) * Math.PI / 180 *
      (2 + Math.sin(lat1 * Math.PI / 180) + Math.sin(lat2 * Math.PI / 180))
  }
  return Math.abs(area * radius * radius / 2) / 10000
}

export default function FieldMap({ fields, onFieldCreated }: Props) {
  const mapRef = useRef<L.Map | null>(null)
  const drawnRef = useRef<L.FeatureGroup | null>(null)
  const callbackRef = useRef(onFieldCreated)
  callbackRef.current = onFieldCreated

  useEffect(() => {
    if (mapRef.current) return
    const map = L.map('farm-map', { zoomControl: false }).setView([53.01, 17.73], 13)
    mapRef.current = map
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)

    const group = L.featureGroup().addTo(map)
    drawnRef.current = group
    map.pm.addControls({
      position: 'topleft',
      drawMarker: false,
      drawCircle: false,
      drawCircleMarker: false,
      drawPolyline: false,
      drawRectangle: true,
      drawPolygon: true,
      drawText: false,
      editMode: true,
      dragMode: false,
      cutPolygon: false,
      removalMode: true,
      rotateMode: false,
    })
    map.on('pm:create', (event: any) => {
      const layer = event.layer as L.Polygon
      const ring = (layer.getLatLngs()[0] as L.LatLng[])
      const coordinates = ring.map(point => [point.lat, point.lng] as [number, number])
      const area = polygonArea(coordinates)
      group.addLayer(layer)
      const suggestedName = `Pole ${new Date().toLocaleDateString('pl-PL')}`
      const name = window.prompt('Podaj nazwę nowego pola:', suggestedName)
      if (name === null) {
        group.removeLayer(layer)
        return
      }
      callbackRef.current({
        id: crypto.randomUUID(),
        name: name.trim() || suggestedName,
        area: Number(area.toFixed(3)),
        crop: 'Nie przypisano',
        soil: 'Nie określono',
        ph: '',
        coordinates,
        createdAt: new Date().toISOString(),
      })
    })
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const group = drawnRef.current
    const map = mapRef.current
    if (!group || !map) return
    group.clearLayers()
    fields.forEach(field => {
      if (field.coordinates.length < 3) return
      const polygon = L.polygon(field.coordinates, {
        color: '#4d8b5f',
        weight: 2,
        fillColor: '#76a982',
        fillOpacity: 0.25,
      }).bindPopup(`<strong>${field.name}</strong><br/>${field.area.toFixed(2)} ha<br/>${field.crop}`)
      group.addLayer(polygon)
    })
    if (fields.length && group.getBounds().isValid()) {
      map.fitBounds(group.getBounds(), { padding: [35, 35], maxZoom: 16 })
    }
  }, [fields])

  return <div id="farm-map" className="farm-map" aria-label="Mapa pól gospodarstwa" />
}