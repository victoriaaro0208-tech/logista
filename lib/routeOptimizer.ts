import type { Coordinates } from './locations'

export type RoutePriority = 'normal' | 'alta'

export type RouteStop = {
  id: string
  agendaEntryId?: string
  reference?: string
  client: string
  vendor: string
  address: string
  coordinates: Coordinates
  priority: RoutePriority
}

export type OptimizedRouteResult = {
  origin: {
    label: string
    coordinates: Coordinates
  }
  orderedStops: RouteStop[]
  totalDistanceKm: number
  originalDistanceKm: number
  savedDistanceKm: number
  savedPercent: number
  estimatedDurationMin: number
  /** Polilínea de la ruta en formato [lat, lng] listo para Leaflet */
  geometry: [number, number][]
  source: 'osrm' | 'haversine'
  warning?: string
}

export type LiveRoutePreview = {
  distanceKm: number
  durationMin: number
  geometry: [number, number][]
  source: 'osrm' | 'haversine'
  warning?: string
}

const EARTH_RADIUS_KM = 6371
/** Factor aproximado para estimar distancia vial a partir de línea recta en entorno urbano */
const URBAN_ROAD_FACTOR = 1.28
/** Velocidad urbana promedio en Carabobo (km/h) para el cálculo de respaldo */
const FALLBACK_SPEED_KMH = 32
const OSRM_BASE_URL = 'https://router.project-osrm.org'

/**
 * Calcula la distancia en línea recta (en km) entre dos coordenadas usando la fórmula de Haversine.
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)

  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, h)))
}

/**
 * Algoritmo local Nearest Neighbor (vecino más cercano) usando Haversine.
 * Respeta primero las paradas de prioridad Alta y luego optimiza las de prioridad Normal.
 */
function nearestNeighborGroup(start: Coordinates, stops: RouteStop[]): RouteStop[] {
  const remaining = [...stops]
  const ordered: RouteStop[] = []
  let current = start

  while (remaining.length > 0) {
    let bestIndex = 0
    let bestDist = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const dist = haversineDistanceKm(current, remaining[i].coordinates)
      if (dist < bestDist) {
        bestDist = dist
        bestIndex = i
      }
    }
    const [next] = remaining.splice(bestIndex, 1)
    ordered.push(next)
    current = next.coordinates
  }

  return ordered
}

function estimateSequenceHaversineKm(origin: Coordinates, stops: RouteStop[]): number {
  let total = 0
  let prev = origin
  for (const stop of stops) {
    total += haversineDistanceKm(prev, stop.coordinates) * URBAN_ROAD_FACTOR
    prev = stop.coordinates
  }
  return total
}

function formatOsrmCoords(points: Coordinates[]): string {
  return points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';')
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 8000,
  externalSignal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController()
  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) {
      throw new Error(`OSRM respondió con estado ${response.status}`)
    }
    return (await response.json()) as T
  } finally {
    clearTimeout(timer)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

type OsrmTripResponse = {
  code: string
  waypoints?: Array<{ waypoint_index: number }>
  trips?: Array<{
    distance: number
    duration: number
    geometry: {
      coordinates: [number, number][]
    }
  }>
}

type OsrmRouteResponse = {
  code: string
  routes?: Array<{
    distance: number
    duration: number
    geometry: {
      coordinates: [number, number][]
    }
  }>
}

/**
 * Optimiza el orden de un grupo homogéneo de paradas usando OSRM /trip/v1/driving/.
 */
async function optimizeGroupWithOsrm(start: Coordinates, stops: RouteStop[]): Promise<RouteStop[]> {
  if (stops.length <= 1) return [...stops]

  const coordsParam = formatOsrmCoords([start, ...stops.map((s) => s.coordinates)])
  const url = `${OSRM_BASE_URL}/trip/v1/driving/${coordsParam}?source=first&roundtrip=false&overview=false`
  const data = await fetchJsonWithTimeout<OsrmTripResponse>(url)

  if (data.code !== 'Ok' || !data.waypoints || data.waypoints.length !== stops.length + 1) {
    throw new Error('OSRM no pudo ordenar las paradas')
  }

  // waypoints[i] corresponde al punto de entrada i; waypoint_index es su posición final en el viaje.
  const ordered = new Array<RouteStop>(stops.length)
  for (let i = 1; i < data.waypoints.length; i++) {
    const position = data.waypoints[i].waypoint_index - 1
    if (position < 0 || position >= stops.length) {
      throw new Error('Índices de OSRM inválidos')
    }
    ordered[position] = stops[i - 1]
  }

  if (ordered.some((item) => !item)) {
    throw new Error('Orden incompleto devuelto por OSRM')
  }

  return ordered
}

async function fetchOsrmRoute(
  origin: Coordinates,
  stops: RouteStop[],
  externalSignal?: AbortSignal,
) {
  const coordsParam = formatOsrmCoords([origin, ...stops.map((s) => s.coordinates)])
  const url = `${OSRM_BASE_URL}/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`
  const data = await fetchJsonWithTimeout<OsrmRouteResponse>(url, 8000, externalSignal)

  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    throw new Error('OSRM no devolvió una ruta válida')
  }

  const route = data.routes[0]
  // GeoJSON usa [lng, lat]; Leaflet usa [lat, lng]
  const geometry: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [lat, lng])

  return {
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
    geometry,
  }
}

