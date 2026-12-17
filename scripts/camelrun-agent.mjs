#!/usr/bin/env node
// Server-side camelRun integration using the Claude Managed Agents-compatible API.
// Requires CAMELRUN_API_KEY (a camelRun tenant key, cr_live_...). Never commit it.

import Anthropic from "@anthropic-ai/sdk";

// camelRun serves the Managed Agents API under /anthropic (the SDK adds /v1).
const CAMELRUN_BASE_URL = "https://run.camelai.com/anthropic";
// Claude by default; set CAMELRUN_AGENT_MODEL to another camelRun model id
// (for example azure/gpt-6-luna, which camelRun's starter credit covers).
const MODEL = process.env.CAMELRUN_AGENT_MODEL || "claude-sonnet-5-5";
const TURN_TIMEOUT_MS = 120_000;
const CODEWORD = "ORBIT-47";

function textOf(content) {
  return (content ?? [])
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("");
}

async function runTurn(client, sessionId, prompt) {
  const stream = await client.beta.sessions.events.stream(sessionId, {
    event_deltas: ["agent.message"],
  });

  const messages = [];
  let sessionError = null;
  let idle = null;
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    stream.controller.abort();
  }, TURN_TIMEOUT_MS);

  try {
    await client.beta.sessions.events.send(sessionId, {
      events: [
        {
          type: "user.message",
          content: [{ type: "text", text: prompt }],
        },
      ],
    });

    for await (const ev of stream) {
      if (ev.type === "agent.message") {
        const text = textOf(ev.content);
        messages.push(text);
        console.log(`agent: ${text}`);
      } else if (ev.type === "session.error") {
        sessionError = ev.error;
      } else if (ev.type === "session.status_idle") {
        idle = ev;
        break;
      }
    }
  } catch (err) {
    if (!timedOut) throw err;
  } finally {
    clearTimeout(timer);
    stream.controller.abort();
  }

  if (timedOut) {
    throw new Error(`Turn timed out after ${TURN_TIMEOUT_MS / 1000}s`);
  }
  if (sessionError) {
    const message = sessionError.message ?? JSON.stringify(sessionError);
    throw new Error(`Session error: ${sessionError.type}: ${message}`);
  }
  if (!idle) {
    throw new Error("Event stream ended before session.status_idle");
  }

  const stopReason = idle.stop_reason?.type ?? "unknown";
  console.log(`session idle: stop_reason=${stopReason}`);

  if (stopReason !== "end_turn") {
    throw new Error(`Terminal outcome was not end_turn: ${stopReason}`);
  }
  if (messages.length === 0) {
    throw new Error("No agent.message received in the turn");
  }

  return { messages, stopReason };
}

async function main() {
  const apiKey = process.env.CAMELRUN_API_KEY;
  if (!apiKey) {
    console.error("CAMELRUN_API_KEY is not set. Add a camelRun tenant key to your environment or .env.local.");
    process.exitCode = 1;
    return;
  }

  const client = new Anthropic({ baseURL: CAMELRUN_BASE_URL, apiKey });

  console.log("Creating camelRun cloud environment...");
  const env = await client.beta.environments.create({
    name: "vanguard-arena-agent",
    config: { type: "cloud" },
  });

  console.log("Creating agent...");
  const agent = await client.beta.agents.create({
    name: "Vanguard Arena Helper",
    model: MODEL,
    tools: [{ type: "agent_toolset_20260401" }],
  });

  console.log("Creating session...");
  const session = await client.beta.sessions.create({
    agent: agent.id,
    environment_id: env.id,
  });
  console.log(`session: ${session.id} (camelRun agent ${session.camelrun_agent_key ?? "unknown"})`);

  console.log("Turn 1: send message...");
  await runTurn(
    client,
    session.id,
    `Remember the codeword ${CODEWORD}. Reply with only the word READY.`
  );

  console.log("Turn 2: follow-up in the same session...");
  const followUp = await runTurn(
    client,
    session.id,
    "What codeword did I ask you to remember? Reply with only the codeword."
  );

  const reply = followUp.messages.join("\n");
  if (!reply.includes(CODEWORD)) {
    throw new Error(`Follow-up did not recall the codeword ${CODEWORD} in the same session: ${reply}`);
  }

  console.log(`OK: camelRun replied on both turns and recalled ${CODEWORD} in session ${session.id}`);
}

main().catch((err) => {
  if (err?.requestID) {
    console.error(`Request failed (request_id ${err.requestID}): ${err.message}`);
  } else {
    console.error(`Failed: ${err?.message ?? err}`);
  }
  process.exitCode = 1;
});
