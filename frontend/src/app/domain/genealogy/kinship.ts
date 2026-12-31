import type { Person } from '../person'

type Edge = { id: string; relation: string }
export function familyPaths(people: Person[], start: string) {
  const graph = new Map(people.map((p) => [p.id, [] as Edge[]]))
  for (const p of people) {
    for (const id of p.parents) {
      graph.get(p.id)?.push({ id, relation: 'parent' })
      graph.get(id)?.push({ id: p.id, relation: 'enfant' })
    }
    for (const id of p.partners) graph.get(p.id)?.push({ id, relation: 'partenaire' })
  }
  const previous = new Map<string, Edge>()
  const distance = new Map([[start, 0]])
  const queue = [start]
  for (const id of queue) {
    for (const next of graph.get(id) ?? []) {
      if (distance.has(next.id) || !graph.has(next.id)) continue
      distance.set(next.id, distance.get(id)! + 1)
      previous.set(next.id, { id, relation: next.relation })
      queue.push(next.id)
    }
  }
  function path(id: string) {
    const steps: Edge[] = []
    while (previous.has(id)) {
      const step = previous.get(id)!
      steps.push({ id, relation: step.relation })
      id = step.id
    }
    return steps.reverse()
  }
  return { distance, path }
}
