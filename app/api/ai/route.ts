import { NextResponse } from "next/server";
import { generateAIContent, AIRequestType } from "@/lib/ai-service";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { sendNotification } from "@/lib/notifications";

export async function POST(req: Request) {
  try {
    const { type, prompt, userRole, userId, userName, schoolId, history, language } = await req.json();

    if (!type || !prompt) {
      return NextResponse.json({ error: "Type and prompt are required" }, { status: 400 });
    }

    // Generate content with moderation, history, language and specific model
    const result = await generateAIContent(type as AIRequestType, prompt, userRole, userName, history, language);
    const { content, moderation } = result;

    // Log to Database (Audit Trail & Moderation Tracking)
    if (userId && schoolId) {
      const isSerious = moderation.status === 'Serious';
      
      await supabaseAdmin.from('ai_chat_history').insert({
        school_id: schoolId,
        user_id: userId,
        message: prompt,
        response: content,
        moderation_status: moderation.status,
        reported_to_principal: isSerious,
        role: userRole || 'student'
      });

      // Trigger Notification to Principal if Serious
      if (isSerious) {
        // Find principal of this school
        const { data: principal } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .eq('school_id', schoolId)
          .eq('role', 'principal')
          .single();

        if (principal) {
          await sendNotification({
            userId: principal.id,
            role: 'principal',
            title: '🚨 AI Misuse Alert',
            message: `Student ${userName || 'Unknown'} attempted to use AI for restricted topics. Query: ${prompt.substring(0, 50)}...`,
            type: 'ai_alert',
            priority: 'critical',
            link: '/principal/dashboard' // Or a specific audit page
          });
        }
      }
    }

    return NextResponse.json({ 
      content, 
      moderation: moderation.status !== 'Normal' ? moderation : undefined 
    });
  } catch (error: any) {
    console.error("API AI Error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate AI content" }, { status: 500 });
  }
}
