"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, Search, Star, Phone, Mail, BookOpen, Edit, Eye, Plus, Filter, Loader2, X, AlertTriangle, RefreshCw, ShieldCheck, Trash2, CheckCircle2, Camera, Upload } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { useTeacherStore, useAuthStore, useAssignmentStore } from "@/lib/store"
import { toast } from "sonner"
import { uploadToCloudinary } from "@/lib/cloudinary"

export default function TeachersPage() {
  const { teachers, assistants: allAssistants, isLoading, fetchTeachers, addTeacher, updateTeacher, updateTeacherStatus, deleteTeacher, subscribe: subscribeTeachers } = useTeacherStore()
  const { user, refreshUser } = useAuthStore()
  const { assistants: assignedAssistants, librarians, labManagers, wardens, classes, fetchAssignments, fetchClasses, assignRole, revokeRole, subscribe: subscribeAssigns } = useAssignmentStore()
  
  const [activeTab, setActiveTab] = useState<'main' | 'assistant'>('main')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [search, setSearch] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [selectedTeacher, setSelectedTeacher] = useState<any | null>(null)
  const [formData, setFormData] = useState({ name: "", subject: "", phone: "", email: "", password: "", address: "", avatar_url: "" })
  const [editData, setEditData] = useState({ name: "", subject: "", phone: "", email: "", address: "", avatar_url: "" })
  const [showEditModal, setShowEditModal] = useState(false)
  const [assignData, setAssignData] = useState({ userId: "", classId: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isFormUploading, setIsFormUploading] = useState(false)
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    if (user?.schoolId) {
      fetchTeachers(user.schoolId)
      fetchAssignments(user.schoolId)
      fetchClasses(user.schoolId)
      const unsubT = subscribeTeachers(user.schoolId)
      const unsubA = subscribeAssigns(user.schoolId)
      return () => { unsubT(); unsubA(); }
    }
  }, [user?.schoolId])

  const filtered = teachers.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.subject.toLowerCase().includes(search.toLowerCase())
  )

  const filteredAssistants = (allAssistants || []).map((a: any) => {
    const assignment = (assignedAssistants || []).find((aa: any) => aa.id === a.id)
    return { ...a, ...assignment }
  }).filter((a: any) =>
    a.name?.toLowerCase().includes(search.toLowerCase()) ||
    a.email?.toLowerCase().includes(search.toLowerCase())
  )

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    if (!formData.avatar_url) {
      toast.error(`Please upload ${activeTab === 'main' ? 'teacher' : 'assistant'} photo.`)
      return
    }
    setIsSubmitting(true)
    
    // Determine role based on active tab
    const role = activeTab === 'main' ? 'teacher' : 'assistant'
    
    try {
      const r = await fetch('/api/school/admin/create-user', { 
        method: 'POST', 
        body: JSON.stringify({ 
          ...formData, 
          role, 
          school_id: user.schoolId, 
          full_name: formData.name, 
          specialization: formData.subject 
        }) 
      }); 
      
      if (r.ok) {
        toast.success(`${role === 'teacher' ? 'Teacher' : 'Assistant'} added successfully`)
        setShowAddModal(false)
        setFormData({ name: "", subject: "", phone: "", email: "", password: "", address: "", avatar_url: "" })
        fetchTeachers(user.schoolId)
        fetchAssignments(user.schoolId)
      } else {
        const data = await r.json()
        toast.error(data.error || `Failed to add ${role}`)
      }
    } catch (e) {
      console.error("Add error:", e)
      toast.error("An error occurred")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAssignAssistant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    setIsSubmitting(true)
    const success = await assignRole(user.schoolId, assignData.userId, 'assistant', assignData.classId)
    if (success) {
      toast.success("Assistant assigned to class")
      setShowAssignModal(false)
      setAssignData({ userId: "", classId: "" })
    } else {
      toast.error("Failed to assign assistant")
    }
    setIsSubmitting(false)
  }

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
    if (!file || !selectedTeacher || !user?.schoolId) return
    
    setIsUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      
      const success = await updateTeacher(user.schoolId, selectedTeacher.id, { avatar_url: secureUrl })
      if (success) {
        setSelectedTeacher((prev: any) => ({ ...prev, avatar_url: secureUrl }))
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

  const handleEditPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      setEditData(prev => ({ ...prev, avatar_url: secureUrl }))
      toast.success("Photo uploaded successfully")
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to upload photo.")
    } finally {
      setIsUploading(false)
    }
  }

  const openEditTeacher = (teacher: any) => {
    const normalized = { ...teacher, name: teacher.name || teacher.full_name, subject: teacher.subject || teacher.specialization || "General" }
    setSelectedTeacher(normalized)
    setEditData({
      name: normalized.name || "",
      subject: normalized.subject || "",
      phone: normalized.phone || "",
      email: normalized.email || "",
      address: normalized.address || "",
      avatar_url: normalized.avatar_url || ""
    })
    setShowEditModal(true)
  }

  const handleEditTeacher = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !selectedTeacher?.id) return
    setIsSubmitting(true)
    const payload = {
      full_name: editData.name,
      specialization: editData.subject,
      phone: editData.phone,
      email: editData.email,
      address: editData.address,
      avatar_url: editData.avatar_url
    }
    const response = await fetch('/api/school/admin/update-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedTeacher.id, type: activeTab === 'assistant' ? 'assistant' : 'teacher', schoolId: user.schoolId, data: payload })
    })
    if (response.ok) {
      fetchTeachers(user.schoolId)
      toast.success("Staff data updated successfully")
      setSelectedTeacher((prev: any) => prev ? { ...prev, ...editData } : prev)
      setShowEditModal(false)
    } else {
      const data = await response.json().catch(() => ({}))
      toast.error(data.error || "Failed to update staff data")
    }
    setIsSubmitting(false)
  }

  const handleDeleteTeacher = async (id: string, name: string) => {
    if (!user?.schoolId) return
    if (window.confirm(`Are you sure you want to permanently delete ${name}? Their profile and login account will be removed.`)) {
      setIsSubmitting(true)
      const success = await deleteTeacher(user.schoolId, id)
      if (success) {
        toast.success("Staff account permanently deleted")
        if (selectedTeacher?.id === id) setSelectedTeacher(null)
      } else {
        toast.error("Failed to delete teacher")
      }
      setIsSubmitting(false)
    }
  }

  const handleToggleTeacherStatus = async (teacher: any, isActive: boolean) => {
    if (!user?.schoolId) return
    setStatusUpdatingId(teacher.id)
    const success = await updateTeacherStatus(user.schoolId, teacher.id, isActive)
    if (success) {
      const nextStatus = isActive ? "active" : "inactive"
      toast.success(`${teacher.name || teacher.full_name} marked ${nextStatus}`)
      if (selectedTeacher?.id === teacher.id) {
        setSelectedTeacher((prev: any) => prev ? { ...prev, status: nextStatus, is_active: isActive } : prev)
      }
    } else {
      toast.error("Failed to update account status")
    }
    setStatusUpdatingId(null)
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Staff Management</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Manage teachers and assistant staff</p>
          </div>
          <div className="flex gap-2">
            {activeTab === 'assistant' && (
              <button
                onClick={() => setShowAssignModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase shadow-lg shadow-indigo-200"
              >
                <ShieldCheck size={16} /> Assign to Class
              </button>
            )}
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-black uppercase shadow-lg shadow-primary/20"
            >
              <Plus size={16} /> {activeTab === 'main' ? 'Add Teacher' : 'Add Assistant'}
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-100 p-1 rounded-2xl w-fit">
          <button
            onClick={() => setActiveTab('main')}
            className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'main' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Main Teachers
          </button>
          <button
            onClick={() => setActiveTab('assistant')}
            className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'assistant' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Assistant Teachers
          </button>
        </div>

        {!user?.schoolId ? (
          <div className="bg-red-50 border border-red-200 p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="bg-red-100 p-3 rounded-xl text-red-600 animate-pulse">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="font-black text-red-900 text-lg leading-none">No School Link found</h3>
                <p className="text-sm text-red-700 mt-2 font-medium">
                  Aapka account kisi bhi school se juda nahi hai. SQL run karne ke baad "Sync Profile" dabayein.
                </p>
              </div>
            </div>
            <button
              onClick={async () => {
                setIsRefreshing(true)
                await refreshUser()
                setIsRefreshing(false)
                toast.success("Profile re-synced")
              }}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-200 disabled:opacity-50"
            >
              <RefreshCw size={18} className={isRefreshing ? "animate-spin" : ""} /> Sync Profile
            </button>
          </div>
        ) : user?.schoolName === undefined ? (
          <div className="bg-blue-50 border border-blue-200 p-5 rounded-2xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="bg-blue-100 p-3 rounded-xl text-blue-600">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h3 className="font-black text-blue-900 leading-none">Registration Pending</h3>
                <p className="text-sm text-blue-700 mt-1">Wait for admin to verify your school.</p>
              </div>
            </div>
            <button
              onClick={async () => {
                setIsRefreshing(true)
                await refreshUser()
                setIsRefreshing(false)
              }}
              className="p-3 text-blue-600 hover:bg-blue-100 rounded-xl transition-colors"
            >
              <RefreshCw size={20} className={isRefreshing ? "animate-spin" : ""} />
            </button>
          </div>
        ) : null}

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold text-foreground">{activeTab === 'main' ? teachers.length : allAssistants.length}</p>
              <p className="text-xs text-muted-foreground">Total {activeTab === 'main' ? 'Teachers' : 'Assistants'}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold text-emerald-600">
                {activeTab === 'main' 
                  ? teachers.filter(t => t.status === "active").length 
                  : allAssistants.filter((a: any) => a.status === "active").length}
              </p>
              <p className="text-xs text-muted-foreground">Active</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold text-blue-700">
                {activeTab === 'main' 
                  ? teachers.filter(t => t.status === "inactive").length 
                  : allAssistants.filter((a: any) => a.status === "inactive").length}
              </p>
              <p className="text-xs text-muted-foreground">Inactive</p>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${activeTab === 'main' ? 'teachers' : 'assistants'} by name...`}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-input bg-card text-foreground text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {/* Teacher/Assistant Cards */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-primary" />
          </div>
        ) : (activeTab === 'main' ? filtered : filteredAssistants).length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card rounded-xl border border-dashed border-border">
            No {activeTab === 'main' ? 'teachers' : 'assistants'} found
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {(activeTab === 'main' ? filtered : filteredAssistants).map((teacher) => (
              <Card key={teacher.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 overflow-hidden flex items-center justify-center text-primary font-bold text-lg border border-border/50 shadow-sm">
                        {teacher.avatar_url ? (
                          <img src={teacher.avatar_url} alt={teacher.name || teacher.full_name} className="w-full h-full object-cover" />
                        ) : (
                          (teacher.name || teacher.full_name || "U").split(" ").map(n => n[0]).join("")
                        )}
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground">{teacher.name || teacher.full_name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {activeTab === 'assistant' 
                            ? (classes.find(c => c.id === teacher.target_id)?.name || 'Unassigned')
                            : (teacher.subject || teacher.specialization)}
                        </p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${teacher.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-blue-700 text-white"
                      }`}>
                      {teacher.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-sm mb-4">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone size={14} />
                      <span className="text-foreground text-xs">{teacher.phone}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail size={14} />
                      <span className="text-foreground text-xs truncate">{teacher.email}</span>
                    </div>
                  </div>

                  <div className={`flex items-center justify-between rounded-lg border px-3 py-2 ${teacher.status === "active" ? "border-border bg-muted/30" : "border-blue-200 bg-blue-50"}`}>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Account Access</p>
                      <p className={`text-xs font-bold ${teacher.status === "active" ? "text-emerald-700" : "text-blue-800"}`}>
                        {teacher.status === "active" ? "Active" : "Inactive"}
                      </p>
                    </div>
                    <Switch
                      checked={teacher.status === "active"}
                      disabled={statusUpdatingId === teacher.id}
                      onCheckedChange={(checked) => handleToggleTeacherStatus(teacher, checked)}
                      className="data-[state=unchecked]:bg-blue-700"
                      aria-label={`Mark ${teacher.name || teacher.full_name} ${teacher.status === "active" ? "inactive" : "active"}`}
                    />
                  </div>

                  <div className="flex items-center gap-2 mt-4">
                    <button
                      onClick={() => setSelectedTeacher({ ...teacher, name: teacher.name || teacher.full_name, subject: teacher.subject || teacher.specialization })}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-secondary text-foreground text-sm hover:bg-secondary/80 transition-colors"
                    >
                      <Eye size={14} /> View
                    </button>
                    <button
                      onClick={() => openEditTeacher(teacher)}
                      className="p-2 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-600 hover:text-white transition-all"
                      title="Edit Data"
                    >
                      <Edit size={14} />
                    </button>
                    {activeTab === 'assistant' && (
                      <button 
                        onClick={() => revokeRole(user?.schoolId, teacher.assignment_id)}
                        className="p-2 rounded-lg bg-orange-100 text-orange-600 hover:bg-orange-600 hover:text-white transition-all"
                        title="Unassign Class"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    <button 
                      onClick={() => handleDeleteTeacher(teacher.id, teacher.name || teacher.full_name)}
                      className="p-2 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive hover:text-white transition-all"
                      title="Delete Account"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Add Teacher Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md max-h-[90vh] shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 shrink-0">
                <CardTitle className="text-xl">{activeTab === 'main' ? 'Add New Teacher' : 'Add New Assistant Teacher'}</CardTitle>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 rounded-lg hover:bg-secondary transition-colors"
                  title="Close"
                >
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent className="overflow-y-auto pr-2">
                <form onSubmit={handleAddTeacher} className="space-y-4">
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
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Full Name</label>
                      <input
                        required
                        value={formData.name}
                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                        className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                        placeholder="Rahul Sharma"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Subject / Specialization</label>
                      <input
                        required
                        value={formData.subject}
                        onChange={e => setFormData({ ...formData, subject: e.target.value })}
                        className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                        placeholder="Mathematics"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Email (Login ID)</label>
                      <input
                        required
                        type="email"
                        value={formData.email}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                        className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                        placeholder="rahul@school.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Login Password</label>
                      <input
                        required
                        type="password"
                        value={formData.password}
                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                        className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                        placeholder="••••••••"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-muted-foreground">Phone Number</label>
                    <input
                      required
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                      placeholder="10 digit number"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-bold text-muted-foreground">Address</label>
                    <textarea
                      required
                      value={formData.address}
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                      className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 min-h-[80px]"
                      placeholder="Full residential address"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90 transition-opacity disabled:opacity-50 mt-4 flex items-center justify-center gap-2"
                  >
                    {isSubmitting && <Loader2 className="animate-spin" size={18} />}
                    Register {activeTab === 'main' ? 'Teacher' : 'Assistant'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="w-full py-3 rounded-xl bg-secondary text-foreground font-bold hover:bg-secondary/80 transition-colors"
                  >
                    Cancel
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Assign Assistant Modal */}
        {showAssignModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                <CardTitle className="text-xl">Assign Assistant to Class</CardTitle>
                <button
                  onClick={() => setShowAssignModal(false)}
                  className="p-2 rounded-lg hover:bg-secondary transition-colors"
                >
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAssignAssistant} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-muted-foreground">Select Assistant</label>
                    <select
                      required
                      value={assignData.userId}
                      onChange={e => setAssignData({ ...assignData, userId: e.target.value })}
                      className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="">Select Assistant</option>
                      {allAssistants.map((a: any) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-muted-foreground">Select Class</label>
                    <select
                      required
                      value={assignData.classId}
                      onChange={e => setAssignData({ ...assignData, classId: e.target.value })}
                      className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="">Select Class</option>
                      {classes.map((c: any) => (
                        <option key={c.id} value={c.id}>{c.name}-{c.section}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold hover:opacity-90 transition-opacity disabled:opacity-50 mt-4 flex items-center justify-center gap-2"
                  >
                    {isSubmitting && <Loader2 className="animate-spin" size={18} />}
                    Assign Class
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
        {/* Edit Teacher Modal */}
        {showEditModal && selectedTeacher && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                <CardTitle className="text-xl">Edit Staff Data</CardTitle>
                <button onClick={() => setShowEditModal(false)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleEditTeacher} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Full Name</label>
                      <input required value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Subject / Specialization</label>
                      <input required value={editData.subject} onChange={e => setEditData({ ...editData, subject: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Email</label>
                      <input required type="email" value={editData.email} onChange={e => setEditData({ ...editData, email: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Phone</label>
                      <input required value={editData.phone} onChange={e => setEditData({ ...editData, phone: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <label className="text-sm font-bold text-muted-foreground">Photo</label>
                      <div className="flex items-center gap-4 rounded-xl border bg-background p-3">
                        <div className="w-16 h-16 rounded-2xl bg-primary/10 overflow-hidden flex items-center justify-center text-primary font-black">
                          {editData.avatar_url ? (
                            <img src={editData.avatar_url} alt="Upload preview" className="w-full h-full object-cover" />
                          ) : (
                            <Camera size={24} />
                          )}
                        </div>
                        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary text-foreground text-sm font-bold hover:bg-secondary/80 transition-colors cursor-pointer">
                          <Upload size={16} />
                          Upload Photo
                          <input type="file" accept="image/*" onChange={handleEditPhotoUpload} disabled={isUploading} className="hidden" />
                        </label>
                        {isUploading && <Loader2 className="animate-spin text-primary" size={20} />}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-muted-foreground">Address</label>
                    <textarea required value={editData.address} onChange={e => setEditData({ ...editData, address: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 min-h-[90px]" />
                  </div>
                  <button type="submit" disabled={isSubmitting} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2">
                    {isSubmitting && <Loader2 className="animate-spin" size={18} />}
                    Save Staff Data
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
        {/* Split View Teacher Profile */}
        {selectedTeacher && (
          <div className="fixed inset-0 z-[60] flex items-center justify-end bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-2xl h-full bg-card shadow-2xl animate-in slide-in-from-right duration-300 border-l overflow-y-auto">
              <div className="sticky top-0 bg-card/80 backdrop-blur h-16 border-b flex items-center justify-between px-6 z-10">
                <h3 className="font-black text-xl">Teacher Profile</h3>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => openEditTeacher(selectedTeacher)}
                    className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                    title="Edit Data"
                  >
                    <Edit size={20} />
                  </button>
                  <button 
                    onClick={() => handleDeleteTeacher(selectedTeacher.id, selectedTeacher.name)}
                    className="p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                    title="Delete Account"
                  >
                    <Trash2 size={20} />
                  </button>
                  <button onClick={() => setSelectedTeacher(null)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="p-8">
                <div className="flex items-center gap-6 mb-8">
                  <div className="relative w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center text-primary text-4xl font-black uppercase overflow-hidden border border-border/50 shadow-sm group">
                    {selectedTeacher.avatar_url ? (
                      <img src={selectedTeacher.avatar_url} alt={selectedTeacher.name} className="w-full h-full object-cover" />
                    ) : (
                      selectedTeacher.name[0]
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
                    <h2 className="text-3xl font-black">{selectedTeacher.name}</h2>
                    <p className="text-muted-foreground font-bold">{selectedTeacher.subject}</p>
                    <span className={`mt-2 inline-block px-3 py-1 text-[10px] font-black uppercase rounded-full ${selectedTeacher.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-blue-700 text-white"}`}>
                      {selectedTeacher.status || "inactive"}
                    </span>
                  </div>
                </div>

                <div className={`mb-8 flex items-center justify-between rounded-2xl border px-4 py-3 ${selectedTeacher.status === "active" ? "border-border bg-muted/30" : "border-blue-200 bg-blue-50"}`}>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Account Access</p>
                    <p className={`text-sm font-bold ${selectedTeacher.status === "active" ? "text-emerald-700" : "text-blue-800"}`}>
                      {selectedTeacher.status === "active" ? "Teacher can login" : "Teacher login is blocked"}
                    </p>
                  </div>
                  <Switch
                    checked={selectedTeacher.status === "active"}
                    disabled={statusUpdatingId === selectedTeacher.id}
                    onCheckedChange={(checked) => handleToggleTeacherStatus(selectedTeacher, checked)}
                    className="data-[state=unchecked]:bg-blue-700"
                    aria-label={`Mark ${selectedTeacher.name} ${selectedTeacher.status === "active" ? "inactive" : "active"}`}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2 mb-4">Professional Details</h4>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">Subject Specialization</p>
                          <p className="font-bold flex items-center gap-2"><BookOpen size={14} className="text-primary" /> {selectedTeacher.subject}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">Email Address</p>
                          <p className="font-bold flex items-center gap-2 text-xs truncate"><Mail size={14} className="text-primary" /> {selectedTeacher.email}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">Joining Date</p>
                          <p className="font-bold flex items-center gap-2 text-xs">
                            <CheckCircle2 size={14} className="text-primary" /> 
                            {selectedTeacher.createdAt ? new Date(selectedTeacher.createdAt).toLocaleDateString() : "N/A"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2 mb-4">Contact Information</h4>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">Phone Number</p>
                          <p className="font-bold flex items-center gap-2"><Phone size={14} className="text-primary" /> {selectedTeacher.phone || "N/A"}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold">Residential Address</p>
                          <p className="text-xs font-medium leading-relaxed">{selectedTeacher.address || "No address provided"}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>


              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
