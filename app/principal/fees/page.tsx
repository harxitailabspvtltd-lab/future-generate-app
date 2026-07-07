"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  IndianRupee, Search, History, CheckCircle2, Clock, AlertCircle,
  Eye, Plus, CreditCard, Banknote, Loader2, X,
  ChevronRight, Users, GraduationCap, Calendar, ArrowLeft,
  RefreshCw, FileText, Bus, Settings, Microscope, Building2, Zap, Save,
  TrendingUp, ListChecks, Layers
} from "lucide-react"
import { useFeeStore, useClassStore, useStudentStore, useAuthStore, useSessionStore } from "@/lib/store"
import { toast } from "sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import FeeInvoice from "@/components/dashboard/fee-invoice"

function StudentPhoto({ student, className, fallbackClassName = "" }: { student: any; className: string; fallbackClassName?: string }) {
  return (
    <div className={`${className} overflow-hidden bg-primary/10 flex items-center justify-center text-primary ${fallbackClassName}`}>
      {student?.id_card_photo_url ? (
        <img src={student.id_card_photo_url} alt={student.name || "Student"} className="h-full w-full object-cover" />
      ) : (
        student?.name?.[0] || "S"
      )}
    </div>
  )
}

export default function PrincipalFeesPage() {
  const { user } = useAuthStore()
  const { activeSession } = useSessionStore()
  const { 
    transactions, pendingPayments, installments, previousDues, studentFeeStructure, feeTypes,
    isLoading: loadingFees, fetchFees, fetchFeeTypes,
    fetchStudentFeeDetails, collectFee,
    addFeeType, updatePreviousDue, saveStudentFeeStructure, generateInstallments,
    fetchPendingPayments, approvePaymentApproval, rejectPaymentApproval,
    subscribe: subscribeFees 
  } = useFeeStore()
  const { classes, fetchClasses, subscribe: subscribeClasses } = useClassStore()
  const { students, fetchStudents, subscribe: subscribeStudents } = useStudentStore()

  const [activeTab, setActiveTab] = useState<'transactions' | 'students' | 'verification' | 'configuration'>('transactions')
  const [detailTab, setDetailTab] = useState<'pay' | 'settings' | 'dues' | 'history'>('pay')
  const [viewState, setViewState] = useState<'class' | 'student' | 'detail'>('class')
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null)
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({ amount: "", payment_mode: "Cash", remark: "" })
  const [search, setSearch] = useState("")
  const [selectedTxn, setSelectedTxn] = useState<any>(null)

  // Advanced Fee Info
  const [advFees, setAdvFees] = useState({
    previousDue: "0",
    monthlyFee: "0",
    practicalFee: "0",
    buildingFee: "0",
    electricFee: "0",
    busFee: "0",
    discountAmount: "0",
    discountReason: ""
  })

  // New Fee Type Form
  const [newFeeType, setNewFeeType] = useState({ name: "", amount: "", frequency: "Monthly" })

  // Modals
  const [showGenerateModal, setShowGenerateModal] = useState(false)

  useEffect(() => {
    if (user?.schoolId) {
      fetchFees(user.schoolId)
      fetchClasses(user.schoolId)
      fetchStudents(user.schoolId)
      fetchFeeTypes(user.schoolId)
      fetchPendingPayments(user.schoolId)

      const unsubFees = subscribeFees(user.schoolId, selectedStudent?.id)
      const unsubClasses = subscribeClasses(user.schoolId)
      const unsubStudents = subscribeStudents(user.schoolId)

      return () => {
        unsubFees()
        unsubClasses()
        unsubStudents()
      }
    }
  }, [user?.schoolId, selectedStudent?.id, fetchFees, fetchClasses, fetchStudents, fetchFeeTypes, fetchPendingPayments, subscribeFees, subscribeClasses, subscribeStudents])

  useEffect(() => {
    if (selectedStudent && user?.schoolId) {
      fetchStudentFeeDetails(user.schoolId, selectedStudent.id)
    }
  }, [selectedStudent, user?.schoolId, fetchStudentFeeDetails])

  // Sync info when student details load
  useEffect(() => {
    if (selectedStudent && !loadingFees) {
      const pDue = previousDues.find((d:any) => d.student_id === selectedStudent.id)?.amount || 0
      setAdvFees({
        previousDue: pDue.toString(),
        monthlyFee: (Number(studentFeeStructure?.annual_fee) || Number(studentFeeStructure?.monthly_fee) || 0).toString(),
        practicalFee: studentFeeStructure?.practical_fee?.toString() || "0",
        buildingFee: studentFeeStructure?.building_fee?.toString() || "0",
        electricFee: studentFeeStructure?.electric_fee?.toString() || "0",
        busFee: (Number(studentFeeStructure?.annual_bus_fee) || Number(studentFeeStructure?.bus_fee) || 0).toString(),
        discountAmount: studentFeeStructure?.discount_amount?.toString() || "0",
        discountReason: studentFeeStructure?.discount_reason || ""
      })
    }
  }, [studentFeeStructure, previousDues, selectedStudent, loadingFees])

  const handleCollectFee = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId || !selectedStudent) return
    const paymentAmount = Number(formData.amount || 0)
    if (paymentAmount <= 0) {
      toast.error("Enter a valid payment amount")
      return
    }
    setIsSubmitting(true)
    const success = await collectFee(user.schoolId, {
      student_id: selectedStudent.id,
      amount: paymentAmount,
      payment_mode: formData.payment_mode,
      status: 'paid',
      remarks: formData.remark,
      fee_breakout: { "Payment": paymentAmount }
    })
    if (success) {
      toast.success("Fee transaction recorded")
      setFormData({ amount: "", payment_mode: "Cash", remark: "" })
    }
    setIsSubmitting(false)
  }

  const handleApprovePayment = async (requestId: string) => {
    if (!user?.schoolId || !user?.id) return
    setIsSubmitting(true)
    const success = await approvePaymentApproval(user.schoolId, requestId, user.id)
    if (success) toast.success("Payment verified and saved")
    setIsSubmitting(false)
  }

  const handleRejectPayment = async (requestId: string) => {
    if (!user?.schoolId || !user?.id) return
    const reason = window.prompt("Reject reason (optional)") || ""
    setIsSubmitting(true)
    const success = await rejectPaymentApproval(user.schoolId, requestId, user.id, reason)
    if (success) toast.success("Payment request rejected")
    setIsSubmitting(false)
  }

  const handleSaveAdvFees = async () => {
    if (!user?.schoolId || !selectedStudent) return
    const discountAmount = Number(advFees.discountAmount || 0)
    if (discountAmount < 0 || discountAmount > calcSessionTotal()) {
      toast.error("Discount must be between ₹0 and the session total")
      return
    }
    if (discountAmount > 0 && !advFees.discountReason.trim()) {
      toast.error("Discount reason is required")
      return
    }
    setIsSubmitting(true)
    try {
      const annualOnlyFees = { ...advFees, practicalFee: "0", buildingFee: "0", electricFee: "0" }
      const p1 = updatePreviousDue(user.schoolId, selectedStudent.id, advFees.previousDue)
      const p2 = saveStudentFeeStructure(user.schoolId, selectedStudent.id, annualOnlyFees)
      const [dueSaved, structureSaved] = await Promise.all([p1, p2])
      if (!dueSaved || !structureSaved) throw new Error("Fee structure was not saved")
      toast.success("Student fee structure updated!")
      await fetchStudentFeeDetails(user.schoolId, selectedStudent.id)
    } catch (e) {
      toast.error("Failed to update structure")
    }
    setIsSubmitting(false)
  }

  const handleAddFeeType = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    setIsSubmitting(true)
    const success = await addFeeType(user.schoolId, {
      name: newFeeType.name,
      amount: parseFloat(newFeeType.amount),
      frequency: newFeeType.frequency
    })
    if (success) {
      toast.success("Fee type added successfully")
      setNewFeeType({ name: "", amount: "", frequency: "Monthly" })
    }
    setIsSubmitting(false)
  }

  const handleGenerate = async () => {
    if (!user?.schoolId || !activeSession) return
    setIsSubmitting(true)
    const genMonth = new Date().getMonth() + 1
    const genYear = new Date().getFullYear()
    const success = await generateInstallments(user.schoolId, activeSession.id, genMonth, genYear)
    if (success) {
      toast.success("Installments generated for all students")
      setShowGenerateModal(false)
    }
    setIsSubmitting(false)
  }

  const studentTransactions = transactions.filter((t:any) => t.student_id === selectedStudent?.id)
  const totalPaid = studentTransactions.reduce((acc:any, t:any) => acc + Number(t.amount || 0), 0)
  const totalDiscount = Number(studentFeeStructure?.discount_amount || 0)
  const receiptTransactions = selectedTxn ? transactions.filter((t: any) => t.student_id === selectedTxn.student_id) : studentTransactions
  const receiptTotalPaid = receiptTransactions.reduce((acc: number, t: any) => acc + Number(t.amount || 0), 0)
  
  const calcSessionTotal = () => {
    const annual = parseFloat(advFees.monthlyFee || "0")
    const annualBus = parseFloat(advFees.busFee || "0")
    const previous = parseFloat(advFees.previousDue || "0")
    return previous + annual + annualBus
  }

  const calculatedTotal = calcSessionTotal()
  const netBalance = calculatedTotal - totalPaid - totalDiscount
  const absBalance = Math.abs(netBalance)
  const isAdvance = netBalance < 0

  const todayCollection = transactions
    .filter((t:any) => new Date(t.created_at).toDateString() === new Date().toDateString())
    .reduce((acc:any, t:any) => acc + (t.amount || 0), 0)

  const cashCollection = transactions
    .filter((t:any) => t.payment_mode === 'Cash')
    .reduce((acc:any, t:any) => acc + (t.amount || 0), 0)

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {activeTab === 'students' && viewState !== 'class' && (
              <button onClick={() => setViewState(viewState === 'detail' ? 'student' : 'class')} className="p-2 hover:bg-secondary rounded-full transition-colors">
                <ArrowLeft size={20} />
              </button>
            )}
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Fees Management</h1>
              <p className="text-sm text-muted-foreground font-medium italic">Control collections, invoices and student dues</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
             <button onClick={() => setShowGenerateModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white text-xs font-black uppercase rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200">
                <RefreshCw size={14} /> Generate Month Dues
             </button>
          </div>
        </div>

        {/* Core Tabs */}
        <div className="flex border-b bg-card rounded-t-2xl overflow-x-auto no-scrollbar">
          {[
            { id: "transactions", label: "Transactions", icon: History },
            { id: "students", label: "Student Dues", icon: Users },
            { id: "verification", label: `Verify Payments (${pendingPayments.filter((p: any) => p.status === 'pending').length})`, icon: CheckCircle2 },
            { id: "configuration", label: "Global Structure", icon: Settings },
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

        {activeTab === 'transactions' && (
           <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="border-none shadow-sm bg-emerald-50">
                  <CardContent className="p-6">
                    <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Today's Total</p>
                    <p className="text-3xl font-black text-emerald-600">₹ {todayCollection.toLocaleString()}</p>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-sm">
                  <CardContent className="p-6">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Paid Records</p>
                    <p className="text-3xl font-black">{transactions.length}</p>
                  </CardContent>
                </Card>
                <Card className="border-none shadow-sm">
                  <CardContent className="p-6">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Total Cash</p>
                    <p className="text-3xl font-black text-indigo-600">₹ {cashCollection.toLocaleString()}</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-none shadow-sm overflow-hidden">
                 <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                       <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] border-b">
                          <tr>
                             <th className="px-6 py-4">Receipt</th>
                             <th className="px-6 py-4">Student</th>
                             <th className="px-6 py-4">Amount</th>
                             <th className="px-6 py-4">Mode</th>
                             <th className="px-6 py-4">Date</th>
                             <th className="px-6 py-4 text-center">Action</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y">
                          {transactions.map((t:any) => (
                             <tr key={t.id} className="hover:bg-muted/30 transition-colors">
                                <td className="px-6 py-4 font-mono font-black text-primary">{t.receipt_no}</td>
                                <td className="px-6 py-4 font-bold uppercase">{t.student_name}</td>
                                <td className="px-6 py-4 font-black text-emerald-600">₹ {t.amount}</td>
                                <td className="px-6 py-4 text-xs font-bold uppercase">{t.payment_mode}</td>
                                <td className="px-6 py-4 text-xs font-medium text-muted-foreground">
                                   {new Date(t.created_at).toLocaleDateString()}
                                </td>
                                <td className="px-6 py-4 text-center">
                                   <button 
                                      onClick={() => {
                                        const student = students.find((s:any) => s.id === t.student_id);
                                        if (student) setSelectedStudent(student);
                                        setSelectedTxn(t);
                                      }} 
                                      className="p-2 hover:bg-primary/10 text-primary rounded-lg"
                                   >
                                      <FileText size={16} />
                                   </button>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              </Card>
           </div>
        )}

        {activeTab === 'verification' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="border-none shadow-sm bg-amber-50">
                <CardContent className="p-6">
                  <p className="text-[10px] font-black text-amber-800 uppercase tracking-widest">Pending Verification</p>
                  <p className="text-3xl font-black text-amber-600">{pendingPayments.filter((p: any) => p.status === 'pending').length}</p>
                </CardContent>
              </Card>
              <Card className="border-none shadow-sm bg-emerald-50">
                <CardContent className="p-6">
                  <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Verified Requests</p>
                  <p className="text-3xl font-black text-emerald-600">{pendingPayments.filter((p: any) => p.status === 'verified').length}</p>
                </CardContent>
              </Card>
              <Card className="border-none shadow-sm bg-red-50">
                <CardContent className="p-6">
                  <p className="text-[10px] font-black text-red-800 uppercase tracking-widest">Rejected Requests</p>
                  <p className="text-3xl font-black text-red-600">{pendingPayments.filter((p: any) => p.status === 'rejected').length}</p>
                </CardContent>
              </Card>
            </div>

            <Card className="border-none shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] border-b">
                    <tr>
                      <th className="px-6 py-4">Student Details</th>
                      <th className="px-6 py-4">Requested By</th>
                      <th className="px-6 py-4">Amount</th>
                      <th className="px-6 py-4">Payment</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Verify</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {pendingPayments.map((payment: any) => (
                      <tr key={payment.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-black uppercase">{payment.student_name || 'Unknown Student'}</p>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase">
                            Class {payment.student_class || 'N/A'} • Roll {payment.student_roll || 'N/A'}
                          </p>
                          {payment.student_phone && <p className="text-[10px] font-bold text-muted-foreground">Phone: {payment.student_phone}</p>}
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs font-black uppercase">{payment.requested_by_name || 'Accountant'}</p>
                          <p className="text-[10px] font-bold text-muted-foreground">{payment.requested_by_email || ''}</p>
                          <p className="text-[10px] font-bold text-muted-foreground">{new Date(payment.created_at).toLocaleString()}</p>
                        </td>
                        <td className="px-6 py-4 font-black text-lg text-primary">₹ {Number(payment.amount || 0).toLocaleString()}</td>
                        <td className="px-6 py-4">
                          <p className="text-xs font-black uppercase">{payment.payment_mode}</p>
                          <p className="text-[10px] font-medium text-muted-foreground max-w-[220px] truncate">{payment.remarks || 'No remark'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-[9px] font-black uppercase ${
                            payment.status === 'verified' ? 'bg-emerald-100 text-emerald-700' :
                            payment.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                          }`}>
                            {payment.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {payment.status === 'pending' ? (
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleApprovePayment(payment.id)}
                                disabled={isSubmitting}
                                className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase hover:bg-emerald-700 disabled:opacity-50"
                              >
                                Verified
                              </button>
                              <button
                                onClick={() => handleRejectPayment(payment.id)}
                                disabled={isSubmitting}
                                className="px-3 py-2 rounded-lg bg-red-600 text-white text-[10px] font-black uppercase hover:bg-red-700 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <p className="text-center text-[10px] font-bold text-muted-foreground uppercase">
                              {payment.reviewed_at ? new Date(payment.reviewed_at).toLocaleDateString() : 'Reviewed'}
                            </p>
                          )}
                        </td>
                      </tr>
                    ))}
                    {pendingPayments.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-20 text-center text-muted-foreground font-bold italic uppercase tracking-widest opacity-50">
                          No payment verification requests yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {activeTab === 'students' && (
           <div className="space-y-6 animate-in fade-in duration-500">
              {viewState === 'class' && (
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {classes.map((cls:any) => {
                    const studentCount = students.filter((s:any) => s.class_id === cls.id).length;
                    return (
                      <Card key={cls.id} className="cursor-pointer hover:border-primary transition-all p-6 text-center shadow-sm group hover:shadow-lg" onClick={() => { setSelectedClassId(cls.id); setViewState('student'); }}>
                        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mx-auto mb-3 group-hover:scale-110 transition-transform"><GraduationCap size={24} /></div>
                        <h3 className="font-bold text-lg">{cls.name}</h3>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase">{cls.section}</p>
                        <div className="mt-3 flex items-center justify-center gap-1.5 px-2 py-1 bg-secondary rounded-lg">
                           <Users size={12} className="text-muted-foreground" />
                           <span className="text-[10px] font-black uppercase tracking-tighter">{studentCount} Students</span>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {viewState === 'student' && (
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {students.filter((s:any) => s.class_id === selectedClassId && s.name.toLowerCase().includes(search.toLowerCase())).map((s:any) => (
                    <Card key={s.id} className="cursor-pointer hover:bg-secondary/40 transition-colors p-4 flex items-center gap-4 border-none shadow-sm" onClick={() => { setSelectedStudent(s); setViewState('detail'); }}>
                      <StudentPhoto student={s} className="w-10 h-10 rounded-full flex-shrink-0" fallbackClassName="text-xs font-bold" />
                      <div className="overflow-hidden">
                        <h4 className="font-bold text-sm truncate uppercase">{s.name}</h4>
                        <p className="text-[10px] text-muted-foreground font-black uppercase">Roll: {s.roll}</p>
                      </div>
                      <ChevronRight className="ml-auto text-muted-foreground" size={16} />
                    </Card>
                  ))}
                </div>
              )}

              {viewState === 'detail' && selectedStudent && (
                 <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in zoom-in-95 duration-300">
                    <div className="lg:col-span-4 space-y-6">
                       <Card className="p-6 text-center shadow-xl border-none">
                          <StudentPhoto student={selectedStudent} className="w-20 h-20 rounded-2xl mx-auto mb-4 shadow-sm" fallbackClassName="font-black text-2xl" />
                          <h2 className="text-xl font-black tracking-tighter uppercase">{selectedStudent.name}</h2>
                          <p className="text-xs font-bold text-muted-foreground uppercase">Class {selectedStudent.class} • Roll {selectedStudent.roll}</p>
                          <div className="mt-6 pt-6 border-t space-y-3">
                             <div className="p-4 rounded-xl bg-orange-50 border border-orange-100 text-left">
                                <div className="flex justify-between items-center mb-1">
                                  <p className="text-[10px] font-black text-orange-800 uppercase tracking-tighter">Previous Year Due</p>
                                  <History size={12} className="text-orange-400" />
                                </div>
                                <p className="text-2xl font-black text-orange-600">₹ {parseFloat(advFees.previousDue).toLocaleString()}</p>
                             </div>
                             <div className="p-4 rounded-xl bg-primary/5 border border-primary/10 text-left">
                                <div className="flex justify-between items-center mb-1">
                                  <p className="text-[10px] font-black text-primary uppercase tracking-tighter">Current Session Total</p>
                                  <IndianRupee size={12} className="text-primary" />
                                </div>
                                <p className="text-2xl font-black text-primary">₹ {calculatedTotal.toLocaleString()}</p>
                                {totalDiscount > 0 && <p className="text-[10px] font-black text-amber-700 uppercase mt-1">Discount Applied: ₹ {totalDiscount.toLocaleString()}</p>}
                             </div>
                             <div className={`p-4 rounded-xl border-2 transition-all ${isAdvance ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200'} text-left`}>
                                <div className="flex justify-between items-center mb-1">
                                  <p className={`text-[10px] font-black uppercase tracking-widest ${isAdvance ? 'text-blue-800' : 'text-red-800'}`}>
                                    {isAdvance ? 'Advance Balance' : 'Net Outstanding'}
                                  </p>
                                  <AlertCircle size={12} className={isAdvance ? 'text-blue-500' : 'text-red-500'} />
                                </div>
                                <p className={`text-2xl font-black ${isAdvance ? 'text-blue-600' : 'text-red-600'}`}>
                                  ₹ {absBalance.toLocaleString()}
                                </p>
                             </div>
                          </div>
                       </Card>
                       
                       <Card className="p-6 border-none shadow-sm bg-indigo-50/50">
                          <h4 className="text-sm font-black uppercase tracking-tight mb-2 text-indigo-900 flex items-center gap-2"><CreditCard size={16} /> Control Panel</h4>
                          <p className="text-[10px] text-indigo-700 font-bold mb-4 italic leading-tight">Full authority to override fees, apply scholarships, or record payments.</p>
                          <div className="space-y-2">
                             <button onClick={() => setDetailTab('pay')} className="w-full py-3 bg-primary text-white text-[10px] font-black uppercase rounded-xl shadow-lg shadow-primary/20">Collect / Post Credit</button>
                             <button onClick={() => setDetailTab('settings')} className="w-full py-3 bg-white text-primary border border-primary text-[10px] font-black uppercase rounded-xl">Adjust Fee Structure</button>
                          </div>
                       </Card>
                    </div>
                    
                    <div className="lg:col-span-8 space-y-6">
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Card className="border-none shadow-sm">
                             <CardHeader className="pb-2 bg-muted/10"><CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2"><Bus size={12}/> Transport Service</CardTitle></CardHeader>
                             <CardContent className="pt-4">
                                <p className="text-lg font-black">₹ {parseFloat(advFees.busFee).toLocaleString()} / year</p>
                                <p className="text-[9px] font-bold text-emerald-600 uppercase mt-1">Status: Active Service</p>
                             </CardContent>
                          </Card>
                          <Card className="border-none shadow-sm">
                             <CardHeader className="pb-2 bg-muted/10"><CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2"><Settings size={12}/> Session Base Fee</CardTitle></CardHeader>
                             <CardContent className="pt-4">
                                <p className="text-lg font-black">₹ {parseFloat(advFees.monthlyFee).toLocaleString()} / year</p>
                                <p className="text-[9px] font-bold text-muted-foreground uppercase mt-1">Standard Academic Rate</p>
                             </CardContent>
                          </Card>
                       </div>

                       <Tabs value={detailTab} onValueChange={(v: any) => setDetailTab(v)}>
                          <TabsList className="grid w-full grid-cols-4 mb-4">
                             <TabsTrigger value="pay" className="flex items-center gap-2"><CreditCard size={14}/> Pay Now</TabsTrigger>
                             <TabsTrigger value="settings" className="flex items-center gap-2"><Settings size={14}/> Set Fees</TabsTrigger>
                             <TabsTrigger value="dues" className="flex items-center gap-2"><Clock size={14}/> Installments</TabsTrigger>
                             <TabsTrigger value="history" className="flex items-center gap-2"><History size={14}/> Payments</TabsTrigger>
                          </TabsList>

                          <TabsContent value="pay">
                             <Card className="border-primary/20 shadow-xl">
                               <CardHeader><CardTitle className="text-lg font-black flex items-center gap-2 uppercase tracking-widest"><Banknote size={20} className="text-primary" /> Collect / Post Credit</CardTitle></CardHeader>
                               <CardContent>
                                 <form onSubmit={handleCollectFee} className="space-y-6">
                                   <div className="grid grid-cols-2 gap-4">
                                     <div className="space-y-2">
                                        <label className="text-[10px] font-black text-muted-foreground uppercase">Amount (₹)</label>
                                        <input type="number" min="0" required value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 focus:border-primary outline-none font-bold" placeholder="0.00" />
                                     </div>
                                     <div className="space-y-2">
                                        <label className="text-[10px] font-black text-muted-foreground uppercase">Mode</label>
                                        <select value={formData.payment_mode} onChange={e => setFormData({ ...formData, payment_mode: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 focus:border-primary outline-none font-bold">
                                           <option value="Cash">Cash</option>
                                           <option value="Online">Online</option>
                                           <option value="Credit">General Credit</option>
                                           <option value="Scholarship">Scholarship</option>
                                           <option value="Waiver">Fee Waiver</option>
                                        </select>
                                     </div>
                                   </div>
                                   <div className="space-y-2">
                                      <label className="text-[10px] font-black text-muted-foreground uppercase">Internal Remark</label>
                                      <input type="text" value={formData.remark} onChange={e => setFormData({ ...formData, remark: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 focus:border-primary outline-none font-bold" placeholder="Reason for transaction..." />
                                   </div>
                                   <button disabled={isSubmitting} className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-black text-lg hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20">
                                     {isSubmitting ? <Loader2 className="animate-spin" size={24} /> : <CheckCircle2 size={24} />} Confirm Transaction
                                   </button>
                                 </form>
                               </CardContent>
                             </Card>
                          </TabsContent>

                          <TabsContent value="settings">
                             <Card className="border-orange-200">
                               <CardHeader className="flex flex-row items-center justify-between">
                                 <div>
                                   <CardTitle className="text-lg font-black flex items-center gap-2 uppercase text-orange-800"><Settings size={20} /> Student Fee Configuration</CardTitle>
                                   <CardDescription>Adjust specific fee parameters for this student.</CardDescription>
                                 </div>
                                 <div className="text-right">
                                   <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Net Session Total</p>
                                   <p className="text-xl font-black text-primary">₹ {Math.max(0, calculatedTotal - totalDiscount).toLocaleString()}</p>
                                 </div>
                               </CardHeader>
                               <CardContent className="space-y-6">
                                   <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                     <div className="space-y-2"><label className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-2"><History size={12}/> Previous Year Due</label><input type="number" value={advFees.previousDue} onChange={e => setAdvFees({ ...advFees, previousDue: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border bg-orange-50/30 font-bold" /></div>
                                     <div className="space-y-2"><label className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-2"><Calendar size={12}/> Annual Fee</label><input type="number" value={advFees.monthlyFee} onChange={e => setAdvFees({ ...advFees, monthlyFee: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border font-bold" /></div>
                                     <div className="space-y-2"><label className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-2"><Bus size={12}/> Annual Bus Fee</label><input type="number" value={advFees.busFee} onChange={e => setAdvFees({ ...advFees, busFee: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border font-bold" /></div>
                                     <div className="space-y-2"><label className="text-[10px] font-black uppercase text-amber-700 flex items-center gap-2"><IndianRupee size={12}/> Fee Discount</label><input type="number" min="0" value={advFees.discountAmount} onChange={e => setAdvFees({ ...advFees, discountAmount: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50/50 font-bold" /></div>
                                     <div className="space-y-2 md:col-span-2"><label className="text-[10px] font-black uppercase text-amber-700">Discount Reason</label><input type="text" required={Number(advFees.discountAmount || 0) > 0} value={advFees.discountReason} onChange={e => setAdvFees({ ...advFees, discountReason: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50/50 font-bold" placeholder="Sibling concession, scholarship..." /></div>
                                   </div>
                                   <button onClick={handleSaveAdvFees} disabled={isSubmitting} className="w-full py-4 rounded-xl bg-orange-600 text-white font-black flex items-center justify-center gap-2 hover:bg-orange-700 transition-all shadow-lg shadow-orange-200">
                                     {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />} Update Student Structure
                                   </button>
                               </CardContent>
                             </Card>
                          </TabsContent>

                          <TabsContent value="dues">
                             <Card className="border-none shadow-sm overflow-hidden">
                                <CardHeader className="bg-muted/20 border-b flex flex-row items-center justify-between">
                                   <CardTitle className="text-sm font-black uppercase tracking-widest">Fee Ledger / Installments</CardTitle>
                                   <span className="px-3 py-1 bg-background border rounded-full text-[10px] font-black text-primary">SESSION 2026-27</span>
                                </CardHeader>
                                <CardContent className="p-0">
                                   <div className="max-h-[500px] overflow-y-auto">
                                      <table className="w-full text-left">
                                         <thead className="bg-muted/30 sticky top-0"><tr className="text-[10px] font-black text-muted-foreground uppercase"><th className="py-3 px-6">Month / Period</th><th className="py-3 px-6">Due Date</th><th className="py-3 px-6">Amount</th><th className="py-3 px-6 text-right">Status</th></tr></thead>
                                         <tbody>
                                            {installments.map((inst:any) => (
                                               <tr key={inst.id} className="border-b hover:bg-muted/10 transition-colors">
                                                  <td className="py-4 px-6 font-black uppercase text-xs">{new Date(0, inst.month - 1).toLocaleString('default', { month: 'long' })} {inst.year}</td>
                                                  <td className="py-4 px-6 text-xs font-bold text-muted-foreground">{inst.due_date}</td>
                                                  <td className="py-4 px-6 font-black">₹ {inst.amount}</td>
                                                  <td className="py-4 px-6 text-right">
                                                     <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-full ${inst.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{inst.status}</span>
                                                  </td>
                                               </tr>
                                            ))}
                                            {installments.length === 0 && <tr><td colSpan={4} className="py-20 text-center text-muted-foreground font-bold italic uppercase tracking-widest opacity-30">No installments generated yet.</td></tr>}
                                         </tbody>
                                      </table>
                                   </div>
                                </CardContent>
                             </Card>
                          </TabsContent>

                          <TabsContent value="history">
                             <Card className="border-none shadow-sm overflow-hidden">
                                <div className="max-h-[500px] overflow-y-auto">
                                   <table className="w-full text-left">
                                      <thead className="bg-muted/30 sticky top-0"><tr className="text-[10px] font-black text-muted-foreground uppercase"><th className="py-3 px-6">Receipt No</th><th className="py-3 px-6">Amount</th><th className="py-3 px-6">Mode</th><th className="py-3 px-6">Date</th><th className="py-3 px-6 text-right">Action</th></tr></thead>
                                      <tbody>
                                         {studentTransactions.map((t:any) => (
                                            <tr key={t.id} className="border-b hover:bg-muted/30 transition-colors">
                                               <td className="py-4 px-6 font-mono text-[10px] font-black text-primary">{t.receipt_no || 'N/A'}</td>
                                               <td className="py-4 px-6 font-black text-emerald-600">₹ {t.amount}</td>
                                               <td className="py-4 px-6 text-[10px] font-bold uppercase">{t.payment_mode}</td>
                                               <td className="py-4 px-6 text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</td>
                                               <td className="py-4 px-6 text-right">
                                                  <button onClick={() => setSelectedTxn(t)} className="p-1.5 rounded-lg bg-secondary text-primary hover:bg-primary hover:text-primary-foreground transition-all">
                                                     <FileText size={14} />
                                                  </button>
                                               </td>
                                            </tr>
                                         ))}
                                         {studentTransactions.length === 0 && <tr><td colSpan={5} className="py-12 text-center text-muted-foreground text-sm">No payment history.</td></tr>}
                                      </tbody>
                                   </table>
                                </div>
                             </Card>
                          </TabsContent>
                       </Tabs>
                    </div>
                 </div>
              )}
           </div>
        )}

        {activeTab === 'configuration' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-right-4 duration-300">
             <Card className="h-fit">
               <CardHeader><CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2"><Plus size={18} className="text-primary" /> Add Global Fee Type</CardTitle></CardHeader>
               <CardContent>
                 <form onSubmit={handleAddFeeType} className="space-y-4">
                   <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">Name</label><input required type="text" placeholder="Tuition Fee" value={newFeeType.name} onChange={e => setNewFeeType({ ...newFeeType, name: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border outline-none" /></div>
                   <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">Base Amount (₹)</label><input required type="number" placeholder="0" value={newFeeType.amount} onChange={e => setNewFeeType({ ...newFeeType, amount: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border outline-none font-bold" /></div>
                     <div className="space-y-1"><label className="text-[10px] font-black uppercase text-muted-foreground">Frequency</label><select value={newFeeType.frequency} onChange={e => setNewFeeType({ ...newFeeType, frequency: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border outline-none"><option value="Monthly">Monthly</option><option value="One-Time">One-Time</option><option value="Quarterly">Quarterly</option></select></div>
                   </div>
                   <button className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-black flex items-center justify-center gap-2 hover:opacity-90 transition-all"><Plus size={18} /> Add Structure</button>
                 </form>
               </CardContent>
             </Card>

             <Card>
               <CardHeader><CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2"><Layers size={18} className="text-primary" /> Active Structures</CardTitle></CardHeader>
               <CardContent className="space-y-3">
                 {feeTypes.map((f:any) => (
                   <div key={f.id} className="p-4 rounded-xl border flex justify-between items-center group hover:border-primary transition-all">
                     <div><p className="font-bold text-sm">{f.name}</p><p className="text-[10px] font-black text-muted-foreground uppercase">{f.frequency}</p></div>
                     <p className="text-lg font-black text-primary">₹ {f.amount}</p>
                   </div>
                 ))}
               </CardContent>
             </Card>
          </div>
        )}

        {/* Modals */}
        {showGenerateModal && (
           <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
              <Card className="w-full max-w-md shadow-2xl animate-in zoom-in-95">
                 <CardHeader className="flex flex-row items-center justify-between border-b">
                    <CardTitle className="text-xl font-black uppercase tracking-tight">Generate Invoices</CardTitle>
                    <button onClick={() => setShowGenerateModal(false)} className="p-2 hover:bg-muted rounded-full transition-colors"><X size={20} /></button>
                 </CardHeader>
                 <CardContent className="p-6 space-y-4">
                    <p className="text-xs text-muted-foreground font-medium italic">This will create fee records for all active students based on their individual structures for the current month.</p>
                    <button onClick={handleGenerate} disabled={isSubmitting} className="w-full py-4 bg-indigo-600 text-white font-black uppercase rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-200">
                       {isSubmitting ? <Loader2 className="animate-spin" size={18} /> : "Initiate Bulk Generation"}
                    </button>
                 </CardContent>
              </Card>
           </div>
        )}

        {selectedTxn && (
          <FeeInvoice 
            transaction={selectedTxn}
            studentName={selectedTxn.student_name || selectedStudent?.name}
            schoolId={user?.schoolId || ''}
            totalSessionFee={calculatedTotal}
            totalPaidSoFar={receiptTotalPaid}
            discountAmount={totalDiscount}
            discountReason={studentFeeStructure?.discount_reason}
            onClose={() => setSelectedTxn(null)}
          />
        )}
      </div>
    </DashboardLayout>
  )
}