/**
 * Calcula en tiempo real la ruta vial real (OSRM /route/v1/driving/) siguiendo el orden
 * actual de las paradas. Si OSRM falla o excede el tiempo, devuelve un respaldo Haversine.
 */
export async function fetchDrivingRoutePreview(
  origin: Coordinates,
  stops: RouteStop[],
  signal?: AbortSignal,
): Promise<LiveRoutePreview> {
  if (stops.length === 0) {
    return {
      distanceKm: 0,
      durationMin: 0,
      geometry: [[origin.lat, origin.lng]],
      source: 'haversine',
    }
  }

  try {
    const route = await fetchOsrmRoute(origin, stops, signal)
    return {
      distanceKm: Number(route.distanceKm.toFixed(1)),
      durationMin: Math.max(1, Math.round(route.durationMin)),
      geometry: route.geometry,
      source: 'osrm',
    }
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }

    const fallbackKm = Number(estimateSequenceHaversineKm(origin, stops).toFixed(1))
    const fallbackDurationMin = Math.max(1, Math.round((fallbackKm / FALLBACK_SPEED_KMH) * 60))
    const geometry: [number, number][] = [
      [origin.lat, origin.lng],
      ...stops.map((stop): [number, number] => [stop.coordinates.lat, stop.coordinates.lng]),
    ]

    return {
      distanceKm: fallbackKm,
      durationMin: fallbackDurationMin,
      geometry,
      source: 'haversine',
      warning: 'No se pudo obtener el trazado vial de OSRM. Mostrando recorrido estimado de respaldo.',
    }
  }
}

/**
 * Optimiza una ruta multi-parada respetando prioridad (Alta antes que Normal).
 * Intenta primero con la API gratuita de OSRM; si falla o excede el tiempo,
 * usa el algoritmo local Nearest Neighbor con Haversine.
 */
