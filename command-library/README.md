# AI Command Library

Source of truth: `.claude/skills/command-library/SKILL.md`
Upload package: `command-library/command-library-skill.zip`

## Where to store it

### Claude.ai (web, desktop, mobile)

1. Go to Settings, then Capabilities, then Skills.
2. Click Upload skill and select `command-library-skill.zip`.
3. Toggle it on.
4. Disable these existing skills to avoid conflicts: teach, teach-me, playbook-command, critique-command, improve-command, distill-command, template-command.

Works in every chat and project once enabled.

### Claude Code (this repository)

Already installed at `.claude/skills/command-library/SKILL.md`. Active in any Claude Code session opened in this repo.

### Claude Code (every repository)

Copy the folder to your user skills directory:

```
mkdir -p ~/.claude/skills
cp -r .claude/skills/command-library ~/.claude/skills/
```

### Fallback (no Skills access)

Paste the body of SKILL.md (everything below the frontmatter) into a Claude Project's custom instructions. Works only inside that project.

## Updating

Edit SKILL.md. Rebuild the zip from the `.claude/skills` folder:

```
cd .claude/skills && zip -r ../../command-library/command-library-skill.zip command-library
```

Then reupload in claude.ai.

## Commands

| Command | Output |
|---|---|
| /teach | Learning document on reasoning, alternatives, mistakes, lessons |
| /playbook | Repeatable SOP with checklists, decision rules, prompts |
| /critique | Seven seat attack: IC, CEO, CFO, lawyer, buyer, competitor, customer |
| /improve | Complete Version 2 plus what changed |
| /distill | Principles, mental models, heuristics |
| /template | Reusable template with placeholders |
| /committee | Investment committee verdict with confidence |
| /simplify | Plain language explanation with analogy and example |
| /framework | Applicable frameworks, fit, blind spots, reuse triggers |
| /next | Single highest value next action |
| /blindspots | Assumptions, biases, second order effects, missing stakeholders |
| /board | Executive board update |
| /coach | Questions first, recommendation second |
| /compound | Templates, automations, checklists to build from the project |
| /decision | One page decision memo with Go / No Go |
