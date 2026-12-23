/**
 * ============================================================================
 * ALGORITMO DE CONTROL Y PREDICCIÓN DE GASOIL POR VEHÍCULO
 * ============================================================================
 * Archivo aislado con fórmulas matemáticas puras y configurables.
 * Todas las funciones evitan efectos secundarios (no modifican estado externo)
 * para facilitar auditoría, pruebas unitarias y ajuste de parámetros.
 */

/** Porcentaje de tanque por debajo del cual el vehículo entra en estado CRÍTICO. */
export const UMBRAL_CRITICO_PORCENTAJE = 20

/** Porcentaje de tanque por debajo del cual el vehículo entra en alerta PRONTO A SURTIR. */
export const UMBRAL_PRONTO_PORCENTAJE = 35

/** Días de autonomía estimados por debajo de los cuales se marca alerta PRONTO A SURTIR. */
export const DIAS_ALERTA_PRONTO = 2

/** Días de autonomía estimados por debajo de los cuales se marca estado CRÍTICO. */
export const DIAS_ALERTA_CRITICO = 1

export type EstadoCombustible = 'optimo' | 'pronto' | 'critico'

export const ETIQUETAS_ESTADO_COMBUSTIBLE: Record<EstadoCombustible, string> = {
  optimo: 'Óptimo',
  pronto: 'Pronto a surtir',
  critico: 'Crítico / Requiere gasoil',
}

export type VehiculoGasoil = {
  id: string
  /** Nombre visible del vehículo (ej. "Camión 12 · AB 123 CD") */
  nombre: string
  /** Placa o identificador adicional (opcional) */
  placa: string
  /** Capacidad total del tanque en litros (L) */
  capacidadTanqueLitros: number
  /** Rendimiento promedio del vehículo en kilómetros por litro (km/L) */
  rendimientoKmPorLitro: number
  /** Promedio estimado de kilómetros recorridos por día laboral (km/día) */
  promedioKmDiarios: number
  /** Fecha ISO (YYYY-MM-DD) de la última recarga registrada */
  fechaUltimaRecarga: string
  /** Nivel de combustible (en litros) con el que quedó el tanque tras la última recarga */
  litrosEnUltimaRecarga: number
  /** Kilómetros acumulados recorridos desde la última recarga */
  kmDesdeUltimaRecarga: number
  /** Lectura actual del odómetro en kilómetros */
  odometroActualKm: number
}

export type ResumenGasoilVehiculo = {
  /** Litros consumidos estimados desde la última recarga */
  litrosConsumidos: number
  /** Litros actuales estimados disponibles en el tanque */
  litrosActuales: number
  /** Porcentaje actual del tanque (0 a 100) */
  porcentajeTanque: number
  /** Litros necesarios para llevar el tanque al 100% de su capacidad */
  litrosParaLlenar: number
  /** Kilómetros de autonomía restante estimados con el combustible actual */
  autonomiaRestanteKm: number
  /** Días laborales estimados antes de necesitar recarga */
  diasRestantes: number
  /** Estado operativo del combustible */
  estado: EstadoCombustible
  /** Etiqueta legible para mostrar en badges */
  etiquetaEstado: string
}

/**
 * Redondea un número a una cantidad fija de decimales de forma segura.
 */
function redondear(valor: number, decimales = 1): number {
  const factor = 10 ** decimales
  return Math.round(valor * factor) / factor
}

/**
 * Calcula los litros de gasoil consumidos para un recorrido dado.
 *
 * Fórmula:
 *   litrosConsumidos = kmRecorridos / rendimientoKmPorLitro
 */
export function calcularLitrosConsumidos(
  kmRecorridos: number,
  rendimientoKmPorLitro: number,
): number {
  if (kmRecorridos <= 0 || rendimientoKmPorLitro <= 0) return 0
  return redondear(kmRecorridos / rendimientoKmPorLitro, 2)
}

/**
 * Estima los litros actuales en el tanque descontando el consumo acumulado
 * desde la última recarga y acotando el resultado entre 0 y la capacidad del tanque.
 *
 * Fórmula:
 *   litrosActuales = clamp(litrosEnUltimaRecarga - (kmDesdeUltimaRecarga / rendimiento), 0, capacidad)
 */
export function calcularLitrosActuales(
  litrosEnUltimaRecarga: number,
  kmDesdeUltimaRecarga: number,
  rendimientoKmPorLitro: number,
  capacidadTanqueLitros: number,
): number {
  const consumidos = calcularLitrosConsumidos(kmDesdeUltimaRecarga, rendimientoKmPorLitro)
  const restantes = litrosEnUltimaRecarga - consumidos
  const acotado = Math.max(0, Math.min(capacidadTanqueLitros, restantes))
  return redondear(acotado, 1)
}

