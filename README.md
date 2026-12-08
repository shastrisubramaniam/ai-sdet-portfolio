# AI Quality Engineering & LLM Evaluation Suite (TypeScript)

An automated end-to-end testing and evaluation framework built in **TypeScript** for validating non-deterministic AI/LLM applications. This repository demonstrates how to combine **Promptfoo** (automated LLM evals, RAG accuracy, and red-teaming), **Playwright** (deterministic UI/streaming validation and API mocking), and **GitHub Actions** (CI/CD quality gates).

---

## 🎯 Why This Architecture Matters
Testing generative AI applications requires moving beyond traditional exact-match assertions (`assert response === "expected"`). This framework solves four core SDET challenges in AI engineering:

1. **Non-Deterministic Grading (LLM-as-a-Judge):** Uses semantic rubrics powered by local LLMs (**Ollama / Llama 3.2**) to evaluate factual accuracy and hallucination resistance without incurring third-party API costs during development.
2. **Adversarial Security & Judge Isolation:** Combines automated red-teaming with deterministic TypeScript assertions to test prompt-injection resistance—preventing adversarial inputs from hijacking smaller LLM judge models.
3. **Structured Output Validation:** Enforces strict JSON schema compliance for downstream agent tool-calling and ticket generation.
4. **Fast, Deterministic UI Testing:** Uses **Playwright** network interception (`page.route`) to mock LLM streaming responses and simulate `429 Rate Limit` failures without burning tokens on every E2E run.
5. **Stateful Multi-Turn Memory & Session Isolation:** Tracks conversation history across turns (`sessionId`) to validate context recall on follow-up queries while asserting strict isolation between separate user sessions to prevent cross-tenant memory leaks.
6. **Agentic Tool-Call & PII Guardrails:** Validates structured LLM function calls (`issueRefund`) against business policy thresholds (`<= $500`), order ID regex patterns, and PII leakage rules before execution.

---


## 📈 Roadmap / Future Enhancements
* [x] **Multi-Turn Conversation Memory & Context Isolation:** Added stateful session tracking (`sessionId`) to verify cross-turn context recall and prevent memory leaks across isolated user sessions in both Promptfoo (`-j 1` sequential execution) and Playwright E2E tests.
* [X] **Latency & Token-Budget Thresholds:** Add performance assertions (`assert latency < 2500ms` and token-usage ceilings) in `promptfooconfig.ts` to catch model regressions and cost spikes in CI/CD.
* [x] **RAG Faithfulness Scoring:** Added `context-faithfulness` assertions (`threshold: 0.9`) verifying that generated answers stay strictly grounded in retrieved policy snippets without hallucinating unsupported claims.
* [ ] **Automated Adversarial Dataset Expansion:** Integrate Promptfoo's automated red-team plugin generator to test multi-turn jailbreaks and PII extraction attempts.
* [ ] **Semantic Retrieval Metrics:** Add **Ragas** / **DeepEval** context-precision and context-recall scoring for multi-document vector retrieval pipelines.

## 🏗️ Project Architecture

```text
ai-sdet-portfolio/
├── src/
│   ├── server.ts                # Express + TypeScript stateful RAG/AI service & chat UI
│   └── validateAgentToolCall.ts # Deterministic schema, policy & PII guardrail validator
├── tests/
│   ├── chat-ui.spec.ts         # Playwright E2E tests (mocked responses & 429 error handling)
│   ├── tool-validator.spec.ts  # Unit tests for agentic tool-calling & PII leakage guardrails
    └── streaming-ui.spec.ts    # Playwright E2E tests(AI Streaming UI (SSE Token Handling))
├── evals/
│   ├── promptfooconfig.ts      # TypeScript evaluation suite (RAG, JSON schema, red-team)
│   └── custom-provider.ts      # Custom TypeScript API provider wrapper for internal endpoints
├── .github/
│   └── workflows/
│       └── ai-quality-gate.yml # CI/CD pipeline enforcing evaluation thresholds on PRs
└── package.json

![Promptfoo AI Evaluation Dashboard showing 100% pass rate across RAG accuracy, hallucination detection, JSON schema validation, and prompt injection tests](./docs/eval-dashboard.png)
