"use client"

import { type ReactNode, useState, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useAuthStore, type UserRole } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import {
  LayoutDashboard, School, ShieldCheck, Settings, Users, GraduationCap,
  ClipboardCheck, IndianRupee, MessageSquare, LogOut, Menu, X, Bell,
  ChevronDown, BookOpen, FileText, BarChart3, Home, Calendar, RefreshCw, Trophy,
  Library, BookMarked, Award, Layout, Megaphone, Microscope, CreditCard, Sparkles, Video,
  Archive, ArrowLeft
} from "lucide-react"

interface NavItem {
  label: string
  href: string
  icon: ReactNode
}

interface NavGroup {
  group: string
  items: NavItem[]
}

const roleNavGroups: Record<string, NavGroup[]> = {
  principal: [
    {
      group: "Academic",
      items: [
        { label: "Dashboard", href: "/principal/dashboard", icon: <LayoutDashboard size={18} /> },
        { label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
        { label: "Classes", href: "/principal/classes", icon: <BookOpen size={18} /> },
        { label: "Teachers", href: "/principal/teachers", icon: <Users size={18} /> },
        { label: "Staff Attendance", href: "/principal/attendance/teachers", icon: <ClipboardCheck size={18} /> },
        { label: "Students", href: "/principal/students", icon: <GraduationCap size={18} /> },
        { label: "Student ID Cards", href: "/principal/id-cards", icon: <CreditCard size={18} /> },
        { label: "Preserved Students", href: "/principal/preserved-students", icon: <Archive size={18} /> },
        { label: "Time Table", href: "/principal/timetable", icon: <Calendar size={18} /> },
        { label: "Attendance", href: "/principal/attendance", icon: <ClipboardCheck size={18} /> },
        { label: "Attendance Summary", href: "/principal/attendance-summary", icon: <BarChart3 size={18} /> },
        { label: "Exam Sheet", href: "/principal/exams", icon: <FileText size={18} /> },
        { label: "Homework", href: "/principal/homework", icon: <BookMarked size={18} /> },
        { label: "Manage Holidays", href: "/principal/holidays", icon: <Calendar size={18} /> },
        { label: "Manage Session", href: "/principal/session", icon: <RefreshCw size={18} /> },
        { label: "Certification", href: "/principal/certification", icon: <Award size={18} /> },
        { label: "Live Class", href: "/principal/live-classes", icon: <Video size={18} /> },
      ]
    },
    {
      group: "AI Academic",
      items: [
        { label: "AI Assistant", href: "/ai-assistant", icon: <Sparkles size={18} className="text-primary" /> },
        { label: "Test Paper Generator", href: "/ai-assistant/test-generator", icon: <FileText size={18} className="text-primary" /> },
      ]
    },
    {
      group: "Communication",
      items: [
        { label: "Notice Board", href: "/principal/communication", icon: <Megaphone size={18} /> },
        { label: "Complaints", href: "/principal/complaints", icon: <MessageSquare size={18} /> },
      ]
    },
    {
      group: "Finance",
      items: [
        { label: "Fees", href: "/principal/fees", icon: <IndianRupee size={18} /> },
        { label: "Accountant", href: "/principal/accountant", icon: <Users size={18} /> },
        { label: "Settings", href: "/settings", icon: <Settings size={18} /> },
      ]
    },
    {
      group: "Website",
      items: [
        { label: "Website Management", href: "/principal/website-management", icon: <Layout size={18} /> },
      ]
    }
  ],
  teacher: [
    {
      group: "Academic",
      items: [
        { label: "Dashboard", href: "/teacher/dashboard", icon: <LayoutDashboard size={18} /> },
        { label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
        { label: "My Class", href: "/teacher/my-class", icon: <BookOpen size={18} /> },
        { label: "Time Table", href: "/teacher/timetable", icon: <Calendar size={18} /> },
        { label: "Attendance", href: "/teacher/attendance", icon: <ClipboardCheck size={18} /> },
        { label: "Homework", href: "/teacher/homework", icon: <BookMarked size={18} /> },
        { label: "Exam Sheet", href: "/teacher/exams", icon: <FileText size={18} /> },
        { label: "Tests & Results", href: "/teacher/tests", icon: <Award size={18} /> },
        { label: "My ID Card", href: "/teacher/id-card", icon: <CreditCard size={18} /> },
        { label: "Syllabus", href: "/teacher/chapters", icon: <Layout size={18} /> },
        { label: "Certification", href: "/teacher/certification", icon: <Award size={18} /> },
        { label: "Live Class", href: "/teacher/live-classes", icon: <Video size={18} /> },
      ]
    },
    {
      group: "AI Academic",
      items: [
        { label: "AI Assistant", href: "/ai-assistant", icon: <Sparkles size={18} className="text-primary" /> },
        { label: "Test Paper Generator", href: "/ai-assistant/test-generator", icon: <FileText size={18} className="text-primary" /> },
      ]
    },
    {
      group: "Support",
      items: [
        { label: "Notice Board", href: "/teacher/notices", icon: <Megaphone size={18} /> },
        { label: "Complaints", href: "/teacher/complaints", icon: <MessageSquare size={18} /> },
        { label: "My Duty", href: "/teacher/my-duty", icon: <ClipboardCheck size={18} /> },
        { label: "Settings", href: "/settings", icon: <Settings size={18} /> },
      ]
    }
  ],
  accountant: [
    {
      group: "Finance",
      items: [
        { label: "Dashboard", href: "/accountant/dashboard", icon: <LayoutDashboard size={18} /> },
        { label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
        { label: "Fees", href: "/accountant/fees", icon: <IndianRupee size={18} /> },
      ]
    },
    {
      group: "Support",
      items: [
        { label: "Notice Board", href: "/accountant/notices", icon: <Megaphone size={18} /> },
        { label: "My Duty", href: "/accountant/my-duty", icon: <ClipboardCheck size={18} /> },
      ]
    }
  ],
  parent: [
    {
      group: "Academic",
      items: [
        { label: "Dashboard", href: "/parent/dashboard", icon: <LayoutDashboard size={18} /> },
        { label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
        { label: "Time Table", href: "/parent/timetable", icon: <Calendar size={18} /> },
        { label: "Attendance", href: "/parent/attendance", icon: <ClipboardCheck size={18} /> },
        { label: "Homework", href: "/parent/homework", icon: <BookMarked size={18} /> },
        { label: "Exams & Results", href: "/parent/exams", icon: <Trophy size={18} /> },
        { label: "My Certificates", href: "/parent/certificates", icon: <Award size={18} /> },
        { label: "My ID Card", href: "/parent/id-card", icon: <CreditCard size={18} /> },
        { label: "Live Class", href: "/parent/live-classes", icon: <Video size={18} /> },
      ]
    },
    {
      group: "AI Academic",
      items: [
        { label: "AI Assistant", href: "/ai-assistant", icon: <Sparkles size={18} className="text-primary" /> },
      ]
    },
    {
      group: "Finance",
      items: [
        { label: "Fees", href: "/parent/fees", icon: <IndianRupee size={18} /> },
      ]
    },
    {
      group: "Support",
      items: [
        { label: "Notice Board", href: "/parent/notices", icon: <Megaphone size={18} /> },
        { label: "Complaints", href: "/parent/complaints", icon: <MessageSquare size={18} /> },
      ]
    }
  ],
  assistant: [
    {
      group: "Academic Oversight",
      items: [
        { label: "Dashboard", href: "/assistant", icon: <LayoutDashboard size={18} /> },
        { label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
        { label: "My Class", href: "/assistant/my-class", icon: <BookOpen size={18} /> },
        { label: "Time Table", href: "/assistant/timetable", icon: <Calendar size={18} /> },
        { label: "Syllabus", href: "/assistant/chapters", icon: <Layout size={18} /> },
        { label: "Students", href: "/assistant/students", icon: <GraduationCap size={18} /> },
        { label: "Attendance", href: "/assistant/attendance", icon: <ClipboardCheck size={18} /> },
        { label: "Live Class", href: "/assistant/live-classes", icon: <Video size={18} /> },
      ]
    },
    {
      group: "Management & Support",
      items: [
        { label: "Copy Check", href: "/assistant/homework", icon: <BookMarked size={18} /> },
        { label: "My Duty", href: "/assistant/my-duty", icon: <ClipboardCheck size={18} /> },
        { label: "Notice Board", href: "/assistant/notices", icon: <Megaphone size={18} /> },
        { label: "My ID Card", href: "/assistant/id-card", icon: <CreditCard size={18} /> },
        { label: "Complaints", href: "/assistant/complaints", icon: <MessageSquare size={18} /> },
        { label: "Settings", href: "/settings", icon: <Settings size={18} /> },
      ]
    }
  ],
}

const roleTitles: Record<string, string> = {
  principal: "School Admin Panel",
  teacher: "Teacher Panel",
  accountant: "Accountant Panel",
  parent: "Student / Parent Portal",
  assistant: "Assistant Teacher Portal",
}

const roleHomePaths: Record<string, string> = {
  principal: "/principal/dashboard",
  teacher: "/teacher/dashboard",
  accountant: "/accountant/dashboard",
  parent: "/parent/dashboard",
  assistant: "/assistant",
  system_admin: "/admin/dashboard",
}

import MobileBottomNav from "./mobile-bottom-nav"
import { RoleGuard } from "@/components/auth/role-guard"
import { NotificationBell } from "./notification-bell"

const avatarCache = new Map<string, string>()

export default function DashboardLayout({ children, role, fullScreen = false }: { children: ReactNode; role: UserRole; fullScreen?: boolean }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const avatarCacheKey = role === 'parent'
    ? `student:${user?.selectedStudentId || user?.children?.[0]?.id || ''}`
    : `profile:${user?.id || ''}`
  const [liveAvatar, setLiveAvatar] = useState<string | null>(() =>
    user?.avatar_url || avatarCache.get(avatarCacheKey) || null
  )

  useEffect(() => {
    if (!user?.id) return

    const cachedAvatar = avatarCache.get(avatarCacheKey)
    if (cachedAvatar) {
      setLiveAvatar(cachedAvatar)
      return
    }

    if (role !== 'parent' && user.avatar_url) {
      avatarCache.set(avatarCacheKey, user.avatar_url)
      setLiveAvatar(user.avatar_url)
      return
    }

    async function fetchLiveAvatar() {
      try {
        if (role === 'parent') {
          const selectedStudentId = user?.selectedStudentId || user?.children?.[0]?.id
          if (selectedStudentId) {
            const { data } = await supabase
              .from('students')
              .select('id_card_photo_url')
              .eq('id', selectedStudentId)
              .maybeSingle()
            if (data?.id_card_photo_url) {
              avatarCache.set(avatarCacheKey, data.id_card_photo_url)
              setLiveAvatar(data.id_card_photo_url)
              return
            }
          }
        }

        if (!user?.id) return
        const { data } = await supabase
          .from('profiles')
          .select('avatar_url')
          .eq('id', user.id)
          .maybeSingle()
        if (data?.avatar_url) {
          avatarCache.set(avatarCacheKey, data.avatar_url)
          setLiveAvatar(data.avatar_url)
        }
      } catch (err) {
        console.error("Error fetching live avatar:", err)
      }
    }

    fetchLiveAvatar()
  }, [user?.id, user?.selectedStudentId, user?.avatar_url, role, avatarCacheKey])

  const isSystemAdmin = role === 'system_admin'
  let navGroups = [...(roleNavGroups[role] || [{
    group: "Account",
    items: [{ label: "Notifications", href: "/notifications", icon: <Bell size={18} /> }],
  }])]
  const title = roleTitles[role] || "School Portal"

  // Dynamic role expansion for teachers with assignments
  if (role === 'teacher' && user?.assignments) {
    const assignments = user.assignments
    if (assignments.some(a => a.role_type === 'librarian')) {
      navGroups.push({
        group: "Library Management",
        items: [
          { label: "Book Catalog", href: "/teacher/library", icon: <Library size={18} /> },
        ]
      })
    }
    if (assignments.some(a => a.role_type === 'lab_teacher')) {
      navGroups.push({
        group: "Lab Management",
        items: [
          { label: "Lab Inventory", href: "/teacher/labs", icon: <Microscope size={18} /> },
        ]
      })
    }
  }

  const allNavItems = navGroups.flatMap(g => g.items)
  const activeLabel = allNavItems.find((i) => i.href === pathname)?.label || "Dashboard"

  const handleLogout = () => {
    logout()
    router.push("/")
  }

  const homePath = roleHomePaths[role] || "/"
  const showBackButton = pathname !== homePath

  const handleBack = () => {
    const hasInAppHistory = typeof window !== "undefined"
      && window.history.length > 1
      && document.referrer.startsWith(window.location.origin)

    if (hasInAppHistory) router.back()
    else router.push(homePath)
  }

  return (
    <RoleGuard allowedRoles={[role]}>
      <div className="flex h-screen overflow-hidden bg-background">
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 w-full max-w-[430px] lg:w-64 lg:max-w-none flex flex-col transition-transform duration-300 ease-in-out ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
          style={{ background: isSystemAdmin ? "linear-gradient(180deg, #FFD600, #FACC15)" : "linear-gradient(180deg, #FFD600, #FACC15)" }}
        >
          <div className="flex items-center gap-3 px-4 py-4 border-b border-sidebar-border/50 pt-[max(1rem,env(safe-area-inset-top))]">
            <img src="/images/logo.png" alt={user?.schoolName || "Future Generate School (F.G.S)"} className="w-10 h-10 rounded-lg object-cover hidden lg:block" />
            <div className="flex-1 min-w-0">
              <h2 className="text-[11px] font-black text-sidebar-foreground truncate uppercase tracking-tight">
                {user?.schoolName || "Future Generate School (F.G.S)"}
              </h2>
              <p className="text-[9px] text-sidebar-foreground/40 truncate font-bold uppercase tracking-widest hidden lg:block">{title}</p>
              <p className="text-[9px] text-sidebar-foreground/50 truncate font-bold uppercase tracking-widest lg:hidden">All Sections</p>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-sidebar-foreground/60 hover:text-sidebar-foreground"><X size={20} /></button>
          </div>

          <nav className="flex-1 overflow-y-auto py-5 px-4 lg:py-6 lg:px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {navGroups.map((group) => (
              <div key={group.group} className="mb-7 lg:mb-6 last:mb-0">
                <h3 className="px-3 text-[10px] font-bold text-sidebar-foreground/30 uppercase tracking-[0.2em] mb-3">{group.group}</h3>
                <div className="grid grid-cols-3 gap-3 lg:flex lg:flex-col lg:gap-1">
                  {group.items.map((item) => {
                    const isActive = pathname === item.href
                    return (
                      <Link key={item.label} href={item.href} onClick={() => setSidebarOpen(false)} className={`flex min-h-[86px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#1E3A8A]/15 bg-white/20 px-2 py-3 text-center text-[10px] font-black uppercase leading-tight tracking-tight transition-all duration-200 active:scale-95 lg:min-h-0 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:border-0 lg:bg-transparent lg:px-3 lg:py-2.5 lg:text-left lg:text-sm lg:font-normal lg:normal-case ${isActive ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-lg shadow-[#1E3A8A]/20" : "text-sidebar-foreground hover:bg-white/35 hover:text-sidebar-foreground"}`}>
                        <div className={`flex h-9 w-9 items-center justify-center rounded-2xl lg:h-auto lg:w-auto lg:rounded-none ${isActive ? "bg-white/15 text-sidebar-primary-foreground lg:bg-transparent" : "bg-white/30 text-sidebar-foreground lg:bg-transparent lg:text-sidebar-foreground"}`}>{item.icon}</div>
                        <span className="line-clamp-2">{item.label}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className="mt-8 pt-6 border-t border-sidebar-border/30 px-3">
              <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold w-full bg-[#DC2626] text-white shadow-lg shadow-[#DC2626]/20 hover:bg-[#E53935] transition-all"><LogOut size={18} /> Logout</button>
            </div>
          </nav>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          {!fullScreen && (
            <header className="app-header border-b border-border bg-white px-4 py-3 shadow-[0_10px_30px_rgba(30,58,138,.06)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {showBackButton && (
                    <button
                      type="button"
                      onClick={handleBack}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-background text-foreground shadow-sm transition-all hover:bg-secondary active:scale-95"
                      aria-label="Go back"
                      title="Back"
                    >
                      <ArrowLeft size={18} />
                    </button>
                  )}
                  {!sidebarOpen && (
                    <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-secondary text-foreground active:scale-95 transition-all"><Menu size={20} /></button>
                  )}
                  <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground"><Home size={14} /><span>/</span><span className="text-foreground font-medium">{activeLabel}</span></div>
                  <h2 className="lg:hidden text-sm font-black uppercase tracking-tight text-foreground/80 truncate max-w-[120px]">{activeLabel}</h2>
                </div>
                <div className="flex items-center gap-3">
                  <NotificationBell />
                  {user?.schoolName && (
                    <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary/5 border border-primary/10">
                      <School size={14} className="text-primary" />
                      <span className="text-[10px] font-black text-primary truncate max-w-[150px] lg:max-w-[300px] uppercase tracking-wider">
                        {user.schoolName}
                      </span>
                    </div>
                  )}
                  <Link href="/settings" className="w-9 h-9 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black text-xs shadow-inner overflow-hidden hover:scale-105 hover:shadow-primary/30 transition-all cursor-pointer">
                    {(liveAvatar || user?.avatar_url) ? (
                      <img src={liveAvatar || user?.avatar_url} alt={user?.name || "User"} className="w-full h-full object-cover" />
                    ) : (
                      user?.name?.[0] || "U"
                    )}
                  </Link>
                </div>
              </div>
            </header>
          )}
          <main className={`flex-1 overflow-y-auto scroll-smooth app-content ${fullScreen ? 'p-0 pb-0 lg:pb-0' : 'p-4 pt-3 md:p-8 pb-32 lg:pb-8'}`}>
            {/* FGS Logo Watermark - Sticky Center */}
            <div
              className="pointer-events-none select-none"
              style={{
                position: 'fixed',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 0,
                width: '650px',
                height: '650px',
              }}
            >
              <img
                src="/images/logo.png"
                alt=""
                aria-hidden="true"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  opacity: 0.13,
                  filter: 'grayscale(60%)',
                }}
              />
            </div>
            <div className={`relative mx-auto animate-in fade-in slide-in-from-bottom-2 duration-500 ${fullScreen ? 'max-w-none h-full' : 'max-w-[1600px] space-y-8'}`} style={{ zIndex: 1 }}>
              {children}
            </div>
          </main>


        </div>
        {!sidebarOpen && <MobileBottomNav role={role} onOpenAll={() => setSidebarOpen(true)} />}
      </div>
    </RoleGuard>
  )
}
