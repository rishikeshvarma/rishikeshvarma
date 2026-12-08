/* =====================================================================
   Portfolio content. Edit here: the page renders the projects and
   skills from these lists.
   ===================================================================== */
window.SITE = {
  rotator: [
    "agents that remember.",
    "LLMs that run locally.",
    "evals that catch the bugs.",
    "firewalls for AI agents.",
    "voices that speak Telugu.",
  ],

  projects: [
    {
      id: "mcp-shield",
      title: "MCP-Shield",
      kicker: "Final-year project · DUM-E Labs · 4-member team · Stage 1 pre-release",
      tagline:
        "A semantic firewall for AI agents. It runs on your machine between an MCP host (Claude Desktop, Cursor, a custom agent) and its tool servers, inspects every message both ways, and blocks prompt-injected traffic before it reaches the agent.",
      metrics: [
        { v: "0.01 ms", l: "Tier 1 policy check (measured)" },
        { v: "17 ms", l: "classifier p50 on a short segment, CPU" },
        { v: "3 OS", l: "Windows, macOS, Linux in CI" },
        { v: "25", l: "host prompt rules (H-1 … H-25)" },
      ],
      note: "Measured 26 Nov on CPU with an interim classifier; the fine-tuned mcp-shield-clf and the attack benchmarks come next.",
      tech: ["Python", "MCP", "JSON-RPC 2.0", "ONNX Runtime", "DeBERTa-v3", "SQLite", "GitHub Actions", "PyPI"],
      bullets: [
        "Working Stage 1 core: a per-user engine and thin stdio / Streamable HTTP front-ends that fail closed, so if the engine is unreachable no traffic passes in either direction.",
        "Three tiers on every message: JSON-RPC shape, header ↔ body and per-OS argument policy (0.01 ms); a cache, attack signatures and a Context-DoS guard; then an ONNX classifier over every untrusted text segment with an abstain band.",
        "Session taint with winnowed fingerprints blocks write, execute or egress calls that carry content from an untrusted result; SHA-256 capability pinning quarantines every new server until you accept its tools.",
        "Opaque blocks (the host only sees a reference) and a local dashboard with a traffic log, a flagged-request inspector with one-click Allow once / Allow this flow, pins and sessions.",
        "A CLI (doctor, install / uninstall for Claude Desktop and Cursor, pin, events, benchmark) and a full training pipeline: held-out guard, dedup, grouped split, ONNX int8 export behind a recall gate, temperature calibration.",
        "Next: fine-tune mDeBERTa-v3 on the team's 20,000-segment dataset, then measure attack success on held-out AgentDojo and MCPSecBench against Prompt Guard 2, and publish mcp-shield-llm on PyPI.",
      ],
      links: [{ label: "Code on GitHub", url: "https://github.com/DUME-Labs/MCP-Shield" }],
    },
    {
      id: "appcompiler",
      title: "AppCompiler",
      kicker: "Self-healing LLM compiler + eval harness",
      tagline:
        "Compiles a plain-English request into a UI layout, REST endpoints and a PostgreSQL schema, then proves the three agree with an eval harness and a CI regression gate.",
      metrics: [
        { v: "4-stage", l: "intent → design → schema → repair" },
        { v: "52", l: "regression tests in CI" },
        { v: "4", l: "bugs its own harness caught" },
        { v: "Audit", l: "immutable logs per run" },
      ],
      tech: ["Python", "Gemini API", "FastAPI", "Pydantic", "Pytest", "GitHub Actions"],
      bullets: [
        "A 4-stage LLM pipeline (Intent, Design, Schema, Validate/Repair) that turns a plain-English request into UI layout JSON, REST endpoint specs and a PostgreSQL schema with immutable audit logs.",
        "An eval harness with deterministic UI–API–DB consistency checks, an LLM-as-judge limited to what code cannot decide, step-level traces (latency, tokens, error class) and a schema-versioned dataset.",
        "A baseline regression gate in GitHub Actions (52 tests). The harness exposed 4 bugs in the compiler, including a validator that silently skipped its main check by reading the wrong JSON path; each one is now locked in with a regression test.",
      ],
      links: [
        { label: "Code on GitHub", url: "https://github.com/rishikeshvarma/APP_Compiler" },
        { label: "Live demo", url: "https://app-compiler-six.vercel.app" },
      ],
    },
    {
      id: "dume",
      title: "DUM-E",
      kicker: "Local AI companion + coding agent · DUM-E Labs · v3 in progress",
      tagline:
        "My own AI companion and agent, running entirely on my PC's 16 GB GPU: it chats, remembers, searches, browses, and works on code in a Docker sandbox or on the PC itself with my approval. No cloud calls.",
      metrics: [
        { v: "1M", l: "token context on a 16 GB GPU" },
        { v: "35B", l: "Qwen4 MoE (A3B), IQ4_XS" },
        { v: "~32 tok/s", l: "measured, RTX 5060 Ti" },
        { v: "267", l: "offline tests" },
      ],
      tech: ["Python", "llama.cpp", "Qwen4-35B-A3B", "Docker", "MCP", "SQLite", "PyInstaller", "Tailscale"],
      bullets: [
        "Runs Qwen4-35B-A3B (IQ4_XS, with vision) on llama.cpp with a 1M-token context: the MoE experts stay in system RAM and the 1M KV cache (q4_0) fits on the GPU, measured at 13.6 GB VRAM and ~32 tok/s. One command splits the pool into 2 × 512K or 4 × 256K chats.",
        "A Claude Code-style agent loop: Plan / Ask / Auto modes, a Docker sandbox with an egress policy, and PowerShell on the PC behind an approval card. Risky commands always ask; long tasks compact into a summary and a task file instead of stopping.",
        "A desktop app (tray + Alt+Space overlay) with its own browser, Terminal and Diff panels, and attachments for pictures, videos, files and folders; an Ubuntu .deb client reaches the PC over Tailscale with per-user API keys.",
        "A JSON-schema-constrained router (Personal / Search / Mixed / Meta / Chat / Agent, 49/49 on its labelled set) decides between memory, live web search and the agent, so public web data never gets stored as personal facts.",
        "Agent Skills and MCP tools, including reverse engineering with REA and Ghidra in the sandbox; commits DUM-E makes carry its own GitHub co-author, DUME-AI.",
      ],
      links: [{ label: "DUM-E Labs", url: "https://dume-labs.github.io/.github/" }],
    },
    {
      id: "phishninja",
      title: "PhishNinja",
      kicker: "Agentic AI security · patent application published",
      tagline:
        "A multi-agent phishing defence that inspects individual chat messages in real time and explains every verdict it makes.",
      metrics: [
        { v: "99.7%", l: "precision over 1,500 trials" },
        { v: "640 ms", l: "explanation budget" },
        { v: "384-d", l: "embeddings in pgvector" },
        { v: "Patent", l: "application published" },
      ],
      tech: ["Python", "Supabase", "pgvector", "Groq", "Llama 3.1 8B", "n8n", "Raspberry Pi"],
      bullets: [
        "A custom multi-agent system with an intent-classifier routing core that isolates live DOM mutations, so each message is analysed on its own instead of being diluted in a whole page.",
        "384-dimensional all-MiniLM-L6-v2 embeddings in Supabase pgvector (PostgreSQL) for semantic threat matching.",
        "Groq LPU inference (Llama 3.1 8B Instant) for real-time explainable-AI justifications within a 640 ms budget, keeping edge queues under 1% of cloud API rate limits.",
        "An out-of-band alerting ring that fires webhooks to a Raspberry Pi cluster running n8n for mobile alerts; 99.7% precision across 1,500 validation trials.",
      ],
      links: [
        { label: "Code on GitHub", url: "https://github.com/rishikeshvarma/PhishNinja-V2" },
        { label: "Live demo", url: "https://phishninja-v2.vercel.app" },
      ],
    },
    {
      id: "fastspeech",
      title: "FastSpeech 2 · English + Telugu",
      kicker: "Speech · text-to-speech",
      tagline:
        "Two FastSpeech 2 text-to-speech models, one for Indian-accented English and one for Telugu, with a technical report on data selection, loss curves and the variance adaptor.",
      metrics: [
        { v: "2", l: "TTS models trained" },
        { v: "Svarah", l: "Indian-accented English data" },
        { v: "IndicTTS", l: "Telugu data" },
        { v: "Report", l: "technical write-up included" },
      ],
      tech: ["Python", "PyTorch", "FastSpeech 2", "Hugging Face Datasets"],
      bullets: [
        "Adapted the ming024/FastSpeech2 PyTorch implementation of FastSpeech 2 (Ren et al., 2021) and trained two separate models.",
        "English: Indian-accented speech from the Svarah dataset. Telugu: the IndicTTS Telugu dataset.",
        "The technical report covers data selection, loss-curve analysis, per-sentence observations and a variance-adaptor analysis.",
      ],
      links: [{ label: "Code on GitHub", url: "https://github.com/rishikeshvarma/fastspeech-2-TTS-Eng-Tel" }],
    },
  ],

  // Repository cards are not listed here: they come from GitHub itself
  // (tools/github_data.py -> assets/js/github-data.js, refreshed every 6 hours).
  // Card text for a repo lives in BLURBS in that script.

  skills: {
    "Languages": ["Python", "Java", "SQL", "JavaScript", "TypeScript"],
    "Agents & LLMs": ["Tool calling", "MCP", "A2A", "Intent routing", "Agent memory", "RAG", "Prompt engineering", "Context management", "Claude API", "Gemini API", "Groq"],
    "ML & serving": ["PyTorch", "Transformers", "llama.cpp", "vLLM", "Ollama", "ONNX Runtime", "Quantization", "Embeddings", "FastSpeech 2"],
    "Evals & testing": ["Eval harnesses", "LLM-as-judge", "Tracing", "Regression tests", "Pytest", "Pydantic"],
    "Backend & DevOps": ["FastAPI", "PostgreSQL", "pgvector", "SQLite", "Supabase", "Docker", "Kubernetes", "GitHub Actions"],
    "Tools": ["Git", "Linux", "Claude Code", "Antigravity", "n8n"],
  },
};
