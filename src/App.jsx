import { useState } from 'react'
import ImageUploader from './components/ImageUploader'
import SequenceGrid from './components/SequenceGrid'
import ExportPanel from './components/ExportPanel'
import BoxEditor from './components/BoxEditor'
import ParameterReview from './components/ParameterReview'
import { analyseImages } from './analyser'
import { sortBySimilarity } from './sequencer'
import './App.css'

export default function App() {
  const [images, setImages] = useState([])
  const [order, setOrder] = useState([])
  const [features, setFeatures] = useState({})
  const [status, setStatus] = useState('')
  const [analysing, setAnalysing] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [apiKeyConfirmed, setApiKeyConfirmed] = useState(false)
  const [subject, setSubject] = useState('')
  const [boxes, setBoxes] = useState({})
  const [params, setParams] = useState(null)
  const [step, setStep] = useState('upload')
  const [editingImages, setEditingImages] = useState(false)

  function handleReset() {
    setImages([]); setOrder([]); setFeatures({}); setStatus('')
    setAnalysing(false); setSubject(''); setBoxes({}); setParams(null)
    setStep('upload'); setEditingImages(false)
  }

  function handleImagesLoaded(newImgs) {
    setImages(prev => {
      const merged = [...prev, ...newImgs.filter(n => !prev.find(p => p.name === n.name))]
      setOrder(merged.map((_, i) => i))
      return merged
    })
    setFeatures({}); setBoxes({}); setParams(null)
    setEditingImages(false)
    setStatus('')
  }

  function handleRemoveImage(idx) {
    setImages(prev => {
      const next = prev.filter((_, i) => i !== idx)
      setOrder(next.map((_, i) => i))
      return next
    })
  }

  function handleBoxesConfirmed(confirmedBoxes) {
    setBoxes(confirmedBoxes)
    setStep('params')
  }

  function handleParamsConfirmed(confirmedParams) {
    setParams(confirmedParams)
    setStep('sequence')
    setStatus('Parameters confirmed. Ready to analyse.')
  }

  async function handleAnalyse() {
    if (!apiKey) return alert('Please enter your Gemini API key first.')
    if (!params) return alert('Please confirm parameters first.')
    setAnalysing(true)
    const result = await analyseImages(images, apiKey, boxes, params, (i, total, name) => {
      setStatus(`Analysing ${i + 1} of ${total}: ${name}`)
    })
    setFeatures(result)
    setAnalysing(false)
    setStatus('Analysis complete. Click "Sort by similarity" to order.')
  }

  function handleSort() {
    const sorted = sortBySimilarity(features, images.length)
    setOrder(sorted)
    setStatus('Sorted! Drag thumbnails to fine-tune the sequence.')
  }

  function handleReset2() { setOrder(images.map((_, i) => i)) }

  const stepLabels = { upload: 'Upload', boxes: 'Area of interest', params: 'Parameters', sequence: 'Sequence' }
  const stepOrder = ['upload', 'boxes', 'params', 'sequence']

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-title">
          <h1>Match Cut Sequencer</h1>
          <p>Order images for seamless flash cuts using AI visual analysis</p>
        </div>
        {(images.length > 0 || step !== 'upload') && (
          <button className="reset-btn" onClick={handleReset}>↺ Start over</button>
        )}
      </header>

      {/* Step indicator */}
      {images.length > 0 && (
        <div className="step-indicator">
          {stepOrder.map((s, i) => (
            <div key={s} className={`step-item ${step === s ? 'active' : stepOrder.indexOf(step) > i ? 'done' : ''}`}>
              <span className="step-dot" />
              <span className="step-label">{stepLabels[s]}</span>
              {i < stepOrder.length - 1 && <span className="step-line" />}
            </div>
          ))}
        </div>
      )}

      {/* API key */}
      {!apiKeyConfirmed ? (
        <div className="api-key-section">
          <h2>Enter your Gemini API key to get started</h2>
          <p>You can get a free key at <a href="https://aistudio.google.com" target="_blank" rel="noreferrer">aistudio.google.com</a></p>
          <div className="api-key-row">
            <input
              type="password"
              placeholder="Paste your Gemini API key here"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && apiKey.trim() && setApiKeyConfirmed(true)}
            />
            <button className="btn-primary" onClick={() => setApiKeyConfirmed(true)} disabled={!apiKey.trim()}>
              Continue →
            </button>
          </div>
        </div>
      ) : (
        <div className="api-key-confirmed">
          <span>API key set</span>
          <button onClick={() => setApiKeyConfirmed(false)}>Change</button>
        </div>
      )}

      {apiKeyConfirmed && step === 'upload' && (
        <>
          {images.length === 0 || editingImages ? (
            <>
              <ImageUploader onImagesLoaded={handleImagesLoaded} />
              {images.length > 0 && editingImages && (
                <div className="image-list">
                  <div className="image-list-header">
                    <span>{images.length} image{images.length !== 1 ? 's' : ''}</span>
                    <button onClick={() => setEditingImages(false)}>Done editing</button>
                  </div>
                  {images.map((img, i) => (
                    <div key={i} className="image-list-item">
                      <img src={img.url} alt={img.name} />
                      <span>{img.name}</span>
                      <button onClick={() => handleRemoveImage(i)}>Remove</button>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="upload-summary">
              <div className="upload-summary-header">
                <div>
                  <span className="upload-count">{images.length} images uploaded</span>
                  <button className="edit-btn" onClick={() => setEditingImages(true)}>Edit</button>
                </div>
              </div>
              <div className="upload-filenames">
                {images.map((img, i) => (
                  <span key={i} className="filename-tag">{img.name}</span>
                ))}
              </div>
              <div className="controls" style={{ marginTop: '1rem' }}>
                <button className="btn-primary" onClick={() => setStep('boxes')}>
                  Next: define area of interest →
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {apiKeyConfirmed && step === 'boxes' && (
        <BoxEditor
          images={images}
          apiKey={apiKey}
          subject={subject}
          setSubject={setSubject}
          onConfirm={handleBoxesConfirmed}
          onBack={() => setStep('upload')}
        />
      )}

      {apiKeyConfirmed && step === 'params' && (
        <ParameterReview
          subject={subject}
          apiKey={apiKey}
          onConfirm={handleParamsConfirmed}
          onBack={() => setStep('boxes')}
        />
      )}

      {apiKeyConfirmed && step === 'sequence' && (
        <>
          <div className="controls">
            <button onClick={handleAnalyse} disabled={analysing} className="btn-primary">
              {analysing ? 'Analysing...' : 'Analyse with Gemini'}
            </button>
            <button onClick={handleSort} disabled={Object.keys(features).length === 0}>
              Sort by similarity
            </button>
            <button onClick={handleReset2}>Reset order</button>
            <button onClick={() => setStep('params')}>← Edit parameters</button>
          </div>
          {status && <div className="status">{status}</div>}
          <SequenceGrid images={images} order={order} setOrder={setOrder} features={features} boxes={boxes} />
          <ExportPanel images={images} order={order} />
        </>
      )}
    </div>
  )
}