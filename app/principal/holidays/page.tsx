"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { 
  Calendar, Plus, Trash2, Loader2, Info, AlertTriangle, 
  Users, GraduationCap, Clock, CheckCircle2 
} from "lucide-react"
import { useAuthStore, useHolidayStore } from "@/lib/store"
import { toast } from "sonner"

export default function ManageHolidaysPage() {
  const { user } = useAuthStore()
  const { holidays, isLoading, fetchHolidays, addHoliday, deleteHoliday, subscribe } = useHolidayStore()
  
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()),
    title: "",
    description: "",
    type: "all" as "students" | "all"
  })

  useEffect(() => {
    if (user?.schoolId) {
      fetchHolidays(user.schoolId)
      return subscribe(user.schoolId)
    }
  }, [user?.schoolId, fetchHolidays, subscribe])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !formData.title || !formData.date) return

    // Check if it's Sunday
    const selectedDate = new Date(formData.date)
    if (selectedDate.getDay() === 0) {
      toast.error("Sundays are already marked as holidays automatically.")
      return
    }

    setIsSubmitting(true)
    const success = await addHoliday({
      ...formData,
      school_id: user.schoolId
    })

    if (success) {
      toast.success("Holiday added successfully")
      setFormData({
        date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()),
        title: "",
        description: "",
        type: "all"
      })
    } else {
      toast.error("Failed to add holiday. Date might already be marked.")
    }
    setIsSubmitting(false)
  }

  const handleDelete = async (id: string, title: string) => {
    if (window.confirm(`Are you sure you want to remove the holiday: ${title}?`)) {
      const success = await deleteHoliday(id)
      if (success) toast.success("Holiday removed")
      else toast.error("Failed to remove holiday")
    }
  }

  // Filter future holidays
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
  const upcomingHolidays = holidays.filter(h => h.date >= today)
  const pastHolidays = holidays.filter(h => h.date < today).reverse()

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6 pb-10">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Manage Holidays</h1>
          <p className="text-sm text-muted-foreground font-medium">Configure school-wide and student-specific holidays</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Add Holiday Form */}
          <div className="lg:col-span-1">
            <Card className="border-primary/20 sticky top-6">
              <CardHeader className="bg-primary/5 border-b pb-4">
                <CardTitle className="text-sm font-bold uppercase flex items-center gap-2">
                  <Plus size={18} className="text-primary" /> Add New Holiday
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Holiday Date</label>
                    <input 
                      type="date" 
                      required
                      value={formData.date}
                      onChange={e => setFormData({ ...formData, date: e.target.value })}
                      className="w-full px-4 py-2.5 bg-secondary/30 border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 font-bold text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Holiday Title</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Holi Festival"
                      value={formData.title}
                      onChange={e => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-4 py-2.5 bg-secondary/30 border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 font-bold text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Description (Optional)</label>
                    <textarea 
                      placeholder="Enter details..."
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-4 py-2.5 bg-secondary/30 border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 font-medium text-sm min-h-[80px] resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Holiday Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, type: 'all' })}
                        className={`py-2 px-3 rounded-xl text-[10px] font-black uppercase transition-all flex flex-col items-center gap-1 border-2
                          ${formData.type === 'all' 
                            ? 'bg-primary/10 border-primary text-primary' 
                            : 'bg-secondary/30 border-transparent text-muted-foreground hover:bg-secondary/50'}`}
                      >
                        <Users size={16} /> For All Staff & Students
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, type: 'students' })}
                        className={`py-2 px-3 rounded-xl text-[10px] font-black uppercase transition-all flex flex-col items-center gap-1 border-2
                          ${formData.type === 'students' 
                            ? 'bg-amber-100 border-amber-500 text-amber-700' 
                            : 'bg-secondary/30 border-transparent text-muted-foreground hover:bg-secondary/50'}`}
                      >
                        <GraduationCap size={16} /> Only For Students
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 bg-primary text-primary-foreground font-black uppercase tracking-widest text-xs rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                  >
                    {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />}
                    Submit Holiday
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Holiday List */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader className="border-b pb-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-bold flex items-center gap-2 uppercase tracking-tight">
                    <Calendar size={20} className="text-primary" /> Upcoming Holidays
                  </CardTitle>
                  <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full uppercase">
                    {upcomingHolidays.length} Future
                  </span>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {upcomingHolidays.length === 0 ? (
                    <div className="py-12 text-center text-muted-foreground">
                      <Clock className="mx-auto mb-2 opacity-20" size={40} />
                      <p className="font-bold uppercase text-xs tracking-widest">No upcoming holidays scheduled</p>
                    </div>
                  ) : (
                    upcomingHolidays.map(h => (
                      <div key={h.id} className="p-4 flex items-center justify-between hover:bg-secondary/10 transition-colors group">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-primary/5 flex flex-col items-center justify-center border-2 border-primary/10">
                            <span className="text-[8px] font-black uppercase text-primary leading-none">
                              {new Date(h.date).toLocaleDateString('en-US', { month: 'short' })}
                            </span>
                            <span className="text-lg font-black text-foreground">
                              {new Date(h.date).getDate()}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-black text-sm uppercase tracking-tight">{h.title}</h4>
                              {h.type === 'students' ? (
                                <span className="text-[8px] font-black bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded uppercase">Students Only</span>
                              ) : (
                                <span className="text-[8px] font-black bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded uppercase">All Staff</span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground font-medium line-clamp-1">{h.description || "No description provided."}</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => handleDelete(h.id, h.title)}
                          className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            {pastHolidays.length > 0 && (
              <Card className="opacity-60 border-dashed">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold uppercase text-muted-foreground">History (Past Holidays)</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-dashed">
                    {pastHolidays.slice(0, 5).map(h => (
                      <div key={h.id} className="p-3 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-muted-foreground">
                            {new Date(h.date).toLocaleDateString('en-GB')}
                          </span>
                          <span className="font-bold uppercase tracking-widest">{h.title}</span>
                        </div>
                        <span className="text-[9px] font-black uppercase text-muted-foreground/50">Completed</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100 flex gap-4">
              <Info className="text-blue-500 shrink-0" size={20} />
              <div className="space-y-1">
                <p className="text-xs font-black text-blue-800 uppercase tracking-widest leading-none">Automatic Rules</p>
                <p className="text-[10px] text-blue-700 font-medium leading-relaxed italic">
                  Sundays are recognized as Holidays automatically by the system. You do not need to add them manually. All "For All" holidays will automatically update staff and student attendance records.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
