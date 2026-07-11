"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Search, GraduationCap, Plus, Eye, Download, Loader2, X, AlertTriangle, RefreshCw, ShieldCheck, Trash2, CreditCard, ArrowUpCircle, LogOut, Camera, ArrowUpRight, Upload, Edit } from "lucide-react"
import { useStudentStore, useAuthStore, useClassStore, useFeeStore, useSessionStore, useSchoolDetailsStore } from "@/lib/store"
import { toast } from "sonner"
import { StudentAdmissionForm } from "@/components/dashboard/student-admission-form"
import { CameraCapture } from "@/components/ui/camera-capture"
import { uploadToCloudinary } from "@/lib/cloudinary"
import { supabase } from "@/lib/supabase"
import { useRouter } from "next/navigation"

export default function StudentsPage() {
  const router = useRouter()
  const { students, isLoading, fetchStudents, deleteStudent, updateStudent, promoteStudent, transferStudent, subscribe } = useStudentStore()
  const { user, refreshUser } = useAuthStore()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [search, setSearch] = useState("")
  const [classFilter, setClassFilter] = useState("all")
  const { classes, fetchClasses, subscribe: subscribeClasses } = useClassStore()
  const {
    transactions,
    installments,
    previousDues,
    studentFeeStructure,
    fetchFees,
    fetchAllInstallments,
    fetchStudentFeeDetails,
    subscribe: subscribeFees
  } = useFeeStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const { details: school, fetchDetails: fetchSchool } = useSchoolDetailsStore()
  const [principalSign, setPrincipalSign] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [showPromoteModal, setShowPromoteModal] = useState(false)
  const [showTransferModal, setShowTransferModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [promoteData, setPromoteData] = useState({ class_id: "", class_name: "" })
  const [editData, setEditData] = useState<any>({})

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !selectedStudentId || !user?.schoolId) return
    
    setIsUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      
      const success = await updateStudent(user.schoolId, selectedStudentId, { id_card_photo_url: secureUrl })
      if (success) {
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

  const selectedStudent = students.find(s => s.id === selectedStudentId)

  const handleSelectStudent = (student: any) => {
    setSelectedStudentId(student.id)
  }

  const openEditStudent = (student: any) => {
    setSelectedStudentId(student.id)
    setEditData({
      full_name: student.name || "",
      class_id: student.class_id || "",
      roll_number: student.roll || "",
      gender: student.gender || "",
      dob: student.dob || "",
      blood_group: student.blood_group || "",
      father_name: student.father_name || "",
      mother_name: student.mother_name || "",
      guardian_name: student.guardian_name || "",
      guardian_phone: student.guardian_phone || "",
      parent_phone: student.parent_phone || "",
      email: student.email || "",
      address: student.address || "",
      admission_number: student.admission_number || "",
      admission_date: student.admission_date || "",
      aadhar_card_number: student.aadhar_card_number || "",
      pen_number: student.pen_number || "",
      caste_category: student.caste_category || "",
      religion: student.religion || ""
    })
    setShowEditModal(true)
  }

  const handleEditStudent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !selectedStudentId) return
    setIsSubmitting(true)
    const selectedClass = classes.find(c => c.id === editData.class_id)
    const payload = {
      ...editData,
      class_name: selectedClass ? `${selectedClass.name}${selectedClass.section ? ` ${selectedClass.section}` : ""}` : selectedStudent?.class
    }
    const response = await fetch('/api/school/admin/update-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: selectedStudentId, type: 'student', schoolId: user.schoolId, data: payload })
    })
    if (response.ok) {
      fetchStudents(user.schoolId, classFilter === "all" ? undefined : classFilter)
      toast.success("Student data updated successfully")
      setShowEditModal(false)
    } else {
      const data = await response.json().catch(() => ({}))
      toast.error(data.error || "Failed to update student")
    }
    setIsSubmitting(false)
  }

  const handleCapturePhoto = async (base64: string) => {
    if (!user?.schoolId || !selectedStudentId) return
    setIsSubmitting(true)
    const success = await updateStudent(user.schoolId, selectedStudentId, { id_card_photo_url: base64 })
    if (success) {
      toast.success("Student photo updated successfully")
    } else {
      toast.error("Failed to update photo")
    }
    setIsSubmitting(false)
  }

  const handleDeleteStudent = async (id: string, name: string) => {
    if (!user?.schoolId) return
    if (window.confirm(`Are you sure you want to permanently delete ${name}? Student record, profile and login account will be removed.`)) {
      setIsSubmitting(true)
      const success = await deleteStudent(user.schoolId, id)
      if (success) {
        toast.success("Student permanently deleted")
        if (selectedStudentId === id) setSelectedStudentId(null)
      } else {
        toast.error("Failed to delete student")
      }
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    if (user?.schoolId) {
      const classId = classFilter === "all" ? undefined : classFilter
      fetchStudents(user.schoolId, classId)
      fetchClasses(user.schoolId)
      fetchFees(user.schoolId)
      fetchAllInstallments(user.schoolId)
      fetchActiveSession(user.schoolId)
      fetchSchool(user.schoolId)

      async function fetchPrincipalSignature() {
        if (!user?.schoolId) return
        const { data } = await supabase
          .from('profiles')
          .select('signature')
          .eq('school_id', user.schoolId)
          .eq('role', 'principal')
          .maybeSingle()
        
        if (data?.signature) {
          setPrincipalSign(data.signature)
        }
      }
      fetchPrincipalSignature()

      const unsubStudents = subscribe(user.schoolId, classId)
      const unsubClasses = subscribeClasses(user.schoolId)
      const unsubFees = subscribeFees(user.schoolId, selectedStudentId || undefined)

      return () => {
        unsubStudents()
        unsubClasses()
        unsubFees()
      }
    }
  }, [user?.schoolId, selectedStudentId, classFilter, fetchStudents, fetchClasses, subscribe, subscribeClasses, fetchFees, fetchAllInstallments, fetchSchool, subscribeFees])

  useEffect(() => {
    if (user?.schoolId && selectedStudentId) {
      fetchStudentFeeDetails(user.schoolId, selectedStudentId)
    }
  }, [user?.schoolId, selectedStudentId, fetchStudentFeeDetails])

  const isPreservedStudent = (student: any) => student.status === 'transferred'
  const activeStudents = students.filter((s: any) => !isPreservedStudent(s))
  const preservedStudents = students.filter(isPreservedStudent)

  const filtered = activeStudents.filter((s) => {
    const matchSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.id.toLowerCase().includes(search.toLowerCase())
    const matchClass = classFilter === "all" || s.class_id === classFilter
    return matchSearch && matchClass
  })

  const selectedStudentTransactions = selectedStudent
    ? transactions.filter((t: any) => t.student_id === selectedStudent.id)
    : []
  const selectedStudentTotalPaid = selectedStudentTransactions.reduce((acc: number, t: any) => acc + Number(t.amount || 0), 0)
  const selectedStudentPreviousDue = Number(previousDues.find((d: any) => d.student_id === selectedStudent?.id)?.amount || 0)
  const selectedStudentMonthlyFee = Number((studentFeeStructure?.annual_fee ?? studentFeeStructure?.monthly_fee) || 0)
  const selectedStudentBusFee = Number((studentFeeStructure?.annual_bus_fee ?? studentFeeStructure?.bus_fee) || 0)
  const selectedStudentSessionTotal =
    selectedStudentPreviousDue +
    selectedStudentMonthlyFee +
    selectedStudentBusFee
  const selectedStudentInstallmentPending = installments
    .filter((i: any) => i.student_id === selectedStudent?.id && i.status !== 'Paid')
    .reduce((acc: number, i: any) => acc + Math.max(0, Number(i.amount || 0) + Number(i.late_fine || 0) - Number(i.paid_amount || 0)), 0)
  const selectedStudentNetPending = Math.max(0, selectedStudentSessionTotal - selectedStudentTotalPaid)
  const selectedStudentPending = Math.max(selectedStudentNetPending, selectedStudentInstallmentPending)
  const selectedStudentAdvance = Math.max(0, selectedStudentTotalPaid - selectedStudentSessionTotal)

  const renderStudentIdCard = (student: any, isPrint = false) => (
    <div 
      className={`w-[3.5in] h-[2in] rounded-2xl overflow-hidden flex flex-col relative bg-white border border-slate-200 id-card-print-element ${!isPrint ? 'shadow-2xl' : ''}`}
      style={{ 
        backgroundImage: 'url(/images/id-card-bg.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact'
      } as any}
    >
      <div className="pt-2 pb-1 px-4 flex items-center justify-between relative z-10 w-full gap-1">
        <img src="/images/logo.png" alt="Logo" className="w-7 h-7 object-contain flex-shrink-0" />
        <h2 
          className="font-black text-[15px] leading-none uppercase tracking-tighter max-w-[272px] text-right flex-1 min-w-0 whitespace-nowrap" 
          style={{ color: '#cca43b', fontFamily: 'cursive', textShadow: '0.5px 0.5px 0px rgba(0,0,0,0.1)' }}
          title={user?.schoolName}
        >
          {user?.schoolName || "SCHOOL ERP"}
        </h2>
      </div>
      <div className="flex-1 flex p-4 pt-3.5 gap-4 relative z-10">
        <div className="w-20 h-24 bg-white/50 backdrop-blur-sm rounded-xl flex-shrink-0 border-2 border-primary/20 overflow-hidden shadow-inner">
          {student.id_card_photo_url ? (
            <img src={student.id_card_photo_url} alt={student.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-primary font-black text-2xl">{student.name?.[0] || "S"}</div>
          )}
        </div>
        <div className="flex-1 space-y-1 overflow-hidden">
          <h3 className="font-black text-[14px] text-blue-900 uppercase leading-none truncate drop-shadow-sm mb-1">{student.name}</h3>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
            <div className="col-span-2 space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Father's Name</p>
              <p className="text-[11px] font-black text-slate-900 uppercase truncate leading-none">{student.father_name || 'N/A'}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Class / Roll</p>
              <p className="text-[10px] font-extrabold text-slate-800 leading-none">{student.class} / {student.roll}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Adm No</p>
              <p className="text-[10px] font-extrabold text-slate-800 leading-none">{student.admission_number || 'N/A'}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">DOB</p>
              <p className="text-[10px] font-extrabold text-slate-800 leading-none">{student.dob || 'N/A'}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Blood Group</p>
              <p className="text-[10px] font-black text-destructive uppercase leading-none">{student.blood_group || 'N/A'}</p>
            </div>
            <div className="col-span-2 space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Address</p>
              <p className="text-[9px] font-black text-slate-800 leading-tight line-clamp-2 italic">{student.address || 'N/A'}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute right-1 bottom-3 text-right z-10 flex flex-col items-end">
        {principalSign ? (
          <img src={principalSign} alt="Signature" className="h-5 max-w-[72px] object-contain mb-0.5 ml-auto" />
        ) : (
          <div className="h-5" />
        )}
        <div className="w-14 border-b border-slate-400 mr-6" />
        <p className="text-[4px] font-black uppercase mt-0.5 text-slate-500 mr-6">Principal Signature</p>
      </div>
    </div>
  )

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Students</h1>
            <p className="text-sm text-muted-foreground">Manage all students in your school</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary text-foreground text-sm hover:bg-secondary/80 transition-colors">
              <Download size={16} /> Export
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus size={16} /> Add Student
            </button>
          </div>
        </div>

        {!user?.schoolId ? (
          <div className="bg-amber-50 border border-amber-200 p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="bg-amber-100 p-3 rounded-xl text-amber-600 animate-pulse">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="font-black text-amber-900 text-lg leading-none">Access Restricted: No School Link found</h3>
                <p className="text-sm text-amber-700 mt-2 font-medium">
                  Aapka profile kisi bhi school se linked nahi hai. SQL Query run karne ke baad niche di gayi "Sync Profile" button dabayein.
                </p>
              </div>
            </div>
            <button
              onClick={async () => {
                setIsRefreshing(true)
                await refreshUser()
                setIsRefreshing(false)
                toast.success("Profile re-synced with database")
              }}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-6 py-3 bg-amber-600 text-white rounded-xl font-bold hover:bg-amber-700 transition-all shadow-lg shadow-amber-200 disabled:opacity-50"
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
                <h3 className="font-black text-blue-900 leading-none">School Pending Verification</h3>
                <p className="text-sm text-blue-700 mt-1">Aapka school registered hai par abhi verify hona baaki hai admin se.</p>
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold text-foreground">{activeStudents.length}</p>
              <p className="text-xs text-muted-foreground">Active Students</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold text-foreground">{activeStudents.filter(s => s.gender === "Male").length}</p>
              <p className="text-xs text-muted-foreground">Boys</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold text-foreground">{activeStudents.filter(s => s.gender === "Female").length}</p>
              <p className="text-xs text-muted-foreground">Girls</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-2xl font-bold text-amber-600">{preservedStudents.length}</p>
              <p className="text-xs text-muted-foreground">Preserved</p>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or ID..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm outline-none"
              >
                <option value="all">All Classes</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section || ""}</option>)}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="pt-6 p-0 sm:p-6">
            <div className="overflow-x-auto">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="animate-spin text-primary" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">No students found</div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-3 text-muted-foreground font-medium">Student</th>
                      <th className="text-center py-3 px-3 text-muted-foreground font-medium">Class</th>
                      <th className="text-center py-3 px-3 text-muted-foreground font-medium">Roll</th>
                      <th className="text-center py-3 px-3 text-muted-foreground font-medium hidden lg:table-cell">Gender</th>
                      <th className="text-center py-3 px-3 text-muted-foreground font-medium font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((student) => (
                      <tr key={student.id} className="border-b border-border/50 hover:bg-secondary/40 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs uppercase overflow-hidden border border-border/50 shadow-sm">
                              {student.id_card_photo_url ? (
                                <img src={student.id_card_photo_url} alt={student.name} className="w-full h-full object-cover" />
                              ) : (
                                student.name.split(" ").map(n => n[0]).join("")
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-foreground text-sm">{student.name}</p>
                              <p className="text-[10px] text-muted-foreground font-bold truncate max-w-[150px]">{student.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center text-foreground">{student.class}</td>
                        <td className="py-3 px-3 text-center text-foreground">{student.roll}</td>
                        <td className="py-3 px-3 text-center hidden lg:table-cell">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${student.gender === "Male" ? "bg-blue-100 text-blue-700" : "bg-pink-100 text-pink-700"}`}>
                            {student.gender}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => {
                                router.push(`/principal/students/${student.id}/promote`);
                              }}
                              className="p-1.5 rounded-md hover:bg-emerald-100 text-emerald-600 transition-colors"
                              title="Promote Student"
                            >
                              <ArrowUpRight size={15} />
                            </button>
                            <button
                              onClick={() => router.push(`/principal/students/${student.id}/edit`)}
                              className="p-1.5 rounded-md hover:bg-blue-100 text-blue-600 transition-colors"
                              title="Edit Student"
                            >
                              <Edit size={15} />
                            </button>
                            <button
                              onClick={() => router.push(`/principal/students/${student.id}`)}
                              className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-primary transition-colors">
                              <Eye size={15} />
                            </button>
                            <button 
                              onClick={() => handleDeleteStudent(student.id, student.name)}
                              disabled={isSubmitting}
                              className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Add Student Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                <CardTitle className="text-xl font-black">Student Admission Form</CardTitle>
                <button onClick={() => setShowAddModal(false)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                  <X size={20} />
                </button>
              </CardHeader>
              <StudentAdmissionForm
                schoolId={user?.schoolId || ""}
                sessionId={activeSession?.id || ""}
                classes={classes}
                onSuccess={() => {
                  setShowAddModal(false)
                  fetchStudents(user?.schoolId || "")
                }}
              />
            </Card>
          </div>
        )}
        {/* Edit Student Modal */}
        {showEditModal && selectedStudent && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                <CardTitle className="text-xl font-black">Edit Student Data</CardTitle>
                <button onClick={() => setShowEditModal(false)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                  <X size={20} />
                </button>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleEditStudent} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Full Name</label>
                      <input required value={editData.full_name || ""} onChange={e => setEditData({ ...editData, full_name: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Class</label>
                      <select value={editData.class_id || ""} onChange={e => setEditData({ ...editData, class_id: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
                        <option value="">Select Class</option>
                        {classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section || ""}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Roll Number</label>
                      <input value={editData.roll_number || ""} onChange={e => setEditData({ ...editData, roll_number: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Gender</label>
                      <select value={editData.gender || ""} onChange={e => setEditData({ ...editData, gender: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
                        <option value="">Select Gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Date of Birth</label>
                      <input type="date" value={editData.dob || ""} onChange={e => setEditData({ ...editData, dob: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Blood Group</label>
                      <input value={editData.blood_group || ""} onChange={e => setEditData({ ...editData, blood_group: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Father's Name</label>
                      <input value={editData.father_name || ""} onChange={e => setEditData({ ...editData, father_name: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Mother's Name</label>
                      <input value={editData.mother_name || ""} onChange={e => setEditData({ ...editData, mother_name: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Guardian Name</label>
                      <input value={editData.guardian_name || ""} onChange={e => setEditData({ ...editData, guardian_name: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Guardian Phone</label>
                      <input value={editData.guardian_phone || ""} onChange={e => setEditData({ ...editData, guardian_phone: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Parent Phone</label>
                      <input value={editData.parent_phone || ""} onChange={e => setEditData({ ...editData, parent_phone: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Email</label>
                      <input type="email" value={editData.email || ""} onChange={e => setEditData({ ...editData, email: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Admission Number</label>
                      <input value={editData.admission_number || ""} onChange={e => setEditData({ ...editData, admission_number: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Admission Date</label>
                      <input type="date" value={editData.admission_date || ""} onChange={e => setEditData({ ...editData, admission_date: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Aadhar Card Number</label>
                      <input
                        inputMode="numeric"
                        maxLength={12}
                        pattern="[0-9]{12}"
                        value={editData.aadhar_card_number || ""}
                        onChange={e => setEditData({ ...editData, aadhar_card_number: e.target.value.replace(/\D/g, "").slice(0, 12) })}
                        className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">PEN Number</label>
                      <input
                        inputMode="numeric"
                        value={editData.pen_number || ""}
                        onChange={e => setEditData({ ...editData, pen_number: e.target.value.replace(/\D/g, "") })}
                        className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Caste Category</label>
                      <select value={editData.caste_category || ""} onChange={e => setEditData({ ...editData, caste_category: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
                        <option value="">Select Category</option>
                        <option value="General">General</option>
                        <option value="OBC">OBC</option>
                        <option value="SC">SC</option>
                        <option value="ST">ST</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-muted-foreground">Religion</label>
                      <select value={editData.religion || ""} onChange={e => setEditData({ ...editData, religion: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
                        <option value="">Select Religion</option>
                        <option value="HINDU">HINDU</option>
                        <option value="MUSLIM">MUSLIM</option>
                        <option value="SIKH">SIKH</option>
                        <option value="CHRISTIAN">CHRISTIAN</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-muted-foreground">Address</label>
                    <textarea value={editData.address || ""} onChange={e => setEditData({ ...editData, address: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 min-h-[90px]" />
                  </div>
                  <button type="submit" disabled={isSubmitting} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2">
                    {isSubmitting && <Loader2 className="animate-spin" size={18} />}
                    Save Student Data
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
        {/* Split View Detail Modal */}
        {selectedStudent && (
          <div className="fixed inset-0 z-[60] flex items-center justify-end bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-3xl h-full bg-card shadow-2xl animate-in slide-in-from-right duration-300 border-l flex flex-col">
              <div className="sticky top-0 bg-card/80 backdrop-blur h-16 border-b flex items-center justify-between px-6 z-10 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <h3 className="font-black text-xl">Student Console</h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${selectedStudent.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-destructive/10 text-destructive'}`}>
                    {selectedStudent.status}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => openEditStudent(selectedStudent)}
                    className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                    title="Edit Student"
                  >
                    <Edit size={20} />
                  </button>
                  <button 
                    onClick={() => setShowPromoteModal(true)}
                    className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                    title="Promote Student"
                  >
                    <ArrowUpCircle size={20} />
                  </button>
                  <button 
                    onClick={() => setShowTransferModal(true)}
                    className="p-2 text-amber-600 hover:bg-amber-100 rounded-lg transition-colors"
                    title="Transfer Out"
                  >
                    <LogOut size={20} />
                  </button>
                  <button 
                    onClick={() => window.print()}
                    className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                    title="ID Card"
                  >
                    <CreditCard size={20} />
                  </button>
                  <div className="w-px h-6 bg-border mx-1" />
                  <button 
                    onClick={() => handleDeleteStudent(selectedStudent.id, selectedStudent.name)}
                    className="p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                    title="Delete Account"
                  >
                    <Trash2 size={20} />
                  </button>
                  <button onClick={() => setSelectedStudentId(null)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-8 bg-background/50">
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="flex items-center gap-6">
                    <div className="relative group">
                      <div className="w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center text-primary text-4xl font-black uppercase shadow-inner border border-primary/5 overflow-hidden">
                        {selectedStudent.id_card_photo_url ? (
                          <img src={selectedStudent.id_card_photo_url} alt={selectedStudent.name} className="w-full h-full object-cover" />
                        ) : selectedStudent.name[0]}
                      </div>
                      
                      <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-[10px] text-white font-bold cursor-pointer transition-opacity duration-200 rounded-3xl">
                        <Upload size={18} className="mb-1" />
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
                        <div className="absolute inset-0 bg-background/80 backdrop-blur-xs flex items-center justify-center rounded-3xl">
                          <Loader2 className="animate-spin text-primary" size={24} />
                        </div>
                      )}

                      <button 
                        onClick={() => setShowCamera(true)}
                        className="absolute -bottom-1 -right-1 p-2 bg-primary text-white rounded-xl shadow-lg hover:scale-110 active:scale-95 transition-all opacity-0 group-hover:opacity-100"
                        title="Use Web Camera"
                      >
                        <Camera size={14} />
                      </button>
                    </div>
                    <div>
                      <h2 className="text-3xl font-black tracking-tighter">{selectedStudent.name}</h2>
                      <p className="text-muted-foreground font-bold">Class {selectedStudent.class} • Roll No: {selectedStudent.roll}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className={`px-3 py-1 text-[10px] font-black uppercase rounded-full ${selectedStudent.status === 'transferred' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {selectedStudent.status === 'transferred' ? 'Preserved Student' : 'Active Student'}
                        </span>
                        <span className="px-3 py-1 bg-blue-100 text-blue-700 text-[10px] font-black uppercase rounded-full">Adm No: {selectedStudent.admission_number || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Identity Details</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Gender</p><p className="font-bold">{selectedStudent.gender}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Date of Birth</p><p className="font-bold">{selectedStudent.dob || "N/A"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Blood Group</p><p className="font-bold text-destructive">{selectedStudent.blood_group || "Unknown"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Adm Date</p><p className="font-bold">{selectedStudent.admission_date || "N/A"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Aadhar Card No.</p><p className="font-bold">{selectedStudent.aadhar_card_number || "N/A"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">PEN Number</p><p className="font-bold">{selectedStudent.pen_number || "N/A"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Caste Category</p><p className="font-bold">{selectedStudent.caste_category || "N/A"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Religion</p><p className="font-bold">{selectedStudent.religion || "N/A"}</p></div>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Family & Contact</h4>
                      <div className="space-y-3">
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Father's Name</p><p className="font-bold">{selectedStudent.father_name || "N/A"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Mother's Name</p><p className="font-bold">{selectedStudent.mother_name || "N/A"}</p></div>
                        {selectedStudent.guardian_name && <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Guardian Name</p><p className="font-bold">{selectedStudent.guardian_name}</p></div>}
                        {selectedStudent.guardian_phone && <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Guardian Phone</p><p className="font-bold">{selectedStudent.guardian_phone}</p></div>}
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Parent Phone</p><p className="font-bold">{selectedStudent.parent_phone || "N/A"}</p></div>
                        <div><p className="text-[10px] text-muted-foreground uppercase font-bold">Email</p><p className="font-bold break-all">{selectedStudent.email || "N/A"}</p></div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Address</h4>
                    <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50">
                      <p className="text-sm font-medium leading-relaxed">{selectedStudent.address || "No address records found."}</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2">
                      <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Student ID Card</h4>
                      <button 
                        onClick={() => window.print()}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-[10px] font-black uppercase hover:bg-primary/90 transition-colors"
                      >
                        <CreditCard size={14} /> Print
                      </button>
                    </div>
                    <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-slate-100 p-6">
                      <div className="min-w-[3.5in] flex justify-center">
                        {renderStudentIdCard(selectedStudent)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Fee Ledger Summary</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10">
                          <p className="text-2xl font-black text-primary">INR {selectedStudentSessionTotal.toLocaleString()}</p>
                          <p className="text-[10px] font-bold text-primary uppercase">Session Total</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                          <p className="text-2xl font-black text-emerald-600">INR {selectedStudentTotalPaid.toLocaleString()}</p>
                          <p className="text-[10px] font-bold text-emerald-700 uppercase">Total Collected</p>
                      </div>
                      <div className={`p-4 rounded-2xl border flex items-center justify-between ${selectedStudentAdvance > 0 ? 'bg-blue-50 border-blue-100' : 'bg-amber-50 border-amber-100'}`}>
                          <div>
                            <p className={`text-2xl font-black ${selectedStudentAdvance > 0 ? 'text-blue-600' : 'text-amber-600'}`}>INR {(selectedStudentAdvance > 0 ? selectedStudentAdvance : selectedStudentPending).toLocaleString()}</p>
                            <p className={`text-[10px] font-bold uppercase ${selectedStudentAdvance > 0 ? 'text-blue-700' : 'text-amber-700'}`}>{selectedStudentAdvance > 0 ? 'Advance Balance' : 'Pending Amount'}</p>
                          </div>
                          <button onClick={() => router.push('/principal/fees')} className="p-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors">
                            <CreditCard size={16} />
                          </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      <div className="p-3 rounded-xl bg-secondary/40 border">
                        <p className="text-[9px] font-black text-muted-foreground uppercase">Previous Year Due</p>
                        <p className="text-sm font-black">INR {selectedStudentPreviousDue.toLocaleString()}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-secondary/40 border">
                        <p className="text-[9px] font-black text-muted-foreground uppercase">Annual Fee</p>
                        <p className="text-sm font-black">INR {selectedStudentMonthlyFee.toLocaleString()}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-secondary/40 border">
                        <p className="text-[9px] font-black text-muted-foreground uppercase">Annual Bus Fee</p>
                        <p className="text-sm font-black">INR {selectedStudentBusFee.toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="rounded-2xl border overflow-hidden bg-card">
                      <div className="px-4 py-3 border-b bg-muted/30 flex items-center justify-between">
                        <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Pending Installments</p>
                        <p className="text-[10px] font-black text-primary uppercase">Realtime</p>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {installments.filter((i: any) => i.student_id === selectedStudent.id && i.status !== 'Paid').length === 0 ? (
                          <div className="py-8 text-center text-xs font-bold text-muted-foreground uppercase">No pending installments</div>
                        ) : (
                          <table className="w-full text-xs">
                            <thead className="sticky top-0 bg-background border-b">
                              <tr className="text-[9px] font-black text-muted-foreground uppercase">
                                <th className="text-left px-4 py-2">Month</th>
                                <th className="text-left px-4 py-2">Due Date</th>
                                <th className="text-right px-4 py-2">Pending</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {installments.filter((i: any) => i.student_id === selectedStudent.id && i.status !== 'Paid').map((inst: any) => {
                                const pending = Math.max(0, Number(inst.amount || 0) + Number(inst.late_fine || 0) - Number(inst.paid_amount || 0))
                                return (
                                  <tr key={inst.id}>
                                    <td className="px-4 py-2 font-black uppercase">{new Date(0, Number(inst.month || 1) - 1).toLocaleString('default', { month: 'long' })} {inst.year}</td>
                                    <td className="px-4 py-2 font-bold text-muted-foreground">{inst.due_date || 'N/A'}</td>
                                    <td className="px-4 py-2 text-right font-black text-amber-600">INR {pending.toLocaleString()}</td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Promotion Modal */}
        {showPromoteModal && selectedStudent && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader>
                <CardTitle className="text-xl font-black">Promote Student</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">You are promoting <strong>{selectedStudent.name}</strong> to the next academic level.</p>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Select New Class</label>
                  <select 
                    className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20"
                    onChange={(e) => {
                      const cid = e.target.value;
                      const cname = classes.find(c => c.id === cid)?.name || "";
                      setPromoteData({ class_id: cid, class_name: cname });
                    }}
                  >
                    <option value="">Select Next Class...</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` ${c.section}` : ""}</option>)}
                  </select>
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowPromoteModal(false)} className="flex-1 py-3 rounded-xl bg-secondary font-bold text-sm">Cancel</button>
                  <button 
                    onClick={async () => {
                      if (!promoteData.class_id || !user?.schoolId) return;
                      setIsSubmitting(true);
                      const success = await promoteStudent(user.schoolId, selectedStudent.id, promoteData.class_id, promoteData.class_name, activeSession?.id);                      if (success) {
                        toast.success("Student promoted successfully!");
                        setShowPromoteModal(false);
                      } else {
                        toast.error("Promotion failed.");
                      }
                      setIsSubmitting(false);
                    }}
                    disabled={isSubmitting || !promoteData.class_id}
                    className="flex-1 py-3 rounded-xl bg-primary text-white font-black text-sm disabled:opacity-50"
                  >
                    {isSubmitting ? "Promoting..." : "Confirm Promotion"}
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Transfer Modal */}
        {showTransferModal && selectedStudent && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
              <CardHeader>
                <CardTitle className="text-xl font-black">Transfer Student Out</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Marking <strong>{selectedStudent.name}</strong> as transferred will change their status and deactivate their login.</p>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Transfer Reason / Remarks</label>
                  <textarea 
                    placeholder="e.g. Moved to another city, Parents' request..."
                    id="transfer-reason"
                    className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px] text-sm"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowTransferModal(false)} className="flex-1 py-3 rounded-xl bg-secondary font-bold text-sm">Cancel</button>
                  <button 
                    onClick={async () => {
                      const reason = (document.getElementById('transfer-reason') as HTMLTextAreaElement)?.value;
                      if (!reason || !user?.schoolId) {
                        toast.error("Please provide a reason for transfer");
                        return;
                      }
                      setIsSubmitting(true);
                      const success = await transferStudent(user.schoolId, selectedStudent.id, reason);
                      if (success) {
                        toast.success("Student marked as transferred");
                        setShowTransferModal(false);
                        setSelectedStudentId(null);
                      } else {
                        toast.error("Transfer operation failed");
                      }
                      setIsSubmitting(false);
                    }}
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-xl bg-amber-600 text-white font-black text-sm disabled:opacity-50"
                  >
                    {isSubmitting ? "Processing..." : "Mark Transferred"}
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Printable ID Card (Hidden by default) */}
        {selectedStudent && (
          <div className="hidden print:block id-card-print-container">
            {renderStudentIdCard(selectedStudent, true)}
          </div>
        )}


        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            body {
              background: white !important;
            }
            body * {
              visibility: hidden !important;
            }
            .id-card-print-container, .id-card-print-container * {
              visibility: visible !important;
            }
            .id-card-print-container {
              visibility: visible !important;
              display: flex !important;
              position: fixed !important;
              inset: 0 !important;
              width: 100vw !important;
              height: 100vh !important;
              align-items: center !important;
              justify-content: center !important;
              background: white !important;
              z-index: 9999999 !important;
            }
            .id-card-print-element {
              visibility: visible !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
            @page {
              size: A4 portrait;
              margin: 0;
            }
          }
        ` }} />

        {showCamera && (
          <CameraCapture 
            onCapture={handleCapturePhoto}
            onClose={() => setShowCamera(false)}
          />
        )}
      </div>
    </DashboardLayout>
  )
}
