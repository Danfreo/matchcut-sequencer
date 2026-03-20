import { useRef } from 'react'

export default function ImageUploader({ onImagesLoaded }) {
  const inputRef = useRef()

  function handleFiles(files) {
    const imgs = Array.from(files)
      .filter(f => f.type.startsWith('image/'))
      .map(f => ({ file: f, url: URL.createObjectURL(f), name: f.name }))
    if (imgs.length) onImagesLoaded(imgs)
  }

  function handleDrop(e) {
    e.preventDefault()
    handleFiles(e.dataTransfer.files)
  }

  return (
    <div
      className="uploader"
      onDrop={handleDrop}
      onDragOver={e => e.preventDefault()}
      onClick={() => inputRef.current.click()}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        style={{ display: 'none' }}
        onChange={e => handleFiles(e.target.files)}
      />
      <p>Click or drag & drop images here</p>
      <span>Upload your full image set — any project, any collection</span>
    </div>
  )
}