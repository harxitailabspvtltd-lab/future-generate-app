"use client"

import { useState, useRef, useCallback } from "react"
import { Camera, X, RotateCcw, Check, CameraIcon } from "lucide-react"
import { getDataUrlByteSize, MAX_PHOTO_UPLOAD_BYTES, MAX_PHOTO_UPLOAD_LABEL } from "@/lib/cloudinary"

interface CameraCaptureProps {
  onCapture: (base64: string) => void
  onClose: () => void
}

export function CameraCapture({ onCapture, onClose }: CameraCaptureProps) {
  const [isStreaming, setIsStreaming] = useState(false)
  const [capturedImage, setCapturedImage] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } 
      })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        streamRef.current = stream
        setIsStreaming(true)
      }
    } catch (err) {
      console.error("Error accessing camera:", err)
      alert("Could not access camera. Please check permissions.")
    }
  }

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
      setIsStreaming(false)
    }
  }, [])

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current
      const canvas = canvasRef.current
      const context = canvas.getContext("2d")
      if (context) {
        const maxDimensions = [480, 360, 280]
        const qualities = [0.8, 0.7, 0.6, 0.5, 0.4]
        let dataUrl = ""

        for (const maxDimension of maxDimensions) {
          const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight))
          canvas.width = Math.round(video.videoWidth * scale)
          canvas.height = Math.round(video.videoHeight * scale)
          context.drawImage(video, 0, 0, canvas.width, canvas.height)

          for (const quality of qualities) {
            dataUrl = canvas.toDataURL("image/jpeg", quality)
            if (getDataUrlByteSize(dataUrl) <= MAX_PHOTO_UPLOAD_BYTES) break
          }

          if (getDataUrlByteSize(dataUrl) <= MAX_PHOTO_UPLOAD_BYTES) break
        }

        if (getDataUrlByteSize(dataUrl) > MAX_PHOTO_UPLOAD_BYTES) {
          alert(`Captured photo is too large. Please retake a clearer photo under ${MAX_PHOTO_UPLOAD_LABEL}.`)
          return
        }

        setCapturedImage(dataUrl)
        stopCamera()
      }
    }
  }

  const handleRetake = () => {
    setCapturedImage(null)
    startCamera()
  }

  const handleConfirm = () => {
    if (capturedImage) {
      onCapture(capturedImage)
      onClose()
    }
  }

  const handleClose = () => {
    stopCamera()
    onClose()
  }

  // Start camera on mount
  useState(() => {
    startCamera()
    return () => stopCamera()
  })

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4">
      <div className="w-full max-w-md bg-card rounded-3xl overflow-hidden shadow-2xl relative flex flex-col">
        <div className="p-4 flex items-center justify-between border-b">
          <h3 className="font-black uppercase text-sm flex items-center gap-2">
            <CameraIcon size={18} /> Capture Student Photo
          </h3>
          <button onClick={handleClose} className="p-2 hover:bg-secondary rounded-xl transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="relative aspect-[4/3] bg-muted flex items-center justify-center overflow-hidden">
          {!capturedImage ? (
            <>
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted
                className={`w-full h-full object-cover ${isStreaming ? 'opacity-100' : 'opacity-0'}`}
              />
              {!isStreaming && <div className="animate-pulse flex flex-col items-center gap-2"><Camera size={40} className="text-muted-foreground" /><p className="text-xs font-bold text-muted-foreground uppercase">Initializing Camera...</p></div>}
              
              {/* Target Frame Overlay */}
              <div className="absolute inset-0 border-[40px] border-black/40 pointer-events-none flex items-center justify-center">
                <div className="w-48 h-64 border-2 border-dashed border-white/50 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.3)]"></div>
              </div>
            </>
          ) : (
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="p-8 bg-card border-t flex items-center justify-center gap-4">
          {!capturedImage ? (
            <button 
              onClick={capturePhoto}
              disabled={!isStreaming}
              className="w-20 h-20 bg-primary text-white rounded-full flex items-center justify-center shadow-lg shadow-primary/40 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
            >
              <div className="w-16 h-16 border-4 border-white/20 rounded-full flex items-center justify-center">
                <div className="w-12 h-12 bg-white rounded-full" />
              </div>
            </button>
          ) : (
            <div className="flex gap-4 w-full">
              <button 
                onClick={handleRetake}
                className="flex-1 py-4 bg-secondary text-foreground font-black rounded-2xl uppercase text-xs flex items-center justify-center gap-2"
              >
                <RotateCcw size={18} /> Retake
              </button>
              <button 
                onClick={handleConfirm}
                className="flex-1 py-4 bg-primary text-white font-black rounded-2xl uppercase text-xs flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
              >
                <Check size={18} /> Use Photo
              </button>
            </div>
          )}
        </div>
        
        <div className="p-4 bg-muted/30 text-center">
           <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Center student's face within the frame for best results.</p>
        </div>
      </div>
    </div>
  )
}
