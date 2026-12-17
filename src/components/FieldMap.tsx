import { useEffect, useRef } from 'react'
import L from 'leaflet'
import '@geoman-io/leaflet-geoman-free'
import 'leaflet/dist/leaflet.css'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import type { FarmField } from '../types'

type Props = {
  fields: FarmField[]
  onPolygonDrawn: (coordinates: [number, number][], area: number) => void
  onFieldDeleted: (id: string) => void
}

type PmCreateEvent = {
  layer: L.Layer
}

type PmRemoveEvent = {
  layer: L.Layer & { options?: { fieldId?: string } }
}

function polygonArea(coords: [number, number][]) {
  const radius = 6378137
  let area = 0
  for (let i = 0; i < coords.length; i++) {
    const [lat1, lon1] = coords[i]
    const [lat2, lon2] = coords[(i + 1) % coords.length]
    area +=
      ((lon2 - lon1) * Math.PI) /
      180 *
      (2 + Math.sin((lat1 * Math.PI) / 180) + Math.sin((lat2 * Math.PI) / 180))
  }
  return Math.abs((area * radius * radius) / 2) / 10000
}

export default function FieldMap({ fields, onPolygonDrawn, onFieldDeleted }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const drawnRef = useRef<L.FeatureGroup | null>(null)
  const hasFittedRef = useRef(false)

  const onDrawnRef = useRef(onPolygonDrawn)
  onDrawnRef.current = onPolygonDrawn

  const onDeletedRef = useRef(onFieldDeleted)
  onDeletedRef.current = onFieldDeleted

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, { zoomControl: false }).setView([53.01, 17.73], 13)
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
      editMode: false,
      dragMode: false,
      cutPolygon: false,
      removalMode: true,
      rotateMode: false,
    })

    map.on('pm:create', (e: unknown) => {
      const event = e as PmCreateEvent
      if (!(event.layer instanceof L.Polygon)) return

      const raw = event.layer.getLatLngs()[0]
      const ring = (Array.isArray(raw) ? raw : []) as L.LatLng[]
      const coordinates = ring.map((point): [number, number] => [point.lat, point.lng])
      const area = Number(polygonArea(coordinates).toFixed(3))

      map.removeLayer(event.layer)
      if (coordinates.length >= 3) {
        onDrawnRef.current(coordinates, area)
      }
    })

    map.on('pm:remove', (e: unknown) => {
      const event = e as PmRemoveEvent
      const fieldId = event.layer?.options?.fieldId
      if (fieldId) {
        onDeletedRef.current(fieldId)
      }
    })

    return () => {
      map.remove()
      mapRef.current = null
      drawnRef.current = null
    }
  }, [])

  useEffect(() => {
    const group = drawnRef.current
    const map = mapRef.current
    if (!group || !map) return

    group.clearLayers()

    fields.forEach((field) => {
      if (field.coordinates.length < 3) return
      const polygon = L.polygon(field.coordinates, {
        color: '#4d8b5f',
        weight: 2,
        fillColor: '#76a982',
        fillOpacity: 0.25,
        ...({ fieldId: field.id } as Record<string, unknown>),
      }).bindPopup(
        `<strong>${field.name}</strong><br/>${field.area.toFixed(2)} ha<br/>${field.crop}${
          field.variety ? ` (${field.variety})` : ''
        }`
      )
      group.addLayer(polygon)
    })

    if (!hasFittedRef.current && fields.length > 0 && group.getBounds().isValid()) {
      map.fitBounds(group.getBounds(), { padding: [35, 35], maxZoom: 16 })
      hasFittedRef.current = true
    }
  }, [fields])

  return <div ref={containerRef} className="farm-map" aria-label="Mapa pól gospodarstwa" />
}
