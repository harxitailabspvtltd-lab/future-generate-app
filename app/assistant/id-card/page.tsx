"use client"

import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { useAuthStore, useSessionStore, useSchoolDetailsStore } from "@/lib/store"
import { Printer, CreditCard, User, RefreshCw, Briefcase, Phone, Mail, MapPin } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export default function AssistantIDCardPage() {
  const { user } = useAuthStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const { details: school, fetchDetails: fetchSchool } = useSchoolDetailsStore()
  const [principalSign, setPrincipalSign] = useState<string | null>(null)
  const [profileData, setProfileData] = useState<{ avatar_url?: string; address?: string; phone?: string } | null>(null)

  useEffect(() => {
    if (user?.id) {
      async function fetchProfile() {
        if (!user?.id) return
        const { data } = await supabase
          .from('profiles')
          .select('avatar_url, address, phone')
          .eq('id', user.id)
          .maybeSingle()
        if (data) {
          setProfileData(data)
        }
      }
      fetchProfile()
    }
  }, [user?.id])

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

  const IDCardContent = ({ isPrint = false }) => (
    <div 
      className={`w-[3.5in] h-[2in] rounded-2xl overflow-hidden flex flex-col relative bg-white border border-slate-200 ${!isPrint ? 'shadow-2xl transition-transform hover:scale-105 duration-300' : ''}`}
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
        <div className="w-20 h-24 bg-white/50 backdrop-blur-sm rounded-xl flex-shrink-0 border-2 border-primary/20 overflow-hidden shadow-inner flex items-center justify-center">
          {(profileData?.avatar_url || user?.avatar_url) ? (
            <img src={profileData?.avatar_url || user?.avatar_url} alt="Profile Photo" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-primary font-black text-2xl bg-primary/5 uppercase">
              {user?.name?.[0] || "A"}
            </div>
          )}
        </div>
        <div className="flex-1 space-y-1 overflow-hidden">
          <h3 className="font-black text-[14px] text-blue-900 uppercase leading-none truncate drop-shadow-sm mb-1">{user?.name}</h3>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Designation</p>
              <p className="text-[10px] font-extrabold text-slate-800 leading-none">Assistant Teacher</p>
            </div>
            <div className="space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Blood Group</p>
              <p className="text-[10px] font-black text-destructive uppercase leading-none">A+</p>
            </div>
            <div className="col-span-2 space-y-0">
              <p className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Address</p>
              <p className="text-[9px] font-black text-slate-800 leading-tight line-clamp-2 italic">{profileData?.address || user?.address || 'N/A'}</p>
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
    <DashboardLayout role="assistant">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner border border-primary/10">
              <CreditCard size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">My Identity Card</h1>
              <p className="text-sm text-muted-foreground font-medium italic">Official Assistant Teacher Digital ID</p>
            </div>
          </div>
          <button 
            onClick={() => window.print()}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20"
          >
            <Printer size={16} /> Print ID Card
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <Card className="border-none shadow-sm overflow-hidden bg-card/40 backdrop-blur-sm border border-border/50">
            <CardHeader className="bg-muted/30 border-b">
               <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <Briefcase size={16} className="text-primary" /> Employment Profile
               </CardTitle>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
               <div className="flex items-center gap-6 pb-6 border-b border-dashed">
                  <div className="w-20 h-24 rounded-2xl bg-primary/10 overflow-hidden flex items-center justify-center border border-primary/10 shadow-inner flex-shrink-0">
                    {(profileData?.avatar_url || user?.avatar_url) ? (
                      <img src={profileData?.avatar_url || user?.avatar_url} alt="Profile Photo" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-primary text-2xl font-black uppercase">
                        {user?.name?.[0] || "A"}
                      </span>
                    )}
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tighter">{user?.name}</h2>
                    <p className="text-xs font-bold text-muted-foreground uppercase">Assistant Teacher • Dept of Academics</p>
                    <span className="inline-block mt-2 px-3 py-1 bg-blue-100 text-blue-700 text-[8px] font-black uppercase rounded-full">Permanent Staff</span>
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex items-center gap-3">
                     <div className="p-2 rounded-lg bg-secondary/50 text-primary"><Mail size={16} /></div>
                     <div>
                        <p className="text-[10px] font-black text-muted-foreground uppercase">Official Email</p>
                        <p className="font-bold text-sm truncate max-w-[150px]">{user?.email}</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-3">
                     <div className="p-2 rounded-lg bg-secondary/50 text-primary"><Phone size={16} /></div>
                     <div>
                        <p className="text-[10px] font-black text-muted-foreground uppercase">Contact No</p>
                        <p className="font-bold text-sm">{profileData?.phone || user?.phone || 'N/A'}</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-3 md:col-span-2">
                     <div className="p-2 rounded-lg bg-secondary/50 text-primary"><MapPin size={16} /></div>
                     <div>
                        <p className="text-[10px] font-black text-muted-foreground uppercase">Residential Address</p>
                        <p className="font-bold text-sm leading-relaxed">{profileData?.address || user?.address || 'N/A'}</p>
                     </div>
                  </div>
               </div>
            </CardContent>
          </Card>

          <div className="flex flex-col items-center gap-8 py-8 bg-slate-100 rounded-3xl border border-slate-200">
             <p className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <RefreshCw size={14} className="text-primary" /> Card Preview
             </p>
             
             <IDCardContent isPrint={false} />

             <div className="px-8 text-center max-w-sm">
                <p className="text-[10px] font-bold text-muted-foreground leading-relaxed uppercase">Important: This identity card remains the property of {user?.schoolName}. Please report loss immediately.</p>
             </div>
          </div>
        </div>

        {/* Printable View (Hidden) */}
        <div className="hidden print:block fixed inset-0 bg-white z-[9999]">
          <div className="p-20 flex items-center justify-center h-full">
            <IDCardContent isPrint={true} />
          </div>
        </div>

        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            body * { visibility: hidden; }
            .print\\:block, .print\\:block * { visibility: visible; }
            .print\\:block {
              position: fixed; left: 0; top: 0; width: 100%; height: 100%;
              display: flex !important; align-items: center; justify-content: center;
              background: white; margin: 0; padding: 0; z-index: 9999;
            }
            @page { size: A4; margin: 0; }
          }
        ` }} />
      </div>
    </DashboardLayout>
  )
}
