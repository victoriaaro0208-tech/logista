export type Coordinates = {
  lat: number
  lng: number
}

export type LocationPreset = {
  id: string
  label: string
  municipality: string
  address: string
  coordinates: Coordinates
  isDepot?: boolean
}

/** Centro geográfico por defecto (Valencia, Carabobo, Venezuela) */
export const CARABOBO_CENTER: Coordinates = {
  lat: 10.189,
  lng: -67.988,
}

export const DEPOT_PRESETS: LocationPreset[] = [
  {
    id: 'deposito-central',
    label: 'Depósito central (Valencia)',
    municipality: 'Valencia',
    address: 'Zona Industrial Sur, Av. Henry Ford, Valencia',
    coordinates: { lat: 10.1495, lng: -67.971 },
    isDepot: true,
  },
  {
    id: 'deposito-norte',
    label: 'Depósito norte (Naguanagua)',
    municipality: 'Naguanagua',
    address: 'Av. Universidad, Sector La Granja, Naguanagua',
    coordinates: { lat: 10.2568, lng: -68.0062 },
    isDepot: true,
  },
]

export const CARABOBO_LOCATION_PRESETS: LocationPreset[] = [
  ...DEPOT_PRESETS,
  {
    id: 'valencia-vinedo',
    label: 'Valencia · El Viñedo',
    municipality: 'Valencia',
    address: 'Av. Bolívar Norte, Urb. El Viñedo, Valencia',
    coordinates: { lat: 10.2145, lng: -68.0078 },
  },
  {
    id: 'valencia-prebo',
    label: 'Valencia · Prebo',
    municipality: 'Valencia',
    address: 'Av. Andrés Eloy Blanco, Urb. Prebo, Valencia',
    coordinates: { lat: 10.2218, lng: -68.0172 },
  },
  {
    id: 'valencia-san-blas',
    label: 'Valencia · San Blas',
    municipality: 'Valencia',
    address: 'Av. Lara con Calle Michelena, San Blas, Valencia',
    coordinates: { lat: 10.1812, lng: -67.9945 },
  },
  {
    id: 'valencia-isabelica',
    label: 'Valencia · La Isabelica',
    municipality: 'Valencia',
    address: 'Av. Este-Oeste, La Isabelica, Valencia',
    coordinates: { lat: 10.1565, lng: -67.9532 },
  },
  {
    id: 'naguanagua-granja',
    label: 'Naguanagua · La Granja',
    municipality: 'Naguanagua',
    address: 'Av. Universidad, C.C. La Granja, Naguanagua',
    coordinates: { lat: 10.2512, lng: -68.0054 },
  },
  {
    id: 'naguanagua-tazajal',
    label: 'Naguanagua · Tazajal',
    municipality: 'Naguanagua',
    address: 'Urb. Tazajal, Autopista del Este, Naguanagua',
    coordinates: { lat: 10.2428, lng: -67.9941 },
  },
  {
    id: 'sandiego-centeno',
    label: 'San Diego · Av. Don Julio Centeno',
    municipality: 'San Diego',
    address: 'Av. Don Julio Centeno, C.C. Fin de Siglo, San Diego',
    coordinates: { lat: 10.2364, lng: -67.9585 },
  },
  {
    id: 'sandiego-castillito',
    label: 'San Diego · Zona Industrial Castillito',
    municipality: 'San Diego',
    address: 'Zona Industrial Castillito, Calle 103, San Diego',
    coordinates: { lat: 10.1972, lng: -67.9538 },
  },
  {
    id: 'guacara-centro',
    label: 'Guacara · Centro',
    municipality: 'Guacara',
    address: 'Carretera Nacional, Centro de Guacara',
    coordinates: { lat: 10.2268, lng: -67.8772 },
  },
  {
    id: 'guacara-ciudad-alianza',
    label: 'Guacara · Ciudad Alianza',
    municipality: 'Guacara',
    address: 'Av. Principal de Ciudad Alianza, Guacara',
    coordinates: { lat: 10.2075, lng: -67.8935 },
  },
]

export type NominatimResult = {
  displayName: string
  coordinates: Coordinates
}

/**
 * Geocodifica una dirección en Carabobo / Venezuela usando la API gratuita Nominatim de OpenStreetMap.
 */
export async function geocodeAddressCarabobo(query: string): Promise<NominatimResult[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const searchQuery = trimmed.toLowerCase().includes('carabobo') || trimmed.toLowerCase().includes('venezuela')
    ? trimmed
    : `${trimmed}, Carabobo, Venezuela`

  const params = new URLSearchParams({
    format: 'json',
    q: searchQuery,
    countrycodes: 've',
    limit: '5',
    addressdetails: '1',
  })

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)

  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    })
    if (!response.ok) return []

    const data = (await response.json()) as Array<{
      display_name: string
      lat: string
      lon: string
    }>

    return data
      .map((item) => ({
        displayName: item.display_name,
        coordinates: {
          lat: Number.parseFloat(item.lat),
          lng: Number.parseFloat(item.lon),
        },
      }))
      .filter((item) => Number.isFinite(item.coordinates.lat) && Number.isFinite(item.coordinates.lng))
  } catch {
    return []
  } finally {
    clearTimeout(timeout)
  }
}
