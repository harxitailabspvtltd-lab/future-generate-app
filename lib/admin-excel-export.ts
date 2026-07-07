import { supabase } from "@/lib/supabase"

type Row = Record<string, unknown>
type SheetDefinition = { name: string; rows: Row[] }

const text = (value: unknown) => value == null ? "" : String(value)
const number = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const first = (row: Row, ...keys: string[]) => keys.map((key) => row[key]).find((value) => value != null && value !== "")

function classLabel(row?: Row) {
  if (!row) return ""
  const name = text(first(row, "name", "class_name"))
  const section = text(row.section)
  return [name, section].filter(Boolean).join("-")
}

function sorted(rows: Row[]) {
  return [...rows].sort((a, b) => {
    const classCompare = text(a.Class).localeCompare(text(b.Class), undefined, { numeric: true })
    return classCompare || text(a.Student || a.Name).localeCompare(text(b.Student || b.Name))
  })
}

async function schoolRows(table: string, schoolId: string) {
  const { data, error } = await supabase.from(table).select("*").eq("school_id", schoolId)
  if (error) {
    console.warn(`Excel export skipped ${table}:`, error.message)
    return [] as Row[]
  }
  return (data || []) as Row[]
}

async function relatedRows(table: string, foreignKey: string, ids: string[]) {
  if (ids.length === 0) return [] as Row[]
  const { data, error } = await supabase.from(table).select("*").in(foreignKey, ids)
  if (error) {
    console.warn(`Excel export skipped ${table}:`, error.message)
    return [] as Row[]
  }
  return (data || []) as Row[]
}

function toSheetData(rows: Row[]) {
  const source = rows.length > 0 ? rows : [{ Status: "No records found" }]
  const headers = Array.from(new Set(source.flatMap((row) => Object.keys(row))))
  return [
    headers.map((header) => ({
      value: header,
      fontWeight: "bold" as const,
      backgroundColor: "#7F1239",
      textColor: "#FFFFFF",
      align: "center" as const,
    })),
    ...source.map((row) => headers.map((header) => {
      const value = row[header]
      if (typeof value === "number") return { value, type: Number, format: "#,##0.00" }
      if (typeof value === "boolean") return { value, type: Boolean }
      return { value: text(value) }
    })),
  ]
}

function sheetOptions(sheet: SheetDefinition) {
  const data = toSheetData(sheet.rows)
  const columnCount = Math.max(1, data[0]?.length || 1)
  return {
    data,
    sheet: sheet.name.slice(0, 31),
    columns: Array.from({ length: columnCount }, (_, index) => ({ width: index < 3 ? 24 : 18 })),
    stickyRowsCount: 1,
  }
}

