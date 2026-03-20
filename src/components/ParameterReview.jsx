import { useState } from 'react'

export default function ParameterReview({ subject, apiKey, onConfirm, onBack }) {
  const [params, setParams] = useState(null)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')

  async function generateParams() {
    if (!apiKey) return alert('Please enter your Gemini API key first.')
    setLoading(true)
    setStatus('Generating parameters...')
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `A user wants to create a match cut video sequence. They are matching images based on visual similarity of "${subject}".

Generate 6-8 visual similarity parameters that would be most useful for comparing images of "${subject}" to find smooth visual transitions.

Return ONLY a JSON array, no markdown, no explanation. Each item should have:
- key: short snake_case identifier
- label: human readable name (3-4 words max)
- description: one sentence explaining what this measures
- weight: default importance from 0 to 1 (most important parameters get higher defaults)

Example format:
[{"key":"snow_coverage","label":"Snow coverage","description":"How much of the subject is covered in snow","weight":0.8}]`
              }]
            }],
            generationConfig: { temperature: 0.3 }
          })
        }
      )
      const data = await res.json()
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '[]'
      const parsed = JSON.parse(text.replace(/```json|```/g, '').trim())
      setParams(parsed)
      setStatus('')
    } catch (e) {
      setStatus('Something went wrong. Try again.')
    }
    setLoading(false)
  }

  function updateWeight(key, value) {
    setParams(prev => prev.map(p => p.key === key ? { ...p, weight: value } : p))
  }

  function removeParam(key) {
    setParams(prev => prev.filter(p => p.key !== key))
  }

  return (
    <div className="param-review">
      <div className="box-editor-intro">
        <h2>Similarity parameters</h2>
        <p>Based on your subject, Gemini will suggest what to measure. Adjust the sliders to weight what matters most.</p>
      </div>

      {!params && (
        <div className="controls">
          <button onClick={onBack}>← Back</button>
          <button className="btn-primary" onClick={generateParams} disabled={loading}>
            {loading ? 'Generating...' : 'Generate parameters for "' + subject + '" →'}
          </button>
        </div>
      )}

      {status && <div className="status">{status}</div>}

      {params && (
        <>
          <div className="param-list">
            {params.map(p => (
              <div key={p.key} className="param-item">
                <div className="param-header">
                  <div className="param-label-group">
                    <span className="param-label">{p.label}</span>
                    <span className="param-desc">{p.description}</span>
                  </div>
                  <button className="param-remove" onClick={() => removeParam(p.key)}>✕</button>
                </div>
                <div className="param-slider-row">
                  <span className="slider-min">ignore</span>
                  <input
                    type="range"
                    min="0" max="2" step="0.1"
                    value={p.weight}
                    onChange={e => updateWeight(p.key, parseFloat(e.target.value))}
                  />
                  <span className="slider-max">2×</span>
                  <span className="slider-val">{p.weight.toFixed(1)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="controls" style={{ marginTop: '1.5rem' }}>
            <button onClick={() => setParams(null)}>↺ Regenerate</button>
            <button onClick={onBack}>← Back</button>
            <button
              className="btn-primary"
              onClick={() => onConfirm(params)}
              disabled={params.length === 0}
            >
              Confirm & analyse →
            </button>
          </div>
        </>
      )}
    </div>
  )
}
