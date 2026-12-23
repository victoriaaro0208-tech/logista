'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { shiftDate, todayISO } from '@/lib/agenda/dates'
import {
  calcularLitrosActuales,
  calcularLitrosConsumidos,
  calcularResumenVehiculo,
  type ResumenGasoilVehiculo,
  type VehiculoGasoil,
} from '@/lib/gasoilAlgorithm'

export type FuelEventType = 'recarga' | 'ruta'

export type FuelEvent = {
  id: string
  type: FuelEventType
  vehicleId: string
  vehicleName: string
  date: string
  liters: number
  km: number
  odometerKm: number
  notes: string
}

type FleetPersistedState = {
  vehicles: VehiculoGasoil[]
  events: FuelEvent[]
}

const STORAGE_KEY = 'logista_fleet_gasoil_v1'

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function createSeedFleetState(): FleetPersistedState {
  const today = todayISO()
  const vehicles: VehiculoGasoil[] = [
    {
      id: 'veh-camion-12',
      nombre: 'Camión 12 · AB 123 CD',
      placa: 'AB 123 CD',
      capacidadTanqueLitros: 180,
      rendimientoKmPorLitro: 5.5,
      promedioKmDiarios: 110,
      fechaUltimaRecarga: shiftDate(today, -3),
      litrosEnUltimaRecarga: 180,
      kmDesdeUltimaRecarga: 365,
      odometroActualKm: 148250,
    },
    {
      id: 'veh-furgon-4',
      nombre: 'Furgón 4',
      placa: 'AD 412 EF',
      capacidadTanqueLitros: 85,
      rendimientoKmPorLitro: 9.5,
      promedioKmDiarios: 95,
      fechaUltimaRecarga: shiftDate(today, -5),
      litrosEnUltimaRecarga: 85,
      kmDesdeUltimaRecarga: 580,
      odometroActualKm: 92410,
    },
    {
      id: 'veh-camion-7',
      nombre: 'Camión 7',
      placa: 'AC 789 GH',
      capacidadTanqueLitros: 200,
      rendimientoKmPorLitro: 5.0,
      promedioKmDiarios: 125,
      fechaUltimaRecarga: shiftDate(today, -7),
      litrosEnUltimaRecarga: 195,
      kmDesdeUltimaRecarga: 820,
      odometroActualKm: 215600,
    },
    {
      id: 'veh-furgon-2',
      nombre: 'Furgón 2',
      placa: 'AE 204 JK',
      capacidadTanqueLitros: 75,
      rendimientoKmPorLitro: 10.2,
      promedioKmDiarios: 85,
      fechaUltimaRecarga: shiftDate(today, -1),
      litrosEnUltimaRecarga: 75,
      kmDesdeUltimaRecarga: 95,
      odometroActualKm: 64120,
    },
  ]

  const events: FuelEvent[] = [
    {
      id: 'ev-1',
      type: 'recarga',
      vehicleId: 'veh-furgon-2',
      vehicleName: 'Furgón 2',
      date: shiftDate(today, -1),
      liters: 62,
      km: 0,
      odometerKm: 64025,
      notes: 'Tanque lleno en E/S Zona Industrial Sur, Valencia.',
    },
    {
      id: 'ev-2',
      type: 'ruta',
      vehicleId: 'veh-camion-12',
      vehicleName: 'Camión 12 · AB 123 CD',
      date: shiftDate(today, -1),
      liters: 15.8,
      km: 87,
      odometerKm: 148250,
      notes: 'Despacho Valencia – Naguanagua – San Diego (6 paradas).',
    },
    {
      id: 'ev-3',
      type: 'ruta',
      vehicleId: 'veh-camion-7',
      vehicleName: 'Camión 7',
      date: shiftDate(today, -2),
      liters: 22.4,
      km: 112,
      odometerKm: 215600,
      notes: 'Ruta Guacara – Ciudad Alianza – Los Guayos (5 paradas).',
    },
    {
      id: 'ev-4',
      type: 'recarga',
      vehicleId: 'veh-camion-12',
      vehicleName: 'Camión 12 · AB 123 CD',
      date: shiftDate(today, -3),
      liters: 145,
      km: 0,
      odometerKm: 147885,
      notes: 'Recarga completa antes de despacho semanal.',
    },
    {
      id: 'ev-5',
      type: 'recarga',
      vehicleId: 'veh-furgon-4',
      vehicleName: 'Furgón 4',
      date: shiftDate(today, -5),
      liters: 70,
      km: 0,
      odometerKm: 91830,
      notes: 'E/S San Diego Norte.',
    },
  ]

  return { vehicles, events }
}

export type RefuelInput = {
  vehicleId: string
  date: string
  litersLoaded: number
  odometerKm: number
  notes: string
}

export type RouteConsumptionInput = {
  vehicleId: string
  date: string
  kmTraveled: number
  stopsCount: number
  driver: string
  summary: string
}

export type UpsertVehicleInput = {
  id?: string
  nombre: string
  placa: string
  capacidadTanqueLitros: number
  rendimientoKmPorLitro: number
  promedioKmDiarios: number
  odometroActualKm: number
}

