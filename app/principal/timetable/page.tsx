"use client"

import React, { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, Plus, Save, Loader2, BookOpen, User, Users, X, Settings, Coffee, Pencil } from "lucide-react"
import { useTimetableStore, useClassStore, useTeacherStore, useAuthStore } from "@/lib/store"
import { toast } from "sonner"

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function PrincipalTimetablePage() {
  const { user, updateSchoolPeriods, updateSchoolTimetableSettings } = useAuthStore()
  const { entries, isLoading, fetchTimetable, fetchTeacherTimetable, fetchAssistantTimetable, addEntry, updateEntry, deleteEntry, subscribe } = useTimetableStore()
  const { classes, fetchClasses } = useClassStore()
  const { teachers, assistants, fetchTeachers } = useTeacherStore()

  const [activeView, setActiveTab] = useState<'class' | 'teacher' | 'assistant'>('class')
  const [selectedId, setSelectedId] = useState<string>("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Settings state
  const [settings, setSettings] = useState({
    periodsPerDay: user?.periodsPerDay || 8,
    schoolStartTime: user?.schoolStartTime?.substring(0, 5) || "08:00",
    periodDuration: user?.periodDuration || 45,
    lunchDuration: user?.lunchDuration || 30
  })

  const [formData, setFormData] = useState({
    day: "Monday",
    period: 1,
    subject: "",
    teacherId: "",
    assistantId: "",
    classId: ""
  })

  useEffect(() => {
    if (user?.schoolId) {
      fetchClasses(user.schoolId)
      fetchTeachers(user.schoolId)
      
      const cid = activeView === 'class' ? selectedId : undefined
      const tid = activeView === 'teacher' ? selectedId : undefined
      const aid = activeView === 'assistant' ? selectedId : undefined
      
      const unsub = subscribe(user.schoolId, cid, tid, aid)
      
      setSettings({
        periodsPerDay: user.periodsPerDay || 8,
        schoolStartTime: user.schoolStartTime?.substring(0, 5) || "08:00",
        periodDuration: user.periodDuration || 45,
        lunchDuration: user.lunchDuration || 30
      })

      return () => unsub()
    }
  }, [user?.schoolId, user?.periodsPerDay, user?.schoolStartTime, user?.periodDuration, user?.lunchDuration, selectedId, activeView])

  useEffect(() => {
    if (user?.schoolId && selectedId) {
      if (activeView === 'class') fetchTimetable(user.schoolId, selectedId)
      if (activeView === 'teacher') fetchTeacherTimetable(user.schoolId, selectedId)
      if (activeView === 'assistant') fetchAssistantTimetable(user.schoolId, selectedId)
    }
  }, [selectedId, activeView, user?.schoolId])

  const getTimeForPeriod = (periodNum: number) => {
    const parts = (settings.schoolStartTime || "08:00").split(':')
    const startH = parseInt(parts[0]) || 0
    const startM = parseInt(parts[1]) || 0
    const periodDuration = settings.periodDuration || 0
    const lunchDuration = settings.lunchDuration || 0
    const periodCount = settings.periodsPerDay || 0
    const lunchAfter = Math.ceil(periodCount / 2)
    
    let totalMinutesPassed = 0
    for (let i = 1; i < periodNum; i++) {
      totalMinutesPassed += periodDuration
      if (i === lunchAfter) totalMinutesPassed += lunchDuration
    }

    const periodStartTotal = (startH * 60) + startM + totalMinutesPassed
    const periodEndTotal = periodStartTotal + periodDuration

    const formatToHHMMSS = (totalMin: number) => {
      const h = Math.floor(totalMin / 60) % 24
      const m = totalMin % 60
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:00`
    }

    const formatTime = (totalMin: number) => {
      const h = Math.floor(totalMin / 60) % 24
      const m = totalMin % 60
      const ampm = h >= 12 ? 'PM' : 'AM'
      const displayH = h % 12 || 12
      return `${displayH.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`
    }

    return {
      display: `${formatTime(periodStartTotal)} - ${formatTime(periodEndTotal)}`,
      start: formatTime(periodStartTotal),
      end: formatTime(periodEndTotal),
      rawStart: formatToHHMMSS(periodStartTotal),
      rawEnd: formatToHHMMSS(periodEndTotal),
      isLunchNext: periodNum === lunchAfter,
      lunchDisplay: periodNum === lunchAfter ? `${formatTime(periodEndTotal)} - ${formatTime(periodEndTotal + lunchDuration)}` : null
    }
  }

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    const pSuccess = await updateSchoolPeriods(settings.periodsPerDay)
    const sSuccess = await updateSchoolTimetableSettings({
      periodDuration: settings.periodDuration,
      lunchDuration: settings.lunchDuration,
      schoolStartTime: settings.schoolStartTime
    })
    if (pSuccess && sSuccess) toast.success("Timetable rules updated")
    else toast.error("Failed to update rules")
    setIsSubmitting(false)
  }

  const resetFormData = () => {
    setFormData({
      day: "Monday",
      period: 1,
      subject: "",
      teacherId: "",
      assistantId: "",
      classId: activeView === 'class' ? selectedId : ""
    })
    setEditingEntryId(null)
  }

  const openManualEntry = () => {
    resetFormData()
    setShowAddModal(true)
  }

  const openEditEntry = (entry: any) => {
    setEditingEntryId(entry.id)
    setFormData({
      day: entry.day_of_week || "Monday",
      period: entry.period_number || 1,
      subject: entry.subject || "",
      teacherId: entry.teacher_id || "",
      assistantId: entry.assistant_id || "",
      classId: entry.class_id || ""
    })
    setShowAddModal(true)
  }

  const closeModal = () => {
    setShowAddModal(false)
    resetFormData()
  }

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return

    const times = getTimeForPeriod(formData.period)

    const payload: any = {
      school_id: user.schoolId,
      day_of_week: formData.day,
      period_number: formData.period,
      subject: formData.subject,
      teacher_id: formData.teacherId || null,
      assistant_id: formData.assistantId || null,
      class_id: formData.classId,
      start_time: times.rawStart,
      end_time: times.rawEnd
    }

    if (activeView === 'class' && selectedId) payload.class_id = selectedId
    if (activeView === 'teacher' && selectedId) payload.teacher_id = selectedId
    if (activeView === 'assistant' && selectedId) payload.assistant_id = selectedId

    setIsSubmitting(true)
    const success = editingEntryId
      ? await updateEntry(editingEntryId, payload)
      : await addEntry(payload)
    if (success) {
      toast.success(editingEntryId ? "Period updated successfully" : "Period assigned successfully")
      closeModal()
    } else {
      toast.error(editingEntryId ? "Failed to update period. Conflict detected." : "Failed to add period. Conflict detected.")
    }
    setIsSubmitting(false)
  }

  const periods = Array.from({ length: settings.periodsPerDay }, (_, i) => i + 1)
  const lunchAfter = Math.ceil(settings.periodsPerDay / 2)
  const modalClassOptions = activeView === 'class' && selectedId
    ? classes.filter((c: any) => c.id === selectedId)
    : classes

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Time Table Control</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Configure rules and manage academic schedules</p>
          </div>
          <div className="flex items-center gap-2">
             <button onClick={openManualEntry} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl">
                <Plus size={14} /> Manual Entry
             </button>
          </div>
        </div>

        {/* --- SETTINGS SECTION --- */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
             <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                <Settings size={16} /> Time Table Settings
             </CardTitle>
          </CardHeader>
          <CardContent>
             <form onSubmit={handleUpdateSettings} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                <div className="space-y-1.5">
                   <label className="text-[10px] font-black uppercase text-muted-foreground">Periods/Day</label>
                   <input type="number" value={settings.periodsPerDay || ''} onChange={e => setSettings({...settings, periodsPerDay: parseInt(e.target.value) || 0})} className="w-full px-3 py-2 rounded-lg border text-xs font-bold" />
                </div>
                <div className="space-y-1.5">
                   <label className="text-[10px] font-black uppercase text-muted-foreground">Start Time</label>
                   <input type="time" value={settings.schoolStartTime} onChange={e => setSettings({...settings, schoolStartTime: e.target.value})} className="w-full px-3 py-2 rounded-lg border text-xs font-bold" />
                </div>
                <div className="space-y-1.5">
                   <label className="text-[10px] font-black uppercase text-muted-foreground">Period Min</label>
                   <input type="number" value={settings.periodDuration || ''} onChange={e => setSettings({...settings, periodDuration: parseInt(e.target.value) || 0})} className="w-full px-3 py-2 rounded-lg border text-xs font-bold" />
                </div>
                <div className="space-y-1.5">
                   <label className="text-[10px] font-black uppercase text-muted-foreground">Lunch Min</label>
                   <input type="number" value={settings.lunchDuration || ''} onChange={e => setSettings({...settings, lunchDuration: parseInt(e.target.value) || 0})} className="w-full px-3 py-2 rounded-lg border text-xs font-bold" />
                </div>
                <button disabled={isSubmitting} className="bg-primary text-white text-xs font-black uppercase py-2.5 rounded-lg shadow-lg hover:shadow-primary/20 transition-all flex items-center justify-center gap-2">
                   {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save Rules
                </button>
             </form>
          </CardContent>
        </Card>

        {/* View Switcher */}
        <div className="flex border-b bg-card rounded-t-2xl overflow-x-auto no-scrollbar">
          {[
            { id: "class", label: "By Class", icon: BookOpen },
            { id: "teacher", label: "By Teacher", icon: User },
            { id: "assistant", label: "By Assistant", icon: Users },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id as any); setSelectedId(""); }}
              className={`flex items-center gap-2 px-6 py-4 text-xs font-black uppercase tracking-tighter transition-all border-b-2 whitespace-nowrap ${
                activeView === tab.id 
                  ? "border-primary text-primary bg-primary/5" 
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
           {/* Sidebar: Selection */}
           <Card className="lg:col-span-1 border-none shadow-sm h-fit">
              <CardHeader><CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Select {activeView}</CardTitle></CardHeader>
              <CardContent>
                 <select 
                    value={selectedId} 
                    onChange={e => setSelectedId(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20"
                 >
                    <option value="">Choose {activeView}...</option>
                    {activeView === 'class' && classes.map(c => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                    {activeView === 'teacher' && teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    {activeView === 'assistant' && assistants.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                 </select>
              </CardContent>
           </Card>

           {/* Main Timetable Grid */}
           <div className="lg:col-span-3">
              {!selectedId ? (
                 <Card className="h-[400px] border-none shadow-sm flex flex-col items-center justify-center text-center p-8">
                    <Calendar size={48} className="text-muted-foreground opacity-20 mb-4" />
                    <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm">Please select a {activeView} to view schedule</p>
                 </Card>
              ) : (
                 <div className="space-y-4">
                    <div className="overflow-x-auto rounded-2xl border shadow-sm bg-card">
                       <table className="w-full text-xs text-left border-collapse">
                          <thead className="bg-muted/50 border-b">
                             <tr>
                                <th className="p-4 font-black uppercase text-muted-foreground">Period</th>
                                {DAYS.map(day => <th key={day} className="p-4 font-black uppercase text-muted-foreground text-center">{day}</th>)}
                             </tr>
                          </thead>
                          <tbody>
                             {periods.map(period => {
                                const times = getTimeForPeriod(period)
                                return (
                                   <React.Fragment key={period}>
                                      <tr className="border-b last:border-0">
                                         <td className="p-4 font-black bg-muted/20 w-32">
                                            <div className="flex flex-col">
                                               <span className="text-primary">P{period}</span>
                                               <span className="text-[9px] text-muted-foreground font-bold">{times.start}</span>
                                               <span className="text-[9px] text-muted-foreground font-bold">{times.end}</span>
                                            </div>
                                         </td>
                                         {DAYS.map(day => {
                                            const entry = entries.find(e => e.day_of_week === day && e.period_number === period)
                                            return (
                                               <td key={day} className="p-2 min-w-[140px]">
                                                  {entry ? (
                                                     <div className="p-3 rounded-xl bg-primary/5 border border-primary/10 space-y-1 relative group">
                                                        <p className="font-black text-primary uppercase tracking-tighter truncate">{entry.subject}</p>
                                                        <p className="text-[9px] font-bold text-muted-foreground truncate">
                                                           {activeView === 'class' && (
                                                              <>
                                                                T: {entry.profiles?.full_name || 'No Teacher'}
                                                                {entry.assistant?.full_name && <br />}
                                                                {entry.assistant?.full_name && `A: ${entry.assistant.full_name}`}
                                                              </>
                                                           )}
                                                           {activeView === 'teacher' && (
                                                              <>
                                                                C: {entry.classes?.name}-{entry.classes?.section}
                                                                {entry.assistant?.full_name && <br />}
                                                                {entry.assistant?.full_name && `A: ${entry.assistant.full_name}`}
                                                              </>
                                                           )}
                                                           {activeView === 'assistant' && (
                                                              <>
                                                                C: {entry.classes?.name}-{entry.classes?.section}
                                                                <br />
                                                                T: {entry.profiles?.full_name || 'No Teacher'}
                                                              </>
                                                           )}
                                                        </p>
                                                        <div className="absolute -top-1 -right-1 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all">
                                                           <button
                                                             type="button"
                                                             onClick={() => openEditEntry(entry)}
                                                             className="p-1 bg-white text-primary border border-primary/20 rounded-full shadow-lg"
                                                             aria-label="Edit period"
                                                             title="Edit period"
                                                           >
                                                              <Pencil size={10} />
                                                           </button>
                                                           <button
                                                             type="button"
                                                             onClick={() => deleteEntry(entry.id)}
                                                             className="p-1 bg-destructive text-white rounded-full shadow-lg"
                                                             aria-label="Delete period"
                                                             title="Delete period"
                                                           >
                                                              <X size={10} />
                                                           </button>
                                                        </div>
                                                     </div>
                                                  ) : (
                                                     <div 
                                                       onClick={() => {
                                                           setEditingEntryId(null)
                                                           setFormData({...formData, day, period, classId: activeView === 'class' ? selectedId : formData.classId})
                                                           setShowAddModal(true)
                                                       }}
                                                       className="h-16 rounded-xl border border-dashed border-border/50 flex items-center justify-center opacity-30 hover:opacity-100 transition-all cursor-pointer"
                                                     >
                                                        <Plus size={14} />
                                                     </div>
                                                  )}
                                               </td>
                                            )
                                         })}
                                      </tr>
                                      {times.isLunchNext && (
                                         <tr className="bg-orange-50/30 border-b">
                                            <td className="p-2 font-black text-orange-700 text-center uppercase tracking-widest text-[10px]" colSpan={7}>
                                               <div className="flex items-center justify-center gap-2">
                                                  <Coffee size={14} />
                                                  Lunch Break ({times.lunchDisplay})
                                               </div>
                                            </td>
                                         </tr>
                                      )}
                                   </React.Fragment>
                                )
                             })}
                          </tbody>
                       </table>
                    </div>
                 </div>
              )}
           </div>
        </div>

        {/* Manual Add/Edit Modal */}
        {showAddModal && (
           <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
              <Card className="w-full max-w-md shadow-2xl">
                 <CardHeader className="flex flex-row items-center justify-between border-b">
                    <CardTitle className="text-xl font-black">{editingEntryId ? "Edit Period" : "Assign Period"}</CardTitle>
                    <button type="button" onClick={closeModal}><X size={20} /></button>
                 </CardHeader>
                 <CardContent className="pt-6">
                    <form onSubmit={handleSavePeriod} className="space-y-4">
                       <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                             <label className="text-[10px] font-black uppercase text-muted-foreground">Day</label>
                             <select value={formData.day} onChange={e => setFormData({ ...formData, day: e.target.value })} className="w-full px-4 py-2 rounded-lg border text-xs font-bold">
                                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                             </select>
                          </div>
                          <div className="space-y-1.5">
                             <label className="text-[10px] font-black uppercase text-muted-foreground">Period</label>
                             <select value={formData.period} onChange={e => setFormData({ ...formData, period: parseInt(e.target.value) })} className="w-full px-4 py-2 rounded-lg border text-xs font-bold">
                                {periods.map(p => <option key={p} value={p}>Period {p}</option>)}
                             </select>
                          </div>
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Subject Name</label>
                          <input required value={formData.subject} onChange={e => setFormData({ ...formData, subject: e.target.value })} className="w-full px-4 py-2 rounded-lg border text-xs font-bold" placeholder="e.g. Science" />
                       </div>
                       <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                             <label className="text-[10px] font-black uppercase text-muted-foreground">Main Teacher</label>
                             <select value={formData.teacherId} onChange={e => setFormData({ ...formData, teacherId: e.target.value })} className="w-full px-4 py-2 rounded-lg border text-xs font-bold">
                                <option value="">None</option>
                                {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                             </select>
                          </div>
                          <div className="space-y-1.5">
                             <label className="text-[10px] font-black uppercase text-muted-foreground">Assistant Teacher</label>
                             <select value={formData.assistantId} onChange={e => setFormData({ ...formData, assistantId: e.target.value })} className="w-full px-4 py-2 rounded-lg border text-xs font-bold">
                                <option value="">None</option>
                                {assistants.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                             </select>
                          </div>
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Class</label>
                          <select
                            required
                            value={activeView === 'class' && selectedId ? selectedId : formData.classId}
                            onChange={e => setFormData({ ...formData, classId: e.target.value })}
                            disabled={activeView === 'class' && !!selectedId}
                            className="w-full px-4 py-2 rounded-lg border text-xs font-bold disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed"
                          >
                             {!(activeView === 'class' && selectedId) && <option value="">Select Class</option>}
                             {modalClassOptions.map((c: any) => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                          </select>
                       </div>
                       <button disabled={isSubmitting} className="w-full py-3 bg-primary text-white font-black rounded-xl uppercase text-xs tracking-widest shadow-lg flex items-center justify-center gap-2 disabled:opacity-60">
                          {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                          {editingEntryId ? "Update Period" : "Save Assignment"}
                       </button>
                    </form>
                 </CardContent>
              </Card>
           </div>
        )}
      </div>
    </DashboardLayout>
  )
}
