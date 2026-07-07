"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Printer, Download, X } from "lucide-react"
import { useSchoolDetailsStore } from "@/lib/store"
import { useEffect, useState, useRef } from "react"
import { supabase } from "@/lib/supabase"

interface FeeInvoiceProps {
  transaction: any
  studentName?: string
  schoolId: string
  totalSessionFee?: number
  totalPaidSoFar?: number
  discountAmount?: number
  discountReason?: string
  onClose: () => void
}

export default function FeeInvoice({ 
  transaction, 
  studentName, 
  schoolId, 
  totalSessionFee,
  totalPaidSoFar,
  discountAmount,
  discountReason,
  onClose 
}: FeeInvoiceProps) {
  const { details, fetchDetails } = useSchoolDetailsStore()
  const printRef = useRef<HTMLDivElement>(null)
  const [accountantSignature, setAccountantSignature] = useState<string | null>(null)
  const [principalSignature, setPrincipalSignature] = useState<string | null>(null)
  const [resolvedDiscount, setResolvedDiscount] = useState(Number(discountAmount || 0))
  const [resolvedDiscountReason, setResolvedDiscountReason] = useState(discountReason || "")

  useEffect(() => {
    if (schoolId) {
      fetchDetails(schoolId)
      
      const fetchReceiptDetails = async () => {
        const [accountantResult, principalResult, structureResult] = await Promise.all([
          supabase.from('profiles').select('signature').eq('school_id', schoolId).eq('role', 'accountant').maybeSingle(),
          supabase.from('profiles').select('signature').eq('school_id', schoolId).eq('role', 'principal').maybeSingle(),
          transaction.student_id
            ? supabase.from('student_fee_structures').select('discount_amount, discount_reason').eq('school_id', schoolId).eq('student_id', transaction.student_id).maybeSingle()
            : Promise.resolve({ data: null })
        ])
        setAccountantSignature(accountantResult.data?.signature || null)
        setPrincipalSignature(principalResult.data?.signature || null)
        setResolvedDiscount(Number(structureResult.data?.discount_amount ?? discountAmount ?? 0))
        setResolvedDiscountReason(structureResult.data?.discount_reason || discountReason || "")
      }
      
      fetchReceiptDetails()
    }
  }, [schoolId, transaction.student_id, discountAmount, discountReason, fetchDetails])

  const handlePrint = () => {
    window.print()
  }

  const handleDownload = () => {
    // On web, printing to PDF is the standard 'download' for documents
    window.print()
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount)
  }

  const structureDiscount = resolvedDiscount
  const balance = (totalSessionFee || 0) - (totalPaidSoFar || 0) - structureDiscount
  const isAdvance = balance < 0
  const absBalance = Math.abs(balance)

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body {
            visibility: hidden !important;
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .print-container-actual {
            visibility: visible !important;
            position: absolute !important;
            left: 0.4in !important;
            top: 0.2in !important;
            width: 3.2in !important;
            height: 5.2in !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            border: 1px solid #eee !important;
            box-shadow: none !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
            max-height: none !important;
            display: block !important;
          }
          .print-container-actual * {
            visibility: visible !important;
          }
          .print-content-box {
            width: 100% !important;
            height: 100% !important;
            padding: 0.15in !important;
            display: flex !important;
            flex-direction: column !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
            min-height: 0 !important;
          }
          .receipt-scroll-area {
            overflow: hidden !important;
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
          }
          .receipt-scroll-area::-webkit-scrollbar {
            display: none !important;
          }
          @page {
            size: 4in 6in;
            margin: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          /* Adjust font sizes for print */
          .text-lg { font-size: 13px !important; }
          .text-xs { font-size: 9px !important; }
          .text-sm { font-size: 11px !important; }
          .text-2xl { font-size: 18px !important; }
          p, span { font-size: 8.5px !important; }
        }
      `}} />

      <Card className="w-full max-w-[4.2in] max-h-[calc(100vh-2rem)] border-2 border-border shadow-2xl relative print-container-actual overflow-hidden flex flex-col">
        <div className="sticky top-0 z-10 flex shrink-0 justify-end gap-2 p-2 border-b bg-muted/95 backdrop-blur no-print">
          <button onClick={handleDownload} className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-primary/10 text-primary rounded-lg transition-colors text-[10px] font-black uppercase" title="Download PDF">
            <Download size={14} /> Download
          </button>
          <button onClick={handlePrint} className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors" title="Print">
            <Printer size={18} />
          </button>
          <button onClick={onClose} className="p-2 hover:bg-secondary rounded-lg transition-colors" title="Close">
            <X size={18} />
          </button>
        </div>

        <CardContent className="receipt-scroll-area p-0 print-content-box flex-1 min-h-0 overflow-y-auto bg-white">
          <div ref={printRef} className="flex-1 p-4 font-mono text-[10px] text-black flex flex-col">
            {/* School Header */}
            <div className="text-center border-b-2 border-black pb-4 mb-4">
              <h2 className="text-lg font-black uppercase tracking-tighter">{details?.name || 'Future Generate School (F.G.S)'}</h2>
              <p className="text-[9px] leading-tight font-bold">{details?.address}</p>
              <p className="text-[9px] font-bold">CONTACT: {details?.phone}</p>
              <div className="mt-2 inline-block px-4 py-1 bg-black text-white text-[10px] font-black uppercase tracking-[0.2em]">
                Fee Receipt
              </div>
            </div>

            {/* Receipt Info */}
            <div className="grid grid-cols-2 gap-2 mb-4 font-bold uppercase tracking-tighter border-b border-dashed pb-2">
              <div className="space-y-1">
                <p className="text-[8px] opacity-60">Receipt No:</p>
                <p className="text-xs font-black">{transaction.receipt_no || 'N/A'}</p>
              </div>
              <div className="space-y-1 text-right">
                <p className="text-[8px] opacity-60">Date & Time:</p>
                <p className="text-[9px]">{new Date(transaction.created_at).toLocaleString('en-GB')}</p>
              </div>
            </div>

            {/* Student Info */}
            <div className="bg-gray-100 p-3 rounded-lg border-2 border-black/5 mb-4">
              <div className="flex justify-between items-center mb-1">
                <span className="text-[8px] font-black uppercase opacity-60">Student Name:</span>
                <span className="text-xs font-black uppercase">{studentName || transaction.student_name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[8px] font-black uppercase opacity-60">Payment Mode:</span>
                <span className="text-xs font-black uppercase">{transaction.payment_mode}</span>
              </div>
            </div>

            {/* Charges Table */}
            <div className="flex-1">
              <div className="flex justify-between border-b-2 border-black pb-2 mb-2 font-black uppercase text-[9px]">
                <span>Description</span>
                <span>Amount</span>
              </div>
              <div className="flex justify-between py-2 border-b border-dashed border-black/10">
                <span className="font-bold">Academic Fee Collection</span>
                <span className="font-black text-xs">{formatCurrency(transaction.amount)}</span>
              </div>
              
              {/* Summary Breakdown */}
              <div className="mt-6 space-y-2 border-t-2 border-black pt-4">
                 <div className="flex justify-between text-[10px]">
                   <span className="font-bold opacity-60">SESSION TOTAL FEE:</span>
                   <span className="font-black">{formatCurrency(totalSessionFee || 0)}</span>
                 </div>
                 <div className="flex justify-between text-[10px]">
                   <span className="font-bold opacity-60">TOTAL PAID SO FAR:</span>
                   <span className="font-black text-emerald-600">{formatCurrency(totalPaidSoFar || 0)}</span>
                 </div>
                 <div className="flex justify-between text-[10px]">
                   <span className="font-bold opacity-60">FEE STRUCTURE DISCOUNT{resolvedDiscountReason ? ` (${resolvedDiscountReason})` : ''}:</span>
                   <span className="font-black text-amber-700">- {formatCurrency(structureDiscount)}</span>
                 </div>
                 <div className="flex justify-between items-center pt-2 mt-2 border-t-2 border-black bg-black/5 p-2">
                   <span className="text-[10px] font-black uppercase">
                     {isAdvance ? 'Advance Balance:' : 'Net Outstanding:'}
                   </span>
                   <span className={`text-sm font-black ${isAdvance ? 'text-blue-700' : 'text-red-700'}`}>
                     {formatCurrency(absBalance)}
                   </span>
                 </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-auto text-center border-t-2 border-black pt-2">
              {/* Signatures */}
              <div className="flex justify-between items-end px-2 mb-3">
                <div className="text-center space-y-0.5 flex flex-col items-center">
                  {accountantSignature ? (
                    <img src={accountantSignature} alt="Accountant Sign" className="h-6 max-w-[80px] object-contain mb-0.5 mix-blend-multiply" />
                  ) : (
                    <div className="h-6 w-20 mb-0.5" />
                  )}
                  <div className="w-20 border-b border-black" />
                  <p className="text-[7px] font-black uppercase tracking-tighter">Accountant</p>
                </div>
                
                <div className="text-center space-y-0.5 flex flex-col items-center">
                  {principalSignature ? (
                    <img src={principalSignature} alt="Principal Sign" className="h-6 max-w-[80px] object-contain mb-0.5 mix-blend-multiply" />
                  ) : (
                    <div className="h-6 w-20 mb-0.5" />
                  )}
                  <div className="w-20 border-b border-black" />
                  <p className="text-[7px] font-black uppercase tracking-tighter">Principal</p>
                </div>
              </div>

              <p className="text-[10px] font-black uppercase tracking-[0.3em]">PAID</p>
              <p className="text-[7px] font-bold mt-2 opacity-60">This is a valid digital receipt generated by Future Generate School (F.G.S).</p>
              <p className="text-[8px] font-black mt-1 tracking-tighter">WWW.FGS-ERP.ONLINE</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
