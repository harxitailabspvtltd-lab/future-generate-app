"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Search, Plus, Eye, CheckCircle, XCircle, Clock, FileText, Calendar, UserCheck, Loader2, X, Filter, Download } from "lucide-react"
import { useAdmissionStore, useAuthStore, useSessionStore, AdmissionApplication } from "@/lib/store"
import { toast } from "sonner"

export default function AdmissionsPage() {
  const { applications, isLoading, fetchApplications, updateApplicationStatus, scheduleExam, recordExamMarks, verifyDocument, fetchApplicationDetails, subscribe } = useAdmissionStore()
  const { user } = useAuthStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [selectedApp, setSelectedApp] = useState<AdmissionApplication | null>(null)
  const [appDetails, setAppDetails] = useState<any>(null)
  const [isLoadingDetails, setIsLoadingDetails] = useState(false)
  const [showExamModal, setShowExamModal] = useState(false)
  const [examData, setExamData] = useState({ date: "", venue: "", maxMarks: 100 })
  const [showMarksModal, setShowMarksModal] = useState(false)
  const [obtainedMarks, setObtainedMarks] = useState(0)

  useEffect(() => {
    if (user?.schoolId) {
      fetchApplications(user.schoolId)
      fetchActiveSession(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId])

  const handleSelectApp = async (app: AdmissionApplication) => {
    setSelectedApp(app)
    setIsLoadingDetails(true)
    const details = await fetchApplicationDetails(app.id)
    setAppDetails(details)
    setIsLoadingDetails(false)
  }

  const handleUpdateStatus = async (status: AdmissionApplication['status']) => {
    if (!selectedApp) return
    const success = await updateApplicationStatus(selectedApp.id, status)
    if (success) {
      toast.success(`Application marked as ${status}`)
      setSelectedApp({ ...selectedApp, status })
    }
  }

  const handleScheduleExam = async () => {
    if (!selectedApp || !user?.schoolId) return
    const success = await scheduleExam({
      school_id: user.schoolId,
      application_id: selectedApp.id,
      exam_date: examData.date,
      venue: examData.venue,
      max_marks: examData.maxMarks
    })
    if (success) {
      toast.success("Exam scheduled successfully")
      setShowExamModal(false)
      handleSelectApp(selectedApp)
    }
  }

  const handleRecordMarks = async () => {
    if (!appDetails?.exams[0]) return
    const success = await recordExamMarks(appDetails.exams[0].id, obtainedMarks)
    if (success) {
      toast.success("Exam marks recorded")
      setShowMarksModal(false)
      handleSelectApp(selectedApp!)
    }
  }

  const handleVerifyDoc = async (docId: string, isVerified: boolean) => {
    const success = await verifyDocument(docId, isVerified)
    if (success) {
      toast.success(isVerified ? "Document verified" : "Document rejected")
      handleSelectApp(selectedApp!)
    }
  }

  const filtered = applications.filter(app => {
    const name = `${app.first_name} ${app.last_name}`.toLowerCase()
    const matchesSearch = name.includes(search.toLowerCase()) || app.phone.includes(search)
    const matchesStatus = statusFilter === "all" || app.status === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tighter">Admission Management</h1>
            <p className="text-sm text-muted-foreground">Manage new applications and admission workflow</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary text-foreground text-sm font-bold hover:bg-secondary/80 transition-colors">
              <Download size={16} /> Export
            </button>
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors">
              <Plus size={16} /> New Application
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Applications", value: applications.length, icon: FileText, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "Pending Review", value: applications.filter(a => a.status === 'Pending').length, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
            { label: "Waitlisted", value: applications.filter(a => a.status === 'Waitlisted').length, icon: Filter, color: "text-purple-600", bg: "bg-purple-50" },
            { label: "Admitted", value: applications.filter(a => a.status === 'Admitted').length, icon: UserCheck, color: "text-emerald-600", bg: "bg-emerald-50" },
          ].map((stat, i) => (
            <Card key={i} className="border-none shadow-sm">
              <CardContent className="p-6 flex items-center gap-4">
                <div className={`p-3 rounded-2xl ${stat.bg} ${stat.color}`}>
                  <stat.icon size={24} />
                </div>
                <div>
                  <p className="text-2xl font-black">{stat.value}</p>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filters */}
        <Card className="border-none shadow-sm">
          <CardContent className="p-4 flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
              <input 
                type="text" 
                placeholder="Search by name or phone..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <select 
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-bold"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Exam Scheduled">Exam Scheduled</option>
              <option value="Verified">Verified</option>
              <option value="Approved">Approved</option>
              <option value="Waitlisted">Waitlisted</option>
              <option value="Rejected">Rejected</option>
              <option value="Admitted">Admitted</option>
            </select>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="border-none shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] tracking-widest border-b">
                <tr>
                  <th className="px-6 py-4">Applicant</th>
                  <th className="px-6 py-4">Class</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {isLoading ? (
                  <tr><td colSpan={6} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={6} className="py-20 text-center font-bold text-muted-foreground">No applications found</td></tr>
                ) : (
                  filtered.map(app => (
                    <tr key={app.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4 font-bold">{app.first_name} {app.last_name}</td>
                      <td className="px-6 py-4 font-medium text-muted-foreground">Class {app.applying_for_class}</td>
                      <td className="px-6 py-4 font-medium">{app.phone}</td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                          app.status === 'Approved' ? 'bg-emerald-100 text-emerald-700' :
                          app.status === 'Rejected' ? 'bg-destructive/10 text-destructive' :
                          app.status === 'Waitlisted' ? 'bg-purple-100 text-purple-700' :
                          'bg-amber-100 text-amber-700'
                        }`}>
                          {app.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs font-medium text-muted-foreground">
                        {new Date(app.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => handleSelectApp(app)}
                          className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Application Detail View */}
        {selectedApp && (
          <div className="fixed inset-0 z-[60] flex items-center justify-end bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-2xl h-full bg-card shadow-2xl animate-in slide-in-from-right duration-300 border-l flex flex-col">
              <div className="p-6 border-b flex items-center justify-between bg-card sticky top-0 z-10">
                <div>
                  <h3 className="text-xl font-black tracking-tighter">{selectedApp.first_name} {selectedApp.last_name}</h3>
                  <p className="text-xs font-bold text-muted-foreground uppercase">Application ID: {selectedApp.id.slice(0, 8)}</p>
                </div>
                <button onClick={() => setSelectedApp(null)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-8">
                {/* Status Update Bar */}
                <div className="flex items-center gap-2 flex-wrap border-b pb-6">
                  <button onClick={() => setShowExamModal(true)} className="flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-blue-700 text-[10px] font-black uppercase rounded-lg hover:bg-blue-200 transition-colors">
                    <Calendar size={12} /> Schedule Exam
                  </button>
                  <button onClick={() => handleUpdateStatus('Verified')} className="flex items-center gap-2 px-3 py-1.5 bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase rounded-lg hover:bg-indigo-200 transition-colors">
                    <CheckCircle size={12} /> Mark Verified
                  </button>
                  <button onClick={() => handleUpdateStatus('Approved')} className="flex items-center gap-2 px-3 py-1.5 bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase rounded-lg hover:bg-emerald-200 transition-colors">
                    <UserCheck size={12} /> Approve
                  </button>
                  <button onClick={() => handleUpdateStatus('Waitlisted')} className="flex items-center gap-2 px-3 py-1.5 bg-purple-100 text-purple-700 text-[10px] font-black uppercase rounded-lg hover:bg-purple-200 transition-colors">
                    <Clock size={12} /> Waitlist
                  </button>
                  <button onClick={() => handleUpdateStatus('Rejected')} className="flex items-center gap-2 px-3 py-1.5 bg-red-100 text-red-700 text-[10px] font-black uppercase rounded-lg hover:bg-red-200 transition-colors">
                    <XCircle size={12} /> Reject
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Student Info</h4>
                    <div className="space-y-2">
                      <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Gender:</span> {selectedApp.gender}</p>
                      <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">DOB:</span> {selectedApp.dob}</p>
                      <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Class:</span> {selectedApp.applying_for_class}</p>
                      <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Phone:</span> {selectedApp.phone}</p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Parents</h4>
                    <div className="space-y-2">
                      <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Father:</span> {selectedApp.father_name}</p>
                      <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Mother:</span> {selectedApp.mother_name}</p>
                    </div>
                  </div>
                </div>

                {/* Exams Section */}
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Entrance Exam</h4>
                  {isLoadingDetails ? <Loader2 className="animate-spin mx-auto" /> : appDetails?.exams.length === 0 ? (
                    <p className="text-xs italic text-muted-foreground">No exam scheduled yet.</p>
                  ) : (
                    <div className="p-4 rounded-2xl bg-muted/30 border space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-black">{appDetails.exams[0].venue || "Exam Center"}</p>
                          <p className="text-[10px] font-bold text-muted-foreground">{new Date(appDetails.exams[0].exam_date).toLocaleString()}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${appDetails.exams[0].status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                          {appDetails.exams[0].status}
                        </span>
                      </div>
                      {appDetails.exams[0].status === 'Completed' ? (
                        <div className="pt-2 border-t flex items-center justify-between">
                          <p className="text-xs font-bold uppercase tracking-tight text-muted-foreground">Exam Score</p>
                          <p className="text-xl font-black text-primary">{appDetails.exams[0].obtained_marks} / {appDetails.exams[0].max_marks}</p>
                        </div>
                      ) : (
                        <button onClick={() => setShowMarksModal(true)} className="w-full py-2 bg-primary text-primary-foreground text-[10px] font-black uppercase rounded-lg">Record Marks</button>
                      )}
                    </div>
                  )}
                </div>

                {/* Documents Section */}
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Document Verification</h4>
                  {isLoadingDetails ? <Loader2 className="animate-spin mx-auto" /> : appDetails?.documents.length === 0 ? (
                    <p className="text-xs italic text-muted-foreground">No documents uploaded.</p>
                  ) : (
                    <div className="space-y-3">
                      {appDetails.documents.map((doc: any) => (
                        <div key={doc.id} className="p-4 rounded-2xl border flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <FileText size={20} className="text-primary" />
                            <div>
                              <p className="text-sm font-black">{doc.document_name}</p>
                              <a href={doc.file_url} target="_blank" className="text-[10px] font-black text-primary uppercase underline">View Document</a>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {doc.is_verified ? (
                              <span className="flex items-center gap-1 text-[10px] font-black uppercase text-emerald-600">
                                <CheckCircle size={14} /> Verified
                              </span>
                            ) : (
                              <>
                                <button onClick={() => handleVerifyDoc(doc.id, true)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"><CheckCircle size={20} /></button>
                                <button onClick={() => handleVerifyDoc(doc.id, false)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><XCircle size={20} /></button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Schedule Exam Modal */}
        {showExamModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-xl font-black">Schedule Exam</CardTitle>
                <button onClick={() => setShowExamModal(false)}><X size={20} /></button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Date & Time</label>
                  <input type="datetime-local" value={examData.date} onChange={e => setExamData({ ...examData, date: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Venue / Link</label>
                  <input type="text" value={examData.venue} onChange={e => setExamData({ ...examData, venue: e.target.value })} placeholder="Room 101 or Online Link" className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none" />
                </div>
                <button onClick={handleScheduleExam} className="w-full py-3 bg-primary text-white font-black text-sm rounded-xl">Confirm Schedule</button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Record Marks Modal */}
        {showMarksModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-xl font-black">Record Entrance Marks</CardTitle>
                <button onClick={() => setShowMarksModal(false)}><X size={20} /></button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Obtained Marks</label>
                  <input type="number" value={obtainedMarks} onChange={e => setObtainedMarks(Number(e.target.value))} className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none text-2xl font-black text-center" />
                  <p className="text-[10px] text-center font-bold text-muted-foreground uppercase mt-2">Maximum Marks: {appDetails?.exams[0]?.max_marks}</p>
                </div>
                <button onClick={handleRecordMarks} className="w-full py-3 bg-primary text-white font-black text-sm rounded-xl">Save Marks</button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
