"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { MessageSquare, CheckCircle2, Clock, X, Send, Loader2, User, ChevronRight, Phone, MapPin, GraduationCap, Layers } from "lucide-react"
import { useComplaintStore, useAuthStore } from "@/lib/store"
import { toast } from "sonner"

export default function SchoolComplaintsPage() {
  const { user } = useAuthStore()
  const { complaints, isLoading, fetchComplaints, resolveComplaint, subscribe } = useComplaintStore()
  
  const [filter, setFilter] = useState("all")
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null)
  const [resolutionMessage, setResolutionMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (user?.schoolId && user?.id) {
      fetchComplaints(user.schoolId, user.id, undefined, 'principal')
      const unsub = subscribe(user.schoolId, user.id, undefined, 'principal')
      return () => unsub()
    }
  }, [user?.schoolId, user?.id, fetchComplaints, subscribe])

  const filtered = filter === "all" ? complaints : complaints.filter((c) => c.status === filter)

  const handleResolve = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedComplaint) return
    
    setIsSubmitting(true)
    const success = await resolveComplaint(selectedComplaint.id, resolutionMessage)
    if (success) {
      setSelectedComplaint(null)
      setResolutionMessage("")
    }
    setIsSubmitting(false)
  }

  const openDetails = (c: any) => {
    setSelectedComplaint(c)
  }

  const statusColors: any = {
    pending: "bg-orange-100 text-orange-700",
    resolved: "bg-emerald-100 text-emerald-700",
    open: "bg-blue-100 text-blue-700",
    "in-progress": "bg-purple-100 text-purple-700"
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Complaints Management</h1>
            <p className="text-sm text-muted-foreground font-medium">Review and resolve feedback from parents and students</p>
          </div>
          <div className="flex items-center gap-2 bg-card border-2 border-border p-1 rounded-xl">
            {["all", "pending", "resolved"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filter === f ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-2 border-border/40 shadow-none">
            <CardContent className="pt-6">
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Total Received</p>
              <p className="text-3xl font-black text-foreground mt-1">{complaints.length}</p>
            </CardContent>
          </Card>
          <Card className="border-2 border-orange-100 bg-orange-50/30 shadow-none">
            <CardContent className="pt-6">
              <p className="text-[10px] font-black text-orange-800 uppercase tracking-widest">Pending</p>
              <p className="text-3xl font-black text-orange-600 mt-1">{complaints.filter(c => c.status === "pending" || c.status === "open").length}</p>
            </CardContent>
          </Card>
          <Card className="border-2 border-emerald-100 bg-emerald-50/30 shadow-none">
            <CardContent className="pt-6">
              <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Resolved</p>
              <p className="text-3xl font-black text-emerald-600 mt-1">{complaints.filter(c => c.status === "resolved").length}</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {isLoading ? (
            <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={32} /></div>
          ) : filtered.length === 0 ? (
            <div className="py-20 text-center border-2 border-dashed rounded-2xl opacity-50">
              <MessageSquare size={48} className="mx-auto text-muted-foreground mb-4" />
              <p className="font-bold italic">No complaints matching your filter.</p>
            </div>
          ) : filtered.map((c) => (
            <Card key={c.id} className="border-2 border-border/40 shadow-none hover:border-primary/30 transition-all overflow-hidden">
              <CardHeader className="pb-4 border-b bg-muted/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden border-2 border-white shadow-inner shrink-0 ${statusColors[c.status]}`}>
                      {c.from_avatar ? (
                        <img src={c.from_avatar} alt={c.from_name} className="w-full h-full object-cover" />
                      ) : (
                        <MessageSquare size={24} />
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-lg font-black uppercase tracking-tight">{c.subject}</CardTitle>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-1">
                        <span className="flex items-center gap-1">
                          {c.from_avatar ? (
                             <div className="w-3 h-3 rounded-full overflow-hidden border border-primary/20">
                               <img src={c.from_avatar} className="w-full h-full object-cover" />
                             </div>
                          ) : (
                            <User size={12} className="text-primary" />
                          )}
                          From: {c.from_name}
                        </span>                        <span className="text-border">|</span>
                        <span>{c.category}</span>
                        <span className="text-border">|</span>
                        <span className="flex items-center gap-1"><Clock size={12} /> {new Date(c.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => openDetails(c)}
                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all shadow-lg ${c.status === 'resolved' ? 'bg-secondary text-muted-foreground' : 'bg-primary text-primary-foreground shadow-primary/20'}`}
                  >
                    {c.status === 'resolved' ? 'View Details' : 'Resolve Concern'}
                  </button>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row gap-6">
                    <div className="flex-1 space-y-4">
                        <div className="p-4 bg-secondary/20 rounded-2xl border-2 border-border/50">
                            <p className="text-sm text-foreground font-medium leading-relaxed whitespace-pre-wrap">{c.message}</p>
                        </div>
                        {c.target_name && (
                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">
                                Directed to: <span className="text-primary">{c.target_name} ({c.target_role})</span>
                            </p>
                        )}
                    </div>
                    <div className="w-full md:w-64 space-y-3">
                        <div className="p-3 bg-card border border-border/50 rounded-xl flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 overflow-hidden flex items-center justify-center shrink-0 border border-primary/20">
                              {c.student_photo ? (
                                <img src={c.student_photo} alt={c.student_name} className="w-full h-full object-cover" />
                              ) : (
                                <GraduationCap size={16} className="text-primary" />
                              )}
                            </div>
                            <div>
                              <p className="text-[8px] font-black text-muted-foreground uppercase">Student Context</p>
                              <p className="text-xs font-bold text-foreground">{c.student_name}</p>
                              <p className="text-[10px] font-medium text-muted-foreground">Class {c.student_class}</p>
                            </div>
                        </div>
                        <div className="p-3 bg-card border border-border/50 rounded-xl flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 overflow-hidden flex items-center justify-center shrink-0 border border-primary/20">
                              {c.from_avatar ? (
                                <img src={c.from_avatar} alt={c.from_name} className="w-full h-full object-cover" />
                              ) : (
                                <User size={16} className="text-primary" />
                              )}
                            </div>
                            <div>
                                <p className="text-[8px] font-black text-muted-foreground uppercase">Parent Contact</p>
                                <p className="text-[10px] font-bold text-foreground flex items-center gap-2"><Phone size={10} /> {c.from_phone}</p>
                            </div>
                        </div>
                    </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Global Details & Resolution Modal */}
        {selectedComplaint && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-2xl border-2 border-border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between border-b bg-card p-6">
                <div>
                  <CardTitle className="text-xl font-black uppercase tracking-tight">{selectedComplaint.subject}</CardTitle>
                  <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mt-1">Status: {selectedComplaint.status}</p>
                </div>
                <button onClick={() => setSelectedComplaint(null)} className="p-2 hover:bg-secondary rounded-lg transition-colors"><X size={20} /></button>
              </CardHeader>
              <CardContent className="p-0 overflow-y-auto">
                <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-secondary/30 rounded-2xl border border-border/50 flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 overflow-hidden flex items-center justify-center shrink-0 border border-primary/20">
                        {selectedComplaint.from_avatar ? (
                          <img src={selectedComplaint.from_avatar} alt={selectedComplaint.from_name} className="w-full h-full object-cover" />
                        ) : (
                          <User size={24} className="text-primary" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-2">Parent Information</p>
                        <div className="space-y-1.5">
                          <div className="text-xs font-bold text-foreground">{selectedComplaint.from_name}</div>
                          <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground"><Phone size={10} /> {selectedComplaint.from_phone}</div>
                          <div className="flex items-start gap-2 text-[10px] font-bold text-muted-foreground"><MapPin size={10} className="mt-0.5" /> {selectedComplaint.from_address}</div>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 bg-secondary/30 rounded-2xl border border-border/50 flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 overflow-hidden flex items-center justify-center shrink-0 border border-primary/20">
                        {selectedComplaint.student_photo ? (
                          <img src={selectedComplaint.student_photo} alt={selectedComplaint.student_name} className="w-full h-full object-cover" />
                        ) : (
                          <GraduationCap size={24} className="text-primary" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-2">Student Information</p>
                        <div className="space-y-1.5">
                          <div className="text-xs font-bold text-foreground">{selectedComplaint.student_name}</div>
                          <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground"><Layers size={10} /> Class {selectedComplaint.student_class}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Message Content</p>
                    <div className="p-4 bg-primary/5 rounded-2xl border-2 border-primary/10">
                      <p className="text-sm text-foreground font-medium leading-relaxed">{selectedComplaint.message}</p>
                    </div>
                  </div>

                  {selectedComplaint.status === 'resolved' ? (
                    <div className="space-y-2 animate-in slide-in-from-top-2">
                      <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Resolution Summary</p>
                      <div className="p-4 bg-emerald-50 rounded-2xl border-2 border-emerald-100">
                        <p className="text-sm text-emerald-900 font-bold italic">"{selectedComplaint.resolution_message}"</p>
                        <p className="text-[8px] font-black text-emerald-600 mt-2 uppercase text-right">Resolved on {new Date(selectedComplaint.resolved_at).toLocaleString()}</p>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleResolve} className="space-y-4 pt-4 border-t border-dashed">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Action Taken / Solution <span className="text-red-500">*</span></label>
                        <textarea 
                          required
                          placeholder="Detail the steps taken to resolve this concern..."
                          rows={4}
                          value={resolutionMessage}
                          onChange={(e) => setResolutionMessage(e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border-2 border-border bg-card text-sm font-bold outline-none focus:border-primary transition-all resize-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSubmitting || !resolutionMessage.trim()}
                        className="w-full py-4 rounded-xl bg-emerald-600 text-white text-sm font-black uppercase hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-100 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <CheckCircle2 size={20} />}
                        Complete Resolution
                      </button>
                    </form>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
