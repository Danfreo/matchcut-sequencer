import { useState, useRef, useEffect, useCallback } from 'react'

function toBase64(url, box) {
  return new Promise((res, rej) => {
    const canvas = document.createElement('canvas')
    const img = new Image()
    img.onload = () => {
      canvas.width = 768; canvas.height = 768
      const ctx = canvas.getContext('2d')
      if (box) {
        const sx = box.x * img.width, sy = box.y * img.height
        const sw = box.w * img.width, sh = box.h * img.height
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 768, 768)
      } else {
        ctx.drawImage(img, 0, 0, 768, 768)
      }
      res(canvas.toDataURL('image/jpeg', 0.9).split(',')[1])
    }
    img.onerror = rej
    img.src = url
  })
}

async function geminiBox(imageUrl, subject, examples, apiKey) {
  const b64 = await toBase64(imageUrl)
  const exampleText = examples.length
    ? 'Here are confirmed bounding boxes from similar images (fractions 0-1, origin top-left):\n' +
      examples.map(e => `x=${e.x.toFixed(2)}, y=${e.y.toFixed(2)}, w=${e.w.toFixed(2)}, h=${e.h.toFixed(2)}`).join('\n') + '\n'
    : ''
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: 'image/jpeg', data: b64 } },
            { text: `Look at this image carefully. Find "${subject}".

Draw a tight bounding box that fits closely around "${subject}" — do not include excessive background or whitespace in the box. The box should hug the edges of the subject.

${exampleText}
Return ONLY a JSON object with these fields:
- x: left edge of box as fraction of image width (0=left edge, 1=right edge)
- y: top edge of box as fraction of image height (0=top edge, 1=bottom edge)
- w: width of box as fraction of image width
- h: height of box as fraction of image height
- confidence: how certain you are the box is correct (0=not sure, 1=very sure)

Example: if the subject fills the centre half of the image, return {"x":0.25,"y":0.25,"w":0.5,"h":0.5,"confidence":0.9}

No markdown, no explanation, just the JSON object.` }
          ]
        }],
        generationConfig: { temperature: 0 }
      })
    }
  )
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
  const obj = JSON.parse(text.replace(/```json|```/g, '').trim())
  return {
    x: Math.max(0, Math.min(0.95, obj.x ?? 0.1)),
    y: Math.max(0, Math.min(0.95, obj.y ?? 0.1)),
    w: Math.max(0.05, Math.min(1, obj.w ?? 0.8)),
    h: Math.max(0.05, Math.min(1, obj.h ?? 0.8)),
    confidence: obj.confidence ?? 0.5
  }
}

