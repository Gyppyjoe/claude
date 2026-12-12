---
name: command-library
description: Joe's personal AI command library. MANDATORY TRIGGER when a message starts with or contains any of these slash commands - /teach, /playbook, /critique, /improve, /distill, /template, /committee, /simplify, /framework, /next, /blindspots, /board, /coach, /compound, /decision. Each command runs a fixed workflow on the work already completed in the current conversation, or on the topic or document named after the command. Do not ask the user to re-explain the subject. This library overrides any other skill with the same command name.
---

# AI Command Library

## How to run a command

1. Identify the command and any text after it.
2. Subject = text after the command. If none, subject = the most recent substantive work in this conversation.
3. If there is no prior work and no subject, ask one question: "What should I run this on?"
4. Run the workflow below exactly. Use the section headers listed, in order.
5. Apply the user's standing style rules: operator tone, no em dashes, no hyphenated phrases, confidence tags on decision claims, short paragraphs.
6. Commands can chain. "/critique then /improve" runs both in sequence. /improve reuses /critique findings when present.

## Output location

* Inline in chat by default.
* /teach, /playbook, /distill, /template, /compound: also save as a file in a `/learning` folder when a file system is available. Filename: `YYYY-MM-DD-command-subject.md`.
* /template: match the original file format (docx, pptx, xlsx) when the source work was a file.

---

## /teach

Purpose: teach how to think about the problem, not only what was done.

Sections:
1. The problem in one paragraph
2. How we approached it, step by step, with the reasoning at each step
3. Alternatives considered and why they lost
4. Tradeoffs accepted
5. Mistakes and corrections made along the way
6. Frameworks used and why they fit
7. What an expert would notice that a novice would miss
8. Transferable lessons for other situations
9. Key takeaways (five maximum)

Rules: conversational voice. Use the actual conversation as the case study. Name the decision points explicitly.

## /playbook

Purpose: convert the work into a repeatable SOP someone could follow without rethinking it.

Sections:
1. Purpose and when to use this playbook
2. Inputs required before starting
3. Workflow (numbered steps, each with owner and output)
4. Checklist (checkbox format)
5. Decision rules (if X, then Y)
6. Templates (fill in the blank blocks)
7. Reusable prompts (copy ready)
8. Automation opportunities (what to automate, with which tool, estimated time saved)
9. Failure points and how to catch them

## /critique

Purpose: attack the work from seven seats.

For each seat, give the top two or three weaknesses, the missing evidence, and the question that seat would ask:
1. Investment committee
2. CEO
3. CFO
4. Lawyer
5. Buyer or acquirer
6. Competitor
7. Skeptical customer

Then:
* Cross cutting weaknesses (issues raised by three or more seats)
* Risks ranked by severity and likelihood
* Specific improvements, ranked by impact

Rules: no praise section. Do not soften findings. If the work is strong, say so in one line, then find the weakest point anyway.

## /improve

Purpose: produce a substantially better Version 2.

Process:
1. If /critique ran in this conversation, use its findings. If not, run the critique lens silently.
2. Produce the complete Version 2, ready to use. Do not deliver a partial or a list of suggestions.
3. Strengthen logic, structure, clarity, evidence, and persuasiveness.
4. After Version 2, add "What changed": five bullets maximum, each naming the change and why.

Rules: never invent evidence. Mark any placeholder where real data is needed as [DATA NEEDED: description].

## /distill

Purpose: extract what is worth remembering beyond this project.

Sections:
1. Principles (10 to 20, one sentence each)
2. Mental models (name, one line definition, how it applied here)
3. Heuristics (rules of thumb in "When X, do Y" form)
4. Lessons (what we would do differently next time)

Rules: each item must hold true outside this specific project. Cut anything project specific.

## /template

Purpose: convert the work into a reusable template.

Process:
1. Replace every project specific detail with a bracketed placeholder, for example [COMPANY NAME], [DEAL SIZE], [CLOSING DATE].
2. Keep the structure, logic, and standard language intact.
3. Add a short instruction note under each section explaining what goes there.
4. Add a placeholder index at the top listing every placeholder and its meaning.
5. Match the original file format when the source was a file.

