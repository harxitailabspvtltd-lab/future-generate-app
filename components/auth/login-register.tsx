"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/lib/store"
import { User, Lock, LogIn, Eye, EyeOff, ArrowRight, Sparkles } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import { AuthVideoBackground } from "@/components/auth/auth-video-background"

const SCHOOL_ADDRESS = "Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204"

// --- PREMIUM WAX / ICE-CREAM MELT BUTTON COMPONENT ---
interface PremiumButtonProps {
  children: React.ReactNode
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  type?: "button" | "submit"
  disabled?: boolean
  className?: string
}

export function PremiumButton({ children, onClick, type = "button", disabled = false, className = "" }: PremiumButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${className} select-none bg-[#1E3A8A] text-white shadow-lg shadow-[#1E3A8A]/20 transition active:scale-[0.98] hover:!scale-100 hover:!bg-[#1D4ED8] hover:!shadow-lg disabled:cursor-not-allowed disabled:opacity-60`}
    >
      <span className="flex items-center justify-center gap-3">{children}</span>
    </button>
  )
}


// --- MAIN AUTHORIZATION PAGE COMPONENT ---
export default function LoginRegisterPage() {
  const router = useRouter()
  const loginStore = useAuthStore((s) => s.login)
  const resetPasswordStore = useAuthStore((s) => s.resetPassword)
  const { user, isAuthenticated } = useAuthStore()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [showLoginForm, setShowLoginForm] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  const roleRoutes: Record<string, string> = {
    principal: "/principal/dashboard",
    teacher: "/teacher/dashboard",
    accountant: "/accountant/dashboard",
    parent: "/parent/dashboard",
    assistant: "/assistant",
  }

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && isAuthenticated && user) {
      const route = roleRoutes[user.role]
      if (route) {
        router.push(route)
      } else {
        console.error(`Unknown role: ${user.role}`)
        toast.error("User role mapping not found. Please contact support.")
      }
    }
  }, [mounted, isAuthenticated, user, router])

  if (!mounted || isAuthenticated) {
    return null
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) {
      toast.error("Please enter both email and password")
      return
    }

    setIsLoading(true)
    
    try {
      const success = await loginStore(email, password)
      if (success) {
        toast.success("Welcome back! Access authorized.")
        const currentUser = useAuthStore.getState().user
        if (currentUser) {
          const route = roleRoutes[currentUser.role]
          if (route) {
            router.push(route)
          } else {
            console.error(`Unknown role: ${currentUser.role}`)
            toast.error("User role mapping not found. Please contact support.")
          }
        }
      }
    } catch (error: any) {
      console.error("Auth error:", error.message)
      toast.error(error.message || "Authentication failed")
    } finally {
      setIsLoading(false)
    }
  }

  const handleResetPassword = async () => {
    if (!email) {
      toast.error("Please enter your email address first to reset your password.")
      return
    }

    setIsLoading(true)
    try {
      const success = await resetPasswordStore(email)
      if (success) {
        toast.success("Password reset email sent! Check your inbox.")
      } else {
        toast.error("Failed to send reset email. Verify your email address.")
      }
    } catch (err: any) {
      console.error("Reset password error:", err)
      toast.error(err.message || "Failed to send reset email")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#F8FAFC] px-4 py-[max(1rem,env(safe-area-inset-top))] selection:bg-[#FFD600]/40">
      {/* Background Layer */}
      <AuthVideoBackground
        videoRef={videoRef}
        overlayClassName="bg-[linear-gradient(135deg,rgba(30,58,138,.78)_0%,rgba(37,99,235,.58)_60%,rgba(255,214,0,.28)_100%)]"
        showEffects
      />

      <AnimatePresence mode="wait">
        {!showLoginForm ? (
          /* Welcome Screen */
          <motion.div 
            key="welcome"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 mx-auto max-w-4xl px-2 text-center"
          >
            <div className="flex flex-col items-center gap-8">
              <img
                src="/images/logo.png"
                alt="Future Generate School logo"
                className="h-24 w-24 rounded-2xl border-4 border-white bg-white object-cover shadow-2xl shadow-[#1E3A8A]/30 md:h-32 md:w-32"
              />
              {/* Typography */}
              <div className="space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="flex items-center justify-center gap-2 mb-2"
                >
                  <Sparkles className="w-4 h-4 text-[#FFD600] animate-pulse" />
                  <span className="text-white/40 text-[10px] font-black uppercase tracking-[0.5em]">Excellence in Education</span>
                  <Sparkles className="w-4 h-4 text-[#FFD600] animate-pulse" />
                </motion.div>
                
                <h1 className="font-black tracking-tighter leading-none">
                  <span className="block text-white text-5xl md:text-8xl drop-shadow-2xl mb-2" style={{ fontFamily: "'Dancing Script', cursive" }}>
                    Future Generate
                  </span>
                  <span className="block bg-gradient-to-r from-[#FFD600] via-white to-[#E53935] bg-[length:200%_auto] bg-clip-text text-transparent animate-shimmer italic text-4xl md:text-7xl drop-shadow-xl py-2" style={{ fontFamily: "'Dancing Script', cursive" }}>
                    School
                  </span>
                </h1>
                
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.8 }}
                  className="flex items-center justify-center gap-6 pt-4"
                >
                  <div className="h-px w-12 md:w-24 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                  <p className="text-white/60 text-[10px] md:text-sm font-medium tracking-[0.4em] uppercase" style={{ fontFamily: "'Dancing Script', cursive" }}>
                    {SCHOOL_ADDRESS}
                  </p>
                  <div className="h-px w-12 md:w-24 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                </motion.div>
              </div>

              {/* Action Buttons */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1 }}
                className="flex flex-col sm:flex-row gap-6 items-center pt-8"
              >
                {/* 2 Billion Colors Interactive Liquid Paint Button */}
                <PremiumButton 
                  onClick={() => setShowLoginForm(true)}
                  className="h-16 px-12 rounded-full font-black text-lg tracking-widest flex items-center gap-4 hover:scale-110 hover:shadow-[0_0_50px_rgba(30,58,138,0.35)] transition-all text-white border-none cursor-pointer"
                >
                  SIGN IN <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </PremiumButton>
              </motion.div>
            </div>
          </motion.div>
        ) : (
          /* Login Interface (Relaxed card overflow so paint drops can spill out) */
          <motion.div 
            key="login"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="relative z-10 w-full max-w-[440px] px-1 sm:px-6"
          >
            <div className="relative group">
              {/* Card Glow */}
                  <div className="absolute -inset-1 bg-gradient-to-r from-[#1E3A8A]/20 via-white/30 to-[#FFD600]/30 rounded-[2rem] blur-xl opacity-70 group-hover:opacity-100 transition duration-1000" />
              
              {/* OVERFLOW-VISIBLE CARD */}
              <div className="relative overflow-visible rounded-[18px] border border-[#E2E8F0] bg-white p-6 shadow-[0_24px_70px_rgba(30,58,138,.18)] backdrop-blur-3xl md:p-12">
                {/* Header */}
                <div className="text-center mb-10">
                  <motion.div 
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="flex justify-center mb-6"
                  >
                    <div className="p-2 bg-white rounded-2xl border border-[#E2E8F0] shadow-sm">
                      <img src="/images/logo.png" alt="Future Generate School logo" className="h-14 w-14 rounded-xl object-cover" />
                    </div>
                  </motion.div>
                  <motion.h2 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="text-3xl font-black text-[#0F172A] tracking-widest uppercase italic mb-2" 
                    style={{ fontFamily: "'Dancing Script', cursive" }}
                  >
                    F.G.S.
                  </motion.h2>
                  <motion.p 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.4 }}
                    className="text-[#1E3A8A]/60 text-xs font-bold uppercase tracking-[0.3em]"
                  >
                    Portal Access
                  </motion.p>
                </div>

                {/* Form */}
                <form onSubmit={handleAuth} className="space-y-6">
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-[#1E3A8A]/70 uppercase tracking-[0.2em] ml-1">Identity</label>
                      <div className="relative group/input">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#1E3A8A]/35 group-focus-within/input:text-[#1E3A8A] transition-colors" />
                        <input
                          type="email"
                          placeholder="Email Address"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full h-14 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl pl-12 pr-4 text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:bg-white transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center ml-1">
                        <label className="text-[10px] font-bold text-[#1E3A8A]/70 uppercase tracking-[0.2em]">Security</label>
                        <button 
                          type="button" 
                          onClick={handleResetPassword}
                          className="text-[9px] font-bold text-[#E53935]/70 hover:text-[#E53935] uppercase tracking-widest transition-colors bg-transparent border-none outline-none cursor-pointer"
                        >
                          Forgot?
                        </button>
                      </div>
                      <div className="relative group/input">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#1E3A8A]/35 group-focus-within/input:text-[#1E3A8A] transition-colors" />
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="Password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full h-14 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl pl-12 pr-12 text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:bg-white transition-all"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1E3A8A]/35 hover:text-[#1E3A8A] transition-colors bg-transparent border-none outline-none cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 2 Billion Colors Interactive Liquid Paint Button */}
                  <PremiumButton 
                    type="submit" 
                    disabled={isLoading}
                    className="w-full h-14 rounded-2xl font-black text-sm tracking-widest shadow-2xl flex items-center justify-center gap-3 group hover:shadow-[0_0_40px_rgba(30,58,138,0.3)] transition-all text-white border-none cursor-pointer"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <LogIn className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        AUTHORIZE ACCESS
                      </>
                    )}
                  </PremiumButton>
                  
                  <div className="pt-8 flex flex-col gap-4">
                    <button 
                      type="button"
                      onClick={() => setShowLoginForm(false)}
                      className="text-center text-[#1E3A8A]/45 hover:text-[#1E3A8A] text-[10px] font-bold uppercase tracking-widest transition-colors bg-transparent border-none outline-none cursor-pointer"
                    >
                      Return to Welcome
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Footer */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        className="pointer-events-none absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] text-center"
      >
        <span className="text-[9px] font-black text-white/10 uppercase tracking-[1em] animate-pulse">
          F.G.S. • Secure Management Framework
        </span>
      </motion.div>
    </div>
  )
}