export async function optimizeMultiStopRoute(
  origin: { label: string; coordinates: Coordinates },
  stops: RouteStop[],
): Promise<OptimizedRouteResult> {
  if (stops.length === 0) {
    return {
      origin,
      orderedStops: [],
      totalDistanceKm: 0,
      originalDistanceKm: 0,
      savedDistanceKm: 0,
      savedPercent: 0,
      estimatedDurationMin: 0,
      geometry: [[origin.coordinates.lat, origin.coordinates.lng]],
      source: 'haversine',
    }
  }

  const highPriorityStops = stops.filter((s) => s.priority === 'alta')
  const normalPriorityStops = stops.filter((s) => s.priority !== 'alta')

  try {
    // 1. Optimizar paradas de prioridad Alta desde el punto de salida
    const orderedHigh = await optimizeGroupWithOsrm(origin.coordinates, highPriorityStops)
    const startForNormal =
      orderedHigh.length > 0 ? orderedHigh[orderedHigh.length - 1].coordinates : origin.coordinates

    // 2. Optimizar paradas de prioridad Normal desde la última parada Alta (o desde el origen)
    const orderedNormal = await optimizeGroupWithOsrm(startForNormal, normalPriorityStops)
    const orderedStops = [...orderedHigh, ...orderedNormal]

    // 3. Consultar la geometría real y distancia de la ruta optimizada + distancia del orden original
    const [optimizedRoute, originalRoute] = await Promise.all([
      fetchOsrmRoute(origin.coordinates, orderedStops),
      fetchOsrmRoute(origin.coordinates, stops).catch(() => null),
    ])

    const totalDistanceKm = Number(optimizedRoute.distanceKm.toFixed(1))
    const originalDistanceKm = Number(
      (originalRoute?.distanceKm ?? estimateSequenceHaversineKm(origin.coordinates, stops)).toFixed(1),
    )
    const savedDistanceKm = Number(Math.max(0, originalDistanceKm - totalDistanceKm).toFixed(1))
    const savedPercent =
      originalDistanceKm > 0 ? Math.round((savedDistanceKm / originalDistanceKm) * 100) : 0

    return {
      origin,
      orderedStops,
      totalDistanceKm,
      originalDistanceKm,
      savedDistanceKm,
      savedPercent,
      estimatedDurationMin: Math.max(1, Math.round(optimizedRoute.durationMin)),
      geometry: optimizedRoute.geometry,
      source: 'osrm',
    }
  } catch {
    // Respaldo local: Nearest Neighbor con Haversine respetando prioridad Alta -> Normal
    const orderedHigh = nearestNeighborGroup(origin.coordinates, highPriorityStops)
    const startForNormal =
      orderedHigh.length > 0 ? orderedHigh[orderedHigh.length - 1].coordinates : origin.coordinates
    const orderedNormal = nearestNeighborGroup(startForNormal, normalPriorityStops)
    const orderedStops = [...orderedHigh, ...orderedNormal]

    const totalDistanceKm = Number(estimateSequenceHaversineKm(origin.coordinates, orderedStops).toFixed(1))
    const originalDistanceKm = Number(estimateSequenceHaversineKm(origin.coordinates, stops).toFixed(1))
    const savedDistanceKm = Number(Math.max(0, originalDistanceKm - totalDistanceKm).toFixed(1))
    const savedPercent =
      originalDistanceKm > 0 ? Math.round((savedDistanceKm / originalDistanceKm) * 100) : 0
    const estimatedDurationMin = Math.max(1, Math.round((totalDistanceKm / FALLBACK_SPEED_KMH) * 60))

    const geometry: [number, number][] = [
      [origin.coordinates.lat, origin.coordinates.lng],
      ...orderedStops.map((stop): [number, number] => [stop.coordinates.lat, stop.coordinates.lng]),
    ]

    return {
      origin,
      orderedStops,
      totalDistanceKm,
      originalDistanceKm,
      savedDistanceKm,
      savedPercent,
      estimatedDurationMin,
      geometry,
      source: 'haversine',
      warning:
        'La API pública de OSRM no respondió a tiempo. Se utilizó el algoritmo local de respaldo (Nearest Neighbor + Haversine).',
    }
  }
}

/**
 * Construye la URL oficial de Google Maps Directions con origen, destino final y waypoints optimizados.
 */
export function buildGoogleMapsDirectionsUrl(
  origin: Coordinates,
  orderedStops: RouteStop[],
): string {
  if (orderedStops.length === 0) {
    return `https://www.google.com/maps/search/?api=1&query=${origin.lat},${origin.lng}`
  }

  const formatCoord = (c: Coordinates) => `${c.lat.toFixed(6)},${c.lng.toFixed(6)}`
  const destination = orderedStops[orderedStops.length - 1].coordinates
  const waypoints = orderedStops.slice(0, -1).map((stop) => formatCoord(stop.coordinates))

  const params = new URLSearchParams({
    api: '1',
    origin: formatCoord(origin),
    destination: formatCoord(destination),
    travelmode: 'driving',
  })

  if (waypoints.length > 0) {
    params.set('waypoints', waypoints.join('|'))
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`
}
