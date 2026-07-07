"use client"

import { useEffect, useState } from "react"
import type { RefObject } from "react"

interface AuthVideoBackgroundProps {
  videoRef: RefObject<HTMLVideoElement | null>
  overlayClassName: string
  showEffects?: boolean
}

export function AuthVideoBackground({ videoRef, overlayClassName, showEffects = false }: AuthVideoBackgroundProps) {
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false)
  const [videoReady, setVideoReady] = useState(false)

  useEffect(() => {
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string }
    }).connection
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (prefersReducedMotion) {
      return
    }

    const loadVideo = () => setShouldLoadVideo(true)
    const slowConnection = connection?.saveData || connection?.effectiveType === "2g"
    const timer = window.setTimeout(loadVideo, slowConnection ? 1600 : 450)

    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="absolute inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(135deg,#1E3A8A_0%,#2563EB_60%,#FFD600_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.28),rgba(255,255,255,0.05)_38%,rgba(15,23,42,0.32)_100%)]" />

      {shouldLoadVideo ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/images/logo.png"
          onLoadedData={() => setVideoReady(true)}
          onCanPlay={() => {
            setVideoReady(true)
            videoRef.current?.play().catch(() => undefined)
          }}
          className={`relative z-[1] h-full w-full scale-105 object-cover transition-opacity duration-700 ${
            videoReady ? "opacity-80" : "opacity-0"
          }`}
        >
          <source src="/bg-video.mp4" type="video/mp4" />
        </video>
      ) : null}

      <div className={`absolute inset-0 z-[2] ${overlayClassName}`} />

      {showEffects ? (
        <div className="absolute inset-0 z-[3] overflow-hidden pointer-events-none">
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#1E3A8A]/35 to-transparent" />
        </div>
      ) : null}
    </div>
  )
}
