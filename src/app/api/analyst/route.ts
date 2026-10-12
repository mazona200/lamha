import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, toUIMessageStream, type UIMessage } from "ai";
import { NextResponse } from "next/server";
import { AI_MODEL, analystContext, checkAndLogAi } from "@/lib/analyst";
import { getSession } from "@/lib/auth";

export const maxDuration = 60;

// Chat with the AI analyst. Tools only reach the caller's workspace (and, for
// client logins, only their client).
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { messages, clientSlug }: { messages: UIMessage[]; clientSlug?: string } = await req.json();
  if (!Array.isArray(messages) || messages.length > 40) return NextResponse.json({ error: "Conversation too long — start a new one." }, { status: 400 });
  if (!(await checkAndLogAi(session, "analyst"))) {
    return NextResponse.json({ error: "You’ve reached the hourly limit for AI questions. Try again later." }, { status: 429 });
  }

  const { tools, system } = await analystContext(session, clientSlug);
  const result = streamText({
    model: AI_MODEL,
    system,
    messages: await convertToModelMessages(messages),
    tools,
    stopWhen: isStepCount(8),
    maxOutputTokens: 900,
  });
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      // Turn provider errors into something a user can act on (shown in the panel).
      onError: (error) => {
        const msg = error instanceof Error ? error.message : String(error);
        if (/credit card|billing|insufficient|credits/i.test(msg)) return "AI_NOT_ENABLED";
        if (/rate limit|429/i.test(msg)) return "AI_BUSY";
        return "AI_ERROR";
      },
    }),
  });
}
