"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Award, FileText, Download, Printer, Loader2, Eye, Calendar, ShieldCheck, X, Search, RefreshCw, User } from "lucide-react"
import { useCertificationStore, useAuthStore, useSchoolDetailsStore, useSessionStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"

export default function ParentCertificatesPage() {
  const { user } = useAuthStore()
  const { certificates, isLoading, fetchCertificates, subscribe } = useCertificationStore()
  const { details: school, fetchDetails: fetchSchool } = useSchoolDetailsStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  
  const [selectedCert, setSelectedCert] = useState<any>(null)
  const [previewScale, setScale] = useState(0.6)
  const [studentPhoto, setStudentPhoto] = useState<string | null>(null)
  const [principalSign, setPrincipalSign] = useState<string | null>(null)
  const [teacherSign, setTeacherSign] = useState<string | null>(null)

  useEffect(() => {
    if (user?.schoolId && user?.selectedStudentId) {
      fetchCertificates(user.schoolId, null, user.selectedStudentId)
      fetchSchool(user.schoolId)
      fetchActiveSession(user.schoolId)
      
      const unsubscribe = subscribe(user.schoolId, null, user.selectedStudentId)
      return () => unsubscribe()
    }
  }, [user?.schoolId, user?.selectedStudentId])

  useEffect(() => {
    const fetchSigns = async () => {
      if (!user?.schoolId || !selectedCert?.student_id) return

      // Fetch Principal Signature
      const { data: pData } = await supabase
        .from('profiles')
        .select('signature')
        .eq('school_id', user.schoolId)
        .eq('role', 'principal')
        .maybeSingle()
      if (pData?.signature) setPrincipalSign(pData.signature)

      // Fetch Class Teacher Signature for this specific student's class
      const { data: sData } = await supabase
        .from('students')
        .select('class_id')
        .eq('id', selectedCert.student_id)
        .maybeSingle()
      
      if (sData?.class_id) {
        const { data: cData } = await supabase
          .from('classes')
          .select('class_teacher_id')
          .eq('id', sData.class_id)
          .maybeSingle()
        
        if (cData?.class_teacher_id) {
          const { data: tData } = await supabase
            .from('profiles')
            .select('signature')
            .eq('id', cData.class_teacher_id)
            .maybeSingle()
          if (tData?.signature) setTeacherSign(tData.signature)
        }
      }
    }
    fetchSigns()
  }, [user?.schoolId, selectedCert])

  useEffect(() => {
    if (selectedCert?.student_id) {
      const fetchPhoto = async () => {
        const { data } = await supabase
          .from('students')
          .select('id_card_photo_url')
          .eq('id', selectedCert.student_id)
          .maybeSingle()
        if (data?.id_card_photo_url) setStudentPhoto(data.id_card_photo_url)
      }
      fetchPhoto()
    } else {
      setStudentPhoto(null)
    }
  }, [selectedCert])

  // Get current design from school details (Source of Truth)
  const currentDesign = school?.marksheet_config || {
    fontStyle: 'sans',
    borderStyle: 'double',
    borderWidth: 12,
    headerAlignment: 'center'
  }

  const themeColor = school?.theme_color || "#1E3A8A"
  const visibleCertificates = certificates.filter((cert: any) => !cert.approval_status || cert.approval_status === 'issued')

  const isMarksheet = selectedCert?.certificate_type === 'marksheet';
  const examResults = (selectedCert?.content?.exam_results || []).slice(0, 12);
  const isPassed = examResults.length > 0 && examResults.every((res: any) => {
    const total = (Number(res.unit_test_1 ?? res.quarterly) || 0) + (Number(res.half_yearly) || 0) + (Number(res.unit_test_2) || 0) + (Number(res.final) || 0);
    return total >= ((Number(res.max_marks) || 400) * 0.33);
  });
  const studentDetails = {
    fatherName: selectedCert?.student_father_name || selectedCert?.content?.father_name || "N/A",
    motherName: selectedCert?.student_mother_name || selectedCert?.content?.mother_name || "N/A",
    aadhar: selectedCert?.student_aadhar_card_number || selectedCert?.content?.aadhar_card_number || "N/A",
    pen: selectedCert?.student_pen_number || selectedCert?.content?.pen_number || "N/A",
    address: selectedCert?.student_address || selectedCert?.content?.address || "N/A",
    className: selectedCert?.student_class_name || selectedCert?.content?.class_name || selectedCert?.class_name || "N/A",
    section: selectedCert?.class_section || selectedCert?.content?.section || "N/A",
    religion: selectedCert?.student_religion || selectedCert?.content?.religion || "N/A",
    caste: selectedCert?.student_caste_category || selectedCert?.content?.caste_category || "N/A",
    admissionNo: selectedCert?.student_admission_number || selectedCert?.content?.admission_number || "N/A",
    rollNo: selectedCert?.student_roll_number || selectedCert?.content?.roll_number || "N/A"
  };
  const labelColor = isMarksheet ? 'text-[#0b2545]/80' : 'text-amber-400';
  const valueColor = isMarksheet ? 'text-[#0b2545]' : 'text-white';
  const accentTextColor = isMarksheet ? 'text-[#8a6d3b]' : 'text-amber-400';
  const navyBorderColor = '#0b2545';
  const navyBorderClass = 'border-[#0b2545]/30';
  const bgTintClass = 'bg-[#0b2545]/5';

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6" style={{ "--school-theme": themeColor } as any}>
        {!selectedCert ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-black uppercase tracking-tight text-foreground flex items-center gap-3">
                   My Certificates & Marksheets
                   {isLoading && <Loader2 className="animate-spin text-primary" size={20} />}
                </h1>
                <p className="text-sm text-muted-foreground font-medium italic">Your official academic documents</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleCertificates.length === 0 && !isLoading ? (
                <Card className="col-span-full py-20 text-center border-dashed border-2">
                  <Award size={48} className="mx-auto text-muted-foreground opacity-20 mb-4" />
                  <p className="font-bold text-muted-foreground uppercase tracking-widest text-sm">No documents issued yet.</p>
                </Card>
              ) : (
                visibleCertificates.map((cert: any) => (
                  <Card key={cert.id} className="overflow-hidden hover:shadow-lg transition-all group border-primary/10">
                    <div className="h-2 w-full" style={{ backgroundColor: themeColor }} />
                    <CardHeader className="pb-4">
                      <div className="flex justify-between items-start mb-2">
                        <span className="px-2 py-1 bg-primary/10 text-primary text-[9px] font-black uppercase rounded tracking-tighter">
                          {cert.certificate_type}
                        </span>
                        <span className="text-[9px] font-bold text-muted-foreground">{cert.issue_date}</span>
                      </div>
                      <CardTitle className="text-sm font-black uppercase tracking-tight group-hover:text-primary transition-colors">
                        {cert.certificate_type === 'marksheet' ? 'Academic Marksheet' : cert.certificate_type.replace('_', ' ')}
                      </CardTitle>
                      <CardDescription className="text-[10px] font-bold">Ref No: {cert.certificate_no}</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <button 
                        onClick={() => setSelectedCert(cert)}
                        className="w-full py-2.5 bg-secondary text-foreground font-black uppercase text-[10px] rounded-xl flex items-center justify-center gap-2 hover:bg-primary hover:text-white transition-all shadow-sm"
                      >
                        <Eye size={14} /> View Document
                      </button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-4">
                <button onClick={() => setSelectedCert(null)} className="p-2.5 bg-secondary hover:bg-muted rounded-xl transition-all border shadow-sm"><X size={20} /></button>
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
                    <ShieldCheck className="text-emerald-500" size={20} /> Official Document
                  </h2>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-tighter">Reference: {selectedCert.certificate_no}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => window.print()} className="px-6 py-3 bg-primary text-white font-black rounded-xl uppercase text-xs flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all">
                  <Printer size={16} /> Print / Download PDF
                </button>
              </div>
            </div>

            <div className="flex flex-col bg-slate-200/50 rounded-3xl border border-slate-300/50 p-4 md:p-12 overflow-auto h-[calc(100vh-8rem)] min-h-[600px]">
              <div className="sticky top-0 mb-8 bg-white/80 backdrop-blur-md border border-slate-300 p-3 rounded-2xl flex items-center justify-center gap-6 z-10 shadow-sm w-fit mx-auto">
                 <div className="flex items-center gap-3">
                    <button onClick={() => setScale(Math.max(0.3, previewScale - 0.1))} className="p-2 hover:bg-slate-100 rounded-lg transition-colors border"><Search className="rotate-180" size={16} /></button>
                    <span className="text-[10px] font-black uppercase tracking-widest w-12 text-center">{Math.round(previewScale * 100)}%</span>
                    <button onClick={() => setScale(Math.min(1.5, previewScale + 0.1))} className="p-2 hover:bg-slate-100 rounded-lg transition-colors border"><Search size={16} /></button>
                 </div>
                 <div className="w-px h-6 bg-slate-200" />
                 <button onClick={() => setScale(0.6)} className="p-2 hover:bg-slate-100 rounded-lg transition-colors border flex items-center gap-2 px-3 text-[10px] font-black uppercase tracking-tighter"><RefreshCw size={14} /> Reset View</button>
              </div>

              <div className="flex flex-col items-center">
                <div 
                  id="certificate-preview" 
                  className="relative flex flex-col bg-white shadow-2xl origin-top transition-transform duration-200" 
                  style={{ 
                    width: '210mm', minHeight: '297mm', height: isMarksheet ? '297mm' : undefined, maxHeight: isMarksheet ? '297mm' : undefined, overflow: isMarksheet ? 'hidden' : undefined, padding: isMarksheet ? '18mm 15mm 15mm 15mm' : '25mm 15mm 15mm 15mm', 
                    borderColor: 'transparent', 
                    borderStyle: 'none', 
                    borderWidth: '0px', 
                    transform: `scale(${previewScale})`, 
                    marginBottom: `calc(297mm * ${previewScale} * -0.4)`,
                    fontFamily: currentDesign.fontStyle === 'serif' ? 'serif' : currentDesign.fontStyle === 'mono' ? 'monospace' : 'sans-serif',
                    backgroundImage: selectedCert?.certificate_type === 'marksheet' ? 'url(/images/marksheet-bg.png)' : 'url(/images/custom-cert-bg.png)',
                    backgroundSize: '100% 100%',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat'
                  } as any}
                >
                   {/* Strictly Pushed Corner Logo */}
                   <div className="absolute left-10 top-12">
                     <img 
                       src="/images/logo.png" 
                       alt="Logo" 
                       className="object-contain" 
                       style={{ width: '72px', height: '72px' }}
                     />
                   </div>

                   <div className={`flex flex-col border-b-2 w-full ${isMarksheet ? 'mt-2 mb-3 pb-3' : 'mt-10 mb-6 pb-4'}`} style={{ borderBottomColor: '#8a6d3b' }}>
                      <div className={`mb-3 relative w-full flex flex-col items-center justify-center min-h-[80px]`}>
                        <div className="text-center flex flex-col items-center w-full">
                          <p className="text-xs font-black uppercase tracking-widest text-[#0b2545]" style={{ marginBottom: isMarksheet ? '12px' : '4px' }}>
                            UDISE - 09160313812
                          </p>
                          <h2 
                            className={`text-[2.8125rem] text-[#8a6d3b] font-black tracking-tighter whitespace-nowrap`}
                            style={{ fontFamily: '"Brush Script MT", cursive', textTransform: 'none' }}
                          >
                            {school?.name || "SCHOOL ERP"}
                          </h2>
                          <p className={`text-sm font-black uppercase tracking-widest mt-2 text-[#0b2545]/80`}>
                            Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204
                          </p>
                          </div>
                          </div>
                          <div className={`w-full h-7 flex items-center justify-center font-black uppercase tracking-[0.2em] text-[10px] bg-[#0b2545] text-white`}>
                         {selectedCert.certificate_type === 'marksheet' ? selectedCert.content?.term : selectedCert.certificate_type.toUpperCase().replace('_', ' ')}
                      </div>
                   </div>

                   <div className="flex gap-4 items-start mb-6">
                      <div className={`flex-1 grid grid-cols-3 gap-y-1 gap-x-4 text-[7px] p-3 rounded-xl border border-dashed border-[#0b2545]/30 bg-[#0b2545]/5 [&_p:first-child]:text-[6px]`}>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Student Name</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedCert.student_name}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Father's Name</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.fatherName}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Mother's Name</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.motherName}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Class / Section</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.className} / {studentDetails.section}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Religion / Caste</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.religion} / {studentDetails.caste}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Roll Number</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.rollNo}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Admission No.</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.admissionNo}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Aadhar Card No.</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.aadhar}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>PEN</p><p className={`font-black uppercase text-[#0b2545]`}>{studentDetails.pen}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Ref No.</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedCert.certificate_no}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Session</p><p className={`font-black uppercase text-[#0b2545]`}>{activeSession?.name || "2024-25"}</p></div>
                         <div className="space-y-0.5"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Issue Date</p><p className={`font-black uppercase text-[#0b2545]`}>{selectedCert.issue_date}</p></div>
                         <div className="space-y-0.5 col-span-2"><p className={`text-[8px] font-black uppercase text-[#0b2545]/80`}>Address</p><p className={`font-black uppercase text-[#0b2545] leading-tight`}>{studentDetails.address}</p></div>
                      </div>
                      <div className={`w-28 h-32 rounded-xl border-2 border-[#0b2545]/30 overflow-hidden bg-white/5 flex-shrink-0 flex items-center justify-center`}>
                         {studentPhoto ? (
                            <img src={studentPhoto} alt="Student" className="w-full h-full object-cover" />
                         ) : (
                            <User size={40} className="text-muted-foreground/30" />
                         )}
                      </div>
                   </div>

                   {selectedCert.certificate_type === 'marksheet' && selectedCert.content?.exam_results ? (
                      <div className="flex-1 flex flex-col">
                         <table className="w-full border-collapse border-2" style={{ borderColor: navyBorderColor }}>
                            <thead style={{ backgroundColor: 'rgba(11, 37, 69, 0.12)' }}>
                               <tr className={`text-center font-black uppercase text-[8px] text-[#0b2545]`}>
                                  <th className="border-2 p-1.5 text-left" style={{ borderColor: navyBorderColor }} rowSpan={2}>Subjects</th>
                                  <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} colSpan={4}>Exam Marks</th>
                                  <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} rowSpan={2}>Max</th>
                                  <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} rowSpan={2}>Total</th>
                                  <th className="border-2 p-1.5" style={{ borderColor: navyBorderColor }} rowSpan={2}>Grade</th>
                               </tr>
                               <tr className={`text-center font-black uppercase text-[7px] text-[#0b2545]`}>
                                  <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Unit Test 1</th>
                                  <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Half</th>
                                  <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Unit Test 2</th>
                                  <th className="border-2 p-1" style={{ borderColor: navyBorderColor }}>Final</th>
                               </tr>
                            </thead>
                            <tbody className={`text-center text-[10px] font-bold uppercase text-[#0b2545]`}>
                               {examResults.map((res: any, idx: number) => {
                                  const subTotal = (Number(res.unit_test_1 ?? res.quarterly) || 0) + (Number(res.half_yearly) || 0) + (Number(res.unit_test_2) || 0) + (Number(res.final) || 0);
                                  const calculateGrade = (m: number, mx: number) => {
                                    const p = (m / mx) * 100;
                                    if (p >= 90) return 'A+'; if (p >= 80) return 'A'; if (p >= 70) return 'B';
                                    if (p >= 60) return 'C'; if (p >= 50) return 'D'; return 'F';
                                  };
                                  return (
                                    <tr key={idx}>
                                       <td className={`border-2 px-2 py-1 text-left font-black text-[9px] text-[#0b2545]/90`} style={{ borderColor: navyBorderColor }}>{res.subject}</td>
                                       <td className={`border-2 p-1 ${Number(res.unit_test_1 ?? res.quarterly) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.unit_test_1 ?? res.quarterly ?? 0}</td>
                                       <td className={`border-2 p-1 ${Number(res.half_yearly) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.half_yearly || 0}</td>
                                       <td className={`border-2 p-1 ${Number(res.unit_test_2) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.unit_test_2 || 0}</td>
                                       <td className={`border-2 p-1 ${Number(res.final) < 33 ? 'text-rose-600' : ''}`} style={{ borderColor: navyBorderColor }}>{res.final || 0}</td>
                                       <td className="border-2 p-1" style={{ borderColor: navyBorderColor }}>{res.max_marks || 400}</td>
                                       <td className={`border-2 p-1 font-black text-sm ${subTotal < 99 ? 'text-rose-600' : 'text-[#0b2545]'}`} style={{ borderColor: navyBorderColor }}>{subTotal}</td>
                                       <td className={`border-2 p-1 font-black ${subTotal < 99 ? 'text-rose-600' : 'text-[#8a6d3b]'}`} style={{ borderColor: navyBorderColor }}>{calculateGrade(subTotal, 300)}</td>
                                    </tr>
                                  );
                               })}
                            </tbody>
                            <tfoot className="border-2 font-black uppercase text-[10px]" style={{ borderColor: navyBorderColor, backgroundColor: 'rgba(11, 37, 69, 0.05)' }}>
                               <tr className="text-[#0b2545]">
                                  <td className={`border-2 p-2 text-right text-[#0b2545]`} style={{ borderColor: navyBorderColor }}>Grand Total</td>
                                  <td className="border-2 p-2" style={{ borderColor: navyBorderColor }} colSpan={4}>-</td>
                                  <td className="border-2 p-2" style={{ borderColor: navyBorderColor }}>{selectedCert.content.exam_results.reduce((acc: number, curr: any) => acc + (Number(curr.max_marks) || 400), 0)}</td>
                                  <td className={`border-2 p-2 text-base text-[#0b2545]`} style={{ borderColor: navyBorderColor }}>
                                    {selectedCert.content.exam_results.reduce((acc: number, curr: any) => acc + (Number(curr.unit_test_1 ?? curr.quarterly) || 0) + (Number(curr.half_yearly) || 0) + (Number(curr.unit_test_2) || 0) + (Number(curr.final) || 0), 0)}
                                  </td>
                                  <td className={`border-2 p-2 text-[#0b2545]`} style={{ borderColor: navyBorderColor }}>-</td>
                               </tr>
                            </tfoot>
                         </table>
                         
                         <div className="mt-6">
                            <div className={`p-2.5 rounded-xl border-2 border-dashed ${navyBorderClass} ${bgTintClass} w-fit`}>
                               <p className={`text-[8px] font-black uppercase ${labelColor}`}>Result Status</p>
                               <p className={`text-lg font-black uppercase ${isPassed ? 'text-emerald-600' : 'text-rose-600'}`}>
                                  {isPassed ? 'PASSED' : 'FAILED'}
                               </p>
                            </div>
                         </div>

                         {selectedCert.remarks && (
                            <div className={`mt-4 p-4 border-2 rounded-xl ${navyBorderClass} ${bgTintClass}`}>
                               <p className={`text-[9px] font-black uppercase mb-1 ${labelColor}`}>Remarks</p>
                               <p className={`text-[11px] font-bold italic ${isMarksheet ? 'text-[#0b2545]' : 'text-white/90'}`}>{selectedCert.remarks}</p>
                            </div>
                         )}
                      </div>
                   ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 px-10">
                         <h3 className="text-4xl font-serif italic text-[#8a6d3b] mb-4">
                            {selectedCert.certificate_type.toUpperCase().replace('_', ' ')}
                         </h3>
                         
                         {selectedCert.certificate_type === 'transfer' && (
                           <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                             This is to certify that <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.content?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedCert.student_name}</span>, 
                             {selectedCert.content?.gender === 'Female' ? 'daughter' : 'son'} of <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.content?.father_name || "____________________"}</span>, 
                             was a bonafide student of Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204. During the academic session from <span className="font-black border-b border-[#0b2545]/30 px-1">{activeSession?.name || "__________"}</span>, 
                             the student remained disciplined, respectful, and academically sincere. As per the school records, {selectedCert.content?.gender === 'Female' ? 'she' : 'he'} has successfully completed all required formalities and is hereby granted this Transfer Certificate on request. We wish the student continued success, bright opportunities, and a prosperous future ahead.
                           </p>
                         )}

                         {selectedCert.certificate_type === 'bonafide' && (
                           <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                             This is to certify that <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.content?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedCert.student_name}</span> is a genuine and regular student of 
                             Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204, studying in Class <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.class_name || "__________"}</span> during the academic session <span className="font-black border-b border-[#0b2545]/30 px-1">{activeSession?.name || "__________"}</span>. 
                             The student bears a good academic record and is known for positive conduct and active participation in school activities. This certificate is being issued upon request for official and educational purposes.
                           </p>
                         )}

                         {selectedCert.certificate_type === 'character' && (
                           <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                             This is to certify that <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.content?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedCert.student_name}</span>, 
                             {selectedCert.content?.gender === 'Female' ? 'daughter' : 'son'} of <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.content?.father_name || "____________________"}</span>, 
                             has been a student of Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204. Throughout the period of study, the student has maintained excellent moral character, disciplined behavior, respectful conduct, and a positive attitude toward teachers and fellow students. We found {selectedCert.content?.gender === 'Female' ? 'her' : 'him'} sincere, responsible, and cooperative in academic as well as co-curricular activities. We wish {selectedCert.content?.gender === 'Female' ? 'her' : 'him'} a successful and bright future ahead.
                           </p>
                         )}

                         {selectedCert.certificate_type === 'achievement' && (
                           <p className="text-lg leading-relaxed font-medium text-[#0b2545]/90 text-justify">
                             This certificate is proudly awarded to <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.content?.gender === 'Female' ? 'Ms.' : 'Mr.'} {selectedCert.student_name}</span> in recognition of outstanding performance, dedication, creativity, and remarkable achievement in <span className="font-black border-b border-[#0b2545]/30 px-1">{selectedCert.content?.achievement || "____________________"}</span>. 
                             Your hard work, determination, and commitment have brought pride and excellence to Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204. May your passion and success continue to inspire everyone around you. Congratulations on your well-deserved achievement and best wishes for a brilliant future ahead.
                           </p>
                         )}
                      </div>
                   )}

                   <div id="signature-section" className={`mt-auto pt-10 flex justify-between items-end px-10 pb-4 ${isMarksheet ? 'text-[#0b2545]' : 'text-white'}`}>
                      <div className="text-center space-y-1">
                        {teacherSign && <img src={teacherSign} alt="Teacher Signature" className="h-10 w-auto object-contain mx-auto mb-1" />}
                        <div className={`w-32 border-b-2 ${isMarksheet ? 'border-[#0b2545]/50' : 'border-[#0b2545]/50'}`} />
                        <p className={`text-[9px] font-black uppercase ${isMarksheet ? 'text-[#0b2545]' : 'text-[#0b2545]'}`}>Class Teacher</p>
                      </div>
                      <div className="text-center space-y-1">
                        {principalSign && <img src={principalSign} alt="Principal Signature" className="h-10 w-auto object-contain mx-auto mb-1" />}
                        <div className={`w-32 border-b-2 ${isMarksheet ? 'border-[#0b2545]/50' : 'border-[#0b2545]/50'}`} />
                        <p className={`text-[9px] font-black uppercase ${isMarksheet ? 'text-[#0b2545]' : 'text-[#0b2545]'}`}>Principal</p>
                      </div>
                   </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            html, body { 
              margin: 0 !important; 
              padding: 0 !important; 
              width: 210mm !important;
              height: 297mm !important;
              overflow: hidden !important;
              background: white !important;
            }
            body * { visibility: hidden !important; }
            #certificate-preview, #certificate-preview * { 
              visibility: visible !important; 
            }
            #certificate-preview {
              position: fixed !important;
              left: 5mm !important;
              top: 0 !important;
              width: 200mm !important;
              height: 287mm !important;
              min-height: 287mm !important;
              margin: 0 !important;
              padding: ${selectedCert?.certificate_type === 'marksheet' ? '18mm 15mm 30mm 15mm' : '35mm 15mm 40mm 15mm'} !important;
              box-shadow: none !important;
              transform: scale(0.95) !important;
              transform-origin: top center !important;
              z-index: 9999 !important;
              display: flex !important;
              flex-direction: column !important;
              justify-content: flex-start !important;
              background-image: url(${selectedCert?.certificate_type === 'marksheet' ? '/images/marksheet-bg.png' : '/images/custom-cert-bg.png'}) !important;
              background-size: 100% 100% !important;
              background-position: center !important;
              background-repeat: no-repeat !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            #certificate-preview .flex-1 {
            flex: 1 !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: ${selectedCert?.certificate_type === 'marksheet' ? 'flex-start' : 'center'} !important;
            align-items: center !important;
            }
            #certificate-preview .grid {
              display: grid !important;
            }
            #certificate-preview tr {
              break-inside: avoid !important;
              page-break-inside: avoid !important;
            }
            #signature-section {
              position: absolute !important;
              bottom: ${selectedCert?.certificate_type === 'marksheet' ? '10mm' : '25mm'} !important;
              left: 0 !important;
              right: 0 !important;
              padding: 0 15mm !important;
              margin-top: 0 !important;
            }
            @page { 
              size: A4 portrait; 
              margin: 0 !important; 
            }
          }
        ` }} />
      </div>
    </DashboardLayout>
  )
}
