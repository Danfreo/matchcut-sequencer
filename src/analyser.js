export async function analyseImages(images, apiKey, boxes, params, onProgress) {
  const features = {}
  for (let i = 0; i < images.length; i++) {
    onProgress(i, images.length, images[i].name)
    try {
      const b64 = await toBase64(images[i].url, boxes[i])
      features[i] = await getFeatures(b64, images[i].name, apiKey, params)
    } catch (e) {
      console.error('Failed to analyse', images[i].name, e)
      features[i] = randomVec(params.length)
    }
  }
  return features
}

async function getFeatures(b64, name, apiKey, params) {
  const paramList = params.map(p => `${p.key} (0-1): ${p.description}`).join('\n')
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: 'image/jpeg', data: b64 } },
            { text: `Analyse this image region and return ONLY a raw JSON object with no markdown or explanation. Score each of these parameters from 0 to 1:\n${paramList}\n\nFile: ${name}` }
          ]
        }],
        generationConfig: { temperature: 0 }
      })
    }
  )
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
  const obj = JSON.parse(text.replace(/```json|```/g, '').trim())
  return params.map(p => (obj[p.key] ?? 0.5) * p.weight)
}

function toBase64(url, box) {
  return new Promise((res, rej) => {
    const canvas = document.createElement('canvas')
    const img = new Image()
    img.onload = () => {
      canvas.width = 512
      canvas.height = 512
      const ctx = canvas.getContext('2d')
      if (box) {
        const sx = box.x * img.width
        const sy = box.y * img.height
        const sw = box.w * img.width
        const sh = box.h * img.height
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 512)
      } else {
        ctx.drawImage(img, 0, 0, 512, 512)
      }
      res(canvas.toDataURL('image/jpeg', 0.8).split(',')[1])
    }
    img.onerror = rej
    img.src = url
  })
}

function randomVec(length) {
  return Array.from({ length }, () => Math.random())
}