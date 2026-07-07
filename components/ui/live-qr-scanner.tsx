"use client"

import { type ChangeEvent, useCallback, useRef, useState } from "react"
import { Loader2, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { scanQrFromImageFile } from "@/lib/qr-scan"

interface LiveQrScannerProps {
  disabled?: boolean
  onScan: (value: string) => Promise<void> | void
}

export function LiveQrScanner({ disabled = false, onScan }: LiveQrScannerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastScanRef = useRef({ value: "", time: 0 })
  const [isScanning, setIsScanning] = useState(false)

  const handleDetectedValue = useCallback(
    async (value: string) => {
      const cleanValue = value?.trim()
      if (!cleanValue || disabled) return

      const now = Date.now()
      if (lastScanRef.current.value === cleanValue && now - lastScanRef.current.time < 3500) {
        return
      }

      lastScanRef.current = { value: cleanValue, time: now }
      navigator.vibrate?.(80)
      await onScan(cleanValue)
    },
    [disabled, onScan],
  )

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || disabled || isScanning) return

    setIsScanning(true)
    const toastId = toast.loading("Scanning QR...")

    try {
      const qrValue = await scanQrFromImageFile(file)
      toast.dismiss(toastId)

      if (qrValue) {
        await handleDetectedValue(qrValue)
      } else {
        toast.error("QR not detected. Fill the camera with the QR box and try again.")
      }
    } catch {
      toast.dismiss(toastId)
      toast.error("Failed to scan QR. Open camera and try again.")
    } finally {
      setIsScanning(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <div className="w-full space-y-4">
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
        disabled={disabled || isScanning}
        className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-5 py-4 text-xs font-black uppercase tracking-widest text-white shadow-xl shadow-primary/25 transition active:scale-[0.98] disabled:opacity-60"
      >
        {isScanning ? <Loader2 className="animate-spin" size={20} /> : <Smartphone size={22} />}
        {isScanning ? "Scanning..." : "Open Camera"}
      </button>

      <p className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        Capture only the QR box clearly.
      </p>
    </div>
  )
}
