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
