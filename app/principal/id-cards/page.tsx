"use client"

import { useEffect, useMemo, useState } from "react"
import { CheckSquare, CreditCard, Loader2, Printer, Search, Square, Users } from "lucide-react"
import { toast } from "sonner"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { StudentIdCard } from "@/components/dashboard/student-id-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuthStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"

const CARDS_PER_PAGE = 8

function chunkStudents(students: any[]) {
  const pages: any[][] = []
  for (let index = 0; index < students.length; index += CARDS_PER_PAGE) {
    pages.push(students.slice(index, index + CARDS_PER_PAGE))
  }
  return pages
}

export default function PrincipalStudentIdCardsPage() {
  const user = useAuthStore((state) => state.user)
  const [students, setStudents] = useState<any[]>([])
  const [classes, setClasses] = useState<any[]>([])
  const [schoolName, setSchoolName] = useState("")
  const [principalSignature, setPrincipalSignature] = useState<string | null>(null)
  const [classId, setClassId] = useState("all")
  const [search, setSearch] = useState("")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user?.schoolId) return
    let cancelled = false

    async function loadData() {
      setLoading(true)
      const [studentsResult, classesResult, schoolResult, signatureResult] = await Promise.all([
        supabase.from("students").select("*").eq("school_id", user!.schoolId).or("status.neq.transferred,status.is.null").order("full_name"),
        supabase.from("classes").select("*").eq("school_id", user!.schoolId).order("name"),
        supabase.from("schools").select("*").eq("id", user!.schoolId).maybeSingle(),
        supabase.from("profiles").select("signature").eq("school_id", user!.schoolId).eq("role", "principal").maybeSingle(),
      ])
      if (cancelled) return
      if (studentsResult.error) toast.error("Student ID-card list could not be loaded")
      setStudents(studentsResult.data || [])
      setClasses(classesResult.data || [])
      setSchoolName(schoolResult.data?.name || schoolResult.data?.school_name || user?.schoolName || "SCHOOL ERP")
      setPrincipalSignature(signatureResult.data?.signature || null)
      setLoading(false)
    }

    void loadData()
    return () => { cancelled = true }
  }, [user?.schoolId, user?.schoolName])

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students.filter((student) => {
      const matchesClass = classId === "all" || student.class_id === classId
      const matchesSearch = !query || [student.full_name, student.roll_number, student.admission_number]
        .some((value) => String(value || "").toLowerCase().includes(query))
      return matchesClass && matchesSearch
    })
  }, [students, classId, search])

  const selectedStudents = useMemo(() => students.filter((student) => selectedIds.has(student.id)), [students, selectedIds])
  const printPages = useMemo(() => chunkStudents(selectedStudents), [selectedStudents])
  const allFilteredSelected = filteredStudents.length > 0 && filteredStudents.every((student) => selectedIds.has(student.id))

  const toggleStudent = (studentId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(studentId)) next.delete(studentId)
      else next.add(studentId)
      return next
    })
  }

  const selectAllFiltered = () => {
    setSelectedIds((current) => {
      const next = new Set(current)
      filteredStudents.forEach((student) => next.add(student.id))
      return next
    })
  }

  const printSelected = () => {
    if (selectedStudents.length === 0) {
      toast.error("Select at least one student ID card")
      return
    }
    window.print()
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6 principal-id-card-screen">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div><h1 className="flex items-center gap-2 text-2xl font-bold"><CreditCard className="text-primary" /> Student ID Cards</h1><p className="text-sm text-muted-foreground">Class-wise bulk print and PDF download</p></div>
          <Button onClick={printSelected} disabled={selectedStudents.length === 0} className="w-full lg:w-auto"><Printer size={17} /> {allFilteredSelected ? "Print / Download All" : "Print / Download Selected"} ({selectedStudents.length})</Button>
        </div>

        <Card>
          <CardContent className="grid gap-3 p-5 md:grid-cols-[220px_1fr_auto]">
            <select value={classId} onChange={(event) => { setClassId(event.target.value); setSelectedIds(new Set()) }} className="rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring">
              <option value="all">All Classes</option>
              {classes.map((item) => <option key={item.id} value={item.id}>{item.name}{item.section ? ` ${item.section}` : ""}</option>)}
            </select>
            <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, roll or admission number" className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
            <div className="flex gap-2"><Button variant="outline" onClick={selectAllFiltered} disabled={filteredStudents.length === 0}><CheckSquare size={16} /> Select All</Button><Button variant="outline" onClick={() => setSelectedIds(new Set())} disabled={selectedStudents.length === 0}>Clear All</Button></div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Card><CardContent className="p-4"><p className="text-2xl font-black">{filteredStudents.length}</p><p className="text-xs text-muted-foreground">Visible students</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-2xl font-black text-primary">{selectedStudents.length}</p><p className="text-xs text-muted-foreground">Selected cards</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-2xl font-black">{printPages.length}</p><p className="text-xs text-muted-foreground">A4 pages</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-2xl font-black">8</p><p className="text-xs text-muted-foreground">Cards per page</p></CardContent></Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Users size={18} /> Students</CardTitle></CardHeader>
          <CardContent className="p-0">
            {loading ? <div className="flex justify-center py-16"><Loader2 className="animate-spin text-primary" /></div> : filteredStudents.length === 0 ? <div className="py-16 text-center text-sm text-muted-foreground">No active students found</div> : (
              <div className="divide-y">
                {filteredStudents.map((student) => {
                  const selected = selectedIds.has(student.id)
                  return <button key={student.id} type="button" onClick={() => toggleStudent(student.id)} className={`flex w-full items-center gap-4 px-5 py-4 text-left transition-colors ${selected ? "bg-primary/5" : "hover:bg-secondary/40"}`}>
                    {selected ? <CheckSquare className="shrink-0 text-primary" size={20} /> : <Square className="shrink-0 text-muted-foreground" size={20} />}
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/10 font-black text-primary">{student.id_card_photo_url ? <img src={student.id_card_photo_url} alt={student.full_name} className="h-full w-full object-cover" /> : student.full_name?.[0]}</div>
                    <div className="min-w-0 flex-1"><p className="truncate font-bold">{student.full_name}</p><p className="truncate text-xs text-muted-foreground">Class {student.class_name || "N/A"} · Roll {student.roll_number || "N/A"} · Adm {student.admission_number || "N/A"}</p></div>
                    <span className="hidden text-xs font-bold text-muted-foreground sm:block">{selected ? "Selected" : "Select"}</span>
                  </button>
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="id-card-print-root">
        {printPages.map((pageStudents, pageIndex) => (
          <section key={pageIndex} className="id-card-print-page">
            {pageStudents.map((student) => <StudentIdCard key={student.id} student={student} schoolName={schoolName} principalSignature={principalSignature} printable />)}
          </section>
        ))}
      </div>

      <style>{`
        .id-card-print-root { display: none; }
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          html, body { background: white !important; }
          body * { visibility: hidden !important; }
          .id-card-print-root, .id-card-print-root * { visibility: visible !important; }
          .id-card-print-root { display: block !important; position: absolute; inset: 0; width: 100%; background: white; }
          .id-card-print-page {
            display: grid !important;
            grid-template-columns: repeat(2, 3.5in);
            grid-template-rows: repeat(4, 2in);
            column-gap: 6mm;
            row-gap: 6mm;
            width: 190mm;
            height: 277mm;
            align-content: start;
            justify-content: center;
            overflow: hidden;
            break-after: page;
            page-break-after: always;
          }
          .id-card-print-page:last-child { break-after: auto; page-break-after: auto; }
          .student-id-card-print { width: 3.5in !important; height: 2in !important; min-width: 3.5in !important; min-height: 2in !important; break-inside: avoid !important; page-break-inside: avoid !important; box-shadow: none !important; }
        }
      `}</style>
    </DashboardLayout>
  )
}
