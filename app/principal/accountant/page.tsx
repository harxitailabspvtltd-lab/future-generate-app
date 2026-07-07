"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FileText, IndianRupee, TrendingUp, TrendingDown, Users, Calculator, Plus, Loader2, X, Phone, Mail, Eye, Trash2, Camera, Upload } from "lucide-react"
import { useAccountantStore, useAuthStore } from "@/lib/store"
import { toast } from "sonner"
import { uploadToCloudinary } from "@/lib/cloudinary"

export default function AccountantPage() {
  const { accountants, isLoading, fetchAccountants, addAccountant, updateAccountant, deleteAccountant, subscribe } = useAccountantStore()
  const { user } = useAuthStore()
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedAccountant, setSelectedAccountant] = useState<any | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isFormUploading, setIsFormUploading] = useState(false)
  const [formData, setFormData] = useState({ name: "", phone: "", email: "", password: "", address: "", avatar_url: "" })

  const handleFormPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsFormUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      setFormData(prev => ({ ...prev, avatar_url: secureUrl }))
      toast.success("Photo uploaded successfully")
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to upload photo.")
    } finally {
      setIsFormUploading(false)
    }
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !selectedAccountant || !user?.schoolId) return
    
    setIsUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      
      const success = await updateAccountant(user.schoolId, selectedAccountant.id, { avatar_url: secureUrl })
      if (success) {
        setSelectedAccountant((prev: any) => ({ ...prev, avatar_url: secureUrl }))
        toast.success("Photo uploaded successfully")
      } else {
        toast.error("Failed to save photo")
      }
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to upload photo.")
    } finally {
      setIsUploading(false)
    }
  }

  const handleDeleteAccountant = async (id: string, name: string) => {
    if (!user?.schoolId) return
    if (window.confirm(`Are you sure you want to delete ${name}? This will deactivate their account and they won't be able to login.`)) {
      setIsSubmitting(true)
      const success = await deleteAccountant(user.schoolId, id)
      if (success) {
        toast.success("Accountant deleted and account deactivated")
        if (selectedAccountant?.id === id) setSelectedAccountant(null)
      } else {
        toast.error("Failed to delete accountant")
      }
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    if (user?.schoolId) {
      fetchAccountants(user.schoolId)
      return subscribe(user.schoolId)
    }
  }, [user?.schoolId, fetchAccountants, subscribe])

  const handleAddAccountant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    setIsSubmitting(true)
    const success = await addAccountant(user.schoolId, formData)
    if (success) {
      toast.success("Accountant hired successfully")
      setShowAddModal(false)
      setFormData({ name: "", phone: "", email: "", password: "", address: "", avatar_url: "" })
    } else {
      toast.error("Failed to hire accountant")
    }
    setIsSubmitting(false)
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Accountants</h1>
            <p className="text-sm text-muted-foreground">Manage school accountants and financial staff</p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus size={16} /> Hire Accountant
          </button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <Users className="mx-auto mb-2 text-primary" size={24} />
              <p className="text-xl font-bold text-foreground">{accountants.length}</p>
              <p className="text-xs text-muted-foreground">Total Staff</p>
            </CardContent>
          </Card>
        </div>

        {/* Accountants List */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calculator size={18} className="text-primary" />
              Staff Directory
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-primary" />
              </div>
            ) : accountants.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">No accountants found</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {accountants.map((acc) => (
                  <Card key={acc.id} className="bg-secondary/20 border-none shadow-none">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-4 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 overflow-hidden flex items-center justify-center text-primary font-bold border border-border/50 shadow-sm">
                          {acc.avatar_url ? (
                            <img src={acc.avatar_url} alt={acc.name} className="w-full h-full object-cover" />
                          ) : (
                            acc.name.split(" ").map((n: string) => n[0]).join("")
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-foreground">{acc.name}</p>
                        </div>
                        </div>
                        <div className="space-y-2 text-xs font-medium text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Phone size={14} /> {acc.phone}
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail size={14} /> {acc.email}
                        </div>
                        </div>                      <div className="mt-4 pt-4 border-t flex justify-end gap-2">
                        <button
                          onClick={() => handleDeleteAccountant(acc.id, acc.name)}
                          className="p-1.5 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive hover:text-white transition-all"
                          title="Delete Accountant"
                        >
                          <Trash2 size={14} />
                        </button>
                        <button
                          onClick={() => setSelectedAccountant(acc)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-[10px] font-black uppercase tracking-tighter hover:bg-primary hover:text-primary-foreground transition-all"
                        >
                          <Eye size={12} /> View Profile
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Accountant Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                <CardTitle className="text-xl font-black">Hire Staff Accountant</CardTitle>
                <button onClick={() => setShowAddModal(false)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddAccountant} className="space-y-4">
                  <div className="flex justify-center mb-6">
                    <div className="relative group w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center text-primary border border-border/50 shadow-sm overflow-hidden">
                      {formData.avatar_url ? (
                        <img src={formData.avatar_url} alt="Upload preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera size={32} className="opacity-50" />
                      )}
                      <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-[10px] text-white font-bold cursor-pointer transition-opacity duration-200">
                        <Upload size={18} className="mb-1" />
                        Upload
                        <input 
                          type="file" 
                          accept="image/*" 
                          onChange={handleFormPhotoUpload} 
                          disabled={isFormUploading} 
                          className="hidden" 
                        />
                      </label>
                      {isFormUploading && (
                        <div className="absolute inset-0 bg-background/80 backdrop-blur-xs flex items-center justify-center">
                          <Loader2 className="animate-spin text-primary" size={24} />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Full Name</label>
                      <input required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="Amit Verma" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Phone Number</label>
                      <input required value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="10 digit number" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Email (Login ID)</label>
                      <input required type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="amit@school.com" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-muted-foreground uppercase">Login Password</label>
                      <input required type="password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="••••••••" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-muted-foreground uppercase">Address</label>
                    <textarea required value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 min-h-[80px]" placeholder="Full residential address" />
                  </div>
                  <button disabled={isSubmitting} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-black hover:opacity-90 transition-opacity disabled:opacity-50 mt-4 flex items-center justify-center gap-2">
                    {isSubmitting && <Loader2 className="animate-spin" size={18} />}
                    Hire Accountant
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
        {/* Split View Accountant Profile */}
        {selectedAccountant && (
          <div className="fixed inset-0 z-[60] flex items-center justify-end bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-2xl h-full bg-card shadow-2xl animate-in slide-in-from-right duration-300 border-l overflow-y-auto">
              <div className="sticky top-0 bg-card/80 backdrop-blur h-16 border-b flex items-center justify-between px-6 z-10">
                <h3 className="font-black text-xl">Accountant Profile</h3>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => handleDeleteAccountant(selectedAccountant.id, selectedAccountant.name)}
                    className="p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                    title="Delete Account"
                  >
                    <Trash2 size={20} />
                  </button>
                  <button onClick={() => setSelectedAccountant(null)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="p-8">
                <div className="flex items-center gap-6 mb-8">
                  <div className="relative w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center text-primary text-4xl font-black uppercase overflow-hidden border border-border/50 shadow-sm group">
                    {selectedAccountant.avatar_url ? (
                      <img src={selectedAccountant.avatar_url} alt={selectedAccountant.name} className="w-full h-full object-cover" />
                    ) : (
                      selectedAccountant.name[0]
                    )}
                    
                    <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-[10px] text-white font-bold cursor-pointer transition-opacity duration-200">
                      <Camera size={18} className="mb-1" />
                      Upload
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
                        <Loader2 className="animate-spin text-primary" size={24} />
                      </div>
                    )}
                  </div>
                  <div>
                    <h2 className="text-3xl font-black">{selectedAccountant.name}</h2>
                    <p className="text-muted-foreground font-bold italic tracking-tight">Staff Accountant</p>
                    <span className="mt-2 inline-block px-3 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase rounded-full tracking-widest leading-none">
                      Active Staff
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2 mb-4 italic">Personnel Metadata</h4>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-black">Official Role</p>
                          <p className="font-bold flex items-center gap-2 tracking-tight text-primary">Chief Financial Officer / Accountant</p>
                        </div>
                        </div>                    </div>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2 mb-4 italic">Communications</h4>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-black">Phone Number</p>
                          <p className="font-bold flex items-center gap-2 tracking-tight"><Phone size={14} className="text-primary" /> {selectedAccountant.phone || "Not Registered"}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-black">Registered Address</p>
                          <p className="text-xs font-bold leading-relaxed text-muted-foreground">{selectedAccountant.address || "No residential data available"}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-12 p-8 rounded-[2rem] bg-gradient-to-br from-primary/5 to-secondary border border-primary/10 relative overflow-hidden group">
                  <div className="relative z-10 flex items-center justify-between">
                    <div>
                      <h4 className="font-black text-lg tracking-tighter uppercase italic">Access Controls</h4>
                      <p className="text-xs text-muted-foreground font-bold tracking-tight">Accountant has permissions to manage Fees and Reports</p>
                    </div>
                    <div className="bg-primary/20 p-4 rounded-2xl group-hover:scale-110 transition-transform duration-500">
                      <IndianRupee size={28} className="text-primary" />
                    </div>
                  </div>
                  <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/4 w-32 h-32 bg-primary/10 blur-3xl rounded-full" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
