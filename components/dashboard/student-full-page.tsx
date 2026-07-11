"use client"

import { FormEvent, useCallback, useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, ArrowUpCircle, CreditCard, Edit, Loader2, LogOut, Printer, RefreshCw, UserRound } from "lucide-react"
import { toast } from "sonner"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAuthStore, useClassStore, useSchoolDetailsStore, useSessionStore, useStudentStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { StudentIdCard } from "@/components/dashboard/student-id-card"

type Role = "principal" | "teacher"
type Action = "view" | "edit" | "promote" | "transfer"

const editFields = [
  ["full_name", "Full name"], ["roll_number", "Roll number"],
  ["father_name", "Father's name"], ["mother_name", "Mother's name"],
  ["guardian_name", "Guardian name"], ["guardian_phone", "Guardian phone"],
  ["parent_phone", "Parent phone"], ["email", "Email"],
  ["dob", "Date of birth"], ["blood_group", "Blood group"],
  ["admission_number", "Admission number"], ["admission_date", "Admission date"],
  ["aadhar_card_number", "Aadhaar card number"], ["pen_number", "PEN number"],
  ["caste_category", "Caste category"], ["religion", "Religion"],
] as const

function mapStudent(row: any) {
  return {
    ...row,
    name: row.full_name || row.name || "Unknown student",
    class: row.class_name || "Not assigned",
    roll: row.roll_number || "—",
    email: row.email || row.profiles?.email || "",
  }
}

