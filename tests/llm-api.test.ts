import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PROJECT_PROMPT } from "../src/lib/ai-defaults";
import { getLlmRequestPolicy } from "../src/lib/llm-api";
import { resolveProjectPrompt } from "../src/lib/project-ai-service";

test("LLM request policy gives long JSON generations one uninterrupted attempt", () => {
  assert.deepEqual(getLlmRequestPolicy(4096), { timeoutMs: 90_000, maxAttempts: 1 });
  assert.deepEqual(getLlmRequestPolicy(1800), { timeoutMs: 60_000, maxAttempts: 1 });
});

test("LLM request policy only retries short connection checks", () => {
  assert.deepEqual(getLlmRequestPolicy(120), { timeoutMs: 30_000, maxAttempts: 2 });
});

test("project generation uses one saved prompt instead of appending the default twice", () => {
  assert.equal(resolveProjectPrompt(DEFAULT_PROJECT_PROMPT), DEFAULT_PROJECT_PROMPT);
  assert.equal(resolveProjectPrompt("  custom project prompt  "), "custom project prompt");
  assert.equal(resolveProjectPrompt(""), DEFAULT_PROJECT_PROMPT);
});
