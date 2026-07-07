"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Search, Plus, Eye, Clock, FileText, Calendar, Loader2, X, Download, User, Briefcase, DollarSign, Award, TrendingUp, CreditCard, ShieldCheck, Camera, Upload } from "lucide-react"
import { useStaffStore, useAuthStore, StaffProfile } from "@/lib/store"
import { toast } from "sonner"
import { uploadToCloudinary } from "@/lib/cloudinary"

export default function StaffManagementPage() {
  const { staffList, isLoading, fetchStaff, fetchStaffDetails, updateLeaveStatus, addStaff, updateStaff, subscribe } = useStaffStore()
  const { user } = useAuthStore()
  
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [selectedStaff, setSelectedStaff] = useState<StaffProfile | null>(null)
  const [staffDetails, setStaffDetails] = useState<any>(null)
  const [isLoadingDetails, setIsLoadingDetails] = useState(false)
  const [activeTab, setActiveTab] = useState("profile")

  const [showAddModal, setShowAddModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isFormUploading, setIsFormUploading] = useState(false)
  
  const [staffData, setStaffData] = useState({ name: "", email: "", password: "", phone: "", role: "teacher", specialization: "", avatar_url: "" })

  const handleFormPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsFormUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      setStaffData(prev => ({ ...prev, avatar_url: secureUrl }))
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
    if (!file || !selectedStaff || !user?.schoolId) return
    
    setIsUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      
      const success = await updateStaff(user.schoolId, selectedStaff.id, { avatar_url: secureUrl })
      if (success) {
        setSelectedStaff((prev: any) => ({ ...prev, avatar_url: secureUrl }))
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

  useEffect(() => {
    if (user?.schoolId) {
      fetchStaff(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId, fetchStaff, subscribe])

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    setIsSubmitting(true)
    const success = await addStaff(user.schoolId, staffData)
    if (success) {
      toast.success(`${staffData.role} account created`)
      setShowAddModal(false)
      setStaffData({ name: "", email: "", password: "", phone: "", role: "teacher", specialization: "", avatar_url: "" })
    } else {
      toast.error("Failed to create staff account")
    }
    setIsSubmitting(false)
  }

  const handleSelectStaff = async (staff: StaffProfile) => {
    setSelectedStaff(staff)
    setIsLoadingDetails(true)
    setActiveTab("profile")
    const details = await fetchStaffDetails(staff.id)
    setStaffDetails(details)
    setIsLoadingDetails(false)
  }

  const filtered = staffList.filter(s => {
    const matchesSearch = s.full_name.toLowerCase().includes(search.toLowerCase()) || s.email.toLowerCase().includes(search.toLowerCase())
    const matchesRole = roleFilter === "all" || s.role === roleFilter
    return matchesSearch && matchesRole
  })

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tighter">Staff Management</h1>
            <p className="text-sm text-muted-foreground">Manage employees, payroll, and performance</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary text-foreground text-sm font-bold hover:bg-secondary/80 transition-colors">
              <Download size={16} /> Export
            </button>
            <button 
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors"
            >
              <Plus size={16} /> Quick Add Staff
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Staff", value: staffList.length, icon: User, color: "text-blue-600", bg: "bg-blue-50" },
            { label: "On Duty", value: staffList.length, icon: Briefcase, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Leave Requests", value: 0, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
            { label: "Monthly Payroll", value: "₹ 0", icon: DollarSign, color: "text-purple-600", bg: "bg-purple-50" },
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
                placeholder="Search staff by name or email..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <select 
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-bold capitalize"
            >
              <option value="all">All Roles</option>
              <option value="teacher">Teacher</option>
              <option value="accountant">Accountant</option>
              <option value="assistant">Assistant Teacher</option>
            </select>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="border-none shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] tracking-widest border-b">
                <tr>
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {isLoading ? (
                  <tr><td colSpan={5} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={5} className="py-20 text-center font-bold text-muted-foreground">No staff members found</td></tr>
                ) : (
                  filtered.map(staff => (
                    <tr key={staff.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 overflow-hidden flex items-center justify-center text-primary font-black uppercase border border-border/50 shadow-sm">
                            {staff.avatar_url ? (
                              <img src={staff.avatar_url} alt={staff.full_name} className="w-full h-full object-cover" />
                            ) : (
                              staff.full_name[0]
                            )}
                          </div>
                          <div>
                            <p className="font-bold">{staff.full_name}</p>
                            <p className="text-[10px] text-muted-foreground">{staff.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 bg-secondary rounded-full text-[10px] font-black uppercase tracking-tighter">
                          {staff.role.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium">{staff.phone || "N/A"}</td>
                      <td className="px-6 py-4">
                        <span className="flex items-center gap-1.5 text-emerald-600 font-bold">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                          Active
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => handleSelectStaff(staff)}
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

        {/* Quick Add Staff Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md shadow-2xl">
               <CardHeader className="border-b bg-muted/20"><CardTitle className="text-xl font-black uppercase tracking-tighter">Quick Register Staff</CardTitle></CardHeader>
               <CardContent className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-left">
                  <div className="flex justify-center mb-2 mt-2">
                    <div className="relative group w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary border border-border/50 shadow-sm overflow-hidden">
                      {staffData.avatar_url ? (
                        <img src={staffData.avatar_url} alt="Upload preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera size={28} className="opacity-50" />
                      )}
                      <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-[10px] text-white font-bold cursor-pointer transition-opacity duration-200">
                        <Upload size={16} className="mb-0.5" />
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
                          <Loader2 className="animate-spin text-primary" size={20} />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                     <label className="text-[10px] font-black uppercase text-muted-foreground">Employment Role</label>
                     <select value={staffData.role} onChange={e => setStaffData({...staffData, role: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none">
                        <option value="teacher">Teacher</option>
                        <option value="accountant">Accountant</option>
                        <option value="assistant">Assistant Teacher</option>
                     </select>
                  </div>
                  <div className="space-y-1.5">
                     <label className="text-[10px] font-black uppercase text-muted-foreground">Full Name</label>
                     <input value={staffData.name} onChange={e => setStaffData({...staffData, name: e.target.value})} placeholder="e.g. John Doe" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Email (Login ID)</label>
                        <input type="email" value={staffData.email} onChange={e => setStaffData({...staffData, email: e.target.value})} placeholder="staff@school.com" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Password</label>
                        <input type="password" value={staffData.password} onChange={e => setStaffData({...staffData, password: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                     </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Mobile No</label>
                        <input value={staffData.phone} onChange={e => setStaffData({...staffData, phone: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Specialization</label>
                        <input value={staffData.specialization} onChange={e => setStaffData({...staffData, specialization: e.target.value})} placeholder="e.g. Mathematics" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                     </div>
                  </div>
                  <button onClick={handleAddStaff} disabled={isSubmitting} className="w-full py-4 bg-primary text-white font-black uppercase rounded-xl shadow-lg mt-2 flex items-center justify-center gap-2">
                     {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : "Confirm Registration"}
                  </button>
                  <button onClick={() => setShowAddModal(false)} className="w-full py-2 text-muted-foreground font-bold text-[10px] uppercase">Cancel</button>
               </CardContent>
            </Card>
          </div>
        )}

        {/* Staff Detail View */}
        {selectedStaff && (
          <div className="fixed inset-0 z-[60] flex items-center justify-end bg-background/80 backdrop-blur-sm">
            <div className="w-full max-w-3xl h-full bg-card shadow-2xl animate-in slide-in-from-right duration-300 border-l flex flex-col">
              <div className="p-6 border-b flex items-center justify-between bg-card sticky top-0 z-10">
                <div className="flex items-center gap-4">
                   <div className="relative group">
                     <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary text-xl font-black uppercase overflow-hidden border border-border/50 shadow-sm">
                        {selectedStaff.avatar_url ? (
                          <img src={selectedStaff.avatar_url} alt={selectedStaff.full_name} className="w-full h-full object-cover" />
                        ) : (
                          selectedStaff.full_name[0]
                        )}
                     </div>
                     <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-[8px] text-white font-bold cursor-pointer transition-opacity duration-200 rounded-2xl">
                        <Upload size={14} className="mb-0.5" />
                        <input 
                          type="file" 
                          accept="image/*" 
                          onChange={handlePhotoUpload} 
                          disabled={isUploading} 
                          className="hidden" 
                        />
                      </label>
                      {isUploading && (
                        <div className="absolute inset-0 bg-background/80 backdrop-blur-xs flex items-center justify-center rounded-2xl">
                          <Loader2 className="animate-spin text-primary" size={16} />
                        </div>
                      )}
                   </div>
                   <div>
                    <h3 className="text-xl font-black tracking-tighter">{selectedStaff.full_name}</h3>
                    <p className="text-xs font-bold text-muted-foreground uppercase">{selectedStaff.role} • {selectedStaff.email}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedStaff(null)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                  <X size={24} />
                </button>
              </div>

              {/* Detail Tabs */}
              <div className="flex border-b bg-muted/20 overflow-x-auto">
                {[
                  { id: "profile", label: "Profile", icon: User },
                  { id: "attendance", label: "Attendance", icon: Calendar },
                  { id: "leaves", label: "Leaves", icon: Clock },
                  { id: "payroll", label: "Payroll", icon: DollarSign },
                  { id: "performance", label: "Performance", icon: Award },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-6 py-4 text-xs font-black uppercase tracking-tighter transition-all border-b-2 whitespace-nowrap ${
                      activeTab === tab.id 
                        ? "border-primary text-primary bg-background" 
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <tab.icon size={14} />
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-8 text-left">
                {isLoadingDetails ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 className="animate-spin text-primary" size={32} />
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Loading Staff Records...</p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {activeTab === "profile" && (
                      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-8">
                         <div className="grid grid-cols-2 gap-8">
                            <div className="space-y-4">
                              <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Employment Info</h4>
                              <div className="space-y-2">
                                <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Status:</span> Active</p>
                                <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Specialization:</span> {selectedStaff.specialization || "General"}</p>
                                <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Joining Date:</span> N/A</p>
                              </div>
                            </div>
                            <div className="space-y-4">
                              <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Contact Details</h4>
                              <div className="space-y-2">
                                <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Phone:</span> {selectedStaff.phone || "N/A"}</p>
                                <p className="text-xs font-bold"><span className="text-muted-foreground uppercase mr-2">Address:</span> {selectedStaff.address || "N/A"}</p>
                              </div>
                            </div>
                         </div>
                         
                         <div className="p-6 rounded-3xl bg-secondary/30 border border-dashed border-border flex flex-col items-center justify-center text-center gap-3">
                            <Briefcase size={40} className="text-muted-foreground" />
                            <div>
                               <p className="text-xs font-black uppercase tracking-tight">Staff Documents</p>
                               <p className="text-[10px] text-muted-foreground font-bold">Upload contracts, ID proofs, and certifications</p>
                            </div>
                            <button className="px-4 py-2 bg-primary text-white text-[10px] font-black uppercase rounded-lg">+ Add Document</button>
                         </div>
                      </div>
                    )}

                    {activeTab === "attendance" && (
                      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-6">
                         <div className="flex items-center justify-between">
                            <h4 className="text-lg font-black tracking-tighter">Attendance History</h4>
                            <div className="flex items-center gap-2">
                               <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase rounded">Present: 0</span>
                               <span className="px-2 py-1 bg-red-100 text-red-700 text-[9px] font-black uppercase rounded">Absent: 0</span>
                            </div>
                         </div>
                         {staffDetails?.attendance.length === 0 ? (
                           <div className="py-20 text-center bg-muted/20 rounded-3xl border-2 border-dashed border-border">
                              <Calendar size={40} className="text-muted-foreground mx-auto mb-3" />
                              <p className="text-xs font-bold text-muted-foreground uppercase">No attendance records found</p>
                           </div>
                         ) : (
                           <div className="grid grid-cols-1 gap-3">
                              {staffDetails.attendance.map((att: any) => (
                                <div key={att.id} className="p-4 rounded-2xl border bg-card flex items-center justify-between">
                                   <div>
                                      <p className="text-sm font-black">{new Date(att.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Check-in: {att.check_in_time ? new Date(att.check_in_time).toLocaleTimeString() : 'N/A'}</p>
                                   </div>
                                   <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${att.status === 'Present' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                      {att.status}
                                   </span>
                                </div>
                              ))}
                           </div>
                         )}
                      </div>
                    )}

                    {activeTab === "leaves" && (
                      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-6">
                         <div className="flex items-center justify-between">
                            <h4 className="text-lg font-black tracking-tighter">Leave Management</h4>
                            <button className="px-4 py-2 bg-primary text-white text-[10px] font-black uppercase rounded-lg">+ Assign Leave</button>
                         </div>
                         {staffDetails?.leaves.length === 0 ? (
                           <div className="py-20 text-center bg-muted/20 rounded-3xl border-2 border-dashed border-border">
                              <Clock size={40} className="text-muted-foreground mx-auto mb-3" />
                              <p className="text-xs font-bold text-muted-foreground uppercase">No leave requests recorded</p>
                           </div>
                         ) : (
                           <div className="space-y-4">
                              {staffDetails.leaves.map((leave: any) => (
                                <div key={leave.id} className="p-5 rounded-3xl border bg-card relative overflow-hidden">
                                   <div className={`absolute left-0 top-0 bottom-0 w-1 ${leave.status === 'Approved' ? 'bg-emerald-500' : leave.status === 'Rejected' ? 'bg-red-500' : 'bg-amber-500'}`} />
                                   <div className="flex items-center justify-between mb-3">
                                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${leave.status === 'Approved' ? 'bg-emerald-100 text-emerald-700' : leave.status === 'Rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{leave.status}</span>
                                      <p className="text-[10px] font-black text-muted-foreground uppercase">{leave.start_date} to {leave.end_date}</p>
                                   </div>
                                   <h5 className="font-black text-foreground mb-1">{leave.leave_type} Leave</h5>
                                   <p className="text-xs text-muted-foreground mb-4">{leave.reason}</p>
                                   {leave.status === 'Pending' && (
                                      <div className="flex gap-2">
                                         <button onClick={() => updateLeaveStatus(leave.id, 'Approved', user!.id)} className="flex-1 py-2 bg-emerald-600 text-white text-[10px] font-black uppercase rounded-lg">Approve</button>
                                         <button onClick={() => updateLeaveStatus(leave.id, 'Rejected', user!.id)} className="flex-1 py-2 bg-red-600 text-white text-[10px] font-black uppercase rounded-lg">Reject</button>
                                      </div>
                                   )}
                                </div>
                              ))}
                           </div>
                         )}
                      </div>
                    )}

                    {activeTab === "payroll" && (
                      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-8">
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="p-6 rounded-3xl bg-secondary/50 border border-border/50 space-y-4">
                               <div className="flex items-center justify-between">
                                  <h5 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Salary Structure</h5>
                                  <button className="p-2 hover:bg-background rounded-lg text-primary transition-colors"><FileText size={16} /></button>
                               </div>
                               <div className="space-y-3">
                                  <div className="flex justify-between items-center"><p className="text-xs font-bold text-muted-foreground uppercase">Basic Salary</p><p className="font-black">₹ {staffDetails?.salary?.basic_salary || 0}</p></div>
                                  <div className="flex justify-between items-center"><p className="text-xs font-bold text-muted-foreground uppercase">Allowances</p><p className="font-black">₹ {(staffDetails?.salary?.hra || 0) + (staffDetails?.salary?.da || 0)}</p></div>
                                  <div className="flex justify-between items-center"><p className="text-xs font-bold text-muted-foreground uppercase text-red-600">Deductions</p><p className="font-black text-red-600">₹ {staffDetails?.salary?.pf_deduction || 0}</p></div>
                                  <div className="pt-3 border-t flex justify-between items-center"><p className="text-sm font-black uppercase tracking-tight">Net Monthly</p><p className="text-lg font-black text-emerald-600">₹ {staffDetails?.salary?.net_salary || 0}</p></div>
                               </div>
                            </div>

                            <div className="p-6 rounded-3xl bg-primary/5 border border-primary/10 space-y-4 flex flex-col justify-center text-center">
                               <TrendingUp size={32} className="text-primary mx-auto" />
                               <div>
                                  <p className="text-sm font-black uppercase tracking-tight">Generate Salary Slip</p>
                                  <p className="text-[10px] text-muted-foreground font-bold mt-1">Issue monthly payment record</p>
                               </div>
                               <button className="w-full py-3 bg-primary text-white text-[10px] font-black uppercase rounded-xl shadow-lg shadow-primary/20">Generate for {new Date().toLocaleString('default', { month: 'long' })}</button>
                            </div>
                         </div>

                         <div className="space-y-4">
                            <h4 className="text-[10px] font-black uppercase text-muted-foreground tracking-widest border-b pb-2">Recent Salary Slips</h4>
                            {staffDetails?.slips.length === 0 ? (
                               <p className="py-8 text-center text-xs font-bold text-muted-foreground uppercase italic">No payment history available</p>
                            ) : (
                               <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {staffDetails.slips.map((slip: any) => (
                                     <div key={slip.id} className="p-4 rounded-2xl border bg-card flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                           <div className="p-2 rounded-lg bg-emerald-100 text-emerald-600"><CreditCard size={18} /></div>
                                           <div>
                                              <p className="text-sm font-black">{new Date(0, slip.month - 1).toLocaleString('default', { month: 'long' })} {slip.year}</p>
                                              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-tight">Net Paid: ₹ {slip.net_salary}</p>
                                           </div>
                                        </div>
                                        <button className="p-2 hover:bg-secondary rounded-lg text-primary transition-colors"><Download size={16} /></button>
                                     </div>
                                  ))}
                               </div>
                            )}
                         </div>
                      </div>
                    )}

                    {activeTab === "performance" && (
                      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-8">
                         <div className="flex items-center justify-between">
                            <h4 className="text-lg font-black tracking-tighter">Performance Review</h4>
                            <button className="px-4 py-2 bg-primary text-white text-[10px] font-black uppercase rounded-lg">+ Add Evaluation</button>
                         </div>
                         
                         {staffDetails?.performance.length === 0 ? (
                           <div className="py-20 text-center bg-secondary/10 rounded-3xl border-2 border-dashed border-border">
                              <Award size={40} className="text-muted-foreground mx-auto mb-3" />
                              <p className="text-xs font-bold text-muted-foreground uppercase">No performance records yet</p>
                           </div>
                         ) : (
                           <div className="space-y-4">
                              {staffDetails.performance.map((perf: any) => (
                                <div key={perf.id} className="p-6 rounded-3xl border bg-card space-y-4">
                                   <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-1">
                                         {[...Array(5)].map((_, i) => (
                                            <Award key={i} size={14} className={i < perf.rating ? "text-amber-500 fill-amber-500" : "text-muted-foreground/30"} />
                                         ))}
                                      </div>
                                      <p className="text-[10px] font-black text-muted-foreground uppercase">{perf.evaluation_date}</p>
                                   </div>
                                   <div>
                                      <h5 className="text-sm font-black mb-1">Observation & Feedback</h5>
                                      <p className="text-xs text-muted-foreground leading-relaxed">{perf.feedback}</p>
                                   </div>
                                   {perf.achievements && (
                                      <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                                         <p className="text-[10px] font-black uppercase text-emerald-700 mb-1">Key Achievements</p>
                                         <p className="text-xs font-bold text-emerald-900">{perf.achievements}</p>
                                      </div>
                                   )}
                                </div>
                              ))}
                           </div>
                         )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
