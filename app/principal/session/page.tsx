"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { RefreshCw, UserMinus, GraduationCap, ArrowUpRight, AlertTriangle, CheckCircle2, Loader2, Plus, Calendar, X } from "lucide-react"
import { useStatsStore, useAuthStore, useSessionStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function SessionManagementPage() {
  const { user } = useAuthStore()
  const { stats, isLoading, fetchStats, subscribe } = useStatsStore()
  const { activeSession, fetchActiveSession, createSession, runAnnualPromotion, isLoading: isSessionLoading, subscribe: subscribeSession } = useSessionStore()
  const [isPromoting, setIsPromoting] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newSessionName, setNewSessionName] = useState("")

  useEffect(() => {
    if (user?.schoolId) {
      fetchStats(user.schoolId)
      fetchActiveSession(user.schoolId)
      const unsub1 = subscribe(user.schoolId)
      const unsub2 = subscribeSession(user.schoolId)
      return () => { unsub1?.(); unsub2?.() }
    }
  }, [user?.schoolId, fetchStats, fetchActiveSession, subscribe, subscribeSession])

  const handleCreateSession = async () => {
    if (!user?.schoolId || !newSessionName) return
    
    if (window.confirm(`Are you sure you want to activate session ${newSessionName}? This will set it as the current active session for the entire school.`)) {
      const success = await createSession(user.schoolId, newSessionName)

      if (success) {
        toast.success(`Session ${newSessionName} activated!`)
        setShowCreateModal(false)
        setNewSessionName("")
        fetchActiveSession(user.schoolId)
      } else {
        toast.error("Failed to create session. Check permissions.")
      }
    }
  }

  const handleRunPromotion = async () => {
    if (!user?.schoolId) return
    if (window.confirm("CRITICAL ACTION: Are you sure you want to run the Annual Promotion? This will move all passed students to the next class and cannot be undone.")) {
      setIsPromoting(true)
      const success = await runAnnualPromotion(user.schoolId)
      setIsPromoting(false)
      if (success) {
        toast.success("Annual Promotion completed successfully!")
        fetchStats(user.schoolId)
      } else {
        toast.error("Promotion failed. Please check if next classes are created.")
      }
    }
  }

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Session Management</h1>
            <p className="text-sm text-muted-foreground">Manage academic periods and student promotions</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="bg-amber-100 text-amber-700 px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2">
              <Calendar size={16} />
              Active: {activeSession?.name || "None"}
            </div>
            <Button onClick={() => setShowCreateModal(true)} className="gap-2 font-bold">
              <Plus size={16} /> New Session
            </Button>
          </div>
        </div>

        {/* ... existing stats grid ... */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <p className="text-xs font-bold text-muted-foreground uppercase">Total Students</p>
                <p className="text-2xl font-black">{stats.totalStudents}</p>
              </CardContent>
            </Card>
            <Card className="bg-emerald-50/50 border-emerald-100">
              <CardContent className="pt-6">
                <p className="text-xs font-bold text-emerald-700 uppercase">Passed (To Promote)</p>
                <p className="text-2xl font-black text-emerald-600">{stats.totalStudents}</p>
              </CardContent>
            </Card>
            <Card className="bg-red-50/50 border-red-100">
              <CardContent className="pt-6">
                <p className="text-xs font-bold text-red-700 uppercase">Failed (Repeat Class)</p>
                <p className="text-2xl font-black text-red-600">0</p>
              </CardContent>
            </Card>
            <Card className="bg-blue-50/50 border-blue-100">
              <CardContent className="pt-6">
                <p className="text-xs font-bold text-blue-700 uppercase">Fee Paid Students</p>
                <p className="text-2xl font-black text-blue-600">{Math.floor(stats.totalFees / 85000)}</p>
              </CardContent>
            </Card>
          </div>
        )}

        <Card className="border-primary/20">
          <CardHeader className="bg-primary/5 border-b">
            <CardTitle className="text-lg">Promotion & Session Transition Rules</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="p-2 rounded-lg bg-blue-100 text-blue-600"><GraduationCap size={20} /></div>
                <div>
                  <h4 className="font-bold text-sm">Graduation Rule (8th Grade)</h4>
                  <p className="text-xs text-muted-foreground mt-1">Students in 8th grade will be marked as 'Graduated'. Their UIDs will expire for login but all academic data will be preserved forever in history.</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2 rounded-lg bg-emerald-100 text-emerald-600"><ArrowUpRight size={20} /></div>
                <div>
                  <h4 className="font-bold text-sm">Auto-Promotion (Passed Students)</h4>
                  <p className="text-xs text-muted-foreground mt-1">Students from Nursery to 7th who passed will be moved to the next class (e.g., 5th → 6th) for the new session starting April 1st.</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2 rounded-lg bg-red-100 text-red-600"><RefreshCw size={20} /></div>
                <div>
                  <h4 className="font-bold text-sm">Failure Policy</h4>
                  <p className="text-xs text-muted-foreground mt-1">Failed students will remain in the same class but will start with fresh attendance and marks data for the new session.</p>
                </div>
              </div>

              <div className="pt-6 border-t flex flex-col items-center gap-4">
                <div className="text-center max-w-md">
                  <p className="text-sm font-bold text-red-600">DANGER ZONE</p>
                  <p className="text-xs text-muted-foreground">This action will close the current session and affects all students. This cannot be undone.</p>
                </div>
                <button
                  onClick={handleRunPromotion}
                  disabled={isPromoting || stats.totalStudents === 0}
                  className="flex items-center gap-2 px-8 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 transition-all shadow-xl disabled:opacity-50"
                >
                  {isPromoting ? "Processing Promotion..." : "Run Annual Promotion (Start 2026-27)"}
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Create Session Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <Card className="w-full max-w-sm p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 text-xl font-black">Activate New Session</h2>
                <button type="button" onClick={() => setShowCreateModal(false)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-secondary" aria-label="Close session form"><X size={20} /></button>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase text-muted-foreground">Session Name</label>
                <Input 
                  placeholder="e.g. 2025-26" 
                  value={newSessionName}
                  onChange={e => setNewSessionName(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setShowCreateModal(false)}>Cancel</Button>
                <Button className="flex-1 font-bold" onClick={handleCreateSession} disabled={isSessionLoading}>
                  {isSessionLoading ? <Loader2 className="animate-spin" /> : "Activate Now"}
                </Button>
              </div>
            </Card>
          </div>
        )}

        {isPromoting && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <Card className="w-full max-w-sm text-center p-8 space-y-4">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 size={32} />
              </div>
              <h2 className="text-xl font-black">Promotion Successful!</h2>
              <p className="text-sm text-muted-foreground">
                All students ({stats.totalStudents}) have been processed for the new session.
              </p>
              <button
                onClick={() => setIsPromoting(false)}
                className="w-full py-2 rounded-lg bg-primary text-primary-foreground font-bold"
              >
                Go to New Session
              </button>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