export default function StudentFullPage({ role, action }: { role: Role; action: Action }) {
  const router = useRouter()
  const params = useParams<{ studentId: string }>()
  const studentId = params.studentId
  const { user } = useAuthStore()
  const { classes, fetchClasses, fetchClassByTeacher } = useClassStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const { details: school, fetchDetails: fetchSchool } = useSchoolDetailsStore()
  const { promoteStudent, transferStudent } = useStudentStore()
  const [student, setStudent] = useState<any>(null)
  const [form, setForm] = useState<any>({})
  const [targetClassId, setTargetClassId] = useState("")
  const [reason, setReason] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [principalSignature, setPrincipalSignature] = useState<string | null>(null)

  const basePath = role === "principal" ? "/principal/students" : "/teacher/my-class"

  const loadStudent = useCallback(async () => {
    if (!user?.schoolId || !studentId) return
    setLoading(true)
    setError("")
    const { data, error: queryError } = await supabase
      .from("students")
      .select("*, profiles:profile_id(email)")
      .eq("id", studentId)
      .eq("school_id", user.schoolId)
      .maybeSingle()

    if (queryError || !data) {
      setError(queryError?.message || "Student record was not found or you do not have access.")
      setStudent(null)
    } else {
      const mapped = mapStudent(data)
      setStudent(mapped)
      setForm({ ...mapped, full_name: mapped.name, roll_number: mapped.roll })
    }
    setLoading(false)
  }, [studentId, user?.schoolId])

  useEffect(() => {
    if (!user?.schoolId) return
    const classesRequest = role === "teacher" && user.id
      ? fetchClassByTeacher(user.schoolId, user.id)
      : fetchClasses(user.schoolId)
    const signatureRequest = supabase.from("profiles").select("signature").eq("school_id", user.schoolId).eq("role", "principal").maybeSingle()
    void Promise.all([loadStudent(), classesRequest, fetchActiveSession(user.schoolId), fetchSchool(user.schoolId), signatureRequest]).then(([, , , , signatureResult]) => {
      setPrincipalSignature(signatureResult.data?.signature || null)
    })
  }, [user?.schoolId, user?.id, role, loadStudent, fetchClasses, fetchClassByTeacher, fetchActiveSession, fetchSchool])

  const go = (nextAction: Action) => {
    const suffix = nextAction === "view" ? "" : `/${nextAction}`
    router.push(`${basePath}/${studentId}${suffix}`)
  }

  const saveEdit = async (event: FormEvent) => {
    event.preventDefault()
    if (!user?.schoolId) return
    setSaving(true)
    try {
      const selectedClass = classes.find((item: any) => item.id === form.class_id)
      const payload = {
        ...Object.fromEntries(editFields.map(([key]) => [key, form[key] || null])),
        gender: form.gender || null,
        class_id: form.class_id || null,
        class_name: selectedClass ? `${selectedClass.name}${selectedClass.section ? ` ${selectedClass.section}` : ""}` : student.class_name,
        address: form.address || null,
      }
      const response = await fetch("/api/school/admin/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: studentId, type: "student", schoolId: user.schoolId, data: payload }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || "Student could not be updated.")
      toast.success("Student data updated successfully")
      go("view")
    } catch (saveError: any) {
      toast.error(saveError.message || "Student could not be updated.")
    } finally {
      setSaving(false)
    }
  }

  const submitPromotion = async () => {
    if (!user?.schoolId || !targetClassId) return
    const selectedClass = classes.find((item: any) => item.id === targetClassId)
    if (!selectedClass) return
    setSaving(true)
    const className = `${selectedClass.name}${selectedClass.section ? ` ${selectedClass.section}` : ""}`
    const success = await promoteStudent(user.schoolId, studentId, targetClassId, className, activeSession?.id)
    setSaving(false)
    if (!success) return
    toast.success("Student promoted successfully")
    go("view")
  }

  const submitTransfer = async () => {
    if (!user?.schoolId || !reason.trim()) return
    setSaving(true)
    const success = await transferStudent(user.schoolId, studentId, reason.trim())
    setSaving(false)
    if (!success) return toast.error("Transfer operation failed")
    toast.success("Student marked as transferred")
    router.push(basePath)
  }

  const title = action === "view" ? "Student Details" : action === "edit" ? "Edit Student" : action === "promote" ? "Promote Student" : "Transfer Student"

  return (
    <DashboardLayout role={role}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" onClick={() => router.push(basePath)} aria-label="Back to students"><ArrowLeft size={18} /></Button>
            <div><h1 className="text-2xl font-bold">{title}</h1><p className="text-sm text-muted-foreground">{student?.name || "Student record"}</p></div>
          </div>
          {student && <span className="w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase text-emerald-700">{student.status || "active"}</span>}
        </div>

        {loading ? (
          <Card><CardContent className="flex min-h-72 items-center justify-center"><Loader2 className="animate-spin text-primary" size={30} /></CardContent></Card>
        ) : error ? (
          <Card><CardContent className="flex min-h-72 flex-col items-center justify-center gap-4 text-center"><UserRound size={42} className="text-muted-foreground" /><div><h2 className="font-bold">Student page could not load</h2><p className="mt-1 max-w-lg text-sm text-muted-foreground">{error}</p></div><div className="flex gap-2"><Button variant="outline" onClick={() => router.push(basePath)}>Back</Button><Button onClick={loadStudent}><RefreshCw size={16} /> Retry</Button></div></CardContent></Card>
        ) : student ? (
          <>
            <Card>
              <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-primary/10 text-2xl font-black text-primary">
                  {student.id_card_photo_url ? <img src={student.id_card_photo_url} alt={student.name} className="h-full w-full object-cover" /> : student.name[0]}
                </div>
                <div className="flex-1"><h2 className="text-xl font-black">{student.name}</h2><p className="text-sm text-muted-foreground">Class {student.class} · Roll {student.roll}</p><p className="mt-1 text-sm text-muted-foreground">{student.email || student.parent_phone || "No contact available"}</p></div>
                {action === "view" && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => go("edit")}><Edit size={16} /> Edit</Button><Button variant="outline" onClick={() => go("promote")}><ArrowUpCircle size={16} /> Promote</Button><Button variant="outline" onClick={() => go("transfer")} className="text-amber-700"><LogOut size={16} /> Transfer</Button></div>}
              </CardContent>
            </Card>

            {action === "view" && (
              <>
                <Card><CardHeader><CardTitle>Student information</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[["Admission number", student.admission_number], ["Gender", student.gender], ["Date of birth", student.dob], ["Father's name", student.father_name], ["Mother's name", student.mother_name], ["Guardian phone", student.guardian_phone || student.parent_phone], ["Blood group", student.blood_group], ["Admission date", student.admission_date], ["Address", student.address]].map(([label, value]) => <div key={label} className="rounded-xl border bg-secondary/20 p-4"><p className="text-xs font-bold uppercase text-muted-foreground">{label}</p><p className="mt-1 font-medium">{value || "Not provided"}</p></div>)}
                </CardContent></Card>
                <Card className="student-view-id-card"><CardHeader className="flex flex-row items-center justify-between"><CardTitle className="flex items-center gap-2"><CreditCard size={18} /> Student ID Card</CardTitle><Button onClick={() => window.print()}><Printer size={16} /> Print / Download</Button></CardHeader><CardContent className="overflow-x-auto rounded-b-xl bg-slate-100 p-6"><div className="flex min-w-[3.5in] justify-center"><StudentIdCard student={student} schoolName={school?.name || user?.schoolName} principalSignature={principalSignature} /></div></CardContent></Card>
                <div className="hidden student-view-id-card-print"><StudentIdCard student={student} schoolName={school?.name || user?.schoolName} principalSignature={principalSignature} printable /></div>
                <style>{`@media print { body * { visibility: hidden !important; } .student-view-id-card-print, .student-view-id-card-print * { visibility: visible !important; } .student-view-id-card-print { display: flex !important; position: fixed; inset: 0; align-items: center; justify-content: center; background: white; z-index: 999999; } @page { size: A4 portrait; margin: 0; } }`}</style>
              </>
            )}

            {action === "edit" && (
              <Card><CardHeader><CardTitle>Edit student data</CardTitle></CardHeader><CardContent><form onSubmit={saveEdit} className="grid gap-4 sm:grid-cols-2">
                {editFields.map(([key, label]) => <label key={key} className="space-y-1.5 text-sm font-medium"><span>{label}</span><input type={key.includes("date") || key === "dob" ? "date" : key === "email" ? "email" : "text"} value={form[key] || ""} onChange={e => setForm((old: any) => ({ ...old, [key]: e.target.value }))} className="w-full rounded-lg border bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring" /></label>)}
                <label className="space-y-1.5 text-sm font-medium"><span>Gender</span><select value={form.gender || ""} onChange={e => setForm((old: any) => ({ ...old, gender: e.target.value }))} className="w-full rounded-lg border bg-background px-3 py-2.5"><option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option></select></label>
                <label className="space-y-1.5 text-sm font-medium"><span>Class</span><select value={form.class_id || ""} onChange={e => setForm((old: any) => ({ ...old, class_id: e.target.value }))} className="w-full rounded-lg border bg-background px-3 py-2.5"><option value="">Select class</option>{classes.map((item: any) => <option key={item.id} value={item.id}>{item.name}{item.section ? ` ${item.section}` : ""}</option>)}</select></label>
                <label className="space-y-1.5 text-sm font-medium sm:col-span-2"><span>Address</span><textarea value={form.address || ""} onChange={e => setForm((old: any) => ({ ...old, address: e.target.value }))} className="min-h-24 w-full rounded-lg border bg-background px-3 py-2.5" /></label>
                <div className="flex gap-3 sm:col-span-2"><Button type="button" variant="outline" onClick={() => go("view")}>Cancel</Button><Button type="submit" disabled={saving}>{saving && <Loader2 size={16} className="animate-spin" />} Save changes</Button></div>
              </form></CardContent></Card>
            )}

            {action === "promote" && <Card><CardHeader><CardTitle>Select the new class</CardTitle></CardHeader><CardContent className="space-y-5"><p className="text-sm text-muted-foreground">Move {student.name} from {student.class} to another class. Academic history will remain preserved.</p><select value={targetClassId} onChange={e => setTargetClassId(e.target.value)} className="w-full rounded-lg border bg-background px-3 py-3"><option value="">Select next class</option>{classes.filter((item: any) => item.id !== student.class_id).map((item: any) => <option key={item.id} value={item.id}>{item.name}{item.section ? ` ${item.section}` : ""}</option>)}</select><div className="flex gap-3"><Button variant="outline" onClick={() => go("view")}>Cancel</Button><Button disabled={!targetClassId || saving} onClick={submitPromotion}>{saving && <Loader2 size={16} className="animate-spin" />} Confirm promotion</Button></div></CardContent></Card>}

            {action === "transfer" && <Card><CardHeader><CardTitle>Transfer student out</CardTitle></CardHeader><CardContent className="space-y-5"><p className="text-sm text-muted-foreground">This will mark {student.name} as transferred and deactivate the linked login. Existing records will be preserved.</p><textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Transfer reason / remarks" className="min-h-32 w-full rounded-lg border bg-background px-3 py-3" /><div className="flex gap-3"><Button variant="outline" onClick={() => go("view")}>Cancel</Button><Button disabled={!reason.trim() || saving} onClick={submitTransfer} className="bg-amber-600 text-white hover:bg-amber-700">{saving && <Loader2 size={16} className="animate-spin" />} Confirm transfer</Button></div></CardContent></Card>}
          </>
        ) : null}
      </div>
    </DashboardLayout>
  )
}
