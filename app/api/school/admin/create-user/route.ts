import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createMailTransporter, getAppUrl, getMailFrom } from '@/lib/email';

async function sendWelcomeEmail(email: string, password: string, fullName: string, role: string) {
    const transporter = createMailTransporter();
    const appUrl = getAppUrl();

    const roleLabel = role === 'parent' ? 'Student / Parent' : role.charAt(0).toUpperCase() + role.slice(1);
    const mailOptions = {
        from: getMailFrom(),
        to: email,
        subject: `Welcome to F.G.S – Future Generate School 🎓✨`,
        html: `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
                <div style="background-color: #1E3A8A; color: #FFD600; padding: 30px; text-align: center;">
                    <h1 style="margin: 0; font-size: 24px; letter-spacing: 1px;">F.G.S</h1>
                    <p style="margin: 5px 0 0; font-size: 14px; opacity: 0.9; color: #fff;">Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204</p>
                </div>
                
                <div style="padding: 35px; color: #333333; line-height: 1.6;">
                    <p style="font-size: 16px;">Dear <strong>${fullName}</strong>,</p>
                    
                    <p style="font-size: 16px; font-weight: 500; color: #1E3A8A;">Welcome to F.G.S – Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204 🎓✨</p>
                    
                    <p>We are happy to have you as a part of our academy family. Together, let’s learn, grow, achieve success, and create a bright future.</p>
                    
                    <p style="text-align: center; font-size: 18px; margin: 25px 0; color: #f59e0b;">🌟 “I Shall Rise And Shine” 🌟</p>
                    
                    <div style="background-color: #f8fafc; border-radius: 10px; padding: 25px; margin: 25px 0; border: 1px solid #e2e8f0;">
                        <p style="margin: 0 0 10px 0; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; font-weight: bold;">Your Account Credentials</p>
                        <p style="margin: 8px 0; font-size: 15px;"><strong>Role:</strong> ${roleLabel}</p>
                        <p style="margin: 8px 0; font-size: 15px;"><strong>Login ID:</strong> <span style="color: #2563eb;">${email}</span></p>
                        <p style="margin: 8px 0; font-size: 15px;"><strong>Password:</strong> <span style="color: #1E3A8A; font-family: monospace; background: #EFF6FF; padding: 2px 6px; border-radius: 4px;">${password}</span></p>
                    </div>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${appUrl}" style="background-color: #1E3A8A; color: #FFFFFF; padding: 14px 40px; text-decoration: none; border-radius: 8px; font-weight: 900; display: inline-block; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">🚀 Login to Web App</a>
                    </div>
                    
                    <div style="margin-top: 40px; padding-top: 25px; border-top: 1px solid #eee; font-size: 13px; color: #666;">
                        <p style="margin: 0; font-weight: 900; color: #333; font-size: 14px;">Best Regards,</p>
                        <p style="margin: 5px 0; font-weight: 700; color: #1E3A8A;">F.G.S – Future Generate School</p>
                        <p style="margin: 2px 0;">Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204</p>
                        
                        <div style="margin-top: 20px; color: #444;">
                            <p style="margin: 4px 0;">━━━━━━━━━━━━━━━</p>
                            <p style="margin: 4px 0;">📞 +91 9756440040</p>
                            <p style="margin: 4px 0;">📧 fgstajapur@gmail.com</p>
                            <p style="margin: 4px 0;">🌐 ${appUrl}</p>
                            <p style="margin: 4px 0;">━━━━━━━━━━━━━━━</p>
                        </div>
                    </div>
                </div>
                
                <div style="background-color: #f1f5f9; padding: 15px; text-align: center; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px;">
                    © ${new Date().getFullYear()} HARXIT TECH • Educational Solutions
                </div>
            </div>
        `
    };
    try {
        const info = await transporter.sendMail(mailOptions);
        console.log('Welcome email sent successfully:', info.messageId);
    } catch (error) {
        console.error('Welcome email failed for:', email);
        console.error('Email error details:', error);
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const {
            email, password, role, school_id, full_name, phone, address,
            specialization, class_id, class_name, roll_number, gender,
            father_name, mother_name, guardian_name, guardian_phone,
            parent_phone, session_id, added_by, dob, blood_group,
            admission_number, admission_date, aadhar_card_number, pen_number,
            caste_category, religion, avatar_url, id_card_photo_url
        } = body;

        if (!email || !password || !role || !school_id || !full_name) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // --- STRICT VERIFICATION CHECK ---
        const { data: school, error: schoolError } = await supabaseAdmin
            .from('schools')
            .select('status')
            .eq('id', school_id)
            .single();
        
        if (schoolError || !school) {
            return NextResponse.json({ error: 'School record not found or access denied.' }, { status: 404 });
        }
        
        if (school.status !== 'verified') {
            return NextResponse.json({ 
                error: `Action Forbidden: This school is currently '${school.status}'. Users can only be created for 'verified' schools.` 
            }, { status: 403 });
        }
        // ---------------------------------

        let userId: string | null = null;
        const isSibling = (password === 'LOCKED_FOR_SIBLING');

        if (isSibling) {
            const { data: p, error: e } = await supabaseAdmin.from('profiles').select('id').eq('email', email).maybeSingle();
            if (e || !p) return NextResponse.json({ error: 'Parent not found' }, { status: 404 });
            userId = p.id;
        } else {
            const { data: a, error: ae } = await supabaseAdmin.auth.admin.createUser({
                email, password, email_confirm: true,
                user_metadata: { name: full_name, role, school_id }
            });
            if (ae) return NextResponse.json({ error: ae.message }, { status: 400 });
            userId = a.user.id;

            const { error: pe } = await supabaseAdmin.from('profiles').upsert({
                id: userId, school_id, role, full_name, email, phone, address, specialization, avatar_url
            });
            if (pe) console.error('Profile error:', pe);

            if (role === 'driver') {
                await supabaseAdmin.from('transport_drivers').insert([{
                    school_id, staff_id: userId, license_no: body.license_no || 'PENDING',
                    state: body.state, pincode: body.pincode
                }]);
            }
            if (role === 'conductor') {
                await supabaseAdmin.from('transport_conductors').insert([{
                    school_id, staff_id: userId, phone, state: body.state, pincode: body.pincode
                }]);
            }
        }

        if (role === 'parent' || role === 'student') {
            const { error: se } = await supabaseAdmin.from('students').insert([{
                profile_id: userId, school_id, full_name, class_name, roll_number, gender,
                father_name, mother_name, guardian_name, guardian_phone, address,
                parent_phone, class_id, session_id, added_by, dob, blood_group,
                admission_number, admission_date: admission_date || new Date().toISOString().split('T')[0],
                aadhar_card_number, pen_number, caste_category, religion,
                id_card_photo_url
            }]);
            if (se) return NextResponse.json({ error: se.message }, { status: 500 });
        }

        await sendWelcomeEmail(email, password, full_name, role);
        return NextResponse.json({ success: true, user_id: userId });

    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
