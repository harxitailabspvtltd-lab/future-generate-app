"use client"

import { useEffect, useState } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { 
  IndianRupee, CreditCard, History, CheckCircle2, AlertCircle, 
  Clock, Loader2, Download, Receipt, ArrowRight, Zap, Building2, 
  Bus, Microscope, Calendar, TrendingUp, Info, ListChecks
} from "lucide-react"
import { useFeeStore, useAuthStore, useSessionStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"
import FeeInvoice from "@/components/dashboard/fee-invoice"

export default function PortalFeesPage() {
  const { user } = useAuthStore()
  const { 
    transactions, feeTypes, installments, previousDues, studentFeeStructure, 
    isLoading, fetchFees, fetchFeeTypes, fetchStudentFeeDetails, collectFee, subscribe 
  } = useFeeStore()
  const { activeSession, fetchActiveSession } = useSessionStore()
  const [isPaying, setIsPaying] = useState(false)
  const [selectedTxn, setSelectedTxn] = useState<any>(null)

  const targetStudentId = user?.selectedStudentId || user?.id

  useEffect(() => {
    if (user?.schoolId && targetStudentId) {
      fetchFees(user.schoolId)
      fetchFeeTypes(user.schoolId)
      fetchStudentFeeDetails(user.schoolId, targetStudentId)
      fetchActiveSession(user.schoolId)
      const unsub = subscribe(user.schoolId, targetStudentId)
      return () => unsub()
    }
  }, [user?.schoolId, targetStudentId])

  const handleOnlinePayment = async (inst: any) => {
    setIsPaying(true)
    // Mocking Razorpay/Stripe integration
    await new Promise(r => setTimeout(r, 2000))
    
    const success = await collectFee(user!.schoolId!, {
      student_id: targetStudentId,
      amount: inst.amount,
      payment_mode: 'Online',
      status: 'paid',
      installment_ids: [inst.id]
    })

    if (success) {
      toast.success("Payment successful! Receipt generated.")
      fetchStudentFeeDetails(user!.schoolId!, targetStudentId!)
    }
    setIsPaying(false)
  }

  const myTransactions = transactions.filter(t => t.student_id === targetStudentId)
  const pendingInstallments = installments.filter(i => i.status !== 'Paid')
  const prevDueAmount = previousDues.find((d: any) => d.student_id === targetStudentId)?.amount || 0
  
  const calcSessionTotal = () => {
    const annual = Number(studentFeeStructure?.annual_fee) || Number(studentFeeStructure?.monthly_fee) || 0
    const annualBus = Number(studentFeeStructure?.annual_bus_fee) || Number(studentFeeStructure?.bus_fee) || 0
    const previous = parseFloat(prevDueAmount || "0")
    return previous + annual + annualBus
  }

  const totalSessionFee = calcSessionTotal()
  const totalPaid = myTransactions.reduce((acc, t) => acc + Number(t.amount || 0), 0)
  const totalDiscount = Number(studentFeeStructure?.discount_amount || 0)
  const netBalance = totalSessionFee - totalPaid - totalDiscount
  const isAdvance = netBalance < 0
  const absBalance = Math.abs(netBalance)

  return (
    <DashboardLayout role="parent">
      <div className="flex flex-col gap-6">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">Fee Ledger</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Secure online payments and digital receipts</p>
          </div>
          <div className="text-right">
             <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Selected Student</p>
             <p className="text-sm font-bold text-primary">{user?.children?.find(c => c.id === targetStudentId)?.full_name || 'Loading...'}</p>
          </div>
        </div>

        {/* Top Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
           <Card className="bg-orange-50 border-orange-100 shadow-none">
              <CardContent className="p-6">
                 <p className="text-[10px] font-black text-orange-800 uppercase tracking-widest">Previous Year Due</p>
                 <p className="text-2xl font-black text-orange-600 mt-1">₹ {parseFloat(prevDueAmount).toLocaleString()}</p>
              </CardContent>
           </Card>
           <Card className="bg-indigo-50 border-indigo-100 shadow-none">
              <CardContent className="p-6">
                 <p className="text-[10px] font-black text-indigo-800 uppercase tracking-widest">Total Session Fee</p>
                 <p className="text-2xl font-black text-indigo-600 mt-1">₹ {totalSessionFee.toLocaleString()}</p>
              </CardContent>
           </Card>
           <Card className="bg-emerald-50 border-emerald-100 shadow-none">
              <CardContent className="p-6">
                 <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Paid This Session</p>
                 <p className="text-2xl font-black text-emerald-600 mt-1">₹ {totalPaid.toLocaleString()}</p>
                 {totalDiscount > 0 && <p className="text-[10px] font-black text-amber-700 uppercase mt-1">Discount: ₹ {totalDiscount.toLocaleString()}</p>}
              </CardContent>
           </Card>
           <Card className={`border-2 shadow-none flex flex-col justify-center ${isAdvance ? 'bg-blue-50 border-blue-100' : 'bg-red-50 border-red-100'}`}>
              <CardContent className="p-6">
                 <p className={`text-[10px] font-black uppercase tracking-widest ${isAdvance ? 'text-blue-800' : 'text-red-800'}`}>
                    {isAdvance ? 'Advance Balance' : 'Net Outstanding'}
                 </p>
                 <p className={`text-2xl font-black mt-1 ${isAdvance ? 'text-blue-600' : 'text-red-600'}`}>₹ {absBalance.toLocaleString()}</p>
              </CardContent>
           </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
           {/* LEFT SIDE: Breakdown & History */}
           <div className="lg:col-span-4 space-y-6">
              {/* Fee Structure Breakdown */}
              <div className="space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                   <Info size={16} className="text-primary" /> Fee Structure
                </h3>
                <Card className="border-none shadow-sm overflow-hidden">
                   <div className="p-4 bg-muted/50 border-b">
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Approved by Accountant</p>
                   </div>
                   <div className="divide-y">
                      <div className="p-4 flex justify-between items-center">
                         <div className="flex items-center gap-3">
                            <div className="p-2 bg-orange-100 text-orange-600 rounded-lg"><History size={14} /></div>
                            <span className="text-xs font-bold text-muted-foreground uppercase">Previous Year Due</span>
                         </div>
                         <span className="text-sm font-black">₹ {parseFloat(prevDueAmount || "0").toLocaleString()}</span>
                      </div>
                      <div className="p-4 flex justify-between items-center">
                         <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><Calendar size={14} /></div>
                            <span className="text-xs font-bold text-muted-foreground uppercase">Annual Fee</span>
                         </div>
                         <span className="text-sm font-black">₹ {parseFloat((studentFeeStructure?.annual_fee ?? studentFeeStructure?.monthly_fee) || "0").toLocaleString()}</span>
                      </div>
                      <div className="p-4 flex justify-between items-center">
                         <div className="flex items-center gap-3">
                            <div className="p-2 bg-cyan-100 text-cyan-600 rounded-lg"><Bus size={14} /></div>
                            <span className="text-xs font-bold text-muted-foreground uppercase">Annual Bus Fee</span>
                         </div>
                         <span className="text-sm font-black">₹ {parseFloat((studentFeeStructure?.annual_bus_fee ?? studentFeeStructure?.bus_fee) || "0").toLocaleString()}</span>
                      </div>
                      <div className="p-4 bg-primary/5 flex justify-between items-center">
                         <span className="text-xs font-black uppercase tracking-widest text-primary">Annual Total</span>
                         <span className="text-lg font-black text-primary">₹ {totalSessionFee.toLocaleString()}</span>
                      </div>
                   </div>
                </Card>
              </div>

              {/* Global Fee Types */}
              {feeTypes.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                     <ListChecks size={16} className="text-primary" /> Global Components
                  </h3>
                  <Card className="border-none shadow-sm overflow-hidden">
                    <div className="divide-y">
                      {feeTypes.map((f: any) => (
                        <div key={f.id} className="p-4 flex justify-between items-center">
                          <span className="text-xs font-bold text-muted-foreground uppercase">{f.name}</span>
                          <span className="text-sm font-black">₹ {f.amount.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {/* Payment History */}
              <div className="space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                   <History size={16} className="text-primary" /> Recent History
                </h3>
                <Card className="border-none shadow-sm overflow-hidden">
                   <div className="divide-y">
                      {myTransactions.map(txn => (
                         <div key={txn.id} className="p-4 hover:bg-muted/30 transition-colors flex items-center justify-between group">
                            <div className="flex items-center gap-3">
                               <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg"><Receipt size={16} /></div>
                               <div>
                                  <p className="text-xs font-black uppercase tracking-tighter">₹ {txn.amount}</p>
                                  <p className="text-[9px] font-bold text-muted-foreground uppercase">{new Date(txn.created_at).toLocaleDateString()}</p>
                               </div>
                            </div>
                            <button
                              onClick={() => setSelectedTxn(txn)}
                              className="p-2 text-primary opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all hover:bg-primary/10 rounded-lg"
                              title="Download receipt"
                            >
                              <Download size={16} />
                            </button>
                         </div>
                      ))}
                      {myTransactions.length === 0 && <p className="p-8 text-center text-[10px] font-bold text-muted-foreground uppercase">No transactions yet</p>}
                   </div>
                </Card>
              </div>
           </div>

           {/* RIGHT SIDE: Upcoming Installments */}
           <div className="lg:col-span-8 space-y-4">
              <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                 <Clock size={16} className="text-primary" /> Upcoming Installments
              </h3>
              {pendingInstallments.length === 0 ? (
                 <Card className="border-dashed py-10 text-center">
                    <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-2 opacity-30" />
                    <p className="text-xs font-bold text-muted-foreground uppercase">All dues cleared!</p>
                 </Card>
              ) : (
                 <div className="space-y-3">
                    {pendingInstallments.map(inst => (
                       <Card key={inst.id} className="group hover:border-primary transition-all shadow-none">
                          <CardContent className="p-5 flex items-center justify-between">
                             <div className="flex items-center gap-4">
                                <div className="p-3 bg-secondary rounded-xl text-primary"><CreditCard size={20} /></div>
                                <div>
                                   <p className="text-sm font-black uppercase tracking-tight">
                                      {new Date(0, inst.month - 1).toLocaleString('default', { month: 'long' })} {inst.year}
                                   </p>
                                   <p className="text-[10px] font-bold text-muted-foreground uppercase">Due by {new Date(inst.due_date).toLocaleDateString()}</p>
                                </div>
                             </div>
                             <div className="flex items-center gap-6">
                                <div className="text-right">
                                   <p className="text-lg font-black text-foreground">₹ {inst.amount}</p>
                                   <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-red-100 text-red-700 rounded">Pending</span>
                                </div>
                                <button 
                                   onClick={() => handleOnlinePayment(inst)}
                                   disabled={isPaying}
                                   className="p-3 bg-primary text-white rounded-xl hover:opacity-90 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
                                >
                                   {isPaying ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
                                </button>
                             </div>
                          </CardContent>
                       </Card>
                    ))}
                 </div>
              )}

              <div className="mt-8 p-6 rounded-2xl bg-primary/5 border border-primary/10 flex items-start gap-4">
                 <div className="p-3 bg-primary text-white rounded-xl shadow-lg shadow-primary/20"><Info size={24} /></div>
                 <div>
                    <h4 className="text-sm font-black uppercase tracking-tight text-primary">Real-time Synchronization</h4>
                    <p className="text-xs text-muted-foreground font-medium mt-1 leading-relaxed">
                       This ledger is directly connected to our school's central accounting system. 
                       All updates made by the accountant, including fee waivers, structure changes, or cash payments, 
                       are reflected here instantly.
                    </p>
                 </div>
              </div>
           </div>
        </div>

        {selectedTxn && (
          <FeeInvoice
            transaction={selectedTxn}
            studentName={user?.children?.find(c => c.id === targetStudentId)?.full_name || user?.name}
            schoolId={user?.schoolId || ''}
            totalSessionFee={totalSessionFee}
            totalPaidSoFar={totalPaid}
            discountAmount={totalDiscount}
            discountReason={studentFeeStructure?.discount_reason}
            onClose={() => setSelectedTxn(null)}
          />
        )}
      </div>
    </DashboardLayout>
  )
}
