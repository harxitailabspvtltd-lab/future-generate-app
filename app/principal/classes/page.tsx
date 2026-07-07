"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BookOpen, Plus, Loader2, X, GraduationCap, UserCheck, Users, Trash2 } from "lucide-react"
import { useClassStore, useAuthStore, useTeacherStore } from "@/lib/store"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

export default function ClassesPage() {
    const { classes, isLoading, fetchClasses, addClass, assignTeacherToClass, deleteClass, subscribe } = useClassStore()
    const { teachers, fetchTeachers } = useTeacherStore()
    const { user } = useAuthStore()
    
    const [showAddModal, setShowAddModal] = useState(false)
    const [showAssignModal, setShowAssignModal] = useState(false)
    const [selectedClass, setSelectedClass] = useState<any>(null)
    const [selectedTeacherId, setSelectedTeacherId] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    
    const [formData, setFormData] = useState({ name: "", section: "", class_teacher_id: "" })
    const [selectedStandard, setSelectedStandard] = useState("Ist")

    const standards = [
        "Nursery", "L.K.G", "U.K.G", "Ist", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th", "Other"
    ]

    const handleStandardChange = (val: string) => {
        setSelectedStandard(val)
        if (val !== "Other") {
            setFormData({ ...formData, name: val })
        } else {
            setFormData({ ...formData, name: "" })
        }
    }

    const handleDeleteClass = async (id: string, name: string, section: string) => {
        if (!user?.schoolId) return
        if (window.confirm(`Are you sure you want to delete Class ${name}-${section}? This will also affect student assignments.`)) {
            setIsSubmitting(true)
            const success = await deleteClass(user.schoolId, id)
            if (success) {
                toast.success("Class deleted successfully")
            } else {
                toast.error("Failed to delete class")
            }
            setIsSubmitting(false)
        }
    }

    useEffect(() => {
        if (user?.schoolId) {
            fetchClasses(user.schoolId)
            fetchTeachers(user.schoolId)
            return subscribe(user.schoolId)
        }
    }, [user?.schoolId, fetchClasses, fetchTeachers, subscribe])

    const handleAddClass = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!user?.schoolId) return
        setIsSubmitting(true)
        const success = await addClass(user.schoolId, formData)
        if (success) {
            toast.success("Class added successfully")
            setShowAddModal(false)
            setFormData({ name: "", section: "", class_teacher_id: "" })
        } else {
            toast.error("Failed to add class")
        }
        setIsSubmitting(false)
    }

    const handleAssignTeacher = async () => {
        if (!selectedClass) return
        setIsSubmitting(true)
        const success = await assignTeacherToClass(selectedClass.id, selectedTeacherId)
        if (success) {
            toast.success(selectedTeacherId ? "Teacher assigned successfully" : "Class teacher removed")
            setShowAssignModal(false)
            setSelectedClass(null)
            setSelectedTeacherId("")
        } else {
            toast.error("Failed to update assignment")
        }
        setIsSubmitting(false)
    }

    const getTeacherName = (id?: string) => {
        if (!id) return "Not Assigned"
        return teachers.find(t => t.id === id)?.name || "Unknown Teacher"
    }

    return (
        <DashboardLayout role="principal">
            <div className="flex flex-col gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">Class Management</h1>
                        <p className="text-sm text-muted-foreground">Manage grade levels, sections and assign class teachers</p>
                    </div>
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 transition-all shadow-lg shadow-primary/20"
                    >
                        <Plus size={16} /> Add Class
                    </button>
                </div>

                {isLoading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="animate-spin text-primary" />
                    </div>
                ) : classes.length === 0 ? (
                    <div className="text-center py-24 bg-card rounded-2xl border-2 border-dashed flex flex-col items-center gap-4">
                        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                            <GraduationCap size={32} />
                        </div>
                        <div className="max-w-xs">
                            <h3 className="text-lg font-bold">No Classes Found</h3>
                            <p className="text-sm text-muted-foreground">Start by adding your first class and section to begin managing students and teachers.</p>
                        </div>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="mt-2 flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-bold"
                        >
                            <Plus size={18} /> Add Your First Class
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {classes.map((cls) => (
                            <Card key={cls.id} className="group hover:ring-2 hover:ring-primary/20 transition-all border-border/50">
                                <CardContent className="pt-6">
                                    <div className="flex flex-col gap-4">
                                        <div className="flex items-center justify-between">
                                            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-black text-xl">
                                                {cls.name}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button 
                                                    onClick={() => handleDeleteClass(cls.id, cls.name, cls.section)}
                                                    className="p-1.5 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive hover:text-white transition-all"
                                                    title="Delete Class"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                                <div className="text-right">
                                                    <h3 className="font-bold text-lg text-foreground">Section {cls.section}</h3>
                                                </div>
                                            </div>                                        </div>
                                        
                                        <div className="pt-4 border-t border-border/50">
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Class Teacher</p>
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 overflow-hidden">
                                                    <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                                                        <Users size={12} className="text-muted-foreground" />
                                                    </div>
                                                    <span className="text-sm font-bold truncate">
                                                        {getTeacherName(cls.class_teacher_id)}
                                                    </span>
                                                </div>
                                                <Button 
                                                    size="sm" 
                                                    variant="secondary" 
                                                    className="h-8 text-[10px] font-black uppercase"
                                                    onClick={() => {
                                                        setSelectedClass(cls)
                                                        setSelectedTeacherId(cls.class_teacher_id || "")
                                                        setShowAssignModal(true)
                                                    }}
                                                >
                                                    Assign
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                {/* Add Class Modal */}
                {showAddModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                        <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
                            <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                                <CardTitle className="text-xl font-black">Create New Class</CardTitle>
                                <button onClick={() => setShowAddModal(false)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                                    <X size={20} />
                                </button>
                            </CardHeader>
                            <CardContent className="pt-6">
                                <form onSubmit={handleAddClass} className="space-y-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Select Standard</label>
                                        <select
                                            value={selectedStandard}
                                            onChange={e => handleStandardChange(e.target.value)}
                                            className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-medium appearance-none"
                                        >
                                            {standards.map(std => (
                                                <option key={std} value={std}>{std}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-muted-foreground uppercase">Class Name</label>
                                            <input
                                                required
                                                readOnly={selectedStandard !== "Other"}
                                                value={formData.name}
                                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                                className={`w-full px-4 py-2.5 rounded-xl border outline-none focus:ring-2 focus:ring-primary/20 text-sm font-medium ${selectedStandard !== "Other" ? "bg-muted/50" : "bg-background"}`}
                                                placeholder={selectedStandard === "Other" ? "e.g. Special Class" : ""}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-bold text-muted-foreground uppercase">Section</label>
                                            <input
                                                required
                                                value={formData.section}
                                                onChange={e => setFormData({ ...formData, section: e.target.value })}
                                                className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-medium"
                                                placeholder="e.g. A"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Assign Teacher (Optional)</label>
                                        <select
                                            value={formData.class_teacher_id}
                                            onChange={e => setFormData({ ...formData, class_teacher_id: e.target.value })}
                                            className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-medium appearance-none"
                                        >
                                            <option value="">Select a Teacher</option>
                                            {teachers.map(t => (
                                                <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>
                                            ))}
                                        </select>
                                    </div>

                                    <button
                                        disabled={isSubmitting}
                                        className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-black hover:opacity-90 transition-opacity disabled:opacity-50 mt-4 flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                                    >
                                        {isSubmitting && <Loader2 className="animate-spin" size={18} />}
                                        Create Class
                                    </button>
                                </form>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* Assign Teacher Modal */}
                {showAssignModal && selectedClass && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                        <Card className="w-full max-w-sm shadow-2xl animate-in zoom-in-95 duration-200">
                            <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                                <CardTitle className="text-lg font-black">Assign Class Teacher</CardTitle>
                                <button onClick={() => setShowAssignModal(false)} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                                    <X size={20} />
                                </button>
                            </CardHeader>
                            <CardContent className="pt-6">
                                <div className="mb-6 p-4 rounded-xl bg-secondary/50 border border-border/50">
                                    <p className="text-xs font-bold text-muted-foreground uppercase">Assigning for Class</p>
                                    <p className="text-xl font-black text-primary">{selectedClass.name}-{selectedClass.section}</p>
                                </div>
                                
                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-muted-foreground uppercase">Select Teacher</label>
                                        <select
                                            className="w-full px-4 py-2.5 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-primary/20 text-sm font-medium"
                                            value={selectedTeacherId}
                                            onChange={(e) => setSelectedTeacherId(e.target.value)}
                                            disabled={isSubmitting}
                                        >
                                            <option value="">None / Remove Assigned</option>
                                            {teachers.map(t => (
                                                <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>
                                            ))}
                                        </select>
                                    </div>
                                    
                                    <Button 
                                        className="w-full py-6 rounded-xl font-bold shadow-lg shadow-primary/20"
                                        disabled={isSubmitting}
                                        onClick={handleAssignTeacher}
                                    >
                                        {isSubmitting ? (
                                            <Loader2 className="animate-spin mr-2" size={18} />
                                        ) : (
                                            <UserCheck className="mr-2" size={18} />
                                        )}
                                        Confirm Assignment
                                    </Button>

                                    <p className="text-[10px] text-muted-foreground text-center">Changes will reflect immediately for the teacher.</p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </DashboardLayout>
    )
}
