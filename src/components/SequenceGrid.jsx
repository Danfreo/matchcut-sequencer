import { useState } from 'react'

function cosineSim(a, b) {
  let dot = 0, ma = 0, mb = 0
  for (let i = 0; i < a.length; i++) { dot += a[i]*b[i]; ma += a[i]*a[i]; mb += b[i]*b[i] }
  return dot / (Math.sqrt(ma) * Math.sqrt(mb) + 1e-9)
}

export default function SequenceGrid({ images, order, setOrder, features }) {
  const [dragSrc, setDragSrc] = useState(null)

  function onDragStart(pos) { setDragSrc(pos) }
  function onDrop(pos) {
    if (dragSrc === null || dragSrc === pos) return
    const next = [...order]
    const [item] = next.splice(dragSrc, 1)
    next.splice(pos, 0, item)
    setOrder(next)
    setDragSrc(null)
  }

  function getSim(pos) {
    if (pos >= order.length - 1) return null
    const a = features[order[pos]], b = features[order[pos + 1]]
    if (!a || !b) return null
    return Math.round(cosineSim(a, b) * 100)
  }

  return (
    <div className="grid">
      {order.map((imgIdx, pos) => {
        const sim = getSim(pos)
        return (
          <div
            key={imgIdx}
            className="thumb-wrap"
            draggable
            onDragStart={() => onDragStart(pos)}
            onDragOver={e => e.preventDefault()}
            onDrop={() => onDrop(pos)}
          >
            <img src={images[imgIdx].url} alt={images[imgIdx].name} />
            <div className="thumb-num">{pos + 1}</div>
            {sim !== null && (
              <div className="sim-bar">
                <div className="sim-fill" style={{ width: sim + '%' }} />
              </div>
            )}
            <div className="thumb-label">{images[imgIdx].name.replace(/\.[^.]+$/, '')}</div>
          </div>
        )
      })}
    </div>
  )
}