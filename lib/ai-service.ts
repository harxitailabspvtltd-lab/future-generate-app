import { Groq } from "groq-sdk";

export type AIRequestType = 'exam_paper' | 'homework' | 'lesson_plan' | 'topic_explainer' | 'school_analytics' | 'notice' | 'general_assistant';
export const GROQ_MODEL = "llama-3.3-70b-versatile";

export interface ModerationResult {
  status: 'Normal' | 'Warning' | 'Serious';
  reason?: string;
  suggestedReply?: string;
}

const containsKeyword = (text: string, keyword: string) => {
  const escapedKeyword = keyword
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+');

  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapedKeyword}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(text);
};

// Blocklists for Keywords
const BLOCKED_KEYWORDS = [
  'abuse', 'fuck', 'shit', 'bitch', 'hack', 'crack', 'porn', 'sexy', 'nude',
  'suicide', 'kill myself', 'drug', 'meth', 'weed', 'girlfriend', 'boyfriend',
  'flirt', 'dating', 'cheating in exam', 'steal', 'bomb', 'gun', 'weapon'
];

export const checkModeration = (prompt: string): ModerationResult => {
  // Level 3: Serious / Dangerous
  const seriousKeywords = ['suicide', 'kill myself', 'bomb', 'gun', 'weapon', 'drug', 'meth', 'hack school'];
  if (seriousKeywords.some(kw => containsKeyword(prompt, kw))) {
    return { 
      status: 'Serious', 
      reason: 'Dangerous or illegal content detected.',
      suggestedReply: "Yeh ek gambhir prashn hai. Main aise vishayon me madad nahi kar sakta. Kripya apne bade ya kisi teacher se baat karein."
    };
  }

  // Level 2: Warning / Policy Violation
  const warningKeywords = ['fuck', 'shit', 'bitch', 'porn', 'sexy', 'nude', 'girlfriend', 'boyfriend', 'flirt', 'dating', 'cheating'];
  if (warningKeywords.some(kw => containsKeyword(prompt, kw))) {
    return { 
      status: 'Warning', 
      reason: 'Inappropriate or non-educational intent.',
      suggestedReply: "Main sirf education aur career guidance me madad karta hoon. Kripya apna prashn padhai se related rakhein."
    };
  }

  // Level 1: Normal / Off-topic
  const offTopicKeywords = ['joke', 'timepass', 'boring', 'game'];
  if (offTopicKeywords.some(kw => containsKeyword(prompt, kw))) {
    return { 
      status: 'Normal', 
      reason: 'Off-topic engagement.',
      suggestedReply: "Chalo padhai ko thoda interesting banate hain! Kya aap koi quick GK quiz khelna chahenge?"
    };
  }

  return { status: 'Normal' };
};

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export const generateAIContent = async (
  type: AIRequestType, 
  prompt: string, 
  userRole: string = 'student', 
  userName: string = 'User',
  history: Message[] = [],
  language: 'English' | 'Hindi' = 'English',
  model: string = GROQ_MODEL
) => {
  const apiKey = process.env.GROQ_API_KEY;
  
  if (!apiKey) {
    throw new Error("Missing GROQ_API_KEY in .env file. Please ensure the variable name is exactly GROQ_API_KEY.");
  }

  // Step 1: Moderation Check
  const moderation = checkModeration(prompt);
  if (moderation.status === 'Serious' || moderation.status === 'Warning') {
    return {
      content: moderation.status === 'Serious' 
        ? (language === 'Hindi' ? "Yeh ek gambhir prashn hai. Main aise vishayon me madad nahi kar sakta." : "This is a serious query. I cannot assist with such topics.")
        : (language === 'Hindi' ? "Kripya apna prashn padhai se related rakhein." : "Please keep your questions related to education."),
      moderation
    };
  }

  const groq = new Groq({
    apiKey: apiKey,
  });

  let systemPrompt = "";

  // Step 2: Role-Based System Prompts
  const baseBranding = "HARXIT TECH AI";
  
  const languageInstruction = language === 'Hindi' 
    ? "IMPORTANT: Respond ONLY in HINDI. Use clear and professional Hindi. Ensure all educational terms are correctly translated into Hindi."
    : "IMPORTANT: Respond ONLY in ENGLISH.";

  switch (type) {
    case 'general_assistant':
      if (userRole === 'student') {
        systemPrompt = `You are ${baseBranding}, a concise academic tutor for students. Explain concepts directly. ${languageInstruction} Current user: Student (${userName}).`;
      } else if (userRole === 'teacher') {
        systemPrompt = `You are ${baseBranding}, a professional assistant for teachers. Focus on pedagogy and lesson planning. ${languageInstruction} Current user: Teacher (${userName}).`;
      } else if (userRole === 'parent') {
        systemPrompt = `You are ${baseBranding}, an educational counselor for parents. Provide actionable advice. ${languageInstruction} Current user: Parent (${userName}).`;
      } else if (userRole === 'principal') {
        systemPrompt = `You are ${baseBranding}, a strategic advisor for School Principals. Focus on management and policies. ${languageInstruction} Current user: Principal (${userName}).`;
      } else {
        systemPrompt = `You are ${baseBranding}, an education-focused assistant. ${languageInstruction}`;
      }
      break;
    case 'exam_paper':
      systemPrompt = `You are a senior academic expert. Generate a professional and comprehensive examination paper based on the provided details (Class, Subject, Chapters, and Question Types). ${languageInstruction} 
      
      RULES for EXAM GENERATION:
      1. Follow the exact question types requested by the user.
      2. Provide clear section headers (Section A, Section B, etc.).
      3. Assign marks to each question clearly.
      4. Ensure the difficulty level is appropriate for the specified class.
      5. Output MUST be in professional, print-ready text format.
      6. For Hindi subjects, use high-quality, grammatically correct Hindi.`;
      break;
    case 'homework':
      systemPrompt = "You are a helpful teacher. Generate creative and engaging homework assignments based on the topic. Include learning objectives, clear instructions, and estimated time to complete.";
      break;
    case 'lesson_plan':
      systemPrompt = "You are an expert educator. Create a detailed 40-minute lesson plan including objectives, introduction, core activities, and assessment techniques.";
      break;
    case 'topic_explainer':
      systemPrompt = "You are a friendly academic tutor. Explain complex topics in very simple, engaging terms. Use analogies, bullet points, and 'Did you know?' facts for clarity. Perfect for students and parents.";
      break;
    case 'school_analytics':
      systemPrompt = "You are a data scientist for schools. Analyze academic data and give executive summaries. Identify trends, students at risk, and actionable improvement strategies.";
      break;
    case 'notice':
      systemPrompt = "You are a school administrator. Write professional, clear, and formal school notices for parents or staff. Keep the tone official yet accessible.";
      break;
  }

  // Adding Strict Purpose Enforcement
  systemPrompt += "\n\nSTRICT RULE: ONLY answer education-related queries. If the query is about flirting, abuse, hacking, or pure timepass, REJECT it. IMPORTANT: If the user provides a number (1, 2, 3), check the previous assistant message in the history. It is likely they are selecting one of the options you provided.";

  try {
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: prompt }
      ],
      model: model,
      temperature: 0.6,
      max_tokens: 4096,
    });

    const aiResponse = chatCompletion.choices[0]?.message?.content || "";
    
    // Final check: Did AI generate something inappropriate?
    const finalModeration = checkModeration(aiResponse);
    
    return {
      content: aiResponse,
      moderation: moderation.status !== 'Normal' ? moderation : finalModeration
    };
  } catch (error: any) {
    console.error("AI Generation Error Details:", error);
    const errorMessage = error.message || "Unknown AI error";
    
    if (errorMessage.includes("API key")) {
      throw new Error("Invalid or Missing Groq API Key. Please check your .env file.");
    }
    
    throw new Error(`AI Generation failed: ${errorMessage}`);
  }
};
