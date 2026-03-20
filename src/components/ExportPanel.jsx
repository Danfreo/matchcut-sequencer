import { useState } from 'react'

export default function ExportPanel({ images, order }) {
  const [copied, setCopied] = useState(false)

  const list = order.map((i, pos) => `${String(pos + 1).padStart(2, '0')}. ${images[i].name}`).join('\n')

  function copy() {
    navigator.clipboard.writeText(order.map(i => images[i].name).join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="export-panel">
      <div className="export-controls">
        <button onClick={copy}>{copied ? 'Copied!' : 'Copy filename list'}</button>
        <button onClick={() => navigator.clipboard.writeText(JSON.stringify(order.map(i => images[i].name), null, 2))}>
          Copy as JSON
        </button>
      </div>
      <pre className="export-box">{list}</pre>
    </div>
  )
}