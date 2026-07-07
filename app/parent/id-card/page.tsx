"use client"

import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { useAuthStore, useSessionStore, useSchoolDetailsStore } from "@/lib/store"
import { Printer, CreditCard, GraduationCap, RefreshCw } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export default function StudentIDCardPage() {
  const { user, setSelectedStudent } = useAuthStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const { details: school, fetchDetails: fetchSchool } = useSchoolDetailsStore()
  const [principalSign, setPrincipalSign] = useState<string | null>(null)

  useEffect(() => {
    if (user?.schoolId) {
      fetchActiveSession(user.schoolId)
      fetchSchool(user.schoolId)

      async function fetchPrincipalSignature() {
        if (!user?.schoolId) return
        const { data } = await supabase
          .from('profiles')
          .select('signature')
          .eq('school_id', user.schoolId)
          .eq('role', 'principal')
          .maybeSingle()
        
        if (data?.signature) {
          setPrincipalSign(data.signature)
        }
      }
      fetchPrincipalSignature()
    }
  }, [user?.schoolId, fetchActiveSession, fetchSchool])

  const selectedStudent = user?.children?.find(c => c.id === user?.selectedStudentId)
  const [studentData, setStudentData] = useState<any>(null)

  useEffect(() => {
    if (selectedStudent?.id) {
      async function fetchStudent() {
        if (!selectedStudent?.id) return
        const { data } = await supabase
          .from('students')
          .select('*')
          .eq('id', selectedStudent.id)
          .maybeSingle()
        if (data) {
          setStudentData(data)
        }
      }
      fetchStudent()
    }
  }, [selectedStudent?.id])

  const activeStudent = studentData || selectedStudent

  if (!activeStudent) {
    return (
      <DashboardLayout role="parent">
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground font-bold italic uppercase tracking-widest text-sm">No student selected or data not found.</p>
        </div>
      </DashboardLayout>
    )
  }

  const IDCardContent = ({ isPrint = false }) => (
    <div 
      className={`w-[3.5in] h-[2in] rounded-2xl overflow-hidden flex flex-col relative bg-white border border-slate-200 id-card-print-element ${!isPrint ? 'shadow-2xl transition-transform hover:scale-105 duration-300' : ''}`}
      style={{ 
        backgroundImage: 'url(/images/id-card-bg.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact'
      } as any}
    >
      <div className="pt-2 pb-1 px-4 flex items-center justify-between relative z-10 w-full gap-1">
        <img src="/images/logo.png" alt="Logo" className="w-7 h-7 object-contain flex-shrink-0" />
        <h2 
          className="font-black text-[15px] leading-none uppercase tracking-tighter max-w-[272px] text-right flex-1 min-w-0 whitespace-nowrap" 
          style={{ color: '#cca43b', fontFamily: 'cursive', textShadow: '0.5px 0.5px 0px rgba(0,0,0,0.1)' }}
          title={user?.schoolName}
        >
          {user?.schoolName || "SCHOOL ERP"}
        </h2>
      </div>
      <div className="flex-1 flex p-4 pt-3.5 gap-4 relative z-10">
        <div className="w-20 h-24 bg-white/50 backdrop-blur-sm rounded-xl flex-shrink-0 border-2 border-primary/20 overflow-hidden shadow-inner">
          {activeStudent.id_card_photo_url ? (
            <img src={activeStudent.id_card_photo_url} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-primary font-black text-2xl">{activeStudent.full_name[0]}</div>
          )}
        </div>
        <div className="flex-1 space-y-1 overflow-hidden">
          <h3 className="font-black text-[14px] text-blue-900 uppercase leading-none truncate drop-shadow-sm mb-1">{activeStudent.full_name}</h3>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
            <div className="col-span-2 space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Father's Name</p>
              <p className="text-[11px] font-black text-slate-900 uppercase truncate leading-none">{activeStudent.father_name || 'N/A'}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Class / Roll</p>
              <p className="text-[10px] font-extrabold text-slate-800 leading-none">{activeStudent.class_name} / {activeStudent.roll_number}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Adm No</p>
              <p className="text-[10px] font-extrabold text-slate-800 leading-none">{activeStudent.admission_number || 'N/A'}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">DOB</p>
              <p className="text-[10px] font-extrabold text-slate-800 leading-none">{activeStudent.dob || 'N/A'}</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Blood Group</p>
              <p className="text-[10px] font-black text-destructive uppercase leading-none">{activeStudent.blood_group || 'N/A'}</p>
            </div>
            <div className="col-span-2 space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Address</p>
              <p className="text-[9px] font-black text-slate-800 leading-tight line-clamp-2 italic">{activeStudent.address || 'N/A'}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute right-1 bottom-3 text-right z-10 flex flex-col items-end">
        {principalSign ? (
          <img src={principalSign} alt="Signature" className="h-5 max-w-[72px] object-contain mb-0.5 ml-auto" />
        ) : (
          <div className="h-5" />
        )}
        <div className="w-14 border-b border-slate-400 mr-6" />
        <p className="text-[4px] font-black uppercase mt-0.5 text-slate-500 mr-6">Principal Signature</p>
      </div>
    </div>
  )

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner border border-primary/10">
              <CreditCard size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">My Identity Card</h1>
              <p className="text-sm text-muted-foreground font-medium italic">Official Digital Identity Card</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {user?.children && user.children.length > 1 && (
              <select 
                value={user.selectedStudentId} 
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="bg-secondary/50 border-none rounded-xl px-4 py-2.5 text-xs font-black uppercase outline-none cursor-pointer hover:bg-secondary transition-all"
              >
                {user.children.map(child => (
                  <option key={child.id} value={child.id}>Switch to {child.full_name.split(' ')[0]}</option>
                ))}
              </select>
            )}
            <button 
              onClick={() => window.print()}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20"
            >
              <Printer size={16} /> Print Card
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <Card className="border-none shadow-sm overflow-hidden bg-card/40 backdrop-blur-sm border border-border/50">
            <CardHeader className="bg-muted/30 border-b">
               <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <GraduationCap size={16} className="text-primary" /> Profile Details
               </CardTitle>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
               <div className="flex items-center gap-6 pb-6 border-b border-dashed">
                  <div className="w-20 h-24 rounded-2xl bg-primary/10 overflow-hidden flex items-center justify-center border border-primary/10 shadow-inner flex-shrink-0">
                    {activeStudent.id_card_photo_url ? (
                      <img src={activeStudent.id_card_photo_url} alt={activeStudent.full_name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-primary text-2xl font-black uppercase">
                        {activeStudent.full_name[0]}
                      </span>
                    )}
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tighter">{activeStudent.full_name}</h2>
                    <p className="text-xs font-bold text-muted-foreground uppercase">{activeStudent.class_name} • Roll No: {activeStudent.roll_number}</p>
                    <span className="inline-block mt-2 px-3 py-1 bg-emerald-100 text-emerald-700 text-[8px] font-black uppercase rounded-full">Official Digital ID</span>
                  </div>
               </div>

               <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Student ID</p>
                     <p className="font-bold text-sm">#{activeStudent.id.slice(0, 8)}</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Adm No.</p>
                     <p className="font-bold text-sm uppercase">{activeStudent.admission_number || 'N/A'}</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Father's Name</p>
                     <p className="font-bold text-sm uppercase">{activeStudent.father_name || 'N/A'}</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Mother's Name</p>
                     <p className="font-bold text-sm uppercase">{activeStudent.mother_name || 'N/A'}</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Date of Birth</p>
                     <p className="font-bold text-sm">{activeStudent.dob || 'N/A'}</p>
                  </div>
                  <div className="space-y-1">
                     <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Blood Group</p>
                     <p className="font-bold text-sm text-destructive">{activeStudent.blood_group || 'N/A'}</p>
                  </div>
               </div>

               <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">Residential Address</p>
                  <p className="text-xs font-medium leading-relaxed">{activeStudent.address || "Address not available."}</p>
               </div>
            </CardContent>
          </Card>

          <div className="flex flex-col items-center gap-8 py-8 bg-slate-100 rounded-3xl border border-slate-200">
             <p className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <RefreshCw size={14} className="text-primary" /> Live Preview
             </p>
             
             <IDCardContent isPrint={false} />

             <div className="px-8 text-center max-w-sm">
                <p className="text-[10px] font-bold text-muted-foreground leading-relaxed uppercase">Important: Carry this card at all times within school premises. Replacement requires principal approval.</p>
             </div>
          </div>
        </div>

        {/* Printable View (Hidden) */}
        <div className="hidden print:block id-card-print-container">
          <IDCardContent isPrint={true} />
        </div>

        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            body {
              background: white !important;
            }
            body * {
              visibility: hidden !important;
            }
            .id-card-print-container, .id-card-print-container * {
              visibility: visible !important;
            }
            .id-card-print-container {
              visibility: visible !important;
              display: flex !important;
              position: fixed !important;
              inset: 0 !important;
              width: 100vw !important;
              height: 100vh !important;
              align-items: center !important;
              justify-content: center !important;
              background: white !important;
              z-index: 9999999 !important;
            }
            .id-card-print-element {
              visibility: visible !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
            @page {
              size: A4 portrait;
              margin: 0;
            }
          }
        ` }} />
      </div>
    </DashboardLayout>
  )
}
