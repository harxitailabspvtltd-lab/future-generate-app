const MAX_SCAN_SIZE = 3200

const loadImageFromFile = (file: File) => {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }

    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Unable to load image"))
    }

    image.src = url
  })
}

type Crop = {
  height: number
  width: number
  x: number
  y: number
}

const createCanvasFromImage = (image: HTMLImageElement, filter?: string, crop?: Crop) => {
  const sourceWidth = crop?.width ?? image.naturalWidth
  const sourceHeight = crop?.height ?? image.naturalHeight
  const scale = Math.min(1, MAX_SCAN_SIZE / Math.max(sourceWidth, sourceHeight))
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d", { willReadFrequently: true })

  if (!context) {
    throw new Error("Canvas is not available")
  }

  canvas.width = width
  canvas.height = height

  if (filter) {
    context.filter = filter
  }

  context.drawImage(
    image,
    crop?.x ?? 0,
    crop?.y ?? 0,
    sourceWidth,
    sourceHeight,
    0,
    0,
    width,
    height,
  )
  context.filter = "none"

  return canvas
}

const getBarcodeCrops = (image: HTMLImageElement) => {
  const { naturalHeight: height, naturalWidth: width } = image
  const centerBandHeight = Math.max(1, Math.round(height * 0.55))
  const upperBandHeight = Math.max(1, Math.round(height * 0.7))

  return [
    undefined,
    {
      height: centerBandHeight,
      width,
      x: 0,
      y: Math.max(0, Math.round((height - centerBandHeight) / 2)),
    },
    {
      height: upperBandHeight,
      width,
      x: 0,
      y: 0,
    },
  ]
}

export const scanBarcodeFromImageFile = async (file: File) => {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }, image] = await Promise.all([
    import("@zxing/browser"),
    import("@zxing/library"),
    loadImageFromFile(file),
  ])
  const hints = new Map()
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128])
  hints.set(DecodeHintType.TRY_HARDER, true)
  const reader = new BrowserMultiFormatReader(hints)
  const filters = [undefined, "contrast(1.45) brightness(1.08)", "grayscale(1) contrast(1.8)"]
  const canvases = getBarcodeCrops(image).flatMap((crop) =>
    filters.map((filter) => createCanvasFromImage(image, filter, crop)),
  )

  for (const canvas of canvases) {
    try {
      const result = reader.decodeFromCanvas(canvas)
      const text = result.getText().trim()
      if (text) return text
    } catch {
      // Try the next prepared image variant.
    }
  }

  if ("BarcodeDetector" in window) {
    const detector = new (window as any).BarcodeDetector({ formats: ["code_128"] })

    for (const canvas of canvases) {
      try {
        const barcodes = await detector.detect(canvas)
        const barcode = barcodes.find((item: any) => item.rawValue)
        const text = barcode?.rawValue?.trim()
        if (text) return text
      } catch {
        // Try the next prepared image variant.
      }
    }
  }

  return null
}
