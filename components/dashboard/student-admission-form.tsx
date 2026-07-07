"use client"

import { useState, useEffect } from "react"
import { CardContent } from "@/components/ui/card"
import { Loader2, Camera, Upload } from "lucide-react"
import { useStudentStore } from "@/lib/store"
import { toast } from "sonner"
import { uploadToCloudinary } from "@/lib/cloudinary"

interface StudentAdmissionFormProps {
  schoolId: string
  sessionId: string
  classes: any[]
  onSuccess: () => void
  initialClassId?: string
  isTeacher?: boolean
}

export function StudentAdmissionForm({ 
  schoolId, 
  sessionId, 
  classes, 
  onSuccess, 
  initialClassId,
  isTeacher = false
}: StudentAdmissionFormProps) {
  const { addStudent, findSiblingByEmail } = useStudentStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCheckingSibling, setIsCheckingSibling] = useState(false)
  const [isSiblingFound, setIsSiblingFound] = useState(false)
  const [formData, setFormData] = useState({
    name: "", 
    class: "", 
    classId: "", 
    roll: "", 
    fatherName: "", 
    motherName: "", 
    guardianName: "",
    guardianPhone: "",
    phone: "", 
    gender: "Male", 
    email: "", 
    password: "", 
    address: "",
    dob: "",
    bloodGroup: "",
    admissionNumber: "",
    admissionDate: new Date().toISOString().split('T')[0],
    aadharCardNumber: "",
    penNumber: "",
    casteCategory: "",
    religion: "",
    id_card_photo_url: ""
  })

  const [isFormUploading, setIsFormUploading] = useState(false)

  const handleFormPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsFormUploading(true)
    try {
      toast.info("Uploading photo...")
      const secureUrl = await uploadToCloudinary(file)
      setFormData(prev => ({ ...prev, id_card_photo_url: secureUrl }))
      toast.success("Photo uploaded successfully")
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to upload photo.")
    } finally {
      setIsFormUploading(false)
    }
  }

  // Update class when initialClassId or classes list changes
  useEffect(() => {
    if (initialClassId && classes.length > 0) {
      const selected = classes.find(c => c.id === initialClassId)
      if (selected) {
        setFormData(prev => ({
          ...prev,
          classId: selected.id,
          class: `${selected.name} ${selected.section || ""}`.trim()
        }))
      }
    }
  }, [initialClassId, classes])

  const handleCheckSibling = async () => {
    if (!formData.email) {
      toast.error("Please enter an email address first.")
      return
    }

    setIsCheckingSibling(true)
    try {
      const sibling = await findSiblingByEmail(formData.email, schoolId)
      if (sibling) {
        setIsSiblingFound(true)
        setFormData(prev => ({
          ...prev,
          fatherName: sibling.father_name || "",
          motherName: sibling.mother_name || "",
          phone: sibling.parent_phone || "",
          address: sibling.address || "",
          password: "LOCKED_FOR_SIBLING" // Special flag or existing will be used by API
        }))
        toast.success("Sibling found! Parent details auto-filled.")
      } else {
        setIsSiblingFound(false)
        toast.info("No sibling found with this email.")
      }
    } catch (err) {
      toast.error("Error checking for siblings.")
    } finally {
      setIsCheckingSibling(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!schoolId) {
      toast.error("School configuration not found. Please sync your profile.")
      return
    }
    if (!formData.classId) {
      toast.error("Please select a class.")
      return
    }
    if (!formData.bloodGroup) {
      toast.error("Please select blood group.")
      return
    }
    if (!formData.id_card_photo_url) {
      toast.error("Please upload student photo.")
      return
    }
    if (!sessionId) {
      toast.error("No active academic session found. Please create one.")
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        ...formData,
        full_name: formData.name,
        class_id: formData.classId,
        class_name: formData.class,
        roll_number: formData.roll,
        father_name: formData.fatherName,
        mother_name: formData.motherName,
        guardian_name: formData.guardianName,
        guardian_phone: formData.guardianPhone,
        parent_phone: formData.phone,
        dob: formData.dob,
        blood_group: formData.bloodGroup,
        admission_number: formData.admissionNumber,
        admission_date: formData.admissionDate,
        aadhar_card_number: formData.aadharCardNumber,
        pen_number: formData.penNumber,
        caste_category: formData.casteCategory,
        religion: formData.religion
      }
      const res = await addStudent(schoolId, payload, sessionId)
      if (res && (res === true || res.success)) {
        toast.success("Student admitted successfully")
        onSuccess()
      } else {
        const errorMsg = res?.error || "Failed to admit student. Make sure email is unique for new parents."
        toast.error(errorMsg)
      }
    } catch (err) {
      toast.error("An unexpected error occurred.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <CardContent className="pt-0 h-[70vh] overflow-y-auto pr-2">
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4">
        <div className="flex justify-center mb-2 mt-4">
          <div className="relative group w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center text-primary border border-border/50 shadow-sm overflow-hidden">
            {formData.id_card_photo_url ? (
              <img src={formData.id_card_photo_url} alt="Upload preview" className="w-full h-full object-cover" />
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
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Email (Login ID)</label>
            <div className="flex gap-2">
              <input required type="email" value={formData.email} onChange={e => {
                setFormData({ ...formData, email: e.target.value })
                setIsSiblingFound(false)
              }} className="flex-1 px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="parent@email.com" />
              <button 
                type="button" 
                onClick={handleCheckSibling}
                disabled={isCheckingSibling}
                className="px-3 py-2 bg-secondary text-secondary-foreground rounded-lg text-[10px] font-black uppercase hover:bg-secondary/80 disabled:opacity-50"
              >
                {isCheckingSibling ? <Loader2 size={12} className="animate-spin" /> : "Check Sibling"}
              </button>
            </div>
            {isSiblingFound && <p className="text-[10px] text-emerald-500 font-bold">✓ Sibling linked. Shared parent account.</p>}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Login Password</label>
            <input 
              required 
              type="password" 
              value={formData.password} 
              disabled={isSiblingFound}
              onChange={e => setFormData({ ...formData, password: e.target.value })} 
              className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-muted/30" 
              placeholder={isSiblingFound ? "Shared with Sibling" : "••••••••"} 
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Student Full Name</label>
            <input required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="Aarav Sharma" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Gender</label>
            <select required value={formData.gender} onChange={e => setFormData({ ...formData, gender: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Date of Birth</label>
            <input required type="date" value={formData.dob} onChange={e => setFormData({ ...formData, dob: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Blood Group</label>
            <select required value={formData.bloodGroup} onChange={e => setFormData({ ...formData, bloodGroup: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
              <option value="">Select...</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Admission Number</label>
            <input required value={formData.admissionNumber} onChange={e => setFormData({ ...formData, admissionNumber: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="SCH-2024-001" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Admission Date</label>
            <input required type="date" value={formData.admissionDate} onChange={e => setFormData({ ...formData, admissionDate: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Aadhar Card Number</label>
            <input
              required
              inputMode="numeric"
              maxLength={12}
              pattern="[0-9]{12}"
              value={formData.aadharCardNumber}
              onChange={e => setFormData({ ...formData, aadharCardNumber: e.target.value.replace(/\D/g, "").slice(0, 12) })}
              className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="12 digit number"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">PEN Number</label>
            <input
              required
              inputMode="numeric"
              value={formData.penNumber}
              onChange={e => setFormData({ ...formData, penNumber: e.target.value.replace(/\D/g, "") })}
              className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="Permanent Education Number"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Caste Category</label>
            <select required value={formData.casteCategory} onChange={e => setFormData({ ...formData, casteCategory: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
              <option value="">Select...</option>
              <option value="General">General</option>
              <option value="OBC">OBC</option>
              <option value="SC">SC</option>
              <option value="ST">ST</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Religion</label>
            <select required value={formData.religion} onChange={e => setFormData({ ...formData, religion: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20">
              <option value="">Select...</option>
              <option value="HINDU">HINDU</option>
              <option value="MUSLIM">MUSLIM</option>
              <option value="SIKH">SIKH</option>
              <option value="CHRISTIAN">CHRISTIAN</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Class</label>
            <select
              required
              disabled={isTeacher}
              value={formData.classId}
              onChange={e => {
                const selectedClass = classes.find(c => c.id === e.target.value)
                setFormData({ ...formData, classId: e.target.value, class: selectedClass?.name || "" })
              }}
              className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-70"
            >
              <option value="">Select Class...</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Roll Number</label>
            <input required value={formData.roll} onChange={e => setFormData({ ...formData, roll: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20" placeholder="e.g. 01" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Father's Name</label>
            <input required disabled={isSiblingFound} value={formData.fatherName} onChange={e => setFormData({ ...formData, fatherName: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-muted/30" placeholder="Ramesh Sharma" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Mother's Name</label>
            <input required disabled={isSiblingFound} value={formData.motherName} onChange={e => setFormData({ ...formData, motherName: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-muted/30" placeholder="Sita Devi" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Parent Phone Number</label>
            <input required disabled={isSiblingFound} value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-muted/30" placeholder="10 digit number" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted-foreground uppercase">Residential Address</label>
            <input required disabled={isSiblingFound} value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} className="w-full px-4 py-2 rounded-lg border bg-background outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-muted/30" placeholder="Full residential address" />
          </div>
        </div>

        <button disabled={isSubmitting} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-black hover:opacity-90 transition-opacity disabled:opacity-50 mt-2 flex items-center justify-center gap-2">
          {isSubmitting && <Loader2 className="animate-spin" size={18} />}
          Complete Admission
        </button>
      </form>
    </CardContent>
  )
}
