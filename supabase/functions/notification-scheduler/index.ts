import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Holidays from 'https://esm.sh/date-holidays@3.23.10'

Deno.serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  const now = new Date()
  
  // Use Intl.DateTimeFormat to get IST time strings directly
  const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  
  const timeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })

  const todayStr = dateFormatter.format(now)
  const currentTime = timeFormatter.format(now)

  console.log(`Running scheduler for IST: ${todayStr} at ${currentTime}`)

  const notificationsToSend: any[] = []

  // --- 1. FESTIVAL DETECTION (Using date-holidays) ---
  const hd = new Holidays('IN') // India Holidays
  // Create a Date object shifted to IST for holiday detection
  const istDate = new Date(now.getTime() + (5.5 * 60 * 60 * 1000))
  const holidays = hd.isHoliday(istDate)
  
  // Festivals check (Run only once a day, e.g., at 06:00 AM)
  if (holidays && currentTime === '06:00:00') {
    holidays.forEach((h: any) => {
      notificationsToSend.push({
        title: `🎉 Happy ${h.name}!`,
        message: `Wishing you a wonderful ${h.name}. Enjoy the celebrations!`,
        type: 'festival',
        priority: 'info'
      })
    })
  }

  // --- 2. GREETINGS (From Database) ---
  const { data: greetings } = await supabase
    .from('notification_events')
    .select('*')
    .eq('type', 'greeting')
    .eq('event_time', currentTime)
    .eq('is_active', true)

  if (greetings) {
    greetings.forEach((g) => {
      notificationsToSend.push({
        title: g.name,
        message: g.message,
        type: 'greeting',
        priority: 'info'
      })
    })
  }

  // --- 3. SEND NOTIFICATIONS TO ALL USERS ---
  if (notificationsToSend.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('is_active', true)

    if (profiles && profiles.length > 0) {
      const finalRecords: any[] = []
      
      for (const note of notificationsToSend) {
        profiles.forEach(p => {
          finalRecords.push({
            user_id: p.id,
            role: p.role,
            title: note.title,
            message: note.message,
            type: note.type,
            priority: note.priority
          })
        })
      }

      // Batch insert in chunks
      for (let i = 0; i < finalRecords.length; i += 500) {
        const chunk = finalRecords.slice(i, i + 500)
        await supabase.from('notifications').insert(chunk)
      }
      console.log(`Sent ${notificationsToSend.length} different alerts to ${profiles.length} users.`)
    }
  }

  return new Response(JSON.stringify({ 
    success: true, 
    festivals_found: holidays ? holidays.length : 0,
    greetings_sent: greetings?.length || 0 
  }), { 
    headers: { "Content-Type": "application/json" } 
  })
})
