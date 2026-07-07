const MAX_SCAN_SIZE = 1280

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

type ScanVariant = {
  crop?: Crop
  filter?: string
}

const waitForUi = () => new Promise((resolve) => window.setTimeout(resolve, 0))

const createCanvasFromImage = (image: HTMLImageElement, variant: ScanVariant) => {
  const sourceWidth = variant.crop?.width ?? image.naturalWidth
  const sourceHeight = variant.crop?.height ?? image.naturalHeight
  const scale = Math.min(1, MAX_SCAN_SIZE / Math.max(sourceWidth, sourceHeight))
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")

  if (!context) {
    throw new Error("Canvas is not available")
  }

  canvas.width = width
  canvas.height = height

  if (variant.filter) {
    context.filter = variant.filter
  }

  context.drawImage(
    image,
    variant.crop?.x ?? 0,
    variant.crop?.y ?? 0,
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

const getScanVariants = (image: HTMLImageElement): ScanVariant[] => {
  const { naturalHeight: height, naturalWidth: width } = image
  const minSide = Math.min(width, height)
  const centerSquare = {
    height: minSide,
    width: minSide,
    x: Math.round((width - minSide) / 2),
    y: Math.round((height - minSide) / 2),
  }
  const wideCenter = {
    height: Math.round(height * 0.86),
    width: Math.round(width * 0.86),
    x: Math.round(width * 0.07),
    y: Math.round(height * 0.07),
  }
  const tightCenterSize = Math.round(minSide * 0.74)
  const tightCenter = {
    height: tightCenterSize,
    width: tightCenterSize,
    x: Math.round((width - tightCenterSize) / 2),
    y: Math.round((height - tightCenterSize) / 2),
  }

  return [
    {},
    { crop: centerSquare },
    { crop: wideCenter },
    { crop: tightCenter },
    { filter: "contrast(1.35) brightness(1.1) grayscale(1)" },
    { crop: centerSquare, filter: "contrast(1.55) brightness(1.15) grayscale(1)" },
    { crop: tightCenter, filter: "contrast(1.7) brightness(1.18) grayscale(1)" },
  ]
}

const decodeCanvasWithBarcodeDetector = async (canvas: HTMLCanvasElement) => {
  if (!("BarcodeDetector" in window)) return null

  try {
    const detector = new (window as any).BarcodeDetector({ formats: ["qr_code"] })
    const barcodes = await detector.detect(canvas)
    const qr = barcodes.find((barcode: any) => barcode.rawValue)
    return qr?.rawValue?.trim() || null
  } catch {
    return null
  }
}

const getZxingReader = async () => {
  const { BrowserQRCodeReader } = await import("@zxing/browser")
  return new BrowserQRCodeReader()
}

export const scanQrFromImageFile = async (file: File) => {
  const image = await loadImageFromFile(file)
  const variants = getScanVariants(image)
  let zxingReader: Awaited<ReturnType<typeof getZxingReader>> | null = null

  for (const variant of variants) {
    const canvas = createCanvasFromImage(image, variant)

    const barcodeValue = await decodeCanvasWithBarcodeDetector(canvas)
    if (barcodeValue) return barcodeValue

    try {
      zxingReader ??= await getZxingReader()
      const result = zxingReader.decodeFromCanvas(canvas)
      const text = result.getText().trim()
      if (text) return text
    } catch {
      // Try the next lightweight variant.
    }

    canvas.width = 1
    canvas.height = 1
    await waitForUi()
  }

  return null
}