function FullSizeBoxEditor({ image, box, onChange }) {
  const canvasRef = useRef()
  const containerRef = useRef()
  const [canvasSize, setCanvasSize] = useState({ w: 800, h: 600 })
  const dragging = useRef(null)
  const startPos = useRef(null)
  const startBox = useRef(null)
  const HANDLE = 14

  useEffect(() => {
    function resize() {
      if (!containerRef.current) return
      const maxW = containerRef.current.clientWidth
      // cap height to 65% of viewport so the whole image fits on screen
      const maxH = Math.floor(window.innerHeight * 0.65)
      const img = new Image()
      img.onload = () => {
        const ratio = img.height / img.width
        let w = maxW
        let h = Math.round(maxW * ratio)
        if (h > maxH) { h = maxH; w = Math.round(maxH / ratio) }
        setCanvasSize({ w, h })
      }
      img.src = image.url
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [image])

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const img = new Image()
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      if (!box) return
      const x = box.x * canvas.width
      const y = box.y * canvas.height
      const w = box.w * canvas.width
      const h = box.h * canvas.height
      ctx.fillStyle = 'rgba(0,0,0,0.5)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, box.x * img.width, box.y * img.height,
        box.w * img.width, box.h * img.height, x, y, w, h)
      ctx.strokeStyle = '#4ade80'
      ctx.lineWidth = 2
      ctx.strokeRect(x, y, w, h)
      for (const [hx, hy] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]]) {
        ctx.fillStyle = '#4ade80'
        ctx.beginPath()
        ctx.arc(hx, hy, HANDLE / 2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    img.src = image.url
  }, [box, image, canvasSize])

  useEffect(() => { drawCanvas() }, [drawCanvas])

  function getPos(e) {
    const r = canvasRef.current.getBoundingClientRect()
    const scaleX = canvasRef.current.width / r.width
    const scaleY = canvasRef.current.height / r.height
    return [(e.clientX - r.left) * scaleX, (e.clientY - r.top) * scaleY]
  }

  function toPixels(b, canvas) {
    return { x: b.x * canvas.width, y: b.y * canvas.height, w: b.w * canvas.width, h: b.h * canvas.height }
  }

  function getHandle(px, py) {
    const canvas = canvasRef.current
    if (!box) return null
    const { x, y, w, h } = toPixels(box, canvas)
    const corners = { tl: [x,y], tr: [x+w,y], bl: [x,y+h], br: [x+w,y+h] }
    for (const [name, [cx, cy]] of Object.entries(corners)) {
      if (Math.hypot(px - cx, py - cy) < HANDLE) return name
    }
    if (px > x && px < x+w && py > y && py < y+h) return 'move'
    return null
  }

  function onMouseDown(e) {
    const [px, py] = getPos(e)
    const handle = getHandle(px, py)
    startPos.current = [px, py]
    startBox.current = box ? { ...box } : null
    if (handle) {
      dragging.current = handle
    } else {
      dragging.current = 'draw'
      const canvas = canvasRef.current
      onChange({ x: px / canvas.width, y: py / canvas.height, w: 0.001, h: 0.001 })
    }
  }

  function onMouseMove(e) {
    if (!dragging.current) return
    const canvas = canvasRef.current
    const [px, py] = getPos(e)
    const [sx, sy] = startPos.current
    const dx = (px - sx) / canvas.width
    const dy = (py - sy) / canvas.height
    if (dragging.current === 'draw') {
      const ox = sx / canvas.width, oy = sy / canvas.height
      onChange({ x: Math.min(ox, px/canvas.width), y: Math.min(oy, py/canvas.height), w: Math.abs(dx), h: Math.abs(dy) })
    } else if (startBox.current) {
      let { x, y, w, h } = startBox.current
      if (dragging.current === 'move') { x += dx; y += dy }
      if (dragging.current === 'tl') { x += dx; y += dy; w -= dx; h -= dy }
      if (dragging.current === 'tr') { y += dy; w += dx; h -= dy }
      if (dragging.current === 'bl') { x += dx; w -= dx; h += dy }
      if (dragging.current === 'br') { w += dx; h += dy }
      onChange({ x: Math.max(0,Math.min(0.95,x)), y: Math.max(0,Math.min(0.95,y)), w: Math.max(0.02,Math.min(1-x,w)), h: Math.max(0.02,Math.min(1-y,h)) })
    }
  }

  function onMouseUp() { dragging.current = null }

  return (
    <div ref={containerRef} style={{ width: '100%' }}>
      <canvas
        ref={canvasRef}
        width={canvasSize.w}
        height={canvasSize.h}
        style={{ width: canvasSize.w, height: canvasSize.h, maxWidth: '100%', borderRadius: 8, cursor: 'crosshair', display: 'block' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      />
    </div>
  )
}

const REVIEW_COUNT = 5

export default function BoxEditor({ images, apiKey, subject, setSubject, onConfirm, onBack }) {
  const [phase, setPhase] = useState('describe')
  const [status, setStatus] = useState('')
  const [allBoxes, setAllBoxes] = useState({})
  const [reviewQueue, setReviewQueue] = useState([])
  const [reviewIdx, setReviewIdx] = useState(0)
  const [currentBox, setCurrentBox] = useState(null)
  const [userConfirmed, setUserConfirmed] = useState({})

  async function handleAnalyseAll() {
    if (!apiKey) return alert('Please enter your Gemini API key first.')
    if (!subject.trim()) return alert('Please describe the subject first.')
    setPhase('analysing')
    const results = {}
    for (let i = 0; i < images.length; i++) {
      setStatus(`Analysing image ${i + 1} of ${images.length}...`)
      try {
        results[i] = await geminiBox(images[i].url, subject, [], apiKey)
      } catch (e) {
        results[i] = { x: 0.1, y: 0.1, w: 0.8, h: 0.8, confidence: 0 }
      }
    }
    setAllBoxes(results)
    const sorted = Object.entries(results)
      .sort((a, b) => a[1].confidence - b[1].confidence)
      .slice(0, REVIEW_COUNT)
      .map(([i]) => parseInt(i))
    setReviewQueue(sorted)
    setReviewIdx(0)
    setCurrentBox(results[sorted[0]])
    setPhase('review-low')
    setStatus('')
  }

  function handleConfirmReview() {
    const idx = reviewQueue[reviewIdx]
    const confirmed = { ...userConfirmed, [idx]: currentBox }
    setUserConfirmed(confirmed)
    if (reviewIdx < reviewQueue.length - 1) {
      const next = reviewQueue[reviewIdx + 1]
      setReviewIdx(reviewIdx + 1)
      setCurrentBox(allBoxes[next])
    } else {
      handleRefineRest(confirmed)
    }
  }

  async function handleRefineRest(confirmed) {
    setPhase('refining')
    const examples = Object.values(confirmed)
    const refined = { ...allBoxes }
    const confirmedIndices = new Set(Object.keys(confirmed).map(Number))
    const remaining = images.map((_, i) => i).filter(i => !confirmedIndices.has(i))
    for (let n = 0; n < remaining.length; n++) {
      const i = remaining[n]
      setStatus(`Refining ${n + 1} of ${remaining.length}...`)
      try {
        refined[i] = await geminiBox(images[i].url, subject, examples, apiKey)
      } catch (e) {
        refined[i] = allBoxes[i]
      }
    }
    setAllBoxes(refined)
    setReviewQueue(remaining)
    setReviewIdx(0)
    setCurrentBox(refined[remaining[0]])
    setPhase('review-rest')
    setStatus('')
  }

  function handleConfirmRest() {
    const idx = reviewQueue[reviewIdx]
    const confirmed = { ...userConfirmed, [idx]: currentBox }
    setUserConfirmed(confirmed)
    if (reviewIdx < reviewQueue.length - 1) {
      const next = reviewQueue[reviewIdx + 1]
      setReviewIdx(reviewIdx + 1)
      setCurrentBox(allBoxes[next])
    } else {
      onConfirm(confirmed)
    }
  }

  const isReviewing = phase === 'review-low' || phase === 'review-rest'
  const currentImgIdx = isReviewing ? reviewQueue[reviewIdx] : null
  const totalInQueue = reviewQueue.length
  const posInQueue = reviewIdx + 1

  return (
    <div className="box-editor">
      {phase === 'describe' && (
        <>
          <div className="box-editor-intro">
            <h2>Define area of interest</h2>
            <p>Describe what to look for and Gemini will find it in all your images. You'll then review and correct the results.</p>
          </div>
          <div className="subject-row">
            <input
              type="text"
              placeholder="e.g. 'Mount Fuji in the background'"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAnalyseAll()}
            />
          </div>
          <div className="controls">
            <button onClick={onBack}>← Back</button>
            <button className="btn-primary" onClick={handleAnalyseAll} disabled={!subject.trim() || !apiKey}>
              Find subject in all images →
            </button>
          </div>
        </>
      )}

      {phase === 'analysing' && (
        <div className="phase-status">
          <p>Analysing images...</p>
          <div className="status">{status}</div>
        </div>
      )}

      {phase === 'refining' && (
        <div className="phase-status">
          <p>Refining boxes using your corrections...</p>
          <div className="status">{status}</div>
        </div>
      )}

      {isReviewing && currentImgIdx !== null && (
        <>
          <div className="review-header">
            <div className="review-counter">
              {phase === 'review-low' ? 'Low confidence review' : 'Final review'}: {posInQueue} of {totalInQueue}
            </div>
            <div className="review-dots">
              {reviewQueue.map((_, i) => (
                <span key={i} className={`dot ${i < reviewIdx ? 'done' : i === reviewIdx ? 'active' : ''}`} />
              ))}
            </div>
            <p className="review-hint">
              {phase === 'review-low'
                ? "Gemini wasn't confident about these. Drag the box corners to correct it."
                : "Review and adjust each box, then confirm."}
            </p>
            <p className="image-name">{images[currentImgIdx].name}</p>
          </div>

          <div className="review-canvas-wrap">
            <FullSizeBoxEditor
              image={images[currentImgIdx]}
              box={currentBox}
              onChange={setCurrentBox}
            />
          </div>

          {currentBox && allBoxes[currentImgIdx]?.confidence !== undefined && (
            <div className="confidence-row">
              <span className="confidence-badge" style={{
                background: allBoxes[currentImgIdx].confidence > 0.7 ? '#14532d'
                  : allBoxes[currentImgIdx].confidence > 0.4 ? '#78350f' : '#7f1d1d'
              }}>
                AI confidence: {Math.round(allBoxes[currentImgIdx].confidence * 100)}%
              </span>
            </div>
          )}

          <div className="controls">
            <button className="btn-primary" onClick={phase === 'review-low' ? handleConfirmReview : handleConfirmRest}>
              {reviewIdx < totalInQueue - 1 ? 'Confirm & next →'
                : phase === 'review-low' ? 'Confirm & refine remaining →'
                : 'Confirm all & continue →'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}