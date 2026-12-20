# Model Quality Tiers

Tiers are defined per task type in `src/lib/data/tiers.ts`:
- **Tier 1 (Frontier):** highest reliability for demanding reasoning, coding, and multi-step agentic workflows.
- **Tier 2 (Strong):** production workhorse balancing intelligence and cost.
- **Tier 3 (Capable-small):** high-volume, low-latency tier suited to extraction, simple classification, routine summaries, and easy chat turns.

Public benchmark & official documentation sources actually reviewed in this session (checked 2026-12-19):
- Artificial Analysis Leaderboards: https://artificialanalysis.ai/leaderboards (Intelligence Index composite across knowledge work, coding, science, and general knowledge; also cost/speed frontiers)
- Artificial Analysis Intelligence Index: https://artificialanalysis.ai
- SWE-bench / Vals agentic coding results: https://www.swebench.com/#leaderboards and https://www.vals.ai
- Arena (Chatbot / Coding leaderboards): https://arena.ai
- OpenAI Pricing & Models Docs: https://developers.openai.com/api/docs/pricing
- Anthropic Claude Docs: https://platform.claude.com/docs/en/about-claude/pricing
- Google Gemini API Docs: https://ai.google.dev/gemini-api/docs/pricing
- Mistral Docs: https://docs.mistral.ai
- DeepSeek API Docs: https://api-docs.deepseek.com/quick_start/pricing
- Groq Models Docs: https://console.groq.com/docs/models

## Placements by Model

> **Honesty rule:** We only cite URLs we actually queried. Where a public leaderboard gives a composite score (e.g., Intelligence Index) or coding-only score (e.g., SWE-bench) rather than separate numbers for all 6 task types, we state what the source supports and mark the remaining task-level placements as engineering judgment (`TODO` for task-specific evals).

| Model | Chat | Class./Extr. | Summ. | Code Gen | RAG Q&A | Agentic | Public source | What the source shows / where judgment was used |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| `gpt-6.3-astra` | 1 | 1 | 1 | 1 | 1 | 1 | https://artificialanalysis.ai/leaderboards · https://arena.ai | Top tier on Artificial Analysis Intelligence Index v5.1 (~61) and tightly contesting top coding/agentic scores on Arena. Per-task split (RAG/classification/summ.) inferred from composite — judgment. |
| `gpt-6.2-sol` | 1 | 1 | 1 | 2 | 2 | 2 | https://artificialanalysis.ai · https://developers.openai.com/api/docs/pricing | Artificial Analysis places Sol on the intelligence-to-cost Pareto frontier below flagship Astra; OpenAI docs slot it as balanced mid-tier. Tier 1 for lower-variance language tasks vs. Tier 2 for code/RAG/agentic is judgment (`TODO`: per-task evals). |
| `gpt-6-luna` | 3 | 3 | 3 | 3 | 3 | 3 | https://artificialanalysis.ai · https://developers.openai.com/api/docs/pricing | Tracked by Artificial Analysis and positioned by OpenAI as high-volume low-cost tier ($0.10/$0.50). Tier 3 across tasks is judgment (`TODO`: per-task evals). |
| `claude-fable-5-2` | 1 | 1 | 1 | 1 | 1 | 1 | https://artificialanalysis.ai/leaderboards · https://platform.claude.com/docs/en/about-claude/pricing | Anthropic's top reasoning/long-horizon agent tier alongside top Artificial Analysis / SWE-bench standings. Per-task breakdown beyond coding/agents is judgment. |
| `claude-opus-5-5` | 1 | 1 | 1 | 1 | 1 | 1 | https://artificialanalysis.ai/leaderboards · https://www.vals.ai | Scores ~55–58+ on Artificial Analysis Intelligence Index and near the top of SWE-bench Verified (~97% in agent harnesses). Non-coding tasks (RAG/summ./class.) extrapolated as Tier 1 — judgment. |
| `claude-sonnet-5-5` | 2 | 2 | 2 | 2 | 2 | 2 | https://platform.claude.com/docs/en/about-claude/pricing | Official Anthropic docs position Sonnet 5.5 as balanced speed/intelligence tier below Opus 5.5. No separate task-level leaderboard score checked in-session — Tier 2 across tasks is judgment (`TODO`: verify classification/summ. parity). |
| `claude-haiku-5-5` | 3 | 3 | 3 | 3 | 3 | 3 | https://artificialanalysis.ai · https://platform.claude.com/docs/en/about-claude/pricing | Tracked on Artificial Analysis and positioned by Anthropic as high-volume latency-sensitive tier ($0.10/$0.50 ≤100K). Tier 3 across tasks is judgment (`TODO`: per-task evals). |
| `gemini-4-carbon` | 1 | 1 | 1 | 1 | 1 | 1 | https://artificialanalysis.ai/leaderboards · https://ai.google.dev/gemini-api/docs/pricing | Scores tightly in the top ~55–59 range on Artificial Analysis Intelligence Index and positioned by Google for frontier reasoning & multi-step agents. Non-agentic task splits are judgment. |
| `gemini-4-hydrogen` | 2 | 2 | 2 | 2 | 2 | 2 | https://ai.google.dev/gemini-api/docs/pricing | Official Google docs position Hydrogen as high-efficiency coding/agentic workhorse below Carbon. Tier 2 across tasks is judgment (`TODO`: attach public Artificial Analysis score). |
| `gemini-3.5-flash-lite` | 3 | 3 | 3 | 3 | 3 | 3 | https://artificialanalysis.ai · https://ai.google.dev/gemini-api/docs/pricing | Official Google docs position Flash-Lite for high-volume, cost-efficient extraction and lightweight tasks; tracked on Artificial Analysis Flash-Lite lines. Tier 3 across tasks is judgment (`TODO`: per-task evals). |
| `mistral-large-4` | 2 | 2 | 2 | 2 | 2 | 2 | https://artificialanalysis.ai · https://docs.mistral.ai | Mistral's flagship commercial/open-weight line; efficient tier on Artificial Analysis scores in mid-to-high 30s vs. ~55–61 for top proprietary flagships. Conservatively Tier 2 (`TODO`: verify exact Large 4 vs. Flash/Nano delta). |
| `mistral-5-flash` | 2 | 2 | 2 | 3 | 2 | 3 | https://artificialanalysis.ai · https://docs.mistral.ai | Official Mistral docs describe a 422B/24B-active MoE workhorse; Artificial Analysis groups Mistral 5 efficient variants below frontier proprietary models. Tier 3 for complex code/agentic is conservative judgment (`TODO`: per-task evals). |
| `mistral-5-nano` | 3 | 3 | 3 | 3 | 3 | 3 | https://artificialanalysis.ai · https://docs.mistral.ai | Official Mistral docs describe a compact 95B/6.7B-active MoE for high-volume tasks; tracked among efficient variants on Artificial Analysis. Tier 3 across tasks is judgment (`TODO`: per-task evals). |
| `deepseek-v4-pro` | 2 | 2 | 2 | 1 | 2 | 2 | https://www.vals.ai · https://api-docs.deepseek.com/quick_start/pricing | Vals SWE-bench Verified reports DeepSeek V4 Pro near frontier coding resolution rates (~96% with efficient harnesses) at far lower token cost, supporting Tier 1 for `code_generation`. Other task types placed conservatively at Tier 2 — judgment (`TODO`: per-task evals). |
| `deepseek-flash` | 3 | 2 | 2 | 3 | 3 | 3 | https://artificialanalysis.ai · https://api-docs.deepseek.com/quick_start/pricing | Artificial Analysis scores V4.1-Flash in the efficient tier (mid-to-high 30s on composite index). Placing it Tier 2 for classification/summarisation and Tier 3 elsewhere is judgment (`TODO`: per-task evals). |
| `qwen/qwen3.8-27b` | 2 | 2 | 2 | 2 | 2 | 3 | https://artificialanalysis.ai · https://console.groq.com/docs/models | Groq docs describe a 27B dense multimodal reasoning model with configurable reasoning effort; Qwen models are tracked on Artificial Analysis. No verified agentic leaderboard score checked in-session — Tier 2 / Tier 3 split is judgment (`TODO`: per-task evals). |
| `openai/gpt-oss-120b` | 2 | 2 | 2 | 2 | 2 | 3 | https://console.groq.com/docs/models | Groq production open-weight tier (~500 tok/s, 131K context). Tier 2 for standard tasks and conservatively Tier 3 for agentic loops is judgment (`TODO`: verify public leaderboard score for `gpt-oss-120b`). |
| `openai/gpt-oss-20b` | 3 | 3 | 3 | 3 | 3 | 3 | https://console.groq.com/docs/models | Groq smallest production open-weight tier (~1,000 tok/s, 131K context). Tier 3 across tasks is judgment (`TODO`: verify public leaderboard score for `gpt-oss-20b`). |

## Where judgment was used

- **Composite vs. task-level scores:** Artificial Analysis Intelligence Index combines 4 pillars into a single score; SWE-bench / Vals cover software engineering specifically. Extrapolating those to `classification_extraction`, `summarisation`, `rag_qa`, and `chat` is documented as judgment.
- **Conservative capping:** Non-frontier or smaller models are kept at Tier 2 or Tier 3 unless an inspected public benchmark supports Tier 1 (currently only `gpt-6.3-astra`, `claude-fable-5-2`, `claude-opus-5-5`, `gemini-4-carbon`, and `deepseek-v4-pro` on `code_generation`, plus `gpt-6.2-sol` on lower-variance language tasks). Because `must_stay_frontier` filters strictly to Tier 1, conservative placement avoids recommending underpowered downgrades.
- **Exact URL discipline:** Only domains/URLs directly queried in this session are cited above; no unverified per-model slug URLs were invented.
