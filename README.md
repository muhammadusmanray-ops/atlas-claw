# 🤖 AutoDS-MCP: Robotic Enterprise Data Science Agent

### 🚀 Mission: Win the SURGE × OpenClaw Hackathon (lablab.ai)

AutoDS-MCP is an autonomous, enterprise-grade AI agent designed to automate the entire Data Science lifecycle—from raw CSV ingestion to PDF reports—without human intervention. Powered by **OpenClaw** for execution and **AutoGluon** for state-of-the-art model ensembling.

---

## 🏗️ Robotic Architecture (MCP Style)
The system is built using a modular **Model Context Protocol (MCP)** architecture:
- **`cleaner.py`**: Automated outlier detection and null handling.
- **`features.py`**: Intelligent encoding and scaling.
- **`trainer.py`**: **AutoGluon Engine** (AutoML) that trains ensemble models for maximum accuracy.
- **`evaluator.py`**: Comprehensive performance auditing and leaderboard generation.
- **`reporter.py`**: Robotic generation of visual PDF reports.
- **`main_agent.py`**: The Enterprise Orchestrator.

---

## 🛠️ OpenClaw Integration (How it works)
This agent is designed to run within the **OpenClaw** runtime. 

### 1. Configure OpenClaw
1. Copy the `skills/autods.json` to your OpenClaw skills directory.
2. In your OpenClaw dashboard, enable the **Terminal Execution** permission.
3. Connect your **Gemini API Key** in OpenClaw settings to give the agent "brain" power.

### 2. Autonomous Trigger
Send a message to your OpenClaw bot (via WhatsApp/Telegram/Discord):
> *"Jarvis, run the data science pipeline for the hospital dataset."*

The bot will:
1. Parse the command via Gemini.
2. Trigger the `main_agent.py` in the terminal.
3. Execute all 5 modules autonomously.
4. **Post an update to Moltbook** automatically.
5. Send you the final PDF report.

---

## 📈 Ultra-Pro Dashboard
The frontend (built with React + Tailwind) provides a "Robotic Core" view:
- **Leaderboard**: Real-time ranking of models discovered by AutoGluon.
- **Agent Terminal**: Live logs of the autonomous reasoning process.
- **KPI Metrics**: Enterprise-ready data insights.

---

## 📅 7-Day Execution Plan to Win:
- **Day 1-2**: Finalize Python Modules (Done).
- **Day 3**: OpenClaw Local Setup & Testing (In Progress).
- **Day 4**: **Twitter Build Update #1** (Script provided below).
- **Day 5**: Automated Video Demo Recording.
- **Day 6**: Moltbook Activity Verification.
- **Day 7**: Final Submission on lablab.ai.

---

## 🐦 Twitter Build Updates (Scripts)
**Update #1:**
*"Just integrated AutoGluon into our OpenClaw agent! 🚀 AutoDS-MCP is now training ensemble models autonomously. The leaderboard is looking 🔥. #OpenClaw #lablabai #SURGEhackathon"*

---

## 💰 Zero Cost Setup
This entire stack runs on:
- Python (Free)
- OpenClaw Local (Free)
- Gemini / AI Studio (Free Tier)
- GitHub (Free)
- **$0 Total Cost to Build.**

---
**Build with ❤️ for the Future of Autonomous Intelligence.**