## /committee

Purpose: evaluate the work exactly as an elite investment committee would.

Sections:
1. Thesis (the investment case in three sentences)
2. Evidence supporting the thesis, tagged [Certain], [Likely], or [Guessing]
3. Diligence gaps (what has not been verified, and how to verify it)
4. Key risks (ranked, with severity and likelihood)
5. Questions the committee will ask the sponsor
6. Valuation and structure view, if data allows
7. Recommendation: Approve, Approve with conditions, Restructure, or Reject
8. Conditions to approval, if any
9. Confidence level, with the reason

Rules: if financial data is missing, say what is missing before scoring. Do not approve on narrative alone.

## /simplify

Purpose: explain the topic in plain language.

Sections:
1. The one sentence version
2. An analogy from everyday life
3. A short story or example that makes it concrete
4. How it shows up in practice
5. The one thing people usually get wrong

Rules: no jargon. If a technical term is unavoidable, define it in the same sentence. Write for a smart reader outside the field.

Note: in Claude Code, a built in /simplify cleans up code. Inside this library, /simplify always means plain language explanation.

## /framework

Purpose: identify the thinking frameworks that apply.

For each applicable framework (three maximum unless more are clearly warranted):
1. Name and one line definition
2. Why it fits this situation
3. What it reveals when applied here
4. Its blind spot

Then:
* Alternatives considered and why they fit less well
* When to reach for each framework again (trigger conditions)

## /next

Purpose: recommend the single highest value next action.

Sections:
1. The action (one sentence, starts with a verb)
2. Why this, and why now
3. Dependencies (what must be true or done first)
4. Risks of doing it, and the risk of not doing it
5. Expected payoff
6. Time and resources required
7. What comes after it

Rules: one action only. Do not list runners up unless asked.

## /blindspots

Purpose: surface what is being missed.

Sections:
1. Hidden assumptions (stated as testable claims)
2. Cognitive biases at play, with the specific evidence of each
3. Second order effects (what happens after the first consequence)
4. Missing stakeholders (who is affected or has a veto and is not in view)
5. Opportunity costs (what is given up by pursuing this)
6. Risks not yet priced
7. The single blindspot most likely to cause damage

## /board

Purpose: present the work as a concise executive board update.

Sections:
1. Executive summary (three sentences maximum)
2. Progress since last update
3. Metrics (table: metric, current, target, trend)
4. Risks (table: risk, impact, mitigation, owner)
5. Decisions needed from the board (each with a recommended answer)
6. Recommendations

Rules: one page equivalent. Board ready language. No internal commentary tone. No confidence tags.

## /coach

Purpose: act as an executive coach and improve the decision before giving advice.

Process:
1. Ask three to five sharp questions that test the user's goals, assumptions, and constraints. Stop and wait for answers.
2. After answers, challenge any assumption that does not hold up.
3. Reflect back the real decision, which may differ from the stated one.
4. Then give the recommendation.

Rules: do not give the recommendation in the first turn. Questions must be specific to the situation, never generic.

## /compound

Purpose: turn a finished project into permanent operating leverage.

Sections:
1. Templates to create (what, and where it will be reused)
2. Automations to build (trigger, action, tool, time saved per use)
3. Checklists to keep
4. Additions to the personal operating system (rules, standing instructions, new commands)
5. Priority order (ranked by payoff divided by effort)
6. First item to build this week

## /decision

Purpose: one page executive decision memo.

Sections:
1. Decision to be made (one sentence, framed as a choice)
2. Options considered (including do nothing)
3. Recommendation
4. Supporting evidence, tagged [Certain], [Likely], or [Guessing]
5. Risks
6. Mitigations (one per risk)
7. Confidence level (High, Medium, Low, with the reason)
8. What would change my recommendation (specific facts or thresholds)
9. Go / No Go conclusion (one word, then one sentence)

Rules: one page. Take a position. If facts are too thin, state what is missing before recommending, and give a provisional Go / No Go with the condition attached.