export function useFleetStore() {
  const [state, setState] = useState<FleetPersistedState>(() => createSeedFleetState())
  const [hydrated, setHydrated] = useState(false)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as FleetPersistedState
        if (Array.isArray(parsed.vehicles) && parsed.vehicles.length > 0 && Array.isArray(parsed.events)) {
          setState(parsed)
        }
      }
    } catch {
      // Si localStorage falla o está corrupto, conservamos los datos iniciales.
    } finally {
      setHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignorar errores de cuota de almacenamiento.
    }
  }, [state, hydrated])

  const registerRefuel = useCallback((input: RefuelInput) => {
    setState((prev) => {
      const target = prev.vehicles.find((v) => v.id === input.vehicleId)
      if (!target) return prev

      const litrosAntes = calcularLitrosActuales(
        target.litrosEnUltimaRecarga,
        target.kmDesdeUltimaRecarga,
        target.rendimientoKmPorLitro,
        target.capacidadTanqueLitros,
      )
      const nuevoNivel = Math.min(target.capacidadTanqueLitros, Number((litrosAntes + input.litersLoaded).toFixed(1)))
      const nuevoOdometro = Math.max(target.odometroActualKm, Math.round(input.odometerKm))

      const updatedVehicles = prev.vehicles.map((vehicle) =>
        vehicle.id === input.vehicleId
          ? {
              ...vehicle,
              fechaUltimaRecarga: input.date,
              litrosEnUltimaRecarga: nuevoNivel,
              kmDesdeUltimaRecarga: 0,
              odometroActualKm: nuevoOdometro,
            }
          : vehicle,
      )

      const newEvent: FuelEvent = {
        id: createId('rec'),
        type: 'recarga',
        vehicleId: target.id,
        vehicleName: target.nombre,
        date: input.date,
        liters: Number(input.litersLoaded.toFixed(1)),
        km: 0,
        odometerKm: nuevoOdometro,
        notes: input.notes.trim() || 'Recarga de gasoil registrada.',
      }

      return {
        vehicles: updatedVehicles,
        events: [newEvent, ...prev.events].slice(0, 50),
      }
    })
  }, [])

  const registerRouteConsumption = useCallback(
    (
      input: RouteConsumptionInput,
    ): { consumedLiters: number; summary: ResumenGasoilVehiculo; vehicleName: string } | null => {
      const currentTarget = stateRef.current.vehicles.find(
        (v) => v.id === input.vehicleId || v.nombre.toLowerCase() === input.vehicleId.toLowerCase(),
      )
      if (!currentTarget) return null

      const kmRounded = Number(Math.max(0, input.kmTraveled).toFixed(1))
      const consumedLiters = calcularLitrosConsumidos(kmRounded, currentTarget.rendimientoKmPorLitro)
      const previewUpdatedVehicle: VehiculoGasoil = {
        ...currentTarget,
        kmDesdeUltimaRecarga: Number((currentTarget.kmDesdeUltimaRecarga + kmRounded).toFixed(1)),
        odometroActualKm: Math.round(currentTarget.odometroActualKm + kmRounded),
      }
      const computedResult = {
        consumedLiters,
        summary: calcularResumenVehiculo(previewUpdatedVehicle),
        vehicleName: currentTarget.nombre,
      }

      setState((prev) => {
        const target = prev.vehicles.find(
          (v) => v.id === input.vehicleId || v.nombre.toLowerCase() === input.vehicleId.toLowerCase(),
        )
        if (!target) return prev

        const nuevoOdometro = Math.round(target.odometroActualKm + kmRounded)
        const updatedVehicle: VehiculoGasoil = {
          ...target,
          kmDesdeUltimaRecarga: Number((target.kmDesdeUltimaRecarga + kmRounded).toFixed(1)),
          odometroActualKm: nuevoOdometro,
        }

        const newEvent: FuelEvent = {
          id: createId('rut'),
          type: 'ruta',
          vehicleId: target.id,
          vehicleName: target.nombre,
          date: input.date,
          liters: consumedLiters,
          km: kmRounded,
          odometerKm: nuevoOdometro,
          notes:
            input.summary ||
            `Despacho completado (${input.stopsCount} paradas · Conductor: ${input.driver || 'Sin asignar'}).`,
        }

        return {
          vehicles: prev.vehicles.map((v) => (v.id === target.id ? updatedVehicle : v)),
          events: [newEvent, ...prev.events].slice(0, 50),
        }
      })

      return computedResult
    },
    [],
  )

  const upsertVehicle = useCallback((input: UpsertVehicleInput) => {
    setState((prev) => {
      if (input.id) {
        return {
          ...prev,
          vehicles: prev.vehicles.map((v) =>
            v.id === input.id
              ? {
                  ...v,
                  nombre: input.nombre.trim(),
                  placa: input.placa.trim(),
                  capacidadTanqueLitros: input.capacidadTanqueLitros,
                  rendimientoKmPorLitro: input.rendimientoKmPorLitro,
                  promedioKmDiarios: input.promedioKmDiarios,
                  odometroActualKm: Math.round(input.odometroActualKm),
                  litrosEnUltimaRecarga: Math.min(v.litrosEnUltimaRecarga, input.capacidadTanqueLitros),
                }
              : v,
          ),
        }
      }

      const newVehicle: VehiculoGasoil = {
        id: createId('veh'),
        nombre: input.nombre.trim(),
        placa: input.placa.trim(),
        capacidadTanqueLitros: input.capacidadTanqueLitros,
        rendimientoKmPorLitro: input.rendimientoKmPorLitro,
        promedioKmDiarios: input.promedioKmDiarios,
        fechaUltimaRecarga: todayISO(),
        litrosEnUltimaRecarga: input.capacidadTanqueLitros,
        kmDesdeUltimaRecarga: 0,
        odometroActualKm: Math.round(input.odometroActualKm),
      }

      return {
        ...prev,
        vehicles: [...prev.vehicles, newVehicle],
      }
    })
  }, [])

  const deleteVehicle = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.filter((v) => v.id !== id),
    }))
  }, [])

  return {
    vehicles: state.vehicles,
    events: state.events,
    hydrated,
    registerRefuel,
    registerRouteConsumption,
    upsertVehicle,
    deleteVehicle,
  }
}
