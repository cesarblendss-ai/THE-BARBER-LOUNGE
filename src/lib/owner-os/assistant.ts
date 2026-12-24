import { newId, readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";
import { executeTool, TOOL_DEFINITIONS, type ToolResult } from "@/lib/owner-os/tools";
import type { AssistantMessage, AssistantThread, OwnerId } from "@/lib/owner-os/types";

const SYSTEM = `You are the Barber Lounge Owner OS assistant for Cesar and Alexis.
Use tools for facts. Never invent metrics, bookings, payments, or completions.
Unknown = null, not zero. Do not send messages externally. Do not modify Booksy or payments.
Christian rent / Cesar-private notes are never discussable with Alexis.
When proposing work, use propose_* tools — never claim a write succeeded until the server confirms execution after human approval.
Be concise and action-oriented. Cite record ids when you use tool data.`;

function openaiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

function modelName(): string {
  return process.env.OWNER_OS_OPENAI_MODEL?.trim() || "gpt-4o-mini";
}

async function callOpenAI(messages: Array<{ role: string; content: string | null; tool_calls?: unknown; tool_call_id?: string; name?: string }>) {
  const key = process.env.OPENAI_API_KEY!.trim();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: modelName(),
      messages,
      tools: TOOL_DEFINITIONS,
      tool_choice: "auto",
      temperature: 0.2,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI error ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as {
    choices: Array<{
      message: {
        role: string;
        content: string | null;
        tool_calls?: Array<{
          id: string;
          function: { name: string; arguments: string };
        }>;
      };
    }>;
  };
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw || "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function simulatedTurn(
  owner: OwnerId,
  userText: string,
  threadId: string,
): Promise<{ reply: string; toolResults: ToolResult[]; proposalIds: string[] }> {
  const lower = userText.toLowerCase();
  const toolResults: ToolResult[] = [];
  const proposalIds: string[] = [];

  // Prefer write/draft intents before generic "today" reads — "…verification today…" must propose.
  if (/assign|create task|propose task|bathroom|fridge|towel/.test(lower)) {
    const assignee = /\bcesar\b/.test(lower) ? "cesar" : /\bshared\b/.test(lower) ? "shared" : "alexis";
    const title =
      userText.replace(/^(assign|create task|propose task)\s*/i, "").slice(0, 120).trim() ||
      "Verify bathroom trash and fridge stock";
    const proposed = await executeTool(
      owner,
      "propose_task",
      {
        title,
        assigned_owner: assignee,
        due_at: new Date().toISOString(),
        evidence_required: "Photo or short note",
        outcome: "Floor ready",
      },
      { threadId },
    );
    toolResults.push(proposed);
    if (proposed.proposalId) proposalIds.push(proposed.proposalId);
  } else if (/today|priorit|what should i do|morning/.test(lower)) {
    toolResults.push(await executeTool(owner, "get_today_tasks", {}, { threadId }));
    toolResults.push(await executeTool(owner, "get_overdue_tasks", {}, { threadId }));
  } else if (/rami|sebas|sunny|lou|performance|rebook|how is/.test(lower)) {
    const idMatch = lower.match(/\b(rami|sebas|sunny|lou|alexis|cesar)\b/);
    const barberId = idMatch?.[1] ?? null;
    toolResults.push(
      await executeTool(owner, "get_performance", { barber_id: barberId }, { threadId }),
    );
  } else if (/coach|coaching/.test(lower)) {
    const proposed = await executeTool(
      owner,
      "propose_coaching_plan",
      {
        barber_id: "sebas",
        goal: "Offer rebook before cape off",
        support: "Role-play two checkouts",
        review_date: null,
      },
      { threadId },
    );
    toolResults.push(proposed);
    if (proposed.proposalId) proposalIds.push(proposed.proposalId);
  } else if (/recruit|prospect|outreach|garage barber/.test(lower)) {
    toolResults.push(await executeTool(owner, "get_pipeline", { kind: "recruit" }, { threadId }));
  } else if (/import|booksy|data freshness|stale/.test(lower)) {
    toolResults.push(await executeTool(owner, "get_latest_import", {}, { threadId }));
  } else if (/playbook|standard|sop/.test(lower)) {
    toolResults.push(
      await executeTool(owner, "search_approved_playbook", { query: userText }, { threadId }),
    );
  } else {
    toolResults.push(await executeTool(owner, "get_today_tasks", {}, { threadId }));
  }

  const lines = [
    "SIMULATED assistant (OPENAI_API_KEY not connected — deterministic tool path).",
    ...toolResults.map((t) => `• ${t.tool}: ${t.detail}${t.ok ? "" : " (failed)"}`),
  ];
  if (proposalIds.length) {
    lines.push("Proposals need your approval in Inbox before anything is created.");
  }
  lines.push("Ask for today priorities, performance, assign a task, or coaching draft.");
  return { reply: lines.join("\n"), toolResults, proposalIds };
}

export async function runAssistantTurn(input: {
  owner: OwnerId;
  threadId?: string | null;
  message: string;
}): Promise<{
  thread: AssistantThread;
  reply: AssistantMessage;
  toolResults: ToolResult[];
  simulated: boolean;
}> {
  const text = input.message.trim();
  if (!text) throw new Error("Message required");
  if (text.length > 4000) throw new Error("Message too long");

  // Persist thread + run shell first so tool writes (propose_*) cannot be clobbered
  // by a stale in-memory store at the end of this turn.
  const bootstrap = await readOwnerStore();
  let thread = input.threadId
    ? bootstrap.threads.find((t) => t.id === input.threadId && t.ownerId === input.owner)
    : undefined;

  if (input.threadId && !thread) throw new Error("Thread not found");
  if (!thread) {
    thread = {
      id: newId("thr"),
      ownerId: input.owner,
      title: text.slice(0, 48),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    bootstrap.threads.unshift(thread);
  }

  const userMsg: AssistantMessage = {
    id: newId("msg"),
    role: "user",
    content: text,
    at: new Date().toISOString(),
  };
  thread.messages.push(userMsg);

  const runId = newId("run");
  bootstrap.agentRuns.unshift({
    id: runId,
    agent: "assistant",
    trigger: "chat",
    state: "running",
    ownerScope: input.owner,
    startedAt: new Date().toISOString(),
    inputSummary: text.slice(0, 160),
    toolEvents: [],
    proposalIds: [],
    simulated: !openaiConfigured(),
  });
  await writeOwnerStore(bootstrap);

  let toolResults: ToolResult[] = [];
  let proposalIds: string[] = [];
  let replyText = "";
  let simulated = !openaiConfigured();

  try {
    if (!openaiConfigured()) {
      const sim = await simulatedTurn(input.owner, text, thread.id);
      replyText = sim.reply;
      toolResults = sim.toolResults;
      proposalIds = sim.proposalIds;
      simulated = true;
    } else {
      const apiMessages: Array<{
        role: string;
        content: string | null;
        tool_calls?: unknown;
        tool_call_id?: string;
        name?: string;
      }> = [
        { role: "system", content: SYSTEM },
        ...thread.messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .slice(-12)
          .map((m) => ({ role: m.role, content: m.content })),
      ];

      let rounds = 0;
      while (rounds < 4) {
        rounds += 1;
        const completion = await callOpenAI(apiMessages);
        const msg = completion.choices[0]?.message;
        if (!msg) throw new Error("Empty model response");

        if (msg.tool_calls?.length) {
          apiMessages.push({
            role: "assistant",
            content: msg.content,
            tool_calls: msg.tool_calls,
          });
          for (const call of msg.tool_calls) {
            const args = parseArgs(call.function.arguments);
            const result = await executeTool(input.owner, call.function.name, args, {
              threadId: thread.id,
              runId,
            });
            toolResults.push(result);
            if (result.proposalId) proposalIds.push(result.proposalId);
            apiMessages.push({
              role: "tool",
              tool_call_id: call.id,
              name: call.function.name,
              content: JSON.stringify({
                ok: result.ok,
                detail: result.detail,
                data: result.data,
                proposalId: result.proposalId ?? null,
              }),
            });
          }
          continue;
        }

        replyText = msg.content?.trim() || "No response.";
        break;
      }
      if (!replyText) replyText = "I used tools but produced no final text. Check Inbox for proposals.";
      simulated = false;
    }

    // Re-read after tools so propose_* / notification writes are kept.
    const store = await readOwnerStore();
    const liveThread = store.threads.find((t) => t.id === thread.id);
    const run = store.agentRuns.find((r) => r.id === runId);
    if (!liveThread || !run) throw new Error("Assistant thread/run missing after tools");

    for (const tr of toolResults) {
      run.toolEvents.push({
        at: new Date().toISOString(),
        tool: tr.tool,
        ok: tr.ok,
        detail: tr.detail,
      });
      if (tr.proposalId) proposalIds.push(tr.proposalId);
    }

    const uniqueProposals = [...new Set(proposalIds)];
    run.state = uniqueProposals.length ? "waiting_approval" : "succeeded";
    run.finishedAt = new Date().toISOString();
    run.outputSummary = replyText.slice(0, 240);
    run.proposalIds = uniqueProposals;
    run.simulated = simulated;

    const reply: AssistantMessage = {
      id: newId("msg"),
      role: "assistant",
      content: replyText,
      at: new Date().toISOString(),
      proposalIds: uniqueProposals,
      citations: toolResults.flatMap((t) => t.citations ?? []).slice(0, 12),
      simulated,
    };
    liveThread.messages.push(reply);
    liveThread.updatedAt = new Date().toISOString();
    await writeOwnerStore(store);
    return { thread: liveThread, reply, toolResults, simulated };
  } catch (err) {
    const store = await readOwnerStore();
    const run = store.agentRuns.find((r) => r.id === runId);
    if (run) {
      run.state = "failed";
      run.finishedAt = new Date().toISOString();
      run.error = err instanceof Error ? err.message : "Assistant failed";
      await writeOwnerStore(store);
    }
    throw err;
  }
}

export async function listThreadsForOwner(owner: OwnerId): Promise<AssistantThread[]> {
  const store = await readOwnerStore();
  return store.threads.filter((t) => t.ownerId === owner && !(t.cesarPrivate && owner !== "cesar"));
}
