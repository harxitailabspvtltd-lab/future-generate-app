"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef } from "react"
import { CheckCircle2, ShieldCheck, ArrowRight, Star, BookOpen } from "lucide-react"
import { AuthVideoBackground } from "@/components/auth/auth-video-background"

function SparkleParticle({ delay, left, top, size }: { delay: number; left: string; top: string; size: number }) {
  return (
    <div
      className="absolute animate-star-twinkle pointer-events-none"
      style={{
        left, top,
        animationDelay: `${delay}s`,
        width: size, height: size,
      }}
    >
      <Star className="text-[#FFD600]/70" style={{ width: size, height: size }} />
    </div>
  )
}

export default function WelcomePage() {
  const router = useRouter()
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(error => {
        console.error("Video play failed:", error)
      })
    }
  }, [])

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4 bg-[#F8FAFC]">
      {/* Video Background */}
      <AuthVideoBackground
        videoRef={videoRef}
        overlayClassName="bg-gradient-to-b from-black/55 via-black/35 to-black/70"
      />

      {/* Visual background elements */}
      <div className="absolute inset-0 z-[1] pointer-events-none">
        <SparkleParticle delay={0} left="10%" top="15%" size={12} />
        <SparkleParticle delay={1} left="80%" top="12%" size={10} />
        <SparkleParticle delay={2} left="5%" top="60%" size={9} />
        <SparkleParticle delay={0.5} left="85%" top="70%" size={11} />
      </div>

      <div className="relative z-10 w-full max-w-lg">
        <div className="rounded-3xl overflow-hidden" style={{
          background: "rgba(2, 6, 23, 0.4)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          boxShadow: "0 25px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)"
        }}>
          <div className="p-8 text-center">
            <div className="flex justify-center mb-6">
              <div className="relative">
                <div className="absolute inset-0 bg-[#FFD600]/25 blur-2xl rounded-full animate-pulse"></div>
                <div className="relative bg-[#FFD600]/15 p-4 rounded-full border border-[#FFD600]/40">
                  <CheckCircle2 className="text-[#16A34A]" size={48} />
                </div>
              </div>
            </div>

            <h1 className="text-3xl font-black text-white mb-2 tracking-tight">
              Welcome to <span style={{ color: "#FFD600" }}>Future Generate School (F.G.S)</span>
            </h1>
            <p className="text-white/70 font-medium uppercase tracking-[0.2em] text-[10px] mb-8">
              Powered by Harxit Tech
            </p>

            <div className="space-y-6 text-left bg-black/20 p-6 rounded-2xl border border-white/5 mb-8">
              <div className="flex gap-4">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-[#1E3A8A]/10 flex items-center justify-center border border-[#1E3A8A]/20">
                  <ShieldCheck className="text-[#1E3A8A]" size={20} />
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm">Account Verified</h3>
                  <p className="text-slate-600 text-xs mt-0.5">Your institutional access has been securely activated.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="shrink-0 w-10 h-10 rounded-xl bg-[#FFD600]/20 flex items-center justify-center border border-[#FFD600]/50">
                  <BookOpen className="text-[#1E3A8A]" size={20} />
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm">Ready to Manage</h3>
                  <p className="text-slate-600 text-xs mt-0.5">Explore your dashboard to manage students, staff, and fees.</p>
                </div>
              </div>
            </div>

            <button
              onClick={() => router.push("/")}
              className="group w-full py-4 bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white font-black uppercase tracking-widest text-sm rounded-2xl transition-all flex items-center justify-center gap-3 shadow-xl shadow-[#1E3A8A]/20"
            >
              Access Dashboard
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>

            <p className="mt-8 text-[10px] text-white/45 font-medium">
              You are being redirected from a secure email link.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
