import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  try {
    const { userId } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // Initialize Supabase Admin with Service Role Key
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // 1. Delete from auth.users (This will also delete from public.profiles via ON DELETE CASCADE if configured)
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (deleteError) {
      console.error('Error deleting user from auth:', deleteError)
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    // 2. Double check profile is gone (though cascade should handle it)
    await supabaseAdmin.from('profiles').delete().eq('id', userId)

    return NextResponse.json({ success: true, message: 'User deleted successfully' })

  } catch (error: any) {
    console.error('Delete user API error:', error)
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}
