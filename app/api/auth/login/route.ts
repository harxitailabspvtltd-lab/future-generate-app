import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'your-very-secret-key'

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json()

    // 1. User को DB से निकालें
    const res = await query('SELECT * FROM users WHERE email = $1', [email])
    const user = res.rows[0]

    if (!user || !user.is_active) {
      return NextResponse.json({ error: 'Invalid credentials or inactive account' }, { status: 401 })
    }

    // 2. Password Check (bcrypt)
    const validPassword = await bcrypt.compare(password, user.password)
    if (!validPassword) {
      return NextResponse.json({ error: 'Invalid password' }, { status: 401 })
    }

    // 3. JWT Generate करें
    const token = jwt.sign(
      { 
        id: user.id, 
        role: user.role, 
        schoolId: user.school_id 
      }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    )

    // 4. Return User Info (Don't send password)
    const { password: _, ...userWithoutPassword } = user
    
    return NextResponse.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.full_name,
        role: user.role,
        schoolId: user.school_id
      }
    })

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