/**
 * Calcula el porcentaje de llenado actual del tanque (0 a 100).
 *
 * Fórmula:
 *   porcentaje = (litrosActuales / capacidadTanqueLitros) * 100
 */
export function calcularPorcentajeTanque(
  litrosActuales: number,
  capacidadTanqueLitros: number,
): number {
  if (capacidadTanqueLitros <= 0) return 0
  const porcentaje = (litrosActuales / capacidadTanqueLitros) * 100
  return redondear(Math.max(0, Math.min(100, porcentaje)), 1)
}

/**
 * Calcula cuántos litros faltan para llenar completamente el tanque.
 *
 * Fórmula:
 *   litrosParaLlenar = max(0, capacidadTanqueLitros - litrosActuales)
 */
export function calcularLitrosParaLlenar(
  capacidadTanqueLitros: number,
  litrosActuales: number,
): number {
  return redondear(Math.max(0, capacidadTanqueLitros - litrosActuales), 1)
}

/**
 * Calcula la autonomía estimada en kilómetros con el combustible restante.
 *
 * Fórmula:
 *   autonomiaKm = litrosActuales * rendimientoKmPorLitro
 */
export function calcularAutonomiaKm(
  litrosActuales: number,
  rendimientoKmPorLitro: number,
): number {
  if (litrosActuales <= 0 || rendimientoKmPorLitro <= 0) return 0
  return redondear(litrosActuales * rendimientoKmPorLitro, 1)
}

/**
 * Estima cuántos días de operación restan antes de requerir una recarga,
 * basándose en la autonomía restante y el promedio de kilómetros diarios.
 *
 * Fórmula:
 *   diasRestantes = autonomiaRestanteKm / promedioKmDiarios
 */
export function calcularDiasRestantes(
  litrosActuales: number,
  rendimientoKmPorLitro: number,
  promedioKmDiarios: number,
): number {
  if (promedioKmDiarios <= 0) return 0
  const autonomiaKm = calcularAutonomiaKm(litrosActuales, rendimientoKmPorLitro)
  return redondear(autonomiaKm / promedioKmDiarios, 1)
}

/**
 * Evalúa el nivel de alerta del vehículo combinando el porcentaje de tanque
 * y los días de autonomía estimados.
 *
 * Reglas:
 * - Crítico: porcentaje < 20% o autonomía <= 1 día.
 * - Pronto a surtir: porcentaje < 35% o autonomía <= 2 días.
 * - Óptimo: en cualquier otro caso.
 */
export function evaluarEstadoCombustible(
  porcentajeTanque: number,
  diasRestantes: number,
): EstadoCombustible {
  if (porcentajeTanque < UMBRAL_CRITICO_PORCENTAJE || diasRestantes <= DIAS_ALERTA_CRITICO) {
    return 'critico'
  }
  if (porcentajeTanque < UMBRAL_PRONTO_PORCENTAJE || diasRestantes <= DIAS_ALERTA_PRONTO) {
    return 'pronto'
  }
  return 'optimo'
}

/**
 * Ejecuta el cálculo completo de estado y predicción de gasoil para un vehículo.
 */
export function calcularResumenVehiculo(vehiculo: VehiculoGasoil): ResumenGasoilVehiculo {
  const litrosConsumidos = calcularLitrosConsumidos(
    vehiculo.kmDesdeUltimaRecarga,
    vehiculo.rendimientoKmPorLitro,
  )
  const litrosActuales = calcularLitrosActuales(
    vehiculo.litrosEnUltimaRecarga,
    vehiculo.kmDesdeUltimaRecarga,
    vehiculo.rendimientoKmPorLitro,
    vehiculo.capacidadTanqueLitros,
  )
  const porcentajeTanque = calcularPorcentajeTanque(litrosActuales, vehiculo.capacidadTanqueLitros)
  const litrosParaLlenar = calcularLitrosParaLlenar(vehiculo.capacidadTanqueLitros, litrosActuales)
  const autonomiaRestanteKm = calcularAutonomiaKm(litrosActuales, vehiculo.rendimientoKmPorLitro)
  const diasRestantes = calcularDiasRestantes(
    litrosActuales,
    vehiculo.rendimientoKmPorLitro,
    vehiculo.promedioKmDiarios,
  )
  const estado = evaluarEstadoCombustible(porcentajeTanque, diasRestantes)

  return {
    litrosConsumidos,
    litrosActuales,
    porcentajeTanque,
    litrosParaLlenar,
    autonomiaRestanteKm,
    diasRestantes,
    estado,
    etiquetaEstado: ETIQUETAS_ESTADO_COMBUSTIBLE[estado],
  }
}
