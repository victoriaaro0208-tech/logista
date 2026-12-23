'use client'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CARABOBO_CENTER, type Coordinates } from '@/lib/locations'
import type { RouteStop } from '@/lib/routeOptimizer'

export type PendingMapPin = {
  id: string
  reference: string
  client: string
  vendor: string
  address: string
  coordinates: Coordinates
}

type RouteMapProps = {
  origin: {
    label: string
    coordinates: Coordinates
  }
  stops: RouteStop[]
  pendingPins?: PendingMapPin[]
  onTogglePendingPin?: (entryId: string) => void
  geometry: [number, number][]
  source: 'osrm' | 'haversine' | null
  isLoadingRoute?: boolean
  pickMode: boolean
  pickedCoordinates: Coordinates | null
  onPickCoordinates: (coords: Coordinates) => void
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function createPinIcon(label: string, variant: 'origin' | 'normal' | 'alta' | 'picked') {
  const styles: Record<typeof variant, { bg: string; fg: string; border: string }> = {
    origin: { bg: '#0f172a', fg: '#ffffff', border: '#ffffff' },
    normal: { bg: '#1e293b', fg: '#ffffff', border: '#ffffff' },
    alta: { bg: '#d97706', fg: '#ffffff', border: '#ffffff' },
    picked: { bg: '#2563eb', fg: '#ffffff', border: '#ffffff' },
  }

  const s = styles[variant]
  return L.divIcon({
    className: 'logista-map-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${s.bg};color:${s.fg};border:2.5px solid ${s.border};font-weight:700;font-size:12px;box-shadow:0 2px 8px rgba(15,23,42,0.3);font-family:ui-monospace,SFMono-Regular,monospace;">${escapeHtml(label)}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  })
}

function createPendingPinIcon() {
  return L.divIcon({
    className: 'logista-map-pin-pending',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;background:#94a3b8;color:#ffffff;border:2px solid #ffffff;font-weight:700;font-size:11px;box-shadow:0 1px 5px rgba(15,23,42,0.22);opacity:0.9;cursor:pointer;">+</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  })
}

export function RouteMap({
  origin,
  stops,
  pendingPins = [],
  onTogglePendingPin,
  geometry,
  source,
  isLoadingRoute = false,
  pickMode,
  pickedCoordinates,
  onPickCoordinates,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)
  const pickMarkerRef = useRef<L.Marker | null>(null)
  const onPickRef = useRef(onPickCoordinates)
  const onTogglePendingRef = useRef(onTogglePendingPin)
  const pickModeRef = useRef(pickMode)

  onPickRef.current = onPickCoordinates
  onTogglePendingRef.current = onTogglePendingPin
  pickModeRef.current = pickMode

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [CARABOBO_CENTER.lat, CARABOBO_CENTER.lng],
      zoom: 12,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapRef.current = map
    layerGroupRef.current = layerGroup

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (!pickModeRef.current) return
      onPickRef.current({
        lat: Number(event.latlng.lat.toFixed(5)),
        lng: Number(event.latlng.lng.toFixed(5)),
      })
    })

    return () => {
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
      pickMarkerRef.current = null
    }
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    container.style.cursor = pickMode ? 'crosshair' : ''
  }, [pickMode])

  useEffect(() => {
    const map = mapRef.current
    const layerGroup = layerGroupRef.current
    if (!map || !layerGroup) return

    layerGroup.clearLayers()

    const boundsPoints: L.LatLngExpression[] = []

    const originLatLng: L.LatLngExpression = [origin.coordinates.lat, origin.coordinates.lng]
    boundsPoints.push(originLatLng)

    L.marker(originLatLng, { icon: createPinIcon('D', 'origin') })
      .bindPopup(
        `<div style="font-size:12px;line-height:1.4;"><strong>Punto de salida</strong><br/>${escapeHtml(origin.label)}</div>`,
      )
      .addTo(layerGroup)

    if (geometry.length >= 2) {
      if (source === 'osrm') {
        // Estilo Google Maps: base azul oscuro (borde) + línea superior azul brillante
        L.polyline(geometry, {
          color: '#1D4ED8',
          weight: 8,
          opacity: 0.85,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layerGroup)
        L.polyline(geometry, {
          color: '#3B82F6',
          weight: 5,
          opacity: 1,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layerGroup)
      } else {
        // Línea punteada gris de respaldo si OSRM falla o no responde
        L.polyline(geometry, {
          color: '#64748B',
          weight: 4,
          opacity: 0.85,
          dashArray: '8 8',
          lineCap: 'round',
        }).addTo(layerGroup)
      }

      for (const point of geometry) {
        boundsPoints.push(point)
      }
    }

    // Pines grises sutiles para servicios pendientes del día que aún no están en la ruta
    pendingPins.forEach((pin) => {
      const latLng: L.LatLngExpression = [pin.coordinates.lat, pin.coordinates.lng]
      if (stops.length === 0) {
        boundsPoints.push(latLng)
      }
      const marker = L.marker(latLng, { icon: createPendingPinIcon(), zIndexOffset: -100 })
      marker.bindTooltip(
        `<div style="font-size:11px;line-height:1.35;"><strong>${escapeHtml(pin.client)}</strong><br/><span style="color:#475569;">${escapeHtml(pin.reference)} · Clic para agregar</span></div>`,
        { direction: 'top', offset: [0, -10] },
      )
      marker.on('click', () => {
        if (pickModeRef.current) return
        onTogglePendingRef.current?.(pin.id)
      })
      marker.addTo(layerGroup)
    })

    stops.forEach((stop, index) => {
      const latLng: L.LatLngExpression = [stop.coordinates.lat, stop.coordinates.lng]
      boundsPoints.push(latLng)
      const priorityLabel = stop.priority === 'alta' ? 'Prioridad Alta' : 'Prioridad Normal'

      const marker = L.marker(latLng, {
        icon: createPinIcon(String(index + 1), stop.priority === 'alta' ? 'alta' : 'normal'),
        zIndexOffset: 200,
      }).bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:160px;">
            <strong>#${index + 1} · ${escapeHtml(stop.client)}</strong><br/>
            <span style="color:#475569;">Vendedor: ${escapeHtml(stop.vendor || 'Sin vendedor')}</span><br/>
            <span>${escapeHtml(stop.address)}</span><br/>
            <span style="font-weight:600;color:${stop.priority === 'alta' ? '#b45309' : '#334155'};">${priorityLabel}</span>
          </div>`,
      )
      if (stop.agendaEntryId) {
        marker.on('dblclick', () => {
          if (pickModeRef.current) return
          onTogglePendingRef.current?.(stop.agendaEntryId!)
        })
      }
      marker.addTo(layerGroup)
    })

    if (!pickMode && boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 15 })
    } else if (!pickMode && boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13)
    }
  }, [origin, stops, pendingPins, geometry, source, pickMode])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (pickMarkerRef.current) {
      pickMarkerRef.current.remove()
      pickMarkerRef.current = null
    }

    if (pickedCoordinates) {
      pickMarkerRef.current = L.marker([pickedCoordinates.lat, pickedCoordinates.lng], {
        icon: createPinIcon('+', 'picked'),
      })
        .bindPopup('<div style="font-size:12px;"><strong>Nueva parada seleccionada</strong></div>')
        .addTo(map)
    }
  }, [pickedCoordinates])

  return (
    <div className="relative overflow-hidden rounded-xl border bg-card">
      {isLoadingRoute && (
        <div
          role="status"
          className="pointer-events-none absolute top-3 right-3 z-[500] inline-flex items-center gap-2 rounded-full border border-border bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur-xs"
        >
          <span className="size-2 animate-pulse rounded-full bg-[#3B82F6]" />
          Calculando ruta vial…
        </div>
      )}
      {pickMode && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-[500] -translate-x-1/2 rounded-full border border-primary/20 bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground shadow-sm">
          Haz clic en el mapa para fijar las coordenadas de la parada
        </div>
      )}
      <div ref={containerRef} className="h-[420px] w-full sm:h-[460px]" aria-label="Mapa interactivo de ruta en Carabobo" />
    </div>
  )
}
