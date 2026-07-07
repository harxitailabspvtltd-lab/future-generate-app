"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { Lock, Eye, EyeOff, Star, BookOpen, AlertCircle, CheckCircle2, Loader2 } from "lucide-react"
import { toast } from "sonner"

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

function FloatingBook({ delay, left, top }: { delay: number; left: string; top: string }) {
  return (
    <div
      className="absolute animate-book-float pointer-events-none opacity-20"
      style={{ left, top, animationDelay: `${delay}s` }}
    >
      <BookOpen className="text-[#FFD600]" size={28} />
    </div>
  )
}

export default function ResetPasswordPage() {
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [isSessionReady, setIsSessionReady] = useState(false)
  const [sessionError, setSessionError] = useState("")
  const router = useRouter()
  const passwordTooShort = newPassword.length > 0 && newPassword.length < 6
  const passwordsDoNotMatch = confirmPassword.length > 0 && newPassword !== confirmPassword
  const passwordsMatch = confirmPassword.length >= 6 && newPassword === confirmPassword
  const canSubmit = isSessionReady && newPassword.length >= 6 && passwordsMatch && !isLoading

  useEffect(() => {
    const prepareRecoverySession = async () => {
      setIsCheckingSession(true)
      setSessionError("")

      try {
        const url = new URL(window.location.href)
        const code = url.searchParams.get("code")
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""))
        const accessToken = hashParams.get("access_token")
        const refreshToken = hashParams.get("refresh_token")

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) throw error
          window.history.replaceState({}, document.title, window.location.pathname)
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
          if (error) throw error
          window.history.replaceState({}, document.title, window.location.pathname)
        }

        const { data: { session }, error } = await supabase.auth.getSession()
        if (error) throw error

        if (session) {
          setIsSessionReady(true)
        } else {
          setSessionError("This reset link is invalid or expired. Please request a fresh password reset link.")
        }
      } catch (error: any) {
        console.error("Recovery session error:", error)
        setSessionError(error?.message || "This reset link is invalid or expired. Please request a fresh password reset link.")
      } finally {
        setIsCheckingSession(false)
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) {
        setIsSessionReady(true)
        setSessionError("")
      }
    })

    prepareRecoverySession()

    return () => subscription.unsubscribe()
  }, [])

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!isSessionReady) {
      toast.error("Invalid or expired session. Please request a new reset link.")
      return
    }

    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match")
      return
    }

    if (newPassword.length < 6) {
        toast.error("Password must be at least 6 characters")
        return
    }

    setIsLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      })

      if (error) {
        toast.error(error.message)
      } else {
        toast.success("Password updated successfully!")
        await supabase.auth.signOut()
        setTimeout(() => {
          router.push("/")
        }, 2000)
      }
    } catch (err) {
      console.error(err)
      toast.error("An unexpected error occurred.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4" style={{
      background: "linear-gradient(135deg,#1E3A8A 0%,#2563EB 60%,#FFD600 100%)"
    }}>
      {/* Sparkle particles */}
      <SparkleParticle delay={0} left="10%" top="15%" size={12} />
      <SparkleParticle delay={1} left="80%" top="12%" size={10} />
      <SparkleParticle delay={2} left="5%" top="60%" size={9} />
      
      {/* Floating books */}
      <FloatingBook delay={0} left="5%" top="20%" />
      <FloatingBook delay={1.5} left="88%" top="15%" />

      <div className="relative z-10 w-full max-w-md">
        <div className="rounded-2xl overflow-hidden" style={{
          background: "#ffffff",
          backdropFilter: "blur(20px)",
          border: "1px solid #E2E8F0",
          boxShadow: "0 25px 60px rgba(30,58,138,0.18)"
        }}>
          <div className="px-6 pt-8 pb-4 text-center">
            <h1 className="text-2xl font-bold mb-2" style={{ color: "#1E3A8A" }}>
              <Lock className="inline-block mr-2 mb-1" size={24} />
              Reset Password
            </h1>
            <p className="text-sm" style={{ color: "#64748B" }}>
              Enter your new password below
            </p>
          </div>

          <form onSubmit={handleUpdatePassword} className="p-6 flex flex-col gap-4">
            {isCheckingSession && (
              <div className="flex items-center gap-2 rounded-xl border border-[#FFD600]/40 bg-[#FFD600]/15 px-3 py-2 text-xs text-[#1E3A8A]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying reset link...
              </div>
            )}

            {!isCheckingSession && sessionError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#DC2626]/20 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#DC2626]">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{sessionError}</span>
              </div>
            )}

            {!isCheckingSession && isSessionReady && (
              <div className="flex items-center gap-2 rounded-xl border border-[#16A34A]/20 bg-[#16A34A]/10 px-3 py-2 text-xs text-[#16A34A]">
                <CheckCircle2 className="h-4 w-4" />
                Reset link verified. Enter and confirm your new password.
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "#1E3A8A" }}>
                New Password
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#1E3A8A" }} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-sm outline-none transition-all"
                  style={{
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    color: "#0F172A",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: "#64748B" }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordTooShort && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-[#F59E0B]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Password must be at least 6 characters.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "#1E3A8A" }}>
                Confirm New Password
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#1E3A8A" }} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm outline-none transition-all"
                  style={{
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    color: "#0F172A",
                  }}
                />
              </div>
              {passwordsDoNotMatch && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-red-200">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Passwords do not match.
                </p>
              )}
              {passwordsMatch && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-[#16A34A]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Passwords match.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-60 mt-2"
              style={{
                background: "#1E3A8A",
                color: "#FFFFFF",
                boxShadow: "0 4px 20px rgba(30, 58, 138, 0.25)"
              }}
            >
              {isLoading ? "Updating..." : "Update Password"}
            </button>
          </form>

          <div className="px-6 pb-6 text-center">
            <button
                onClick={() => router.push("/")}
                className="text-xs transition-colors hover:text-[#1E3A8A]"
                style={{ color: "#64748B" }}
            >
                Back to Login
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
