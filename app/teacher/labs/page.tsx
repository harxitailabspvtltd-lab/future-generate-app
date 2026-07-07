"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Microscope, Beaker, Plus, Search, Filter, Calendar, Users, CheckCircle2, XCircle, AlertCircle, Loader2, Download, Settings, Layers, Box, Trash2, Save, FileText, ClipboardCheck } from "lucide-react"
import { useLabStore, useAuthStore, useClassStore, useTeacherStore } from "@/lib/store"
import { toast } from "sonner"
import { RoleGuard } from "@/components/auth/role-guard"

export default function TeacherLabPage() {
  const { user } = useAuthStore()
  const { labs, inventory, schedules, isLoading, fetchLabs, fetchInventory, fetchSchedules, addItem, addSchedule, subscribe } = useLabStore()
  const { classes, fetchClasses } = useClassStore()
  const { teachers, fetchTeachers } = useTeacherStore()

  const [activeTab, setActiveTab] = useState<'labs' | 'inventory' | 'schedules'>('labs')
  const [selectedLab, setSelectedLab] = useState<string>("")
  const [showAddItemModal, setShowAddItemModal] = useState(false)
  const [showAddScheduleModal, setShowAddScheduleModal] = useState(false)
  
  // My Assigned Labs
  const myLabs = labs.filter((l: any) => l.teacher_id === user?.id)

  // Forms
  const [itemData, setItemData] = useState({ name: "", category: "Instrument", total: 0, labId: "", unit: "pcs" })
  const [scheduleData, setScheduleData] = useState({ labId: "", classId: "", teacherId: "", date: "", startTime: "", endTime: "", topic: "", subject: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (user?.schoolId) {
      fetchLabs(user.schoolId)
      fetchClasses(user.schoolId)
      fetchTeachers(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId])

  useEffect(() => {
    if (user?.schoolId) {
      fetchInventory(user.schoolId, selectedLab || undefined)
      fetchSchedules(user.schoolId, selectedLab || undefined)
    }
  }, [selectedLab, user?.schoolId])

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    if (!itemData.labId) {
        toast.error("Please select a lab")
        return
    }
    setIsSubmitting(true)
    const success = await addItem(user.schoolId, {
      lab_id: itemData.labId,
      item_name: itemData.name,
      category: itemData.category,
      total_quantity: itemData.total,
      available_quantity: itemData.total,
      unit: itemData.unit
    })
    if (success) {
      toast.success("Inventory item added to your lab")
      setShowAddItemModal(false)
      setItemData({ name: "", category: "Instrument", total: 0, labId: selectedLab, unit: "pcs" })
    }
    setIsSubmitting(false)
  }

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    if (!scheduleData.labId) {
        toast.error("Please select a lab")
        return
    }
    setIsSubmitting(true)
    const success = await addSchedule(user.schoolId, {
      lab_id: scheduleData.labId,
      class_id: scheduleData.classId,
      teacher_id: user.id, // Forced to self
      schedule_date: scheduleData.date,
      start_time: scheduleData.startTime,
      end_time: scheduleData.endTime,
      topic: scheduleData.topic,
      subject: scheduleData.subject
    })
    if (success) {
      toast.success("Lab session scheduled in your lab")
      setShowAddScheduleModal(false)
      setScheduleData({ labId: "", classId: "", teacherId: "", date: "", startTime: "", endTime: "", topic: "", subject: "" })
    } else {
      toast.error("Failed to create schedule")
    }
    setIsSubmitting(false)
  }

  return (
    <RoleGuard allowedRoles={['teacher']}>
      <DashboardLayout role="teacher">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">My Laboratory</h1>
              <p className="text-sm text-muted-foreground font-medium italic">Manage Inventory & Practical Sessions for your assigned labs</p>
            </div>
            <div className="flex items-center gap-2">
               <button 
                  onClick={() => {
                     if (activeTab === 'inventory') {
                        if (myLabs.length === 0) {
                            toast.error("No labs assigned to you")
                        } else if (!selectedLab && myLabs.length > 1) {
                            toast.error("Please select a lab from the list first")
                        } else {
                            setItemData({...itemData, labId: selectedLab || myLabs[0].id})
                            setShowAddItemModal(true)
                        }
                     }
                     else if (activeTab === 'schedules') {
                        if (myLabs.length === 0) {
                            toast.error("No labs assigned to you")
                        } else {
                            setScheduleData({...scheduleData, labId: selectedLab || myLabs[0].id})
                            setShowAddScheduleModal(true)
                        }
                     }
                  }} 
                  className={`flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg ${activeTab === 'labs' ? 'hidden' : ''}`}
               >
                  <Plus size={14} /> {activeTab === 'schedules' ? 'New Schedule' : 'Add Inventory'}
               </button>
            </div>
          </div>

          {/* Overview Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
             {[
               { label: "My Labs", value: myLabs.length, icon: Microscope, color: "text-blue-600", bg: "bg-blue-50" },
               { label: "Lab Assets", value: inventory.length, icon: Box, color: "text-emerald-600", bg: "bg-emerald-50" },
               { label: "My Practicals", value: schedules.filter(s => s.teacher_id === user?.id).length, icon: Calendar, color: "text-amber-600", bg: "bg-amber-50" },
               { label: "Safety Status", value: "Verified", icon: CheckCircle2, color: "text-purple-600", bg: "bg-purple-50" },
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

          {/* Tab Switcher */}
          <div className="flex border-b bg-card rounded-t-2xl overflow-x-auto no-scrollbar">
            {[
              { id: "labs", label: "My Assigned Labs", icon: Microscope },
              { id: "inventory", label: "Lab Inventory", icon: Box },
              { id: "schedules", label: "Schedule Session", icon: Calendar },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-6 py-4 text-xs font-black uppercase tracking-tighter transition-all border-b-2 whitespace-nowrap ${
                  activeTab === tab.id 
                    ? "border-primary text-primary bg-primary/5" 
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <tab.icon size={14} />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Lab Registry View */}
          {activeTab === 'labs' && (
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-300">
                {myLabs.length === 0 ? (
                    <Card className="col-span-full py-20 flex flex-col items-center justify-center border-dashed">
                        <Microscope size={48} className="text-muted-foreground mb-4 opacity-20" />
                        <p className="font-black text-muted-foreground uppercase tracking-widest">No Laboratories Assigned to You</p>
                        <p className="text-xs text-muted-foreground mt-2">Contact Principal to get lab access</p>
                    </Card>
                ) : myLabs.map((lab:any) => (
                   <Card key={lab.id} className="group hover:border-primary transition-all overflow-hidden flex flex-col">
                      <CardHeader className="bg-muted/30 border-b p-5">
                         <div className="flex items-center justify-between">
                            <CardTitle className="text-lg font-black tracking-tight">{lab.lab_name}</CardTitle>
                            <Microscope size={18} className="text-primary opacity-50" />
                         </div>
                         <div className="flex flex-col gap-1 mt-1">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase">{lab.lab_type} • {lab.location || 'Main Block'}</p>
                            {lab.room_no && <p className="text-[10px] font-black text-primary uppercase">Room: {lab.room_no}</p>}
                         </div>
                      </CardHeader>
                      <CardContent className="p-5 flex-1 space-y-4">
                         <div className="flex items-center justify-between">
                            <div>
                               <p className="text-[10px] font-black text-muted-foreground uppercase">Max Capacity</p>
                               <p className="font-black">{lab.capacity || 30} Students</p>
                            </div>
                            <span className="px-2 py-1 bg-emerald-50 text-emerald-600 text-[8px] font-black uppercase rounded">Assigned to Me</span>
                         </div>
                         <button 
                            onClick={() => { setSelectedLab(lab.id); setActiveTab('inventory'); }}
                            className="w-full py-2 bg-primary text-white text-[10px] font-black uppercase rounded-lg hover:opacity-90 shadow-lg"
                         >
                            Manage Inventory
                         </button>
                      </CardContent>
                   </Card>
                ))}
             </div>
          )}

          {/* Inventory View */}
          {activeTab === 'inventory' && (
             <div className="space-y-6">
                <Card className="border-none shadow-sm overflow-hidden">
                   <div className="p-4 border-b bg-muted/20 flex flex-col sm:flex-row gap-4 items-center justify-between">
                      <select 
                         value={selectedLab} 
                         onChange={e => setSelectedLab(e.target.value)}
                         className="px-4 py-2 rounded-lg border bg-card text-xs font-black uppercase outline-none focus:ring-2 focus:ring-primary/20"
                      >
                         <option value="">All My Labs</option>
                         {myLabs.map((l:any) => <option key={l.id} value={l.id}>{l.lab_name}</option>)}
                      </select>
                      {selectedLab && (
                          <button 
                            onClick={() => { setItemData({...itemData, labId: selectedLab}); setShowAddItemModal(true); }}
                            className="px-4 py-2 bg-primary text-white text-[10px] font-black uppercase rounded-lg shadow-md"
                          >
                             + Add Item to {myLabs.find((l:any) => l.id === selectedLab)?.lab_name}
                          </button>
                      )}
                   </div>
                   <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                         <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] border-b">
                            <tr>
                               <th className="px-6 py-4">Asset Name</th>
                               <th className="px-6 py-4">Category</th>
                               <th className="px-6 py-4 text-center">In Stock</th>
                               <th className="px-6 py-4">Condition</th>
                               <th className="px-6 py-4 text-center">Action</th>
                            </tr>
                         </thead>
                         <tbody className="divide-y">
                            {isLoading ? (
                               <tr><td colSpan={5} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                            ) : inventory.length === 0 ? (
                               <tr><td colSpan={5} className="py-20 text-center text-muted-foreground font-bold italic tracking-widest uppercase">No inventory records found</td></tr>
                            ) : inventory.map(item => (
                               <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                                  <td className="px-6 py-4 font-bold">{item.item_name}</td>
                                  <td className="px-6 py-4 text-[10px] font-black uppercase">
                                     <span className={`px-2 py-0.5 rounded ${
                                        item.category === 'Instrument' ? 'bg-blue-100 text-blue-700' :
                                        item.category === 'Chemical' ? 'bg-amber-100 text-amber-700' :
                                        item.category === 'Living Being' ? 'bg-emerald-100 text-emerald-700' :
                                        'bg-secondary text-foreground'
                                     }`}>
                                        {item.category}
                                     </span>
                                  </td>
                                  <td className="px-6 py-4 text-center font-black">{item.available_quantity} {item.unit}</td>
                                  <td className="px-6 py-4">
                                     <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${item.status === 'Functional' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                        {item.status}
                                     </span>
                                  </td>
                                  <td className="px-6 py-4 text-center">
                                     <button className="p-2 hover:bg-primary/10 text-primary rounded-lg"><Settings size={14} /></button>
                                  </td>
                               </tr>
                            ))}
                         </tbody>
                      </table>
                   </div>
                </Card>
             </div>
          )}

          {/* Schedule View */}
          {activeTab === 'schedules' && (
             <Card className="border-none shadow-sm overflow-hidden animate-in fade-in duration-300">
                <div className="overflow-x-auto">
                   <table className="w-full text-sm text-left">
                      <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] border-b">
                         <tr>
                            <th className="px-6 py-4">Session Topic</th>
                            <th className="px-6 py-4">Lab / Room</th>
                            <th className="px-6 py-4">Class</th>
                            <th className="px-6 py-4 text-center">Timing</th>
                            <th className="px-6 py-4 text-center">Action</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y">
                         {isLoading ? (
                            <tr><td colSpan={5} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                         ) : schedules.length === 0 ? (
                            <tr><td colSpan={5} className="py-20 text-center text-muted-foreground font-bold italic tracking-widest uppercase">No practicals scheduled</td></tr>
                         ) : schedules.map(sch => (
                            <tr key={sch.id} className="hover:bg-muted/30 transition-colors">
                               <td className="px-6 py-4">
                                  <p className="font-black text-foreground uppercase tracking-tight">{sch.topic || 'Practical Session'}</p>
                                  <p className="text-[10px] font-bold text-primary uppercase">{sch.subject}</p>
                               </td>
                               <td className="px-6 py-4 font-bold">{sch.lab_name}</td>
                               <td className="px-6 py-4">
                                  <p className="font-bold">{sch.class_name}</p>
                                  <p className="text-[10px] font-bold text-muted-foreground uppercase">{sch.teacher_name}</p>
                               </td>
                               <td className="px-6 py-4 text-center">
                                  <p className="text-xs font-black">{new Date(sch.schedule_date).toLocaleDateString()}</p>
                                  <p className="text-[10px] font-bold text-muted-foreground">{sch.start_time} - {sch.end_time}</p>
                               </td>
                               <td className="px-6 py-4 text-center">
                                  <button className="p-2 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-600 hover:text-white transition-all">
                                     <ClipboardCheck size={18} />
                                  </button>
                               </td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
             </Card>
          )}

          {/* Add Item Modal */}
          {showAddItemModal && (
             <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                <Card className="w-full max-w-md shadow-2xl border-primary/20">
                   <CardHeader className="border-b bg-muted/20">
                      <CardTitle className="text-xl font-black uppercase tracking-tighter">Add Lab Asset</CardTitle>
                      <CardDescription className="text-[10px] font-bold uppercase">Adding items to {myLabs.find((l:any) => l.id === itemData.labId)?.lab_name}</CardDescription>
                   </CardHeader>
                   <CardContent className="p-6 space-y-4">
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">Item Name</label>
                         <input value={itemData.name} onChange={e => setItemData({...itemData, name: e.target.value})} placeholder="e.g. Microscope, Sulphuric Acid" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Category</label>
                            <select value={itemData.category} onChange={e => setItemData({...itemData, category: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none">
                               <option value="Instrument">Instrument</option>
                               <option value="Chemical">Chemical</option>
                               <option value="Living Being">Living Being</option>
                               <option value="Consumable">Consumable</option>
                            </select>
                         </div>
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Unit</label>
                            <select value={itemData.unit} onChange={e => setItemData({...itemData, unit: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none">
                               <option value="pcs">pcs</option>
                               <option value="ml">ml</option>
                               <option value="l">l</option>
                               <option value="g">g</option>
                               <option value="kg">kg</option>
                            </select>
                         </div>
                      </div>
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">Total Quantity</label>
                         <input type="number" value={itemData.total} onChange={e => setItemData({...itemData, total: parseInt(e.target.value)})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                      </div>
                      <button onClick={handleAddItem} disabled={isSubmitting} className="w-full py-4 bg-primary text-white font-black uppercase rounded-xl shadow-lg mt-2 flex items-center justify-center gap-2">
                         {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : "Add to My Lab"}
                      </button>
                      <button onClick={() => setShowAddItemModal(false)} className="w-full py-2 text-muted-foreground font-bold text-[10px] uppercase">Cancel</button>
                   </CardContent>
                </Card>
             </div>
          )}

          {/* Add Schedule Modal */}
          {showAddScheduleModal && (
             <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                <Card className="w-full max-w-md shadow-2xl">
                   <CardHeader className="border-b bg-primary text-white"><CardTitle className="text-xl font-black uppercase tracking-tighter">Schedule Session</CardTitle></CardHeader>
                   <CardContent className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">Select My Lab</label>
                         <select value={scheduleData.labId} onChange={e => setScheduleData({...scheduleData, labId: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border font-bold">
                            <option value="">-- Choose Lab --</option>
                            {myLabs.map((l:any) => <option key={l.id} value={l.id}>{l.lab_name}</option>)}
                         </select>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Target Class</label>
                            <select value={scheduleData.classId} onChange={e => setScheduleData({...scheduleData, classId: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border font-bold">
                               <option value="">-- Choose Class --</option>
                               {classes.map((c:any) => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                            </select>
                         </div>
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Subject</label>
                            <input value={scheduleData.subject} onChange={e => setScheduleData({...scheduleData, subject: e.target.value})} placeholder="e.g. Chemistry" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                         </div>
                      </div>
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">Topic Name</label>
                         <input value={scheduleData.topic} onChange={e => setScheduleData({...scheduleData, topic: e.target.value})} placeholder="e.g. Acid-Base Titration" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Date</label>
                            <input type="date" value={scheduleData.date} onChange={e => setScheduleData({...scheduleData, date: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                         </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Start Time</label>
                            <input type="time" value={scheduleData.startTime} onChange={e => setScheduleData({...scheduleData, startTime: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                         </div>
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">End Time</label>
                            <input type="time" value={scheduleData.endTime} onChange={e => setScheduleData({...scheduleData, endTime: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                         </div>
                      </div>
                      <button onClick={handleAddSchedule} disabled={isSubmitting} className="w-full py-4 bg-primary text-white font-black uppercase rounded-xl shadow-lg mt-2 flex items-center justify-center gap-2">
                         {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : "Schedule Practical"}
                      </button>
                      <button onClick={() => setShowAddScheduleModal(false)} className="w-full py-2 text-muted-foreground font-bold text-[10px] uppercase">Cancel</button>
                   </CardContent>
                </Card>
             </div>
          )}
        </div>
      </DashboardLayout>
    </RoleGuard>
  )
}
