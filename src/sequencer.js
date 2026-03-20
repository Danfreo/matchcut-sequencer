export function sortBySimilarity(features, count) {
  const indices = [...Array(count).keys()]
  const visited = new Set([0])
  const path = [0]
  let cur = 0
  while (path.length < count) {
    let best = -1, bestSim = -1
    for (const j of indices) {
      if (visited.has(j)) continue
      const sim = features[cur] && features[j] ? cosineSim(features[cur], features[j]) : 0
      if (sim > bestSim) { bestSim = sim; best = j }
    }
    if (best === -1) best = indices.find(j => !visited.has(j))
    visited.add(best)
    path.push(best)
    cur = best
  }
  return path
}

function cosineSim(a, b) {
  let dot = 0, ma = 0, mb = 0
  for (let i = 0; i < a.length; i++) { dot += a[i]*b[i]; ma += a[i]*a[i]; mb += b[i]*b[i] }
  return dot / (Math.sqrt(ma) * Math.sqrt(mb) + 1e-9)
}