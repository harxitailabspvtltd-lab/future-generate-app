"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

type Step = "email" | "otp" | "password" | "done"

async function postJson(url: string, body: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || "Request failed")
  return data
}

export default function ResetPasswordPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>("email")
  const [email, setEmail] = useState("")
  const [otp, setOtp] = useState("")
  const [resetToken, setResetToken] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const passwordTooShort = password.length > 0 && password.length < 6
  const passwordsDoNotMatch = confirmPassword.length > 0 && password !== confirmPassword
  const passwordsMatch = confirmPassword.length >= 6 && password === confirmPassword

  useEffect(() => {
    const initialEmail = new URLSearchParams(window.location.search).get("email")
    if (initialEmail) setEmail(initialEmail)
  }, [])

  const sendOtp = async (event?: React.FormEvent) => {
    event?.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail) {
      toast.error("Please enter your registered email.")
      return
    }

    setIsLoading(true)
    try {
      await postJson("/api/auth/password-reset/request", { email: cleanEmail })
      setEmail(cleanEmail)
      setStep("otp")
      toast.success("OTP sent. Please check your email.")
    } catch (error: any) {
      toast.error(error.message || "Failed to send OTP")
    } finally {
      setIsLoading(false)
    }
  }

  const verifyOtp = async (event: React.FormEvent) => {
    event.preventDefault()
    const cleanOtp = otp.replace(/\D/g, "").slice(0, 6)
    if (cleanOtp.length !== 6) {
      toast.error("Enter the 6 digit OTP.")
      return
    }

    setIsLoading(true)
    try {
      const data = await postJson("/api/auth/password-reset/verify", { email, otp: cleanOtp })
      setResetToken(data.resetToken)
      setStep("password")
      toast.success("OTP verified. Set your new password.")
    } catch (error: any) {
      toast.error(error.message || "Invalid OTP")
    } finally {
      setIsLoading(false)
    }
  }

  const updatePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.")
      return
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.")
      return
    }

    setIsLoading(true)
    try {
      await postJson("/api/auth/password-reset/confirm", {
        email,
        resetToken,
        password,
        confirmPassword,
      })
      setStep("done")
      toast.success("Password updated successfully.")
      setTimeout(() => router.push("/"), 1800)
    } catch (error: any) {
      toast.error(error.message || "Failed to update password")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(135deg,#1E3A8A_0%,#2563EB_58%,#FFD600_100%)] p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="px-6 pt-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1E3A8A] text-white shadow-lg">
            {step === "done" ? <CheckCircle2 size={30} /> : <ShieldCheck size={30} />}
          </div>
          <h1 className="text-2xl font-black text-[#1E3A8A]">Reset Password</h1>
          <p className="mt-2 text-sm font-medium text-slate-500">
            {step === "email" && "Enter your registered email to receive an OTP."}
            {step === "otp" && "Enter the OTP sent to your email."}
            {step === "password" && "Create and confirm your new password."}
            {step === "done" && "Your password has been updated."}
          </p>
        </div>

        <div className="p-6">
          {step === "email" && (
            <form onSubmit={sendOtp} className="space-y-5">
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-[#1E3A8A]">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1E3A8A]" size={18} />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="registered@email.com"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-semibold outline-none focus:border-[#1E3A8A] focus:bg-white"
                    required
                  />
                </div>
              </div>
              <button disabled={isLoading} className="h-12 w-full rounded-xl bg-[#1E3A8A] text-sm font-black uppercase tracking-widest text-white disabled:opacity-60">
                {isLoading ? <Loader2 className="mx-auto animate-spin" size={18} /> : "Send OTP"}
              </button>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={verifyOtp} className="space-y-5">
              <div className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-[#1E3A8A]">
                OTP sent to {email}. It is valid for 10 minutes.
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-[#1E3A8A]">OTP</label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1E3A8A]" size={18} />
                  <input
                    inputMode="numeric"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-center text-lg font-black tracking-[0.45em] outline-none focus:border-[#1E3A8A] focus:bg-white"
                    required
                  />
                </div>
              </div>
              <button disabled={isLoading || otp.length !== 6} className="h-12 w-full rounded-xl bg-[#1E3A8A] text-sm font-black uppercase tracking-widest text-white disabled:opacity-60">
                {isLoading ? <Loader2 className="mx-auto animate-spin" size={18} /> : "Verify OTP"}
              </button>
              <button type="button" onClick={() => sendOtp()} disabled={isLoading} className="w-full text-xs font-bold uppercase tracking-widest text-slate-500">
                Resend OTP
              </button>
            </form>
          )}

          {step === "password" && (
            <form onSubmit={updatePassword} className="space-y-5">
              <div className="flex items-center gap-2 rounded-xl border border-green-100 bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">
                <CheckCircle2 size={16} /> OTP verified. Enter your new password.
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-[#1E3A8A]">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1E3A8A]" size={18} />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="New password"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm font-semibold outline-none focus:border-[#1E3A8A] focus:bg-white"
                    required
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {passwordTooShort && <p className="mt-1.5 flex items-center gap-1 text-xs text-amber-600"><AlertCircle size={14} /> Minimum 6 characters required.</p>}
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-widest text-[#1E3A8A]">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1E3A8A]" size={18} />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Confirm password"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm font-semibold outline-none focus:border-[#1E3A8A] focus:bg-white"
                    required
                  />
                </div>
                {passwordsDoNotMatch && <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600"><AlertCircle size={14} /> Passwords do not match.</p>}
                {passwordsMatch && <p className="mt-1.5 flex items-center gap-1 text-xs text-green-700"><CheckCircle2 size={14} /> Passwords match.</p>}
              </div>
              <button disabled={isLoading || !passwordsMatch || password.length < 6} className="h-12 w-full rounded-xl bg-[#1E3A8A] text-sm font-black uppercase tracking-widest text-white disabled:opacity-60">
                {isLoading ? <Loader2 className="mx-auto animate-spin" size={18} /> : "Update Password"}
              </button>
            </form>
          )}

          {step === "done" && (
            <div className="space-y-4 text-center">
              <p className="rounded-xl border border-green-100 bg-green-50 px-3 py-3 text-sm font-semibold text-green-700">
                Password reset complete. Redirecting to login...
              </p>
              <button onClick={() => router.push("/")} className="h-12 w-full rounded-xl bg-[#1E3A8A] text-sm font-black uppercase tracking-widest text-white">
                Go to Login
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
