"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Book, Plus, Search, Filter, Scan, History, User, CheckCircle2, XCircle, AlertCircle, Loader2, ArrowLeftRight, Download, Library, Edit3 } from "lucide-react"
import { useLibraryStore, useStudentStore, useAuthStore, useTeacherStore, useClassStore } from "@/lib/store"
import { toast } from "sonner"
import { RoleGuard } from "@/components/auth/role-guard"

export default function TeacherLibraryPage() {
  const { user } = useAuthStore()
  const { books, transactions, isLoading, fetchBooks, fetchTransactions, addBook, updateBookStock, issueBook, returnBook, subscribe } = useLibraryStore()
  const { students, fetchStudents } = useStudentStore()
  const { teachers, fetchTeachers } = useTeacherStore()
  const { classes, fetchClasses } = useClassStore()

  const [activeTab, setActiveTab] = useState<'catalog' | 'issue' | 'return'>('catalog')
  const [search, setSearch] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [showStockModal, setShowStockModal] = useState<any>(null)
  const [bookData, setBookData] = useState({ title: "", author: "", isbn: "", category: "Fiction", total: 1 })
  const [newStock, setNewStock] = useState(0)
  
  // Issue State
  const [issueData, setIssueData] = useState({ bookId: "", userType: "student", userId: "", dueDate: "", classId: "" })

  useEffect(() => {
    if (user?.schoolId) {
      fetchBooks(user.schoolId)
      fetchTransactions(user.schoolId)
      fetchClasses(user.schoolId)
      fetchTeachers(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId, fetchBooks, fetchTransactions, fetchClasses, fetchTeachers, subscribe])

  useEffect(() => {
    if (user?.schoolId && issueData.classId) {
      fetchStudents(user.schoolId, issueData.classId)
    }
  }, [issueData.classId, user?.schoolId, fetchStudents])

  const handleUpdateStock = async () => {
    if (!user?.schoolId || !showStockModal) return
    const success = await updateBookStock(user.schoolId, showStockModal.id, newStock)
    if (success) {
      toast.success("Stock updated successfully")
      setShowStockModal(null)
    }
  }

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    const success = await addBook({
      school_id: user.schoolId,
      title: bookData.title,
      author: bookData.author,
      isbn: bookData.isbn,
      category: bookData.category,
      total_copies: bookData.total,
      available_copies: bookData.total
    })
    if (success) {
      toast.success("Book added to catalog")
      setShowAddModal(false)
      setBookData({ title: "", author: "", isbn: "", category: "Fiction", total: 1 })
    }
  }

  const handleIssue = async () => {
    if (!user?.schoolId || !issueData.bookId || !issueData.userId) return
    
    const success = await issueBook(user.schoolId, {
      book_id: issueData.bookId,
      book_copy_id: "auto-assign",
      student_id: issueData.userType === 'student' ? issueData.userId : null,
      teacher_id: issueData.userType === 'teacher' ? issueData.userId : null,
      due_date: issueData.dueDate
    })

    if (success) {
      toast.success("Book issued successfully")
      setActiveTab('catalog')
      setIssueData({ bookId: "", userType: "student", userId: "", dueDate: "", classId: "" })
    } else {
      toast.error("Failed to issue book")
    }
  }

  const handleReturn = async (txnId: string, copyId: string, bookId: string) => {
    if (!user?.schoolId) return
    const success = await returnBook(user.schoolId, txnId, copyId, bookId, 0)
    if (success) toast.success("Book returned")
  }

  const filteredBooks = books.filter(b => 
    b.title.toLowerCase().includes(search.toLowerCase()) || 
    b.author.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <RoleGuard allowedRoles={['teacher']}>
      <DashboardLayout role="teacher">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Library Manager</h1>
              <p className="text-sm text-muted-foreground font-medium">Catalog, Circulation & Digital Resources</p>
            </div>
            <div className="flex items-center gap-2">
               <button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg">
                  <Plus size={14} /> Add Book
               </button>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="flex border-b bg-card rounded-t-2xl overflow-x-auto no-scrollbar">
            {[
              { id: "catalog", label: "Book Catalog", icon: Library },
              { id: "issue", label: "Issue Book", icon: ArrowLeftRight },
              { id: "return", label: "Returns & Log", icon: History },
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

          {/* Catalog View */}
          {activeTab === 'catalog' && (
             <div className="space-y-6">
                <div className="flex gap-4">
                   <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                      <input 
                         type="text" 
                         placeholder="Search title, author, ISBN..." 
                         value={search} 
                         onChange={e => setSearch(e.target.value)}
                         className="w-full pl-10 pr-4 py-3 rounded-xl border bg-card outline-none focus:ring-2 focus:ring-primary/20 text-sm font-bold"
                      />
                   </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                   {isLoading ? (
                      <div className="col-span-full py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></div>
                   ) : filteredBooks.length === 0 ? (
                      <div className="col-span-full py-20 text-center text-muted-foreground font-bold italic">No books found in library.</div>
                   ) : filteredBooks.map((book) => (
                      <Card key={book.id} className="group hover:border-primary transition-all overflow-hidden flex flex-col relative">
                         <button 
                            onClick={() => { setShowStockModal(book); setNewStock(book.total_copies); }}
                            className="absolute top-2 left-2 p-2 bg-white/80 hover:bg-primary hover:text-white rounded-lg transition-all z-10 shadow-sm"
                         >
                            <Edit3 size={14} />
                         </button>
                         <div className="h-32 bg-secondary/30 flex items-center justify-center relative">
                            <Book size={48} className="text-muted-foreground opacity-20" />
                            <div className="absolute top-2 right-2 px-2 py-1 bg-white/80 rounded text-[9px] font-black uppercase backdrop-blur-sm">
                               {book.category}
                            </div>
                         </div>
                         <CardContent className="p-5 flex-1 flex flex-col">
                            <h3 className="font-black text-lg line-clamp-1" title={book.title}>{book.title}</h3>
                            <p className="text-xs font-bold text-muted-foreground mb-4">by {book.author}</p>
                            <div className="mt-auto flex items-center justify-between border-t pt-4">
                               <div>
                                  <p className="text-[10px] font-black text-muted-foreground uppercase">Available</p>
                                  <p className={`text-xl font-black ${book.available_copies > 0 ? 'text-emerald-600' : 'text-red-600'}`}>{book.available_copies} / {book.total_copies}</p>
                               </div>
                               <button 
                                  onClick={() => { setIssueData({...issueData, bookId: book.id}); setActiveTab('issue'); }}
                                  disabled={book.available_copies === 0}
                                  className="px-4 py-2 bg-primary text-white text-[10px] font-black uppercase rounded-lg disabled:opacity-50 hover:opacity-90"
                               >
                                  Issue
                               </button>
                            </div>
                         </CardContent>
                      </Card>
                   ))}
                </div>
             </div>
          )}

          {/* Issue View */}
          {activeTab === 'issue' && (
             <div className="max-w-2xl mx-auto w-full animate-in slide-in-from-right-4 duration-300">
                <Card>
                   <CardHeader className="border-b bg-muted/20">
                      <CardTitle className="text-lg font-black uppercase flex items-center gap-2">
                         <Scan size={20} className="text-primary" /> Circulation Desk
                      </CardTitle>
                   </CardHeader>
                   <CardContent className="p-8 space-y-6">
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">Select Book</label>
                         <select 
                            value={issueData.bookId} 
                            onChange={e => setIssueData({...issueData, bookId: e.target.value})}
                            className="w-full px-4 py-3 rounded-xl border bg-card font-bold outline-none"
                         >
                            <option value="">-- Choose from Catalog --</option>
                            {books.filter(b => b.available_copies > 0).map(b => (
                               <option key={b.id} value={b.id}>{b.title} (Available: {b.available_copies})</option>
                            ))}
                         </select>
                      </div>

                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">User Type</label>
                         <select 
                            value={issueData.userType} 
                            onChange={e => setIssueData({...issueData, userType: e.target.value, userId: "", classId: ""})}
                            className="w-full px-4 py-3 rounded-xl border bg-card font-bold outline-none"
                         >
                            <option value="student">Student</option>
                            <option value="teacher">Teacher</option>
                         </select>
                      </div>

                      {issueData.userType === 'student' && (
                         <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Select Class</label>
                            <select 
                               value={issueData.classId} 
                               onChange={e => setIssueData({...issueData, classId: e.target.value, userId: ""})}
                               className="w-full px-4 py-3 rounded-xl border bg-card font-bold outline-none"
                            >
                               <option value="">-- Choose Class --</option>
                               {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                            </select>
                         </div>
                      )}

                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">Select {issueData.userType === 'student' ? 'Student' : 'Teacher'}</label>
                         <select 
                            value={issueData.userId} 
                            onChange={e => setIssueData({...issueData, userId: e.target.value})}
                            disabled={issueData.userType === 'student' && !issueData.classId}
                            className="w-full px-4 py-3 rounded-xl border bg-card font-bold outline-none disabled:opacity-50"
                         >
                            <option value="">-- Select --</option>
                            {issueData.userType === 'student' 
                               ? students.map(s => <option key={s.id} value={s.id}>{s.name} (Roll: {s.roll})</option>)
                               : teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)
                            }
                         </select>
                      </div>

                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">Due Date</label>
                         <input 
                            type="date" 
                            value={issueData.dueDate}
                            onChange={e => setIssueData({...issueData, dueDate: e.target.value})}
                            className="w-full px-4 py-3 rounded-xl border bg-card font-bold outline-none"
                         />
                      </div>

                      <button onClick={handleIssue} className="w-full py-4 bg-primary text-white font-black uppercase rounded-xl shadow-lg hover:opacity-90 transition-all">
                         Confirm Issue
                      </button>
                   </CardContent>
                </Card>
             </div>
          )}

          {/* Returns & History View */}
          {activeTab === 'return' && (
             <Card className="border-none shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                   <table className="w-full text-sm text-left">
                      <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] border-b">
                         <tr>
                            <th className="px-6 py-4">Book Title</th>
                            <th className="px-6 py-4">Issued To</th>
                            <th className="px-6 py-4">Issue Date</th>
                            <th className="px-6 py-4">Due Date</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4 text-center">Action</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y">
                         {transactions.map(txn => (
                            <tr key={txn.id} className="hover:bg-muted/30 transition-colors">
                               <td className="px-6 py-4 font-bold">{txn.book_title}</td>
                               <td className="px-6 py-4 text-xs font-medium">{txn.student_name || txn.teacher_name}</td>
                               <td className="px-6 py-4 text-xs text-muted-foreground">{new Date(txn.issue_date).toLocaleDateString()}</td>
                               <td className="px-6 py-4 text-xs font-black">{new Date(txn.due_date).toLocaleDateString()}</td>
                               <td className="px-6 py-4">
                                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                     txn.status === 'Returned' ? 'bg-secondary text-muted-foreground' :
                                     new Date(txn.due_date) < new Date() ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                                  }`}>
                                     {txn.status === 'Issued' && new Date(txn.due_date) < new Date() ? 'Overdue' : txn.status}
                                  </span>
                               </td>
                               <td className="px-6 py-4 text-center">
                                  {txn.status === 'Issued' && (
                                     <button 
                                        onClick={() => handleReturn(txn.id, txn.book_copy_id, txn.book_id)}
                                        className="px-3 py-1.5 bg-primary text-white text-[10px] font-black uppercase rounded-lg hover:opacity-90"
                                     >
                                        Return
                                     </button>
                                  )}
                               </td>
                            </tr>
                         ))}
                      </tbody>
                   </table>
                </div>
             </Card>
          )}

          {/* Update Stock Modal */}
          {showStockModal && (
             <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                <Card className="w-full max-w-sm shadow-2xl">
                   <CardHeader className="border-b bg-primary text-white">
                      <CardTitle className="text-xl font-black uppercase">Update Stock</CardTitle>
                      <CardDescription className="text-white/70 font-bold text-[10px] uppercase">{showStockModal.title}</CardDescription>
                   </CardHeader>
                   <CardContent className="p-6 space-y-4">
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black uppercase text-muted-foreground">New Total Copies</label>
                         <input type="number" value={newStock} onChange={e => setNewStock(e.target.value === '' ? 0 : parseInt(e.target.value))} className="w-full px-4 py-2 border rounded-lg font-black text-xl" />
                      </div>
                      <button onClick={handleUpdateStock} className="w-full py-3 bg-primary text-white font-black uppercase rounded-xl shadow-lg">Save Changes</button>
                      <button onClick={() => setShowStockModal(null)} className="w-full py-2 text-muted-foreground font-bold text-[10px] uppercase">Cancel</button>
                   </CardContent>
                </Card>
             </div>
          )}

          {/* Add Book Modal */}
          {showAddModal && (
             <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
                <Card className="w-full max-w-md shadow-2xl">
                   <CardHeader className="border-b"><CardTitle className="text-xl font-black uppercase">Add New Book</CardTitle></CardHeader>
                   <CardContent className="pt-6 space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Title</label>
                        <input placeholder="Book Title" value={bookData.title} onChange={e => setBookData({...bookData, title: e.target.value})} className="w-full px-4 py-2 border rounded-lg font-bold" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-muted-foreground">Author</label>
                        <input placeholder="Author Name" value={bookData.author} onChange={e => setBookData({...bookData, author: e.target.value})} className="w-full px-4 py-2 border rounded-lg font-bold" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">ISBN</label>
                            <input placeholder="ISBN" value={bookData.isbn} onChange={e => setBookData({...bookData, isbn: e.target.value})} className="w-full px-4 py-2 border rounded-lg font-bold" />
                         </div>
                         <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-muted-foreground">Copies</label>
                            <input type="number" placeholder="Total Copies" value={bookData.total} onChange={e => setBookData({...bookData, total: parseInt(e.target.value)})} className="w-full px-4 py-2 border rounded-lg font-bold" />
                         </div>
                      </div>
                      <button onClick={handleAddBook} className="w-full py-3 bg-primary text-white font-black uppercase rounded-xl shadow-lg mt-2">Save to Catalog</button>
                      <button onClick={() => setShowAddModal(false)} className="w-full py-2 text-muted-foreground font-bold text-[10px] uppercase">Cancel</button>
                   </CardContent>
                </Card>
             </div>
          )}
        </div>
      </DashboardLayout>
    </RoleGuard>
  )
}
