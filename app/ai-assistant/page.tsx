"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { useAuthStore } from "@/lib/store"
import { supabase } from "@/lib/supabase"
import { Card, CardContent } from "@/components/ui/card"
import { Sparkles, Send, Loader2, Bot, User, Trash2, Maximize2, Minimize2, RefreshCcw, ArrowLeft } from "lucide-react"
import { toast } from "sonner"

interface Message {
  role: 'assistant' | 'user'
  content: string
}

export default function AssistantPage() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const [prompt, setPrompt] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [language, setLanguage] = useState<'English' | 'Hindi'>('English')
  
  const initialMessage = language === 'English' 
    ? `Hello ${user?.name || 'there'}! I am HARXIT TECH AI, your school assistant. How can I help you today?`
    : `नमस्ते ${user?.name || ''}! मैं HARXIT TECH AI हूँ, आपका स्कूल सहायक। मैं आज आपकी क्या मदद कर सकता हूँ?`

  const [messages, setMessages] = useState<Message[]>([])

  // Helper to load from LocalStorage
  const loadLocalMessages = (userId: string) => {
    try {
      const saved = localStorage.getItem(`ai_chat_${userId}`)
      return saved ? JSON.parse(saved) : []
    } catch (e) {
      return []
    }
  }

  // Helper to save to LocalStorage
  const saveLocalMessages = (userId: string, msgs: Message[]) => {
    try {
      // We only save the "overflow" or recent session messages to local
      // to keep local storage clean as well. Let's keep last 50 total.
      localStorage.setItem(`ai_chat_${userId}`, JSON.stringify(msgs.slice(-50)))
    } catch (e) {
      console.error("Local storage save failed", e)
    }
  }

  const fetchHistory = useCallback(async () => {
    if (!user) return
    setIsLoadingHistory(true)
    try {
      // 1. Fetch first 20 from DB (Master Records)
      const { data, error } = await supabase
        .from('ai_chat_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(20)

      if (error) throw error

      let finalMessages: Message[] = []
      
      if (data && data.length > 0) {
        data.forEach(row => {
          finalMessages.push({ role: 'user', content: row.message })
          finalMessages.push({ role: 'assistant', content: row.response })
        })
      }

      // 2. Load from LocalStorage for "overflow" or current session
      const localMsgs = loadLocalMessages(user.id)
      
      // Merge: DB messages + Local messages (avoid duplicates if possible)
      // For simplicity, we append local messages that aren't already represented by DB timestamps
      // But since we order by created_at, we'll just merge and unique-ify by content if needed
      if (localMsgs.length > 0) {
        // If local has messages, we assume they are the most recent ones
        // We only append local messages if they aren't already in the DB list
        const dbContentSet = new Set(finalMessages.map(m => m.content))
        const uniqueLocal = localMsgs.filter((m: Message) => !dbContentSet.has(m.content))
        finalMessages = [...finalMessages, ...uniqueLocal]
      }

      if (finalMessages.length === 0) {
        setMessages([{ role: 'assistant', content: initialMessage }])
      } else {
        setMessages(finalMessages)
      }
    } catch (error: any) {
      console.error("Full AI History Fetch Error:", error)
      // Fallback to purely local if DB fails
      const localOnly = loadLocalMessages(user?.id || '')
      if (localOnly.length > 0) {
        setMessages(localOnly)
      } else {
        setMessages([{ role: 'assistant', content: initialMessage }])
      }
    } finally {
      setIsLoadingHistory(false)
    }
  }, [user, initialMessage])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  // Update initial message when language changes if no other messages exist
  useEffect(() => {
    if (messages.length === 1 && !isLoadingHistory) {
      setMessages([{ role: 'assistant', content: initialMessage }])
    }
  }, [language, isLoadingHistory])

  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
    // Save to local storage whenever messages update
    if (user && messages.length > 1) {
      saveLocalMessages(user.id, messages)
    }
  }, [messages, user])

  const handleSend = async () => {
    if (!prompt.trim() || isGenerating || !user) return
    
    const userMessage = prompt.trim()
    setPrompt("")
    setMessages(prev => [...prev, { role: 'user', content: userMessage }])
    setIsGenerating(true)
    
    try {
      // Limit history to last 6 messages (3 turns) for context
      const history = messages.slice(-6).map(m => ({
        role: m.role,
        content: m.content
      }));

      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          type: 'general_assistant', 
          prompt: userMessage,
          userRole: user.role,
          userId: user.id,
          userName: user.name,
          schoolId: user.schoolId,
          history,
          language
        })
      })
      
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      
      if (data.moderation && (data.moderation.status === 'Warning' || data.moderation.status === 'Serious')) {
        toast.error(data.moderation.reason || (language === 'Hindi' ? "अनुचित सामग्री अवरुद्ध" : "Inappropriate Content Blocked"))
      }

      setMessages(prev => [...prev, { role: 'assistant', content: data.content }])
    } catch (error: any) {
      toast.error(error.message)
      const errorMsg = language === 'Hindi' 
        ? "क्षमा करें, मुझे एक त्रुटि हुई। कृपया अपनी API कुंजी जांचें या बाद में पुनः प्रयास करें।"
        : "Sorry, I encountered an error. Please check your API key or try again later."
      setMessages(prev => [...prev, { role: 'assistant', content: errorMsg }])
    } finally {
      setIsGenerating(false)
    }
  }

  const clearChat = () => {
    // We only clear it visually for the user in this session if they want
    // But we don't delete from database as per "auto delete na ho"
    const clearedMsg = language === 'Hindi'
      ? `चैट स्क्रीन से साफ कर दी गई है, लेकिन आपकी पुरानी बातचीत सुरक्षित है। मैं आपकी और क्या मदद कर सकता हूँ?`
      : `Chat cleared from screen, but your history is safe. How else can I help you?`
    setMessages([{ role: 'assistant', content: clearedMsg }])
  }

  if (!user) return null

  return (
    <DashboardLayout role={user.role} fullScreen>
      <div className="flex flex-col h-[calc(100vh-64px)] lg:h-screen bg-background relative">
        {/* Header */}
        <div className="p-4 border-b flex items-center justify-between bg-white/50 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-white text-foreground shadow-sm transition-all hover:bg-secondary active:scale-95"
              aria-label="Go back"
              title="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20">
              <Bot size={20} />
            </div>
            <div>
              <h1 className="text-sm font-black uppercase tracking-tight">HARXIT TECH AI</h1>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-bold text-muted-foreground uppercase">
                  {isLoadingHistory ? 'Syncing History...' : 'Online & Ready'}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={fetchHistory}
              disabled={isLoadingHistory}
              className="p-2 hover:bg-slate-100 rounded-xl transition-all text-muted-foreground"
              title="Refresh History"
            >
              <RefreshCcw size={18} className={isLoadingHistory ? "animate-spin" : ""} />
            </button>
            
            {/* Language Switch */}
            <div className="flex bg-slate-100 p-1 rounded-xl mr-2">
              <button 
                onClick={() => setLanguage('English')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${language === 'English' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                EN
              </button>
              <button 
                onClick={() => setLanguage('Hindi')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${language === 'Hindi' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                हिन्दी
              </button>
            </div>
            
            <button 
              onClick={clearChat}
              className="p-2 hover:bg-destructive/10 hover:text-destructive rounded-xl transition-all text-muted-foreground"
              title="Clear View"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        {/* Chat Area */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scroll-smooth relative"
        >
          {/* Background Image Overlay */}
          <div 
            className="absolute inset-0 z-0 opacity-[0.4] pointer-events-none bg-center bg-no-repeat bg-contain"
            style={{ backgroundImage: 'url("/chatbot-bg.png")', backgroundPosition: 'center 40%' }}
          />
          
          <div className="relative z-10 space-y-6">
            {isLoadingHistory && messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[60vh] gap-4 opacity-50">
                <Loader2 size={32} className="animate-spin text-primary" />
                <p className="text-[10px] font-black uppercase tracking-widest">Loading History...</p>
              </div>
            ) : (
              messages.map((msg, i) => (
                <div 
                  key={i} 
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                >
                  <div className={`flex gap-3 max-w-[85%] md:max-w-[70%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border overflow-hidden ${msg.role === 'user' ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-slate-200'}`}>
                      {msg.role === 'user' ? (
                        user?.avatar_url ? (
                          <img src={user.avatar_url} alt={user.name || "User"} className="w-full h-full object-cover" />
                        ) : (
                          <User size={14} />
                        )
                      ) : (
                        <Bot size={14} />
                      )}
                    </div>                    <div className={`p-4 rounded-2xl text-sm font-medium leading-relaxed shadow-sm ${
                      msg.role === 'user' 
                      ? 'bg-primary text-white rounded-tr-none' 
                      : 'bg-white border text-slate-700 rounded-tl-none'
                    }`}>
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
            {isGenerating && (
              <div className="flex justify-start animate-pulse">
                <div className="flex gap-3 max-w-[70%]">
                  <div className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center bg-white text-primary border border-slate-200">
                    <Bot size={14} />
                  </div>
                  <div className="p-4 rounded-2xl bg-white border text-slate-400 rounded-tl-none flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Input Area */}
        <div className="p-4 md:p-8 bg-gradient-to-t from-background via-background to-transparent">
          <div className="max-w-4xl mx-auto relative">
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSend()
                }
              }}
              placeholder="Ask anything... (Shift+Enter for new line)"
              className="w-full p-4 md:p-6 pr-16 md:pr-24 rounded-[2rem] border-2 border-primary/10 bg-white shadow-2xl focus:border-primary/40 outline-none transition-all resize-none h-20 md:h-24 font-bold text-sm"
            />
            <button 
              onClick={handleSend}
              disabled={isGenerating || !prompt.trim()}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-3 md:p-4 bg-primary text-white rounded-2xl shadow-xl shadow-primary/30 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
            >
              <Send size={20} />
            </button>
          </div>
          <p className="text-center mt-4 text-[9px] font-bold text-muted-foreground uppercase tracking-widest opacity-50">
            Powered by HARXIT TECH AI
          </p>
        </div>
      </div>
    </DashboardLayout>
  )
}

