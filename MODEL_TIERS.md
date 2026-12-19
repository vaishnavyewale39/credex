# Model Quality Tiers

Tiers are defined per task type in `src/lib/data/tiers.ts`:
- **Tier 1 (Frontier):** highest reliability for demanding reasoning, coding, and multi-step agentic workflows.
- **Tier 2 (Strong):** production workhorse balancing intelligence and cost.
- **Tier 3 (Capable-small):** high-volume, low-latency tier suited to extraction, simple classification, routine summaries, and easy chat turns.

Primary reference leaderboards and official provider documentation:
- Chatbot Arena (LMSYS): https://chat.lmsys.org / https://huggingface.co/spaces/lmarena-ai/chatbot-arena
- Artificial Analysis Leaderboards: https://artificialanalysis.ai/leaderboards
- SWE-bench Leaderboards: https://www.swebench.com/#leaderboards
- OpenAI Pricing & Models Docs: https://developers.openai.com/api/docs/pricing
- Anthropic Claude Docs: https://platform.claude.com/docs/en/about-claude/pricing
- Google Gemini API Docs: https://ai.google.dev/gemini-api/docs/pricing
- Mistral Docs: https://docs.mistral.ai
- DeepSeek API Docs: https://api-docs.deepseek.com/quick_start/pricing
- Groq Models Docs: https://console.groq.com/docs/models

## Placements by Model

> **Honesty note:** Individual task-level benchmark scores for late-2026 model releases (`gpt-6.x`, `claude-5.x`, `gemini-4`, `mistral-5`, `deepseek-v4`, `gpt-oss`, `qwen3.8-27b`) should be cross-checked directly against live leaderboard tabs before making production migration decisions. Placements marked `TODO` indicate where no single public task-specific benchmark link was verified in this session and engineering judgment was applied based on the provider's official positioning.

| Model | Chat | Classification / Extraction | Summarisation | Code Gen | RAG Q&A | Agentic | Reference | Judgment note |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| `gpt-6.3-astra` | 1 | 1 | 1 | 1 | 1 | 1 | https://developers.openai.com/api/docs/pricing | OpenAI flagship positioning; cross-check task-specific scores: TODO (`swebench.com` / `artificialanalysis.ai`). |
| `gpt-6.2-sol` | 1 | 1 | 1 | 2 | 2 | 2 | https://developers.openai.com/api/docs/pricing | Placed Tier 1 for lower-variance language tasks, Tier 2 for code/RAG/agentic where Astra leads. TODO: attach public per-task benchmark link. |
| `gpt-6-luna` | 3 | 3 | 3 | 3 | 3 | 3 | https://developers.openai.com/api/docs/pricing | OpenAI high-volume small tier. TODO: attach public per-task benchmark link. |
| `claude-fable-5-2` | 1 | 1 | 1 | 1 | 1 | 1 | https://platform.claude.com/docs/en/about-claude/pricing | Positioned by Anthropic for demanding reasoning & long-horizon agents. TODO: attach public per-task benchmark link. |
| `claude-opus-5-5` | 1 | 1 | 1 | 1 | 1 | 1 | https://platform.claude.com/docs/en/about-claude/pricing | Positioned by Anthropic for long-running agentic coding & knowledge work. TODO: attach public per-task benchmark link. |
| `claude-sonnet-5-5` | 2 | 2 | 2 | 2 | 2 | 2 | https://platform.claude.com/docs/en/about-claude/pricing | Positioned as speed/intelligence balance. TODO: verify whether Sonnet 5.5 reaches Tier 1 on classification/summarisation via public evals. |
| `claude-haiku-5-5` | 3 | 3 | 3 | 3 | 3 | 3 | https://platform.claude.com/docs/en/about-claude/pricing | High-volume, latency-sensitive tier. TODO: attach public per-task benchmark link. |
| `gemini-4-carbon` | 1 | 1 | 1 | 1 | 1 | 1 | https://ai.google.dev/gemini-api/docs/pricing | Google's frontier reasoning model for engineering & multi-step agents. TODO: attach public per-task benchmark link. |
| `gemini-4-hydrogen` | 2 | 2 | 2 | 2 | 2 | 2 | https://ai.google.dev/gemini-api/docs/pricing | High-efficiency workhorse model. TODO: attach public per-task benchmark link. |
| `gemini-3.5-flash-lite` | 3 | 3 | 3 | 3 | 3 | 3 | https://ai.google.dev/gemini-api/docs/pricing | High-volume multimodal extraction tier. TODO: attach public per-task benchmark link. |
| `mistral-large-4` | 2 | 2 | 2 | 2 | 2 | 2 | https://docs.mistral.ai | Flagship Mistral model; placed conservatively at Tier 2 pending verified parity with Tier 1 frontier models on LMSYS/SWE-bench. TODO: verify live leaderboard rank. |
| `mistral-5-flash` | 2 | 2 | 2 | 3 | 2 | 3 | https://docs.mistral.ai | MoE workhorse (422B/24B active); conservatively Tier 3 for complex code & agentic chains. TODO: attach public per-task benchmark link. |
| `mistral-5-nano` | 3 | 3 | 3 | 3 | 3 | 3 | https://docs.mistral.ai | Compact MoE (95B/6.7B active) for high-volume workloads. TODO: attach public per-task benchmark link. |
| `deepseek-v4-pro` | 2 | 2 | 2 | 1 | 2 | 2 | https://api-docs.deepseek.com/quick_start/pricing | Placed Tier 1 for code generation based on DeepSeek Pro line positioning; Tier 2 elsewhere conservatively. TODO: attach public per-task benchmark link. |
| `deepseek-flash` | 3 | 2 | 2 | 3 | 3 | 3 | https://api-docs.deepseek.com/quick_start/pricing | Placed Tier 2 for classification/summarisation given V4.1-Flash capability, Tier 3 elsewhere. TODO: attach public per-task benchmark link. |
| `qwen/qwen3.8-27b` | 2 | 2 | 2 | 2 | 2 | 3 | https://console.groq.com/docs/models | 27B multimodal reasoning model; conservatively Tier 3 on multi-step agentic workflows. TODO: attach public per-task benchmark link. |
| `openai/gpt-oss-120b` | 2 | 2 | 2 | 2 | 2 | 3 | https://console.groq.com/docs/models | Strong open-weight MoE hosted on Groq; conservatively Tier 3 for agentic loops. TODO: attach public per-task benchmark link. |
| `openai/gpt-oss-20b` | 3 | 3 | 3 | 3 | 3 | 3 | https://console.groq.com/docs/models | Small, ultra-fast open-weight model (~1,000 tok/s on Groq). TODO: attach public per-task benchmark link. |

## Judgment Summary

Where exact public per-task benchmark numbers were not independently fetched during this session, placements are **deliberately conservative**:
- Lower-cost / non-frontier families are capped at Tier 2 rather than assumed Tier 1 unless a flagship code/reasoning slot is explicitly positioned as frontier by the vendor.
- Because `must_stay_frontier` filters strictly to Tier 1, conservative placement reduces the risk of recommending an underpowered downgrade that breaks production quality.
- Every `TODO` entry above should be updated with concrete links to `artificialanalysis.ai/leaderboards`, `swebench.com/#leaderboards`, or `lmarena-ai/chatbot-arena` scores during final calibration.
