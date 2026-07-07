"use client"

import { useRef } from "react"
import { Barcode, ImagePlus, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { scanBarcodeFromImageFile } from "@/lib/barcode-scan"

interface PhotoBarcodeScannerProps {
  disabled?: boolean
  onScan: (value: string) => Promise<void> | void
}

export function PhotoBarcodeScanner({ disabled = false, onScan }: PhotoBarcodeScannerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || disabled) return

    const toastId = toast.loading("Scanning barcode...")

    try {
      const barcodeValue = await scanBarcodeFromImageFile(file)
      toast.dismiss(toastId)

      if (barcodeValue) {
        await onScan(barcodeValue)
      } else {
        toast.error("Barcode not detected. Keep the full barcode straight and try again.")
      }
    } catch {
      toast.dismiss(toastId)
      toast.error("Failed to read barcode photo.")
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <div className="w-full space-y-4">
      <div className="rounded-2xl border border-dashed border-primary/30 bg-background p-5 text-center">
        <Barcode className="mx-auto mb-3 h-10 w-10 text-primary" />
        <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
          Capture the full horizontal barcode
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled}
        className="flex w-full min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-5 py-4 text-xs font-black uppercase tracking-widest text-white shadow-xl shadow-primary/30 transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
      >
        <Smartphone size={22} /> Open Camera
      </button>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled}
        className="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-xs font-black uppercase tracking-widest transition active:scale-95 disabled:opacity-60"
      >
        <ImagePlus size={18} /> Choose Barcode Photo
      </button>
    </div>
  )
}