export async function exportSchoolWorkbook(schoolId: string, schoolName: string) {
  const [
    classes, students, profiles, fees, installments, homework, certificates,
    assessments, exams, syllabus, timetable, studentAttendance, staffAttendance,
    previousDues, feeStructures, admissions, notices, complaints, inventory,
    holidays, assignments, academicSessions,
  ] = await Promise.all([
    schoolRows("classes", schoolId),
    schoolRows("students", schoolId),
    schoolRows("profiles", schoolId),
    schoolRows("fees", schoolId),
    schoolRows("fee_installments", schoolId),
    schoolRows("homework", schoolId),
    schoolRows("certificates", schoolId),
    schoolRows("academic_assessments", schoolId),
    schoolRows("exam_sheets", schoolId),
    schoolRows("syllabus_chapters", schoolId),
    schoolRows("timetables", schoolId),
    schoolRows("student_attendance", schoolId),
    schoolRows("staff_attendance", schoolId),
    schoolRows("previous_dues", schoolId),
    schoolRows("student_fee_structures", schoolId),
    schoolRows("admission_applications", schoolId),
    schoolRows("school_notices", schoolId),
    schoolRows("complaints", schoolId),
    schoolRows("inventory_items", schoolId),
    schoolRows("holidays", schoolId),
    schoolRows("functional_assignments", schoolId),
    schoolRows("academic_sessions", schoolId),
  ])

  const homeworkIds = homework.map((row) => text(row.id)).filter(Boolean)
  const assessmentIds = assessments.map((row) => text(row.id)).filter(Boolean)
  const examIds = exams.map((row) => text(row.id)).filter(Boolean)
  const [copyChecks, assessmentResults, examResults] = await Promise.all([
    relatedRows("homework_submissions", "homework_id", homeworkIds),
    relatedRows("assessment_results", "assessment_id", assessmentIds),
    relatedRows("results", "exam_id", examIds),
  ])

  const classMap = new Map(classes.map((row) => [text(row.id), classLabel(row)]))
  const studentMap = new Map(students.map((row) => [text(row.id), row]))
  const profileMap = new Map(profiles.map((row) => [text(row.id), row]))
  const homeworkMap = new Map(homework.map((row) => [text(row.id), row]))
  const assessmentMap = new Map(assessments.map((row) => [text(row.id), row]))
  const examMap = new Map(exams.map((row) => [text(row.id), row]))
  const chapterMap = new Map(syllabus.map((row) => [text(row.id), text(row.chapter_name)]))
  const studentName = (id: unknown) => text(first(studentMap.get(text(id)) || {}, "full_name", "name"))
  const studentClass = (id: unknown) => classMap.get(text(studentMap.get(text(id))?.class_id)) || ""
  const staffName = (id: unknown) => text(first(profileMap.get(text(id)) || {}, "full_name", "name"))

  const sheets: SheetDefinition[] = [
    {
      name: "Overview",
      rows: [{
        School: schoolName,
        "Exported At": new Date().toLocaleString("en-IN"),
        Classes: classes.length,
        Students: students.length,
        Teachers: profiles.filter((row) => row.role === "teacher").length,
        "Fee Records": fees.length,
        Homework: homework.length,
        "Copy Checks": copyChecks.length,
        Certificates: certificates.length,
        Exams: exams.length,
        Tests: assessments.length,
        Admissions: admissions.length,
        Complaints: complaints.length,
        "Inventory Items": inventory.length,
      }],
    },
    {
      name: "Classes",
      rows: classes.map((row) => ({
        Class: classLabel(row), "Class Teacher": staffName(first(row, "class_teacher_id", "teacher_id")),
        Room: text(first(row, "room", "room_number")), Capacity: number(row.capacity), Status: text(row.status),
      })),
    },
    {
      name: "Students",
      rows: sorted(students.map((row) => ({
        Class: classMap.get(text(row.class_id)) || "",
        Student: text(first(row, "full_name", "name")),
        "Admission No": text(first(row, "admission_number", "admission_no", "registration_number")),
        "Roll No": text(row.roll_number),
        Gender: text(row.gender),
        "Date of Birth": text(first(row, "date_of_birth", "dob")),
        "Father/Guardian": text(first(row, "father_name", "guardian_name", "parent_name")),
        Phone: text(first(row, "phone", "parent_phone", "guardian_phone")),
        Email: text(row.email),
        Address: text(row.address),
        Status: text(first(row, "status", "is_active")),
      }))),
    },
    {
      name: "Admissions",
      rows: sorted(admissions.map((row) => ({
        Class: classMap.get(text(first(row, "class_id", "applied_class_id"))) || text(first(row, "class_name", "applied_class")),
        Student: text(first(row, "student_name", "full_name", "name")),
        "Father/Guardian": text(first(row, "father_name", "guardian_name", "parent_name")),
        Phone: text(first(row, "phone", "parent_phone")), Email: text(row.email),
        Status: text(row.status), "Applied At": text(first(row, "created_at", "application_date")),
      }))),
    },
    {
      name: "Teachers and Staff",
      rows: profiles
        .filter((row) => ["teacher", "assistant", "accountant", "principal", "warden", "driver", "conductor"].includes(text(row.role)))
        .map((row) => ({
          Name: text(first(row, "full_name", "name")), Role: text(row.role), Email: text(row.email),
          Phone: text(row.phone), Specialization: text(row.specialization), Address: text(row.address),
          Active: row.is_active !== false,
        })),
    },
    {
      name: "Fees",
      rows: sorted(fees.map((row) => ({
        Class: studentClass(row.student_id), Student: studentName(row.student_id),
        Amount: number(row.amount), Category: text(first(row, "fee_type", "category", "fee_category")),
        Mode: text(row.payment_mode), Status: text(row.status), "Receipt No": text(row.receipt_number),
        Date: text(first(row, "payment_date", "created_at")), Remarks: text(row.remarks),
      }))),
    },
    {
      name: "Fee Installments",
      rows: sorted(installments.map((row) => ({
        Class: studentClass(row.student_id), Student: studentName(row.student_id),
        Installment: text(first(row, "name", "installment_name", "installment_number")),
        Amount: number(row.amount), Paid: number(row.paid_amount), Pending: Math.max(0, number(row.amount) + number(row.late_fine) - number(row.paid_amount)),
        "Due Date": text(row.due_date), Status: text(row.status), "Late Fine": number(row.late_fine),
      }))),
    },
    {
      name: "Previous Dues",
      rows: sorted(previousDues.map((row) => ({
        Class: studentClass(row.student_id), Student: studentName(row.student_id),
        Amount: number(row.amount), Paid: number(row.paid_amount), Balance: Math.max(0, number(row.amount) - number(row.paid_amount)),
        Session: text(first(row, "session_name", "academic_year")), Status: text(row.status), Remarks: text(row.remarks),
      }))),
    },
    {
      name: "Fee Structures",
      rows: sorted(feeStructures.map((row) => ({
        Class: classMap.get(text(row.class_id)) || studentClass(row.student_id), Student: studentName(row.student_id),
        "Fee Type": text(first(row, "fee_type", "name", "category")), Amount: number(first(row, "amount", "total_amount")),
        Discount: number(first(row, "discount", "discount_amount")), Session: text(first(row, "session_name", "academic_year")),
        Status: text(row.status),
      }))),
    },
    {
      name: "Homework",
      rows: sorted(homework.map((row) => ({
        Class: classMap.get(text(row.class_id)) || "", Subject: text(row.subject),
        Chapter: chapterMap.get(text(row.chapter_id)) || "", Title: text(row.title),
        Type: text(row.homework_type), Teacher: staffName(row.teacher_id), "Due Date": text(row.due_date),
        Status: text(row.status), "Copy Check Finalized": row.copy_check_finalized === true,
      }))),
    },
    {
      name: "Copy Check",
      rows: sorted(copyChecks.map((row) => {
        const work = homeworkMap.get(text(row.homework_id)) || {}
        return {
          Class: classMap.get(text(work.class_id)) || studentClass(row.student_id), Student: studentName(row.student_id),
          Subject: text(work.subject), Homework: text(work.title), Status: text(row.status), Grade: text(row.grade),
          Feedback: text(first(row, "teacher_feedback", "feedback")), Reason: text(row.reason),
          "Submitted At": text(row.submitted_at), "Checked At": text(first(row, "checked_at", "updated_at")),
        }
      })),
    },
    {
      name: "Certificates",
      rows: sorted(certificates.map((row) => ({
        Class: classMap.get(text(row.class_id)) || studentClass(row.student_id), Student: studentName(row.student_id),
        Certificate: text(first(row, "certificate_type", "type", "title")), Title: text(row.title),
        "Issue Date": text(row.issue_date), Status: text(first(row, "approval_status", "status")),
        Grade: text(row.grade), "Issued By": staffName(first(row, "teacher_id", "issued_by")),
      }))),
    },
    {
      name: "Exams",
      rows: sorted(exams.map((row) => ({
        Class: classMap.get(text(row.class_id)) || "", Subject: text(row.subject), Title: text(row.title),
        Date: text(first(row, "exam_date", "date")), "Max Marks": number(row.max_marks),
        "Passing Marks": number(row.passing_marks), "Created By": staffName(row.created_by), Status: text(row.status),
      }))),
    },
    {
      name: "Tests",
      rows: sorted(assessments.map((row) => ({
        Class: classMap.get(text(row.class_id)) || "", Subject: text(row.subject),
        Chapter: chapterMap.get(text(row.chapter_id)) || "", Title: text(row.title),
        Type: text(row.assessment_type), Category: text(row.exam_category), Date: text(row.date),
        "Max Marks": number(row.max_marks), Published: row.is_published === true,
        "Results Published": row.results_published === true, Teacher: staffName(row.created_by),
      }))),
    },
    {
      name: "Test Results",
      rows: sorted(assessmentResults.map((row) => {
        const assessment = assessmentMap.get(text(row.assessment_id)) || {}
        return {
          Class: classMap.get(text(assessment.class_id)) || studentClass(row.student_id), Student: studentName(row.student_id),
          Subject: text(assessment.subject), Test: text(assessment.title), Marks: number(row.marks_obtained),
          "Max Marks": number(assessment.max_marks), Grade: text(row.grade), Remarks: text(row.remarks),
        }
      })),
    },
    {
      name: "Exam Results",
      rows: sorted(examResults.map((row) => {
        const exam = examMap.get(text(row.exam_id)) || {}
        return {
          Class: classMap.get(text(exam.class_id)) || studentClass(row.student_id), Student: studentName(row.student_id),
          Subject: text(exam.subject), Exam: text(exam.title), Marks: number(first(row, "marks_obtained", "marks")),
          "Max Marks": number(exam.max_marks), Grade: text(row.grade), Remarks: text(row.remarks),
        }
      })),
    },
    {
      name: "Student Attendance",
      rows: sorted(studentAttendance.map((row) => ({
        Class: classMap.get(text(row.class_id)) || studentClass(row.student_id), Student: studentName(row.student_id),
        Date: text(row.date), Status: text(row.status), Remarks: text(row.remarks), "Marked By": staffName(row.marked_by),
      }))),
    },
    {
      name: "Staff Attendance",
      rows: staffAttendance.map((row) => ({
        Name: staffName(row.staff_id), Date: text(row.date), Status: text(row.status),
        "Check In": text(row.check_in_time), "Check Out": text(row.check_out_time),
        "Leave Reason": text(row.leave_reason), Method: text(row.method),
      })),
    },
    {
      name: "Timetable",
      rows: sorted(timetable.map((row) => ({
        Class: classMap.get(text(row.class_id)) || "", Day: text(row.day_of_week), Period: number(row.period_number),
        Subject: text(row.subject), Teacher: staffName(row.teacher_id), Room: text(first(row, "room", "room_number")),
        "Start Time": text(row.start_time), "End Time": text(row.end_time),
      }))),
    },
    {
      name: "Syllabus",
      rows: sorted(syllabus.map((row) => ({
        Class: classMap.get(text(row.class_id)) || "", Subject: text(row.subject), Chapter: text(row.chapter_name),
        Teacher: staffName(row.teacher_id), Status: text(row.status), "Created At": text(row.created_at),
      }))),
    },
    {
      name: "Notices",
      rows: notices.map((row) => ({
        Title: text(row.title), Content: text(first(row, "content", "message")), Audience: text(first(row, "target_role", "audience")),
        Priority: text(row.priority), "Publish Date": text(first(row, "publish_date", "created_at")), "Expires At": text(row.expires_at),
      })),
    },
    {
      name: "Complaints",
      rows: sorted(complaints.map((row) => ({
        Class: classMap.get(text(row.class_id)) || studentClass(row.student_id), Student: studentName(row.student_id),
        Subject: text(first(row, "subject", "title")), Complaint: text(first(row, "description", "message", "content")),
        Status: text(row.status), Priority: text(row.priority), "Raised By": staffName(first(row, "created_by", "profile_id")),
        "Created At": text(row.created_at), Resolution: text(first(row, "resolution", "response")),
      }))),
    },
    {
      name: "Inventory",
      rows: inventory.map((row) => ({
        Item: text(first(row, "name", "item_name")), Category: text(row.category), Quantity: number(row.quantity),
        "Unit Price": number(first(row, "unit_price", "price")), Condition: text(row.condition), Location: text(row.location),
        Status: text(row.status), "Updated At": text(row.updated_at),
      })),
    },
    {
      name: "Holidays",
      rows: holidays.map((row) => ({
        Date: text(row.date), Title: text(row.title), Type: text(row.type), Description: text(row.description),
      })),
    },
    {
      name: "Staff Assignments",
      rows: assignments.map((row) => ({
        Staff: staffName(first(row, "teacher_id", "profile_id", "staff_id")), Role: text(row.role_type),
        Class: classMap.get(text(row.target_id)) || "", "Target ID": text(row.target_id), "Created At": text(row.created_at),
      })),
    },
    {
      name: "Academic Sessions",
      rows: academicSessions.map((row) => ({
        Session: text(first(row, "name", "session_name", "academic_year")), "Start Date": text(row.start_date),
        "End Date": text(row.end_date), Active: row.is_active === true, Status: text(row.status),
      })),
    },
  ]

  const { default: writeExcelFile } = await import("write-excel-file/browser")
  const safeSchoolName = (schoolName || "School").replace(/[\\/:*?"<>|]/g, "-").slice(0, 60)
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
  await writeExcelFile(sheets.map(sheetOptions) as never, { fontFamily: "Arial", fontSize: 10 }).toFile(`${safeSchoolName}-Complete-Export-${date}.xlsx`)

  return { sheetCount: sheets.length, recordCount: sheets.reduce((total, sheet) => total + sheet.rows.length, 0) }
}
