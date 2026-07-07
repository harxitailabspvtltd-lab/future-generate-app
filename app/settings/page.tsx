"use client"

import { useState, useEffect, useRef } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { User, Phone, MapPin, Camera, Upload, Loader2, Save, ShieldCheck } from "lucide-react"
import { useAuthStore } from "@/lib/store"
import { toast } from "sonner"
import { uploadToCloudinary } from "@/lib/cloudinary"
import { supabase } from "@/lib/supabase"

export default function SettingsPage() {
  const { user, refreshUser } = useAuthStore()
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasDrawed, setHasDrawed] = useState(false)
  const [savedSignature, setSavedSignature] = useState<string | null>(null)

  useEffect(() => {
    if (user?.signature) {
      setSavedSignature(user.signature)
    }
  }, [user])

  const startDrawing = (e: any) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY

    ctx.beginPath()
    ctx.moveTo(clientX - rect.left, clientY - rect.top)
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#0f172a' // Dark ink for a clean digital look!
    setIsDrawing(true)
  }

  const draw = (e: any) => {
    if (!isDrawing) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY

    ctx.lineTo(clientX - rect.left, clientY - rect.top)
    ctx.stroke()
    setHasDrawed(true)
  }

  const stopDrawing = () => {
    setIsDrawing(false)
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasDrawed(false)
  }

  const handleSaveSignature = async () => {
    const canvas = canvasRef.current
    if (!canvas || !user?.id) return
    if (!hasDrawed) {
      toast.warning("Please draw your signature first!")
      return
    }

    try {
      const dataUrl = canvas.toDataURL('image/png')
      setSavedSignature(dataUrl)
      
      const { error } = await supabase
        .from('profiles')
        .update({ signature: dataUrl })
        .eq('id', user.id)

      if (error) throw error
      toast.success("Signature updated successfully! 🖋️")
      await refreshUser()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to save signature.")
    }
  }

  const handleRemoveSignature = async () => {
    if (!user?.id) return
    try {
      setSavedSignature(null)
      const { error } = await supabase
        .from('profiles')
        .update({ signature: null })
        .eq('id', user.id)

      if (error) throw error
      toast.success("Signature removed! 🗑️")
      await refreshUser()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to remove signature.")
    }
  }
  
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    address: "",
    avatar_url: ""
  })

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || "",
        phone: user.phone || "",
        address: user.address || "",
        avatar_url: user.avatar_url || ""
      })
    }
  }, [user])

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user?.id) return
    
    setIsUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      
      // Update local state for preview
      setFormData(prev => ({ ...prev, avatar_url: secureUrl }))
      
      // Instantly save to database
      const { error } = await supabase
        .from('profiles')
        .update({ avatar_url: secureUrl })
        .eq('id', user.id)
        
      if (error) throw error
      
      toast.success("Profile photo updated successfully! 🎉")
      await refreshUser()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to upload photo.")
    } finally {
      setIsUploading(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.id) return

    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: formData.name,
          phone: formData.phone,
          address: formData.address,
        })
        .eq('id', user.id)

      if (error) throw error

      toast.success("Profile details updated successfully! ✨")
      await refreshUser()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to update profile.")
    } finally {
      setIsSaving(false)
    }
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    )
  }

  return (
    <DashboardLayout role={user.role as any}>
      <div className="max-w-3xl mx-auto space-y-6">
        
        {/* Header Section */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
              My Profile <ShieldCheck className="text-emerald-500" size={28} />
            </h1>
            <p className="text-muted-foreground text-sm font-medium mt-1">
              Manage your personal information and profile picture.
            </p>
          </div>
          <div className="px-4 py-2 bg-primary/10 border border-primary/20 rounded-xl">
            <p className="text-xs font-black uppercase tracking-widest text-primary">Role</p>
            <p className="text-sm font-bold text-foreground capitalize">{user.role}</p>
          </div>
        </div>

        <Card className="border-border/50 shadow-2xl bg-card/50 backdrop-blur-sm overflow-hidden">
          <div className="h-32 bg-gradient-to-r from-primary/20 via-primary/5 to-transparent w-full relative">
            <div className="absolute inset-0 bg-grid-white/[0.02]" />
          </div>
          <CardContent className="px-6 sm:px-10 pb-10 relative pt-0">
            
            {/* Photo Upload Avatar (Overlapping header) */}
            <div className="flex justify-start -mt-16 mb-8 relative z-10 pl-2">
              <div className="relative group w-32 h-32 rounded-3xl bg-background flex items-center justify-center text-primary border-4 border-background shadow-xl overflow-hidden transition-transform hover:scale-105 duration-300">
                {formData.avatar_url ? (
                  <img src={formData.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-primary/10 flex items-center justify-center">
                    <span className="text-4xl font-black opacity-50">{formData.name?.[0] || "U"}</span>
                  </div>
                )}
                <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-xs text-white font-bold cursor-pointer transition-opacity duration-200">
                  <Upload size={24} className="mb-2" />
                  Change Photo
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handlePhotoUpload} 
                    disabled={isUploading} 
                    className="hidden" 
                  />
                </label>
                {isUploading && (
                  <div className="absolute inset-0 bg-background/80 backdrop-blur-xs flex items-center justify-center">
                    <Loader2 className="animate-spin text-primary" size={32} />
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-6 max-w-2xl">
              
              <div className="grid grid-cols-1 gap-6">
                {/* Email (Read-only) */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider pl-1">Login Email</label>
                  <div className="w-full px-4 py-3 rounded-xl border border-border/50 bg-muted/30 text-muted-foreground font-medium flex items-center cursor-not-allowed">
                    {user.email}
                  </div>
                  <p className="text-[10px] text-muted-foreground/60 pl-1">Email address cannot be changed.</p>
                </div>

                {/* Name */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider pl-1">Full Name</label>
                  <div className="relative group/input">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                    <input 
                      required 
                      value={formData.name} 
                      onChange={e => setFormData({ ...formData, name: e.target.value })} 
                      className="w-full h-12 bg-background border border-border/50 rounded-xl pl-12 pr-4 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-medium" 
                    />
                  </div>
                </div>

                {/* Phone */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider pl-1">Phone Number</label>
                  <div className="relative group/input">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                    <input 
                      required 
                      value={formData.phone} 
                      onChange={e => setFormData({ ...formData, phone: e.target.value })} 
                      className="w-full h-12 bg-background border border-border/50 rounded-xl pl-12 pr-4 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-medium" 
                    />
                  </div>
                </div>

                {/* Address */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider pl-1">Residential Address</label>
                  <div className="relative group/input">
                    <MapPin className="absolute left-4 top-4 h-5 w-5 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                    <textarea 
                      required 
                      value={formData.address} 
                      onChange={e => setFormData({ ...formData, address: e.target.value })} 
                      className="w-full min-h-[100px] bg-background border border-border/50 rounded-xl pl-12 pr-4 py-4 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-medium resize-y" 
                    />
                  </div>
                </div>

                {/* Signature Pad */}
                <div className="space-y-4 pt-4 border-t border-border/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider pl-1">Official Digital Signature</label>
                      <p className="text-[10px] text-muted-foreground/60 pl-1">This signature will be displayed on student marksheets and reports.</p>
                    </div>
                    {savedSignature && (
                      <button 
                        type="button"
                        onClick={handleRemoveSignature}
                        className="text-xs font-bold text-destructive hover:underline"
                      >
                        Remove Signature
                      </button>
                    )}
                  </div>

                  {savedSignature ? (
                    <div className="p-4 rounded-xl border border-border/50 bg-white flex flex-col items-center justify-center relative overflow-hidden shadow-inner h-32">
                      <img src={savedSignature} alt="Signature Preview" className="max-h-24 object-contain" />
                      <div className="absolute top-2 right-2 bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 px-2 py-0.5 rounded text-[8px] font-black uppercase">Active</div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="relative rounded-xl border-2 border-dashed border-border bg-slate-50 overflow-hidden">
                        <canvas 
                          ref={canvasRef}
                          width={600}
                          height={160}
                          onMouseDown={startDrawing}
                          onMouseMove={draw}
                          onMouseUp={stopDrawing}
                          onMouseLeave={stopDrawing}
                          onTouchStart={startDrawing}
                          onTouchMove={draw}
                          onTouchEnd={stopDrawing}
                          className="w-full h-40 cursor-crosshair bg-slate-50"
                        />
                        {!hasDrawed && (
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-muted-foreground/40 text-xs font-medium">
                            Use your mouse or finger to draw your signature here
                          </div>
                        )}
                      </div>
                      <div className="flex gap-3 justify-end">
                        <button 
                          type="button" 
                          onClick={clearCanvas}
                          className="px-4 py-2 rounded-lg border border-border text-xs font-bold hover:bg-muted active:scale-95 duration-200"
                        >
                          Clear
                        </button>
                        <button 
                          type="button" 
                          onClick={handleSaveSignature}
                          className="px-4 py-2 rounded-lg bg-[#0f172a] text-white text-xs font-bold hover:opacity-90 active:scale-95 duration-200 shadow-md shadow-slate-900/10"
                        >
                          Save Signature
                        </button>
                      </div>
                    </div>
                  )}
                </div>

              </div>

              <div className="pt-4 border-t border-border/50 flex justify-end">
                <button 
                  type="submit"
                  disabled={isSaving} 
                  className="px-8 py-3.5 rounded-xl bg-primary text-primary-foreground font-black hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/40 active:scale-95 duration-200"
                >
                  {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                  SAVE CHANGES
                </button>
              </div>

            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
