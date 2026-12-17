// Reads the text of a PDF in the browser (no upload of the file itself). Scanned books give little text;
// then the caller can send the PDF to the server for the AI to read.
export async function pdfToText(file, onProgress) {
  const pdfjs = await import('pdfjs-dist')
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const tc = await page.getTextContent()
    let line = '', lastY = null
    const lines = []
    for (const it of tc.items) {
      const y = Math.round(it.transform?.[5] ?? 0)
      if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = '' }
      line += it.str + (it.hasEOL ? '\n' : '')
      lastY = y
    }
    lines.push(line)
    pages.push(lines.join('\n'))
    onProgress?.(i, doc.numPages)
  }
  const text = pages.join('\n\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  return { text, pages: doc.numPages }
}

export const fileToBase64 = file => new Promise((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result).split(',')[1] || '')
  r.onerror = () => reject(new Error('Could not read the file.'))
  r.readAsDataURL(file)
})
