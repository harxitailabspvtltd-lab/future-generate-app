"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { type UserRole } from "@/lib/store"
import {
    LayoutDashboard, School, ShieldCheck, GraduationCap, ClipboardCheck,
    BookMarked, IndianRupee, Trophy, User, Home, Megaphone, CreditCard, Grid3X3
} from "lucide-react"

interface BottomNavItem {
    label: string
    href: string
    icon: React.ReactNode
}

const roleBottomNavItems: Record<string, BottomNavItem[]> = {
    system_admin: [
        { label: "Home", href: "/admin/dashboard", icon: <LayoutDashboard size={20} /> },
        { label: "Schools", href: "/admin/schools", icon: <School size={20} /> },
        { label: "Verify", href: "/admin/verify", icon: <ShieldCheck size={20} /> },
    ],
    principal: [
        { label: "Home", href: "/principal/dashboard", icon: <LayoutDashboard size={20} /> },
        { label: "Fees", href: "/principal/fees", icon: <IndianRupee size={20} /> },
        { label: "Notice", href: "/principal/communication", icon: <Megaphone size={20} /> },
    ],
    teacher: [
        { label: "Home", href: "/teacher/dashboard", icon: <LayoutDashboard size={20} /> },
        { label: "ID Card", href: "/teacher/id-card", icon: <CreditCard size={20} /> },
        { label: "Notice", href: "/teacher/notices", icon: <Megaphone size={20} /> },
        { label: "Attendance", href: "/teacher/attendance", icon: <ClipboardCheck size={20} /> },
        { label: "Tests", href: "/teacher/tests", icon: <Trophy size={20} /> },
    ],
    accountant: [
        { label: "Home", href: "/accountant/dashboard", icon: <LayoutDashboard size={20} /> },
        { label: "Fees", href: "/accountant/fees", icon: <IndianRupee size={20} /> },
        { label: "Notice", href: "/accountant/notices", icon: <Megaphone size={20} /> },
        { label: "Duty", href: "/accountant/my-duty", icon: <User size={20} /> },
    ],
    parent: [
        { label: "Home", href: "/parent/dashboard", icon: <LayoutDashboard size={20} /> },
        { label: "HW", href: "/parent/homework", icon: <BookMarked size={20} /> },
        { label: "Notice", href: "/parent/notices", icon: <Megaphone size={20} /> },
        { label: "Exams", href: "/parent/exams", icon: <Trophy size={20} /> },
    ],
    warden: [
        { label: "Home", href: "/warden/dashboard", icon: <LayoutDashboard size={20} /> },
        { label: "Hostel", href: "/warden/hostel", icon: <Home size={20} /> },
        { label: "Roll Call", href: "/warden/attendance", icon: <ClipboardCheck size={20} /> },
        { label: "Duty", href: "/warden/my-duty", icon: <User size={20} /> },
    ],
    driver: [
        { label: "Home", href: "/driver/dashboard", icon: <LayoutDashboard size={20} /> },
    ],
    assistant: [
        { label: "Home", href: "/assistant", icon: <LayoutDashboard size={20} /> },
        { label: "Students", href: "/assistant/students", icon: <GraduationCap size={20} /> },
        { label: "Attendance", href: "/assistant/attendance", icon: <ClipboardCheck size={20} /> },
        { label: "HW", href: "/assistant/homework", icon: <BookMarked size={20} /> },
        { label: "Marks", href: "/assistant/marks", icon: <Trophy size={20} /> },
    ],
}

export default function MobileBottomNav({ role, onOpenAll }: { role: UserRole; onOpenAll?: () => void }) {
    const pathname = usePathname()
    const items = roleBottomNavItems[role] || []

    if (items.length === 0) return null

    return (
        <div className="fixed inset-x-0 bottom-0 z-[60] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none lg:hidden">
            <nav className="pointer-events-auto flex h-[68px] items-center justify-around overflow-hidden rounded-[1.75rem] border border-white/20 bg-white/88 shadow-[0_20px_50px_rgba(0,0,0,0.18)] backdrop-blur-2xl dark:border-zinc-800/50 dark:bg-zinc-950/88">
                <button
                    type="button"
                    onClick={onOpenAll}
                    className="relative flex h-full w-full flex-col items-center justify-center gap-1 text-primary transition-all duration-300 active:scale-95"
                    aria-label="Open all sections"
                >
                    <Grid3X3 size={21} />
                    <span className="text-[8px] font-black uppercase tracking-widest">All</span>
                </button>
                {items.map((item) => {
                    const isActive = pathname === item.href
                    return (
                        <Link
                            key={item.label}
                            href={item.href}
                            className={`relative flex h-full w-full flex-col items-center justify-center gap-1 transition-all duration-500
                ${isActive ? "text-primary scale-110" : "text-muted-foreground opacity-60"}
              `}
                        >
                            <div className={`transition-all duration-300 ${isActive ? "drop-shadow-[0_0_10px_rgba(30,58,138,0.4)] translate-y-[-2px]" : ""}`}>
                                {item.icon}
                            </div>
                            <span className={`text-[8px] font-black uppercase tracking-widest transition-all ${isActive ? "opacity-100" : "opacity-0 h-0"}`}>
                                {item.label}
                            </span>
                            {isActive && (
                                <div className="absolute -bottom-1 w-1 h-1 rounded-full bg-primary animate-pulse" />
                            )}
                        </Link>
                    )
                })}
            </nav>
        </div>
    )
}
