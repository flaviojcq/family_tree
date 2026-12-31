import { yearSpacing } from '../../domain/genealogy/timeline.ts'
import type { Card } from '../../domain/genealogy/geometry'

export interface Point {
  x: number
  y: number
}
export interface Size {
  width: number
  height: number
}
export interface TreeChart extends Size {
  center: number
  focusY: number
  nodes: Card[]
}
export interface Camera extends Point {
  zoom: number
}
export type WindowBounds = Point & Size

export function fitRatio(chart: Size, view: Size) {
  return Math.min(
    1,
    Math.max(1, view.width - 24) / chart.width,
    Math.max(1, view.height - 24) / chart.height,
  )
}

export function visibleArea(camera: Camera, view: Size): WindowBounds {
  const width = view.width / camera.zoom
  const height = view.height / camera.zoom
  return { x: camera.x - width / 2, y: camera.y - height / 2, width, height }
}

// Keep the world point under the pointer stationary as the scale changes.
export function zoomAt(camera: Camera, zoom: number, offset: Point): Camera {
  const delta = 1 / camera.zoom - 1 / zoom
  return { x: camera.x + offset.x * delta, y: camera.y + offset.y * delta, zoom }
}

export function mapBounds(chart: Size, area: WindowBounds) {
  const x = Math.min(0, area.x)
  const y = Math.min(0, area.y)
  const width = Math.max(chart.width, area.x + area.width) - x
  const height = Math.max(chart.height, area.y + area.height) - y
  const unit = Math.max(width / 200, height / 130)
  return {
    box: [x - unit * 8, y - unit * 8, width + unit * 16, height + unit * 16].join(' '),
    unit,
  }
}

export interface TimeAxis {
  factor?: number
  spacing?: number
  first: number
  today: number
}

export function yearTicks(
  axis: TimeAxis,
  camera: Camera,
  height: number,
  hovered?: number | null,
  interval = 0,
) {
  const factor = axis.factor ?? 1
  const spacing = yearSpacing * (axis.spacing ?? 1)
  const unit = spacing * factor * camera.zoom
  const center = axis.first + (camera.y / factor - 100) / spacing
  const auto =
    [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000].find((n) => n * unit >= 44) ?? 10000
  const step = interval ? interval * Math.max(1, Math.ceil(36 / (interval * unit))) : auto
  const top = center - height / (2 * unit)
  const bottom = Math.min(axis.today, center + height / (2 * unit))
  const current = Math.round(center)
  const ticks: { year: number; y: number; active: boolean }[] = []
  function add(year: number, active = false) {
    if (year < top || year > bottom) return
    const y = height / 2 + (year - center) * unit
    if (!ticks.some((t) => Math.abs(t.y - y) < 31)) ticks.push({ year, y, active })
  }
  if (hovered) add(hovered, true)
  add(axis.today, true)
  if (!hovered) add(current, true)
  for (let year = Math.ceil(top / step) * step; year <= bottom; year += step) add(year)
  return ticks
}

// Scale the layout and its connection points together, including the mini-map.
export function sizeChart<T extends TreeChart>(chart: T, factor: number) {
  if (factor === 1) return chart
  return {
    ...chart,
    center: chart.center * factor,
    focusY: chart.focusY * factor,
    width: chart.width * factor,
    height: chart.height * factor,
    nodes: chart.nodes.map((n) => ({ ...n, x: n.x * factor, y: n.y * factor, size: factor })),
  } as T
}
