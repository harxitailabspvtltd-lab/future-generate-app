"use client"

import { useState, useEffect, useRef } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Search, GraduationCap, Award, FileText, Download, Printer, Loader2, X, CheckCircle2, User, Calendar as CalIcon, ShieldCheck, RefreshCw, Eye, Settings, Briefcase, Table, Palette, Image as ImageIcon, Plus, Trash2, Upload, School, Sparkles, Wand2 } from "lucide-react"
import { useStudentStore, useAuthStore, useClassStore, useSessionStore, useCertificationStore, useExamStore, useMarksheetStore, useSchoolDetailsStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"
import { MAX_PHOTO_UPLOAD_BYTES, MAX_PHOTO_UPLOAD_LABEL } from "@/lib/cloudinary"

const CERTIFICATE_TYPES = [
  { id: 'marksheet', label: 'Student Marksheet', description: 'Academic performance report card' },
  { id: 'transfer', label: 'Transfer Certificate', description: 'Issued when a student leaves the school' },
  { id: 'character', label: 'Character Certificate', description: 'Certifies the student\'s conduct and character' },
  { id: 'bonafide', label: 'Bonafide Certificate', description: 'Proof that the student is studying in the school' },
  { id: 'achievement', label: 'Achievement Certificate', description: 'For academic or extra-curricular excellence' },
]
const MAX_SUBJECTS = 12

export default function CertificationPage() {
  const { students, isLoading: isStudentsLoading, fetchStudents, subscribe: subscribeStudents } = useStudentStore()
  const { user } = useAuthStore()
  const { classes, isLoading: isClassesLoading, fetchClasses } = useClassStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const { certificates, isLoading: isCertsLoading, fetchCertificates, issueCertificate, updateCertificate, finalIssueCertificate, rejectCertificate, deleteCertificate, subscribe: subscribeCerts } = useCertificationStore()
  const { exams, fetchExams, isLoading: isExamsLoading } = useExamStore()
  const { results, academicResults, fetchResults, fetchAcademicResults, subscribe: subscribeMarksheets, isLoading: isResultsLoading } = useMarksheetStore()
  const { details: school, fetchDetails: fetchSchool, updateDetails: updateSchool } = useSchoolDetailsStore()
  
  const [search, setSearch] = useState("")
  const [classFilter, setClassFilter] = useState("all")
  const [selectedStudent, setSelectedStudent] = useState<any>(null)
  const [selectedType, setSelectedType] = useState<string | null>(null)
  const [selectedExamId, setSelectedExamId] = useState<string>("")
  const [showGenerator, setShowGenerator] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showVerification, setShowVerification] = useState(false)
  const [activeCertificate, setActiveCertificate] = useState<any>(null)
  const [historyTypeFilter, setHistoryTypeFilter] = useState("all")
  const [historyClassFilter, setHistoryClassFilter] = useState("all")
  const [historyDateFilter, setHistoryDateFilter] = useState("")
  const [showBranding, setShowBranding] = useState(false)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [themeColor, setThemeColor] = useState('#1E3A8A')
  const [previewScale, setScale] = useState(0.6)
  const [principalSign, setPrincipalSign] = useState<string | null>(null)
  const [teacherSign, setTeacherSign] = useState<string | null>(null)
  
  // Custom design config from Manual edits
  const [designConfig, setDesignConfig] = useState<any>({
    themeColor: '#1E3A8A',
    secondaryColor: '#f8fafc',
    fontStyle: 'sans',
    borderStyle: 'double',
    borderWidth: 12,
    layoutType: 'formal',
    headerAlignment: 'center',
    showWatermark: true,
    ruledStyle: true
  })

  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [editableResults, setEditableResults] = useState<any[]>([])
  const [certData, setCertData] = useState({
    issueDate: new Date().toISOString().split('T')[0],
    remarks: "",
    conduct: "Good",
    reason: "Parents' Request",
    achievement: "",
    subjectId: "",
    term: "Final Examination",
    session: "",
    sessionStart: "",
    sessionEnd: ""
  })

  useEffect(() => {
    if (activeSession) {
      const parts = activeSession.name.split('-')
      setCertData(prev => ({ 
        ...prev, 
        session: activeSession.name,
        sessionStart: parts[0] || "",
        sessionEnd: parts[1] ? (parts[1].length === 2 ? `20${parts[1]}` : parts[1]) : ""
      }))
    }
  }, [activeSession])

  useEffect(() => {
    if (user?.schoolId) {
      fetchStudents(user.schoolId)
      fetchClasses(user.schoolId)
      fetchActiveSession(user.schoolId)
      fetchCertificates(user.schoolId)
      fetchExams(user.schoolId)
      fetchSchool(user.schoolId)
      
      const unsubStudents = subscribeStudents(user.schoolId)
      const unsubCerts = subscribeCerts(user.schoolId)
      
      // Fetch signatures
      const fetchSigns = async () => {
        // Principal Signature (If current user is principal and has signature in store)
        if (user.role === 'principal' && user.signature) {
          setPrincipalSign(user.signature)
        } else {
          const { data: pData } = await supabase
            .from('profiles')
            .select('signature')
            .eq('school_id', user.schoolId)
            .eq('role', 'principal')
            .maybeSingle()
          if (pData?.signature) setPrincipalSign(pData.signature)
        }
      }
      fetchSigns()

      return () => {
        unsubStudents()
        unsubCerts()
      }
    }
  }, [user?.schoolId, user?.signature])

  useEffect(() => {
    if (selectedStudent?.class_id) {
       const fetchTeacherSign = async () => {
          // Find the class teacher for this student's class
          const targetClass = classes.find(c => c.id === selectedStudent.class_id)
          const teacherId = targetClass?.class_teacher_id
          
          if (teacherId) {
            const { data: tData } = await supabase
              .from('profiles')
              .select('signature')
              .eq('id', teacherId)
              .maybeSingle()
            if (tData?.signature) setTeacherSign(tData.signature)
          } else {
            // Fallback: search for any teacher in this school if specific teacher not assigned
            if (user?.schoolId) {
              const { data: anyT } = await supabase
                .from('profiles')
                .select('signature')
                .eq('school_id', user.schoolId)
                .eq('role', 'teacher')
                .limit(1)
                .maybeSingle()
              if (anyT?.signature) setTeacherSign(anyT.signature)
            }
          }
       }
       fetchTeacherSign()
    }
  }, [selectedStudent, classes])

  useEffect(() => {
    if (school) {
      setThemeColor(school.theme_color || '#1E3A8A')
      setLogoPreview("/images/logo.png")
      if (school.marksheet_config) {
        setDesignConfig({
          ...designConfig,
          ...school.marksheet_config,
          themeColor: school.theme_color || '#1E3A8A'
        })
      }
    }
  }, [school])

  // Sync editable results when store results change
  useEffect(() => {
    if (activeCertificate?.id) return
    if (academicResults.length > 0) {
      setEditableResults(academicResults.slice(0, MAX_SUBJECTS).map((r: any) => ({
        id: r.id,
        subject: r.subject || "Subject",
        max_marks: r.max_marks || 400,
        unit_test_1: r.unit_test_1 ?? r.quarterly ?? 0,
        quarterly: r.unit_test_1 ?? r.quarterly ?? 0,
        half_yearly: r.half_yearly || 0,
        unit_test_2: r.unit_test_2 || 0,
        final: r.final_year || r.final || 0,
        passing_marks: r.passing_marks || 132,
        grade: calculateGrade(r.total || 0, r.max_marks || 400)
      })))
    } else if (results.length > 0) {
      setEditableResults(results.slice(0, MAX_SUBJECTS).map((r: any) => ({
        id: r.id,
        subject: r.exam?.subject || "Subject",
        max_marks: 400,
        unit_test_1: 0,
        quarterly: 0,
        half_yearly: 0,
        unit_test_2: 0,
        final: r.marks_obtained || 0,
        passing_marks: 132,
        grade: r.grade || calculateGrade(r.marks_obtained, 400)
      })))
    } else if (selectedType === 'marksheet') {
      setEditableResults([{ id: Date.now(), subject: "Mathematics", max_marks: 400, unit_test_1: 0, quarterly: 0, half_yearly: 0, unit_test_2: 0, final: 0, passing_marks: 132, grade: "F" }])
    }
  }, [academicResults, results, selectedType, activeCertificate?.id])

  const calculateSubjectTotal = (res: any) => (Number(res.unit_test_1 ?? res.quarterly) || 0) + (Number(res.half_yearly) || 0) + (Number(res.unit_test_2) || 0) + (Number(res.final) || 0)

  const calculateGrade = (marks: number, max: number) => {
    const m = Number(marks) || 0
    const mx = Number(max) || 300
    const p = (m / mx) * 100
    if (p >= 90) return 'A+'
    if (p >= 80) return 'A'
    if (p >= 70) return 'B'
    if (p >= 60) return 'C'
    if (p >= 50) return 'D'
    return 'F'
  }

  const calculateTotalMarks = () => editableResults.reduce((acc, curr) => acc + calculateSubjectTotal(curr), 0)
  const calculateMaxMarks = () => editableResults.reduce((acc, curr) => acc + (Number(curr.max_marks) || 300), 0)
  const calculateOverallPercentage = () => {
    const total = calculateTotalMarks(); const max = calculateMaxMarks()
    return max > 0 ? ((total / max) * 100).toFixed(2) : "0.00"
  }

  useEffect(() => {
    if (selectedType === 'marksheet' && selectedStudent && user?.schoolId) {
      fetchAcademicResults(user.schoolId, selectedStudent.id)
      fetchResults(user.schoolId, selectedExamId || null, selectedStudent.id)
      const unsubscribe = subscribeMarksheets(user.schoolId, null, selectedStudent.id)
      return unsubscribe
    }
  }, [selectedType, selectedStudent, selectedExamId, user?.schoolId])

  useEffect(() => {
    if (showHistory && user?.schoolId) {
      fetchCertificates(
        user.schoolId, 
        historyClassFilter, 
        null, 
        null, 
        null, 
        historyDateFilter || null, 
        historyTypeFilter
      )
    }
  }, [showHistory, historyClassFilter, historyDateFilter, historyTypeFilter, user?.schoolId])

  useEffect(() => {
    if (showVerification && user?.schoolId) {
      fetchCertificates(user.schoolId, null, null, null, null, null, 'marksheet')
    }
  }, [showVerification, user?.schoolId])

  const filtered = students.filter((s) => {
    const matchSearch = s.name?.toLowerCase().includes(search.toLowerCase()) || s.id?.toLowerCase().includes(search.toLowerCase())
    const matchClass = classFilter === "all" || s.class_id === classFilter
    return matchSearch && matchClass
  })

  const filteredHistory = certificates.filter((cert: any) => !cert.approval_status || cert.approval_status === 'issued')
  const verificationHistory = certificates.filter((cert: any) => cert.certificate_type === 'marksheet')

  const classStudents = students.filter(s => {
    if (classFilter === "all") return false;
    return String(s.class_id) === String(classFilter);
  })

  const handleGenerate = (student: any) => {
    setSelectedStudent(student)
    setActiveCertificate(null)
    setShowGenerator(true)
  }

  const handleViewHistory = (cert: any) => {
    const student = students.find(s => s.id === cert.student_id);
    if (!student) {
      toast.error("Student record not found in registry");
      return;
    }
    
    setSelectedStudent(student);
    setActiveCertificate(cert);
    setSelectedType(cert.certificate_type);
    setCertData({
      issueDate: cert.issue_date,
      remarks: cert.remarks || "",
      conduct: cert.content?.conduct || "Good",
      reason: cert.content?.reason || "",
      achievement: cert.content?.achievement || "",
      subjectId: cert.content?.subjectId || "",
      term: cert.content?.term || "Final Examination",
      session: cert.content?.session || "",
      sessionStart: cert.content?.sessionStart || "",
      sessionEnd: cert.content?.sessionEnd || ""
    });
    
    if (cert.certificate_type === 'marksheet' && cert.content?.exam_results) {
      setEditableResults(cert.content.exam_results.slice(0, MAX_SUBJECTS));
    }
    
    if (cert.content?.design) {
      setDesignConfig(cert.content.design);
    }
    
    setShowHistory(false);
    setShowVerification(false);
    setShowGenerator(true);
  }

  const handleReprint = (cert: any) => {
    handleViewHistory(cert);
    setTimeout(() => {
      window.print();
    }, 1000);
  }

  const handleDelete = async (id: string) => {
    if (!user?.schoolId) return;
    if (confirm("Are you sure you want to permanently delete this certificate record? This action cannot be undone.")) {
      const success = await deleteCertificate(id, user.schoolId);
      if (success) toast.success("Certificate record deleted successfully");
    }
  }

  const handleReject = async (cert: any) => {
    if (!user?.schoolId || !user?.id) return;
    const reason = prompt("Reject reason (optional)") || "";
    const success = await rejectCertificate(cert.id, user.schoolId, user.id, reason);
    if (success) toast.success("Marksheet verification rejected.");
  }

  const handleAddSubject = () => {
    if (editableResults.length >= MAX_SUBJECTS) {
      toast.error(`A maximum of ${MAX_SUBJECTS} subjects is allowed on an A4 marksheet.`)
      return
    }
    setEditableResults([...editableResults, { id: Date.now(), subject: "", max_marks: 100, marks_obtained: 0, passing_marks: 33, grade: "F" }])
  }

  const handleRemoveSubject = (index: number) => {
    setEditableResults(editableResults.filter((_, i) => i !== index))
  }

  const handleResultChange = (index: number, field: string, value: any) => {
    const newRes = [...editableResults]
    newRes[index][field] = value
    if (field === 'marks_obtained' || field === 'max_marks') {
      newRes[index].grade = calculateGrade(newRes[index].marks_obtained, newRes[index].max_marks)
    }
    setEditableResults(newRes)
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > MAX_PHOTO_UPLOAD_BYTES) {
        toast.error(`Logo file too large. Please use an image under ${MAX_PHOTO_UPLOAD_LABEL}.`)
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        setLogoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleIssue = async () => {
    if (!user?.schoolId || !selectedStudent || !selectedType) return
    setIsSubmitting(true)
    
    const content = {
      ...certData,
      design: designConfig,
      exam_results: selectedType === 'marksheet' ? editableResults : null,
      father_name: selectedStudent.father_name,
      mother_name: selectedStudent.mother_name,
      aadhar_card_number: selectedStudent.aadhar_card_number,
      pen_number: selectedStudent.pen_number,
      address: selectedStudent.address,
      class_name: selectedStudent.class || selectedStudent.class_name,
      section: selectedStudent.section || classes.find((c: any) => c.id === selectedStudent.class_id)?.section,
      religion: selectedStudent.religion,
      caste_category: selectedStudent.caste_category,
      admission_number: selectedStudent.admission_number,
      roll_number: selectedStudent.roll || selectedStudent.roll_number,
      gender: selectedStudent.gender
    }

    const payload = {
      school_id: user.schoolId,
      student_id: selectedStudent.id,
      class_id: selectedStudent.class_id,
      teacher_id: user.id, 
      certificate_type: selectedType,
      issue_date: certData.issueDate,
      certificate_no: activeCertificate?.certificate_no || `CERT-${Date.now()}`,
      approval_status: 'issued',
      verified_by: user.id,
      verified_at: new Date().toISOString(),
      issued_at: new Date().toISOString(),
      content,
      remarks: certData.remarks
    }

    const updatePayload = {
      issue_date: certData.issueDate,
      content,
      remarks: certData.remarks
    }

    const success = activeCertificate?.id
      ? await finalIssueCertificate(activeCertificate.id, user.schoolId, user.id, updatePayload)
      : await issueCertificate(payload)
    if (success) {
      toast.success(selectedType === 'marksheet' ? "Marksheet verified and final issued." : "Document issued & saved to registry!")
      setTimeout(() => {
        window.print()
        setIsSubmitting(false)
      }, 500)
    } else {
      toast.error("Failed to save document to registry")
      setIsSubmitting(false)
    }
  }

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    
    setIsSubmitting(true)
    const data = {
      logo_url: logoPreview,
      theme_color: themeColor,
      marksheet_config: designConfig
    }
    
    const success = await updateSchool(user.schoolId, data)
    setIsSubmitting(false)
    
    if (success) {
      toast.success("School branding & design updated!")
      setShowBranding(false)
    }
  }

  const calculateTotal = () => editableResults.reduce((acc, curr) => acc + Number(curr.marks_obtained || 0), 0)
  const calculateMax = () => editableResults.reduce((acc, curr) => acc + Number(curr.max_marks || 0), 0)
  const calculatePercentage = () => {
    const total = calculateTotal()
    const max = calculateMax()
    return max > 0 ? ((total / max) * 100).toFixed(2) : "0.00"
  }

  const isMarksheet = selectedType === 'marksheet';
  const selectedClass = classes.find((c: any) => c.id === selectedStudent?.class_id);
  const isPendingVerification = activeCertificate?.approval_status === 'pending';
  const labelColor = isMarksheet ? 'text-[#0b2545]/80' : 'text-amber-400';
  const valueColor = isMarksheet ? 'text-[#0b2545]' : 'text-white';
  const accentTextColor = isMarksheet ? 'text-[#8a6d3b]' : 'text-amber-400';
  const navyBorderColor = '#0b2545';
  const navyBorderClass = 'border-[#0b2545]/30';
  const bgTintClass = 'bg-[#0b2545]/5';

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6" style={{ "--school-theme": themeColor } as any}>
        {!showGenerator ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
                   Certification Center 
                   {(isClassesLoading || isStudentsLoading || isResultsLoading || isSubmitting) && <Loader2 className="animate-spin text-primary" size={20} />}
                </h1>
                <p className="text-sm text-muted-foreground font-medium italic">Professional Certificate & Marksheet Generator</p>
              </div>
              <div className="flex items-center gap-2">
                 <button 
                    onClick={() => setShowBranding(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-secondary text-foreground text-xs font-black uppercase rounded-xl hover:bg-secondary/80 transition-all shadow-xs"
                 >
                    <Palette size={14} /> Design & Branding
                 </button>
                 <button onClick={() => { setShowVerification(true); setShowHistory(false); }} className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg shadow-amber-500/20">
                    <ShieldCheck size={14} /> Verify Marksheets
                 </button>
                 <button onClick={() => { setShowHistory(true); setShowVerification(false); }} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20">
                    <FileText size={14} /> Issue History
                 </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
               <div className="lg:col-span-1 space-y-6">
                  <Card className="border-none shadow-sm overflow-hidden bg-primary/5 border border-primary/10">
                     <CardHeader className="bg-primary/10 border-b pb-4">
                        <CardTitle className="text-[11px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                           <Award size={14} /> Creation Wizard
                        </CardTitle>
                     </CardHeader>
                     <CardContent className="space-y-4 pt-6">
                        <div className="space-y-1.5">
                           <label className="text-[10px] font-black text-muted-foreground uppercase ml-1 flex items-center gap-1">
                              <span className="w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center text-[8px]">1</span> Select Class
                           </label>
                           <select 
                              value={classFilter} 
                              onChange={e => {
                                 setClassFilter(e.target.value);
                                 setSelectedStudent(null);
                              }}
                              className="w-full px-4 py-2.5 rounded-xl border border-primary/20 bg-background text-sm font-bold outline-none"
                           >
                              <option value="all">All Classes ({classes.length})</option>
                              {classes.map(c => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                           </select>
                        </div>

                        <div className="space-y-1.5">
                           <label className="text-[10px] font-black text-muted-foreground uppercase ml-1 flex items-center gap-1">
                              <span className="w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center text-[8px]">2</span> Select Student
                           </label>
                           <select 
                              value={selectedStudent?.id || ""} 
                              onChange={e => {
                                 const student = students.find(s => s.id === e.target.value);
                                 setSelectedStudent(student);
                              }}
                              disabled={classFilter === "all"}
                              className="w-full px-4 py-2.5 rounded-xl border border-primary/20 bg-background text-sm font-bold outline-none disabled:opacity-50"
                           >
                              <option value="">{classFilter === "all" ? "Select a class first" : "Choose Student..."}</option>
                              {classStudents.map(s => (
                                 <option key={s.id} value={s.id}>{s.name || "Unnamed Student"}</option>
                              ))}
                           </select>
                        </div>

                        <div className="space-y-1.5">
                           <label className="text-[10px] font-black text-muted-foreground uppercase ml-1 flex items-center gap-1">
                              <span className="w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center text-[8px]">3</span> Document Type
                           </label>
                           <select 
                              value={selectedType || ""} 
                              onChange={e => setSelectedType(e.target.value)}
                              className="w-full px-4 py-2.5 rounded-xl border border-primary/20 bg-background text-sm font-bold outline-none"
                           >
                              <option value="">Choose Type...</option>
                              {CERTIFICATE_TYPES.filter(t => t.id !== 'marksheet').map(t => (
                                 <option key={t.id} value={t.id}>{t.label}</option>
                              ))}
                           </select>
                        </div>

                        <button 
                           onClick={() => { setActiveCertificate(null); setShowGenerator(true); }}
                           disabled={!selectedStudent || !selectedType}
                           className="w-full py-3 mt-2 bg-primary text-white font-black rounded-xl uppercase text-xs flex items-center justify-center gap-2 shadow-lg shadow-primary/20 disabled:opacity-50 hover:opacity-90"
                        >
                           <FileText size={16} /> Create Document
                        </button>
                     </CardContent>
                  </Card>
               </div>

               <Card className="lg:col-span-3 border-none shadow-sm overflow-hidden">
                  <CardHeader className="border-b bg-muted/20">
                     <div className="flex items-center justify-between">
                        <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                           <GraduationCap size={16} className="text-primary" /> Students Registry
                        </CardTitle>
                        <span className="text-[10px] font-black text-muted-foreground uppercase bg-secondary px-2 py-0.5 rounded">{filtered.length} Students</span>
                     </div>
                  </CardHeader>
                  <CardContent className="p-0">
                     <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                           <thead className="bg-muted/50 border-b text-[10px] font-black text-muted-foreground uppercase">
                              <tr>
                                 <th className="px-6 py-4">Student</th>
                                 <th className="px-6 py-4 text-center">Class</th>
                                 <th className="px-6 py-4 text-center">Adm No.</th>
                                 <th className="px-6 py-4 text-right">Action</th>
                              </tr>
                           </thead>
                           <tbody className="divide-y">
                              {filtered.map((student) => (
                                 <tr key={student.id} className="hover:bg-muted/30 transition-colors">
                                    <td className="px-6 py-4">
                                       <div className="flex items-center gap-3">
                                          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black text-xs">{student.name ? student.name[0] : 'S'}</div>
                                          <div>
                                             <p className="font-black text-foreground uppercase tracking-tight">{student.name || "Unknown Student"}</p>
                                             <p className="text-[9px] font-bold text-muted-foreground">ID: {student.id.slice(0, 8)}</p>
                                          </div>
                                       </div>
                                    </td>
                                    <td className="px-6 py-4 text-center font-bold">{student.class}</td>
                                    <td className="px-6 py-4 text-center font-black text-[10px] uppercase">{student.admission_number || 'N/A'}</td>
                                    <td className="px-6 py-4 text-right">
                                       <button onClick={() => { setActiveCertificate(null); setSelectedStudent(student); setShowGenerator(true); }} disabled={!selectedType} className="px-4 py-2 bg-primary text-white text-[10px] font-black uppercase rounded-lg hover:opacity-90 disabled:opacity-30">Generate</button>
                                    </td>
                                 </tr>
                              ))}
                           </tbody>
                        </table>
                     </div>
                  </CardContent>
               </Card>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-4">
                <button onClick={() => setShowGenerator(false)} className="p-2.5 bg-secondary hover:bg-muted rounded-xl transition-all border shadow-sm"><X size={20} /></button>
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight">{isPendingVerification ? 'Principal Verification' : 'Configuration'}</h2>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase">Student: {selectedStudent?.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleIssue} disabled={isSubmitting} className="px-6 py-3 bg-primary text-white font-black rounded-xl uppercase text-xs flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all">
                  {isSubmitting ? <Loader2 className="animate-spin" size={16} /> : <Printer size={16} />} {isPendingVerification ? 'Final Issue' : 'Issue & Save'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              <div className="xl:col-span-4 space-y-6">
                <Card className="border-none shadow-sm border border-border">
                  <CardHeader className="bg-muted/30 border-b">
                    <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2"><Settings size={14} className="text-primary" /> Configuration</CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5"><label className="text-[10px] font-black uppercase text-muted-foreground">Issue Date</label><input type="date" value={certData.issueDate} onChange={e => setCertData({ ...certData, issueDate: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold shadow-sm" /></div>
                      <div className="space-y-1.5"><label className="text-[10px] font-black uppercase text-muted-foreground">Exam / Term</label><input value={certData.term} onChange={e => setCertData({ ...certData, term: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold shadow-sm" /></div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-muted-foreground">Academic Session (Grid)</label>
                      <input 
                        value={certData.session} 
                        onChange={e => setCertData({ ...certData, session: e.target.value })} 
                        placeholder="e.g. 2026-2027"
                        className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold shadow-sm" 
                      />
                    </div>

                    <div className="space-y-2 pt-2 border-t">
                      <label className="text-[10px] font-black uppercase text-muted-foreground">Body Text Session Range</label>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <p className="text-[8px] font-bold text-muted-foreground uppercase ml-1">From</p>
                          <input 
                            value={certData.sessionStart} 
                            onChange={e => setCertData({ ...certData, sessionStart: e.target.value })} 
                            placeholder="2026"
                            className="w-full px-3 py-2 rounded-lg border bg-background text-xs font-bold" 
                          />
                        </div>
                        <div className="space-y-1">
                          <p className="text-[8px] font-bold text-muted-foreground uppercase ml-1">To</p>
                          <input 
                            value={certData.sessionEnd} 
                            onChange={e => setCertData({ ...certData, sessionEnd: e.target.value })} 
                            placeholder="2027"
                            className="w-full px-3 py-2 rounded-lg border bg-background text-xs font-bold" 
                          />
                        </div>
                      </div>
                    </div>

                    {selectedType === 'marksheet' ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between border-b pb-2">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Academic Results</label>
                          <button onClick={handleAddSubject} disabled={editableResults.length >= MAX_SUBJECTS} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-[10px] font-black uppercase hover:bg-primary/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"><Plus size={14} /> Add Subject ({editableResults.length}/{MAX_SUBJECTS})</button>
                        </div>
                        <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-primary/10">
                          {editableResults.map((res, idx) => (
                            <div key={idx} className="p-4 bg-muted/20 rounded-2xl border border-primary/5 space-y-3 relative group transition-all hover:bg-muted/30">
                              <button onClick={() => handleRemoveSubject(idx)} className="absolute top-2 right-2 p-1.5 text-destructive opacity-0 group-hover:opacity-100 hover:bg-destructive/10 rounded-lg transition-all"><Trash2 size={14} /></button>
                              <div className="space-y-1">
                                <p className="text-[8px] font-black text-muted-foreground uppercase">Subject Name</p>
                                <input value={res.subject} onChange={e => handleResultChange(idx, 'subject', e.target.value)} placeholder="Subject" className="w-full bg-transparent font-black text-xs uppercase border-b border-primary/20 outline-none focus:border-primary pb-1" />
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div><p className="text-[8px] font-black text-muted-foreground uppercase tracking-tight text-center">Unit Test 1</p><input type="number" value={res.unit_test_1 ?? res.quarterly ?? 0} onChange={e => handleResultChange(idx, 'unit_test_1', Number(e.target.value))} className="w-full px-2 py-1.5 bg-background border border-primary/10 rounded-lg font-black text-xs text-center shadow-sm" /></div>
                                <div><p className="text-[8px] font-black text-muted-foreground uppercase tracking-tight text-center">Half</p><input type="number" value={res.half_yearly} onChange={e => handleResultChange(idx, 'half_yearly', Number(e.target.value))} className="w-full px-2 py-1.5 bg-background border border-primary/10 rounded-lg font-black text-xs text-center shadow-sm" /></div>
                                <div><p className="text-[8px] font-black text-muted-foreground uppercase tracking-tight text-center">Unit Test 2</p><input type="number" value={res.unit_test_2 || 0} onChange={e => handleResultChange(idx, 'unit_test_2', Number(e.target.value))} className="w-full px-2 py-1.5 bg-background border border-primary/10 rounded-lg font-black text-xs text-center shadow-sm" /></div>
                                <div><p className="text-[8px] font-black text-muted-foreground uppercase tracking-tight text-center">Final</p><input type="number" value={res.final} onChange={e => handleResultChange(idx, 'final', Number(e.target.value))} className="w-full px-2 py-1.5 bg-background border border-primary/10 rounded-lg font-black text-xs text-center shadow-sm" /></div>
                              </div>
                              <div className="grid grid-cols-2 gap-3 pt-1">
                                <div><p className="text-[8px] font-black text-muted-foreground uppercase tracking-tight text-center">Max Marks</p><input type="number" value={res.max_marks} onChange={e => handleResultChange(idx, 'max_marks', Number(e.target.value))} className="w-full px-2 py-1.5 bg-background border border-primary/10 rounded-lg font-black text-xs text-center shadow-sm" /></div>
                                <div><p className="text-[8px] font-black text-muted-foreground uppercase tracking-tight text-center">Total</p><div className="w-full py-1.5 bg-primary/10 text-primary font-black text-xs text-center rounded-lg">{calculateSubjectTotal(res)}</div></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        {selectedType === 'achievement' && <div className="space-y-1.5"><label className="text-[10px] font-black uppercase text-muted-foreground">Achievement</label><input value={certData.achievement} onChange={e => setCertData({ ...certData, achievement: e.target.value })} placeholder="Title..." className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold shadow-sm" /></div>}
                        {selectedType === 'transfer' && <div className="space-y-1.5"><label className="text-[10px] font-black uppercase text-muted-foreground">Reason</label><input value={certData.reason} onChange={e => setCertData({ ...certData, reason: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold shadow-sm" /></div>}
                      </>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-muted-foreground">Remarks</label>
                      <textarea value={certData.remarks} onChange={e => setCertData({ ...certData, remarks: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold shadow-sm min-h-[100px]" />
                    </div>
                  </CardContent>
                </Card>
                <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl">
                   <p className="text-[10px] font-black text-amber-700 uppercase leading-relaxed text-center italic">Principal Notice: Official verification & signature required before physical distribution.</p>
                </div>
              </div>

              <div className="xl:col-span-8 flex flex-col bg-slate-200/50 rounded-3xl border border-slate-300/50 p-4 md:p-12 overflow-auto h-[calc(100vh-8rem)] min-h-[600px]">
                <div className="sticky top-0 mb-8 bg-white/80 backdrop-blur-md border border-slate-300 p-3 rounded-2xl flex items-center justify-center gap-6 z-10 shadow-sm w-fit mx-auto">
                   <div className="flex items-center gap-3">
                      <button onClick={() => setScale(Math.max(0.3, previewScale - 0.1))} className="p-2 hover:bg-slate-100 rounded-lg transition-colors border"><Search className="rotate-180" size={16} /></button>
                      <span className="text-[10px] font-black uppercase tracking-widest w-12 text-center">{Math.round(previewScale * 100)}%</span>
                      <button onClick={() => setScale(Math.min(1.5, previewScale + 0.1))} className="p-2 hover:bg-slate-100 rounded-lg transition-colors border"><Search size={16} /></button>
                   </div>
                   <div className="w-px h-6 bg-slate-200" />
                   <button onClick={() => setScale(0.6)} className="p-2 hover:bg-slate-100 rounded-lg transition-colors border flex items-center gap-2 px-3 text-[10px] font-black uppercase tracking-tighter"><RefreshCw size={14} /> Reset View</button>
                </div>

                <div className="flex flex-col items-center">
                   <div 
                     id="certificate-preview" 
                     className="relative flex flex-col bg-white shadow-2xl origin-top transition-transform duration-200" 
                     style={{ 
                       width: '210mm', minHeight: '297mm', height: selectedType === 'marksheet' ? '297mm' : undefined, maxHeight: selectedType === 'marksheet' ? '297mm' : undefined, overflow: selectedType === 'marksheet' ? 'hidden' : undefined, padding: selectedType === 'marksheet' ? '18mm 15mm 15mm 15mm' : '25mm 15mm 15mm 15mm', 
                       borderColor: 'transparent',
                       borderStyle: 'none',
                       borderWidth: '0px',
                       transform: `scale(${previewScale})`, marginBottom: `calc(297mm * ${previewScale} * -0.4)`, 
                       fontFamily: designConfig.fontStyle === 'serif' ? 'serif' : designConfig.fontStyle === 'mono' ? 'monospace' : 'sans-serif',
                       backgroundImage: selectedType === 'marksheet' ? 'url(/images/marksheet-bg.png)' : 'url(/images/custom-cert-bg.png)',
                       backgroundSize: '100% 100%',
                       backgroundPosition: 'center',
                       backgroundRepeat: 'no-repeat'
                     } as any}
                   >
                      {/* Strictly Pushed Corner Logo */}
                      <div className="absolute left-10 top-12">
                         <img 
                           src="/images/logo.png" 
                           alt="Logo" 
                           className="object-contain" 
                           style={{ width: '72px', height: '72px' }}
                         />
                      </div>

                      <div className={`flex flex-col border-b-2 w-full ${selectedType === 'marksheet' ? 'mt-2 mb-3 pb-3' : 'mt-10 mb-6 pb-4'}`} style={{ borderBottomColor: '#8a6d3b' }}>
                         <div className={`mb-3 relative w-full flex flex-col items-center justify-center min-h-[80px]`}>
                            <div className="text-center flex flex-col items-center w-full">
                               <p className="text-xs font-black uppercase tracking-widest text-[#0b2545]" style={{ marginBottom: selectedType === 'marksheet' ? '12px' : '4px' }}>
                                 UDISE - 09160313812
                               </p>
                               <h2 
                                 className={`text-[2.8125rem] text-[#8a6d3b] font-black tracking-tighter whitespace-nowrap`}
                                 style={{ fontFamily: '"Brush Script MT", cursive', textTransform: 'none' }}
                               >
                                 {user?.schoolName || "SCHOOL ERP"}
                               </h2>
                               <p className={`text-sm font-black uppercase tracking-widest mt-2 text-[#0b2545]/80`}>
                                 Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204
                               </p>
                            </div>
                         </div>
                         <div className={`w-full h-7 flex items-center justify-center font-black uppercase tracking-[0.2em] text-[10px] bg-[#0b2545] text-white`}>
                            {selectedType === 'marksheet' ? certData.term : CERTIFICATE_TYPES.find(t => t.id === selectedType)?.label}
                         </div>
                      </div>

                      <div className="flex gap-4 items-start mb-6">
                        <div className={`flex-1 grid grid-cols-3 gap-y-1 gap-x-4 text-[7px] p-3 rounded-xl border border-dashed border-[#0b2545]/30 bg-[#0b2545]/5 [&_p:first-child]:text-[6px]`}>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Student Name</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.name}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Father's Name</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.father_name || "N/A"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Mother's Name</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.mother_name || "N/A"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Roll Number</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.roll || "00"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Class / Section</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedClass?.name || selectedStudent?.class || "N/A"} / {selectedStudent?.section || selectedClass?.section || "N/A"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Religion / Caste</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.religion || "N/A"} / {selectedStudent?.caste_category || "N/A"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Admission No.</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.admission_number || "N/A"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Aadhar Card No.</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.aadhar_card_number || "N/A"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>PEN</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedStudent?.pen_number || "N/A"}</p></div>
                           <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Academic Session</p><p className={`font-black uppercase text-[#0b2545]`}>{certData.session || activeSession?.name || "2024-25"}</p></div>
                           <div className="space-y-0.5 col-span-2"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Address</p><p className={`font-black uppercase text-[#0b2545] leading-tight`}>{selectedStudent?.address || "N/A"}</p></div>
                        </div>
                        <div className={`w-28 h-32 rounded-xl border-2 border-[#0b2545]/30 overflow-hidden bg-white/5 flex-shrink-0 flex items-center justify-center`}>
                           {selectedStudent?.id_card_photo_url ? (
                              <img src={selectedStudent.id_card_photo_url} alt="Student" className="w-full h-full object-cover" />
                           ) : (
                              <User size={40} className="text-muted-foreground/30" />
                           )}
                        </div>
                      </div>

                      {selectedType === 'marksheet' ? (
                         <div className="flex-1 flex flex-col">
                            <table className="w-full border-collapse border-2" style={{ borderColor: navyBorderColor }}>
                               <thead style={{ backgroundColor: 'rgba(11, 37, 69, 0.12)' }}>
                                  <tr className={`text-center font-black uppercase text-[8px] text-[#0b2545]`}>
                                     <th className="border-2 p-1.5 text-left" style={{ borderColor: navyBorderColor }} rowSpan={2}>Subjects</th>
                                     <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} colSpan={4}>Exam Marks</th>
                                     <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} rowSpan={2}>Max</th>
                                     <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} rowSpan={2}>Total</th>
                                     <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} rowSpan={2}>Grade</th>
                                  </tr>
                                  <tr className={`text-center font-black uppercase text-[7px] text-[#0b2545]`}>
                                     <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Unit Test 1</th>
                                     <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Half</th>
                                     <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Unit Test 2</th>
                                     <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Final</th>
                                  </tr>
                               </thead>
                               <tbody className={`text-center text-[10px] font-bold uppercase text-[#0b2545]`}>
                                  {editableResults.map((res, idx) => (
                                     <tr key={idx}>
                                        <td className={`border-2 px-2 py-1 text-left font-black text-[9px] text-[#0b2545]/90`} style={{ borderColor: navyBorderColor }}>{res.subject}</td>
                                        <td className={`border-2 p-1 ${Number(res.unit_test_1 ?? res.quarterly) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.unit_test_1 ?? res.quarterly ?? 0}</td>
                                        <td className={`border-2 p-1 ${Number(res.half_yearly) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.half_yearly}</td>
                                        <td className={`border-2 p-1 ${Number(res.unit_test_2) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.unit_test_2 || 0}</td>
                                        <td className={`border-2 p-1 ${Number(res.final) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.final}</td>
                                        <td className="border-2 p-1" style={{ borderColor: navyBorderColor }}>{res.max_marks}</td>
                                        <td className={`border-2 p-1 font-black text-sm ${calculateSubjectTotal(res) < (Number(res.max_marks) * 0.33) ? 'text-rose-600' : 'text-[#0b2545]'}`} style={{ borderColor: navyBorderColor }}>{calculateSubjectTotal(res)}</td>
                                        <td className={`border-2 p-1 font-black ${calculateSubjectTotal(res) < (Number(res.max_marks) * 0.33) ? 'text-rose-600' : 'text-[#8a6d3b]'}`} style={{ borderColor: navyBorderColor }}>{calculateGrade(calculateSubjectTotal(res), res.max_marks)}</td>
                                     </tr>
                                  ))}
                               </tbody>
                               <tfoot className="border-2 font-black uppercase text-[10px]" style={{ borderColor: navyBorderColor, backgroundColor: 'rgba(11, 37, 69, 0.05)' }}>
                                  <tr className="text-[#0b2545]">
                                     <td className={`border-2 p-2 text-right text-[#0b2545]`} style={{ borderColor: navyBorderColor }}>Grand Total</td>
                                     <td className="border-2 p-2" style={{ borderColor: navyBorderColor }} colSpan={4}>-</td>
                                     <td className="border-2 p-2" style={{ borderColor: navyBorderColor }}>{calculateMaxMarks()}</td>
                                     <td className={`border-2 p-2 text-base text-[#0b2545]`} style={{ borderColor: navyBorderColor }}>{calculateTotalMarks()}</td>
                                     <td className={`border-2 p-2 text-[#0b2545]`} style={{ borderColor: navyBorderColor }}>{calculateOverallPercentage()}%</td>
                                  </tr>
                               </tfoot>
                            </table>

                            <div className="mt-4">
                               <div className="space-y-2">
                                  <div className={`p-2.5 rounded-xl border-2 border-dashed ${navyBorderClass} ${bgTintClass} w-fit`}>
                                     <p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Result Status</p>
                                     <p className={`text-lg font-black uppercase ${editableResults.every(r => calculateSubjectTotal(r) >= (Number(r.max_marks) * 0.33)) ? 'text-emerald-600' : 'text-rose-600'}`}>
                                        {editableResults.every(r => calculateSubjectTotal(r) >= (Number(r.max_marks) * 0.33)) ? 'PASSED' : 'FAILED'}
                                     </p>
                                  </div>
                               </div>
                            </div>
                         </div>
                      ) : (
                         <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 px-10">
                            <h3 className="text-4xl font-serif italic text-[#8a6d3b] mb-4">
                               {CERTIFICATE_TYPES.find(t => t.id === selectedType)?.label}
                            </h3>
                            
                            {selectedType === 'transfer' && (
                              <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                                This is to certify that <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedStudent?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedStudent?.name}</span>, 
                                {selectedStudent?.gender === 'Female' ? 'daughter' : 'son'} of <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedStudent?.father_name || "____________________"}</span>, 
                                was a bonafide student of Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204. During the academic session from <span className="font-black border-b border-[#0b2545]/30 px-1">{activeSession?.name || "__________"}</span>, 
                                the student remained disciplined, respectful, and academically sincere. As per the school records, {selectedStudent?.gender === 'Female' ? 'she' : 'he'} has successfully completed all required formalities and is hereby granted this Transfer Certificate on request. We wish the student continued success, bright opportunities, and a prosperous future ahead.
                              </p>
                            )}

                            {selectedType === 'bonafide' && (
                              <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                                This is to certify that <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedStudent?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedStudent?.name}</span> is a genuine and regular student of 
                                Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204, studying in Class <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedStudent?.class || "__________"}</span> during the academic session <span className="font-black border-b border-[#0b2545]/30 px-1">{activeSession?.name || "__________"}</span>. 
                                The student bears a good academic record and is known for positive conduct and active participation in school activities. This certificate is being issued upon request for official and educational purposes.
                              </p>
                            )}

                            {selectedType === 'character' && (
                              <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                                This is to certify that <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedStudent?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedStudent?.name}</span>, 
                                {selectedStudent?.gender === 'Female' ? 'daughter' : 'son'} of <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedStudent?.father_name || "____________________"}</span>, 
                                has been a student of Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204. Throughout the period of study, the student has maintained excellent moral character, disciplined behavior, respectful conduct, and a positive attitude toward teachers and fellow students. We found {selectedStudent?.gender === 'Female' ? 'her' : 'him'} sincere, responsible, and cooperative in academic as well as co-curricular activities. We wish {selectedStudent?.gender === 'Female' ? 'her' : 'him'} a successful and bright future ahead.
                              </p>
                            )}

                            {selectedType === 'achievement' && (
                              <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                                This certificate is proudly awarded to <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedStudent?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedStudent?.name}</span> in recognition of outstanding performance, dedication, creativity, and remarkable achievement in <span className="font-black border-b border-[#0b2545]/30 px-1">{certData.achievement || "____________________"}</span>. 
                                Your hard work, determination, and commitment have brought pride and excellence to Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204. May your passion and success continue to inspire everyone around you. Congratulations on your well-deserved achievement and best wishes for a brilliant future ahead.
                              </p>
                            )}
                         </div>
                      )}

                      <div id="signature-section" className={`mt-auto pt-6 ${isMarksheet ? 'text-[#0b2545]' : 'text-white'} flex justify-between items-end px-10 pb-4`}>
                         <div className="text-center space-y-1">
                           {teacherSign && <img src={teacherSign} alt="Teacher Signature" className="h-10 w-auto object-contain mx-auto mb-1" />}
                           <div className={`w-32 border-b-2 ${isMarksheet ? 'border-[#0b2545]/50' : 'border-amber-400'}`} />
                           <p className={`text-[9px] font-black uppercase ${isMarksheet ? 'text-[#0b2545]' : 'text-amber-400'}`}>Class Teacher</p>
                         </div>
                         <div className="text-center space-y-1">
                           {principalSign && <img src={principalSign} alt="Principal Signature" className="h-10 w-auto object-contain mx-auto mb-1" />}
                           <div className={`w-32 border-b-2 ${isMarksheet ? 'border-[#0b2545]/50' : 'border-amber-400'}`} />
                           <p className={`text-[9px] font-black uppercase ${isMarksheet ? 'text-[#0b2545]' : 'text-amber-400'}`}>Principal</p>
                         </div>
                      </div>

                      {designConfig.showWatermark && <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none"><img src="/images/logo.png" alt="Watermark" className="w-[500px] h-[500px] object-contain" /></div>}
                   </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Branding Modal */}
        {showBranding && (
           <div className="fixed inset-0 z-[80] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 overflow-y-auto">
              <Card className="w-full max-w-xl shadow-2xl border-none rounded-3xl overflow-hidden my-auto">
                 <div className="p-8 space-y-6">
                    <div className="flex items-center justify-between">
                       <h2 className="text-xl font-black uppercase flex items-center gap-2"><Palette size={20} /> Design & Branding</h2>
                       <button onClick={() => setShowBranding(false)} className="p-2 hover:bg-muted rounded-full"><X size={20} /></button>
                    </div>
                    
                    <form onSubmit={handleSaveBranding} className="space-y-6">
                       <div className="space-y-2">
                          <label className="text-xs font-black uppercase text-muted-foreground">School Logo</label>
                          <div onClick={() => fileInputRef.current?.click()} className="w-full h-32 border-2 border-dashed border-muted rounded-2xl flex flex-col items-center justify-center gap-2 hover:bg-muted/30 cursor-pointer overflow-hidden relative group transition-all">
                             <img src="/images/logo.png" alt="Logo" className="w-full h-full object-contain p-2" />
                          </div>
                          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                       </div>
                       
                       <div className="space-y-2">
                          <label className="text-xs font-black uppercase text-muted-foreground">Theme Color</label>
                          <div className="flex gap-3 items-center">
                             <input type="color" value={themeColor} onChange={e => setThemeColor(e.target.value)} className="w-12 h-12 rounded-lg cursor-pointer border-none bg-transparent" />
                             <input type="text" value={themeColor} onChange={e => setThemeColor(e.target.value)} className="flex-1 px-4 py-3 rounded-xl border bg-background font-bold text-sm uppercase" />
                          </div>
                       </div>

                       <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                             <label className="text-[10px] font-black uppercase text-muted-foreground">Border Style</label>
                             <select value={designConfig.borderStyle} onChange={e => setDesignConfig({...designConfig, borderStyle: e.target.value})} className="w-full p-2.5 rounded-xl border bg-background text-xs font-bold">
                                <option value="solid">Solid</option>
                                <option value="double">Double</option>
                                <option value="dashed">Dashed</option>
                             </select>
                          </div>
                          <div className="space-y-1.5">
                             <label className="text-[10px] font-black uppercase text-muted-foreground">Font Family</label>
                             <select value={designConfig.fontStyle} onChange={e => setDesignConfig({...designConfig, fontStyle: e.target.value})} className="w-full p-2.5 rounded-xl border bg-background text-xs font-bold">
                                <option value="sans">Modern Sans</option>
                                <option value="serif">Classic Serif</option>
                                <option value="mono">Technical Mono</option>
                             </select>
                          </div>
                       </div>

                       <div className="flex items-center gap-3 p-4 bg-muted/30 rounded-2xl">
                          <input type="checkbox" id="ruled" name="ruled" defaultChecked={designConfig.ruledStyle} onChange={e => setDesignConfig({...designConfig, ruledStyle: e.target.checked})} className="w-5 h-5 accent-primary" />
                          <label htmlFor="ruled" className="text-sm font-black uppercase cursor-pointer">Enable Ruled Background</label>
                       </div>

                       <button type="submit" disabled={isSubmitting} className="w-full py-4 bg-primary text-white font-black rounded-xl uppercase text-xs shadow-lg shadow-primary/20 hover:opacity-90 flex items-center justify-center gap-2">
                          {isSubmitting ? <Loader2 className="animate-spin" size={16} /> : "Save All Changes"}
                       </button>
                    </form>
                 </div>
              </Card>
           </div>
        )}

        {/* History / Verification Modal */}
        {(showHistory || showVerification) && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-4xl shadow-2xl h-[80vh] flex flex-col overflow-hidden rounded-3xl border-none">
              <CardHeader className="border-b flex flex-row items-center justify-between bg-muted/30">
                <div>
                  <CardTitle className="text-xl font-black uppercase">{showVerification ? 'Verify Marksheets' : 'Issue History'}</CardTitle>
                  <CardDescription>{showVerification ? 'Pending, rejected, and final issued marksheets' : 'Only final issued documents'}</CardDescription>
                </div>
                <button onClick={() => { setShowHistory(false); setShowVerification(false); }} className="p-2 hover:bg-secondary rounded-full transition-colors"><X size={20} /></button>
              </CardHeader>
              <CardContent className="p-0 flex-1 overflow-y-auto">
                {showHistory && <div className="p-4 bg-muted/20 border-b grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Certificate Type</label>
                    <select 
                      value={historyTypeFilter} 
                      onChange={e => setHistoryTypeFilter(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border bg-background text-xs font-bold outline-none"
                    >
                      <option value="all">All Documents</option>
                      {CERTIFICATE_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Class</label>
                    <select 
                      value={historyClassFilter} 
                      onChange={e => setHistoryClassFilter(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border bg-background text-xs font-bold outline-none"
                    >
                      <option value="all">All Classes</option>
                      {classes.map(c => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Issue Date</label>
                    <input 
                      type="date" 
                      value={historyDateFilter} 
                      onChange={e => setHistoryDateFilter(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border bg-background text-xs font-bold outline-none"
                    />
                  </div>
                </div>}
                {isCertsLoading ? <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></div> : (
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted/50 border-b text-[10px] font-black text-muted-foreground uppercase">
                      {showVerification ? (
                        <tr><th className="px-6 py-4">Ref No.</th><th className="px-6 py-4">Student</th><th className="px-6 py-4">Type</th><th className="px-6 py-4">Status</th><th className="px-6 py-4">Verification</th><th className="px-6 py-4 text-right">Action</th></tr>
                      ) : (
                        <tr><th className="px-6 py-4">Ref No.</th><th className="px-6 py-4">Student</th><th className="px-6 py-4">Type</th><th className="px-6 py-4">Status</th><th className="px-6 py-4 text-right">Action</th></tr>
                      )}
                    </thead>
                    <tbody className="divide-y">
                      {(showVerification ? verificationHistory : filteredHistory).length === 0 ? (
                        <tr><td colSpan={showVerification ? 6 : 5} className="px-6 py-20 text-center text-muted-foreground font-bold italic">No records match your filters</td></tr>
                      ) : (showVerification ? verificationHistory : filteredHistory).map((cert: any) => (
                        <tr key={cert.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-6 py-4 font-black text-primary">{cert.certificate_no}</td>
                          <td className="px-6 py-4 font-bold uppercase">{cert.student_name}</td>
                          <td className="px-6 py-4 uppercase font-black text-[10px]">{cert.certificate_type}</td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase ${cert.approval_status === 'pending' ? 'bg-amber-50 text-amber-700' : cert.approval_status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                              {cert.approval_status === 'pending' ? 'Pending Verify' : cert.approval_status === 'rejected' ? 'Rejected' : 'Final Issued'}
                            </span>
                          </td>
                          {showVerification && <td className="px-6 py-4">
                             {cert.approval_status === 'pending' ? (
                               <div className="flex items-center gap-2">
                                 <button 
                                    onClick={() => handleViewHistory(cert)}
                                    className="px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg flex items-center gap-1 text-[10px] font-black uppercase transition-all"
                                 >
                                    <Eye size={14} /> Verify / Edit
                                 </button>
                                 <button 
                                    onClick={() => handleReject(cert)}
                                    className="px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg flex items-center gap-1 text-[10px] font-black uppercase transition-all"
                                 >
                                    <X size={14} /> Reject
                                 </button>
                               </div>
                             ) : (
                               <span className="text-[10px] font-black uppercase text-muted-foreground">
                                 {cert.approval_status === 'rejected' ? (cert.rejection_reason || 'Rejected') : 'Verified'}
                               </span>
                             )}
                          </td>}
                          <td className="px-6 py-4 text-right flex items-center justify-end gap-2">
                             <button 
                                onClick={() => handleViewHistory(cert)}
                                className="px-3 py-1.5 bg-secondary text-foreground hover:bg-muted rounded-lg flex items-center gap-1 text-[10px] font-black uppercase transition-all"
                             >
                                <Eye size={14} /> View
                             </button>
                             {(!cert.approval_status || cert.approval_status === 'issued') && (
                               <button 
                                  onClick={() => handleReprint(cert)}
                                  className="px-3 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg flex items-center gap-1 text-[10px] font-black uppercase transition-all"
                               >
                                  <Download size={14} /> Download
                               </button>
                             )}
                             <button 
                                onClick={() => handleDelete(cert.id)}
                                className="px-3 py-1.5 bg-destructive/10 text-destructive hover:bg-destructive/20 rounded-lg flex items-center gap-1 text-[10px] font-black uppercase transition-all"
                             >
                                <Trash2 size={14} /> Delete
                             </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            @page { 
              size: A4 portrait; 
              margin: 0 !important; 
            }
            body, html { 
              margin: 0 !important; 
              padding: 0 !important; 
              width: 210mm !important;
              height: 297mm !important;
              overflow: hidden !important;
              background: white !important;
            }
            body * { 
              visibility: hidden !important; 
            }
            #certificate-preview, #certificate-preview * { 
              visibility: visible !important; 
            }
            #certificate-preview {
              position: fixed !important;
              top: 0 !important;
              left: 5mm !important;
              width: 200mm !important;
              height: 287mm !important;
              min-height: 287mm !important;
              margin: 0 !important;
              padding: ${selectedType === 'marksheet' ? '18mm 15mm 30mm 15mm' : '35mm 15mm 40mm 15mm'} !important;
              border: none !important;
              box-shadow: none !important;
              transform: scale(0.95) !important;
              transform-origin: top center !important;
              z-index: 9999999 !important;
              background-image: url(${selectedType === 'marksheet' ? '/images/marksheet-bg.png' : '/images/custom-cert-bg.png'}) !important;
              background-size: 100% 100% !important;
              background-position: center center !important;
              background-repeat: no-repeat !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              display: flex !important;
              flex-direction: column !important;
              justify-content: flex-start !important;
            }
            #certificate-preview .flex-1 {
              flex: 1 !important;
              display: flex !important;
              flex-direction: column !important;
              justify-content: ${selectedType === 'marksheet' ? 'flex-start' : 'center'} !important;
              align-items: center !important;
            }
            #certificate-preview .grid {
              display: grid !important;
            }
            #certificate-preview tr {
              break-inside: avoid !important;
              page-break-inside: avoid !important;
            }
            #signature-section {
              position: absolute !important;
              bottom: ${selectedType === 'marksheet' ? '10mm' : '25mm'} !important;
              left: 0 !important;
              right: 0 !important;
              padding: 0 15mm !important;
              margin-top: 0 !important;
            }
          }
        ` }} />
      </div>
    </DashboardLayout>
  )
}
