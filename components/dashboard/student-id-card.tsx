"use client"

type StudentIdCardProps = {
  student: any
  schoolName?: string
  principalSignature?: string | null
  printable?: boolean
}

export function StudentIdCard({ student, schoolName, principalSignature, printable = false }: StudentIdCardProps) {
  const name = student.full_name || student.name || "Student"
  const className = student.class_name || student.class || "N/A"
  const roll = student.roll_number || student.roll || "N/A"

  return (
    <div
      className={`relative flex h-[2in] w-[3.5in] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white student-id-card ${printable ? "student-id-card-print" : "shadow-2xl"}`}
      style={{
        backgroundImage: "url(/images/id-card-bg.png)",
        backgroundPosition: "center",
        backgroundSize: "cover",
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
      }}
    >
      <div className="relative z-10 flex w-full items-center justify-between gap-1 px-4 pb-1 pt-2">
        <img src="/images/logo.png" alt="School logo" className="h-7 w-7 shrink-0 object-contain" />
        <h2 className="min-w-0 flex-1 truncate text-right font-black uppercase leading-none tracking-tighter text-[#cca43b]" style={{ fontFamily: "cursive", fontSize: 15 }} title={schoolName}>
          {schoolName || "SCHOOL ERP"}
        </h2>
      </div>
      <div className="relative z-10 flex flex-1 gap-4 px-4 pb-4 pt-3.5">
        <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-primary/20 bg-white/50 text-2xl font-black text-primary shadow-inner">
          {student.id_card_photo_url ? <img src={student.id_card_photo_url} alt={name} className="h-full w-full object-cover" /> : name[0]?.toUpperCase()}
        </div>
        <div className="flex-1 space-y-1 overflow-hidden">
          <h3 className="mb-1 truncate text-[14px] font-black uppercase leading-none text-blue-900">{name}</h3>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
            <div className="col-span-2"><p className="text-[7px] font-black uppercase text-slate-500">Father&apos;s Name</p><p className="truncate text-[11px] font-black uppercase leading-none text-slate-900">{student.father_name || "N/A"}</p></div>
            <div><p className="text-[7px] font-black uppercase text-slate-500">Class / Roll</p><p className="text-[10px] font-extrabold leading-none text-slate-800">{className} / {roll}</p></div>
            <div><p className="text-[7px] font-black uppercase text-slate-500">Adm No</p><p className="text-[10px] font-extrabold leading-none text-slate-800">{student.admission_number || "N/A"}</p></div>
            <div><p className="text-[7px] font-black uppercase text-slate-500">DOB</p><p className="text-[10px] font-extrabold leading-none text-slate-800">{student.dob || "N/A"}</p></div>
            <div><p className="text-[7px] font-black uppercase text-slate-500">Blood Group</p><p className="text-[10px] font-black uppercase leading-none text-destructive">{student.blood_group || "N/A"}</p></div>
            <div className="col-span-2"><p className="text-[7px] font-black uppercase text-slate-500">Address</p><p className="line-clamp-2 text-[9px] font-black italic leading-tight text-slate-800">{student.address || "N/A"}</p></div>
          </div>
        </div>
      </div>
      <div className="absolute bottom-3 right-1 z-10 flex flex-col items-end text-right">
        {principalSignature ? <img src={principalSignature} alt="Principal signature" className="mb-0.5 h-5 max-w-[72px] object-contain" /> : <div className="h-5" />}
        <div className="mr-6 w-14 border-b border-slate-400" />
        <p className="mr-6 mt-0.5 text-[4px] font-black uppercase text-slate-500">Principal Signature</p>
      </div>
    </div>
  )
}
