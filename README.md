# 100x Agent Toolkit

A production-grade engineering toolkit for AI-assisted software development. Contains **100 specialized skill workflows**, **142 expert agent personas**, **74 design system specifications**, and **9 MCP server integrations** — all designed to enforce professional engineering standards across the full development lifecycle: **Define → Plan → Build → Verify → Review → Ship → Scale**.

---

## Architecture

The system uses a **two-layer composition model**:

| Layer | What it is | Example | Role |
|-------|-----------|---------|------|
| **Skill** | A workflow with steps and exit criteria | `test-driven-development` | The *how* |
| **Persona** | A role with a perspective and output format | `code-reviewer` | The *who* |

Personas don't call other personas. The orchestrator skill handles composition.

> **Important:** Skills carry 99% of the system's value. The `agents/` directory (142 personas), `rules/` directory (104 language-specific rules across 18 languages), `references/` directory (5 domain checklists), `docs/` directory (3 guides), and `commands/` directory (86 slash commands) were all converted into two skills — `agent-personas` and `syntax-rules` — because skills provide auto-triggering, progressive loading, on-demand references, and universal compatibility across any AI tool. The rest was redundant with existing skills or no longer needed. If you're utilizing or maintaining this toolkit, prioritize skills first.
---

## Directory Structure

```
./
├── AGENTS.md              # System prompt — the master configuration
├── README.md              # This file
│
├── skills/                # 100 specialized skill workflows
│   └── <skill-name>/
│       ├── SKILL.md       # Skill definition (YAML frontmatter + instructions)
│       ├── references/    # Domain-specific documentation (includes 142 agent personas)
│       ├── scripts/       # Automation scripts (Python, JS, Shell)
│       ├── assets/        # Starter projects, templates, images
│       └── evals/         # Evaluation test cases
│   └── remotion-best-practices/  # Remotion router skill + 12 reference modules
│                                 #   (remotion-create, -captions, -docs, -interactivity,
│                                 #    -maps, -markup, -multimedia, -render, -saas,
│                                 #    -studio, -upgrade)
│
├── mcps/
│   └── mcp.json           # 9 MCP server configurations
│
└── design-md/
    ├── figma/
    │   ├── DESIGN.md      # Figma design system
    │   └── README.md      # Design overview
    ├── airbnb/
    │   ├── DESIGN.md      # Airbnb design system
    │   └── README.md      # Design overview
    └── ... (74 total: airbnb, airtable, apple, binance, bmw, bmw-m, bugatti, cal, claude, clay, clickhouse, cohere, coinbase, composio, cursor, dell-1996, elevenlabs, expo, ferrari, figma, framer, hashicorp, hp, ibm, intercom, kraken, lamborghini, linear.app, lovable, mastercard, meta, minimax, mintlify, miro, mistral.ai, mongodb, nike, nintendo-2001, notion, nvidia, ollama, opencode.ai, pinterest, playstation, posthog, raycast, renault, replicate, resend, revolut, runwayml, sanity, sentry, shopify, slack, spacex, spotify, starbucks, stripe, supabase, superhuman, tesla, theverge, together.ai, uber, vercel, vodafone, voltagent, warp, webflow, wired, wise, x.ai, zapier)
```

---

## Quick Start

This repository is a **skill bundle** — it configures your AI agent (Claude Code, Cursor, Copilot, etc.) with domain expertise, workflows, and quality gates.

1. Clone the repository and rename the folder to `.agents`, then place it in your home directory:
   - **Windows**: `C:\Users\<YourUsername>\.agents`
   - **macOS / Linux**: `~/.agents`
2. **Make skills available globally in Claude Code** — two options:

   **Option A: Symlink into `~/.claude/skills/`** (recommended — skills auto-load in every session):
   ```bash
   # Symlink a single skill
   ln -s ~/.agents/skills/<skill-name> ~/.claude/skills/<skill-name>

   # Or symlink all skills at once
   for skill in ~/.agents/skills/*/; do
     ln -s "$skill" ~/.claude/skills/"$(basename "$skill")"
   done
   ```
   On **Windows**, use directory junctions instead:
   ```cmd
   mklink /D "%USERPROFILE%\.claude\skills\<skill-name>" "%USERPROFILE%\.agents\skills\<skill-name>"
   ```

   **Option B: Use as `AGENTS.md`** — place the `.agents` folder in your home directory and point your AI agent to `AGENTS.md` as its system prompt. This works with Claude Code, Cursor, Copilot, and other AI tools that support custom instructions.

3. The `AGENTS.md` file is the entry point — your agent reads it on startup and gains access to all skills and personas.
4. Skills drive the lifecycle through auto-triggering:
   - `brainstorming` → define what to build
   - `planning-and-task-breakdown` → plan how to build it
   - `incremental-implementation` → implement incrementally
   - `test-driven-development` → verify it works
   - `requesting-code-review` → quality assurance
   - `finishing-a-development-branch` → deploy to production

---

## Skills Catalog

### Define & Plan
| Skill | Description |
|-------|-------------|
| `brainstorming` | Explore intent and requirements before implementation |
| `planning-and-task-breakdown` | Decompose specs into verifiable tasks |
| `pro-task-breakdown` | Generate structured task breakdown CSVs from features/epics |
| `writing-plans` | Create detailed implementation plans |
| `executing-plans` | Execute written plans with checkpoints |

### Build & Code
| Skill | Description |
|-------|-------------|
| `incremental-implementation` | Thin vertical slices with feature flags |
| `test-driven-development` | Red-Green-Refactor with test pyramid |
| `source-driven-development` | Ground decisions in official documentation |
| `subagent-driven-development` | Execute plans with independent sub-agents |
| `karpathy-guidelines` | Behavioral guidelines to reduce LLM coding mistakes |
| `ponytail` | Minimalistic coding approach - lazy senior dev philosophy |

### Web & Frontend
| Skill | Description |
|-------|-------------|
| `nextjs-developer` | Next.js 14+ App Router, RSC, Server Actions |
| `next-best-practices` | File conventions, RSC boundaries, data patterns |
| `vercel-react-best-practices` | React/Next.js performance optimization |
| `shadcn` | Component management for shadcn/ui |
| `motion-skill-jezweb` | React animations with Motion (bundle-optimized) |
| `motion-framer` | React animations (Framer Motion / Motion) |
| `gsap` | GSAP animation reference and patterns |
| `modern-web-design` | 2024-2025 design trends and implementation |
| `tailwind-design-system` | Tailwind CSS design tokens and component libraries |
| `responsive-design` | Container queries, fluid typography, grid |
| `web-design-guidelines` | UI code review against design best practices |
| `web-quality-audit` | Comprehensive web quality audit |
| `ui-ux-pro-max` | 50+ styles, 161 color palettes, 57 font pairings |
| `21st-dev-builder-v2` | Build with 1400+ shadcn/ui components |
| `impeccable` | Critique, polish, and improve frontend interfaces |
| `design-system` | Design-system driven by specification files |
| `superdesign` | Frontend UI/UX design agent — inspiration, drafts, and iterations on an infinite canvas |
| `antislop-suite` | Complete anti-AI-slop suite and craftsmanship router (v3.2.20) — UI visual filter, mobile reflow, WCAG contrast checking CLI/MCP, copywriting, and code comment hygiene |
| `accessibility` | WCAG 2.2 audit and compliance |
| `building-native-ui` | Expo Router native app development |
| `mobile-developer` | React Native and Expo mobile development |
| `vercel-react-native-skills` | React Native performance and best practices |
| `mui` | Material-UI v7 component patterns |

### Automation & Workflow
| Skill | Description |
|-------|-------------|
| `n8n-code-javascript` | JavaScript Code node patterns for n8n workflows |

### Backend & API
| Skill | Description |
|-------|-------------|
| `fastapi-expert` | Async Python APIs with FastAPI + Pydantic V2 |
| `nodejs-express-server` | Production-ready Express.js servers |
| `nodejs-backend-patterns` | Express/Fastify middleware, auth, API design |
| `nestjs-best-practices` | NestJS architecture and DI patterns |
| `shopify-expert` | Shopify themes, apps, and Storefront API |

### Database
| Skill | Description |
|-------|-------------|
| `prisma-pro` | Schema design, migrations, query optimization, relations |
| `sql-pro` | Complex joins, window functions, indexing |
| `supabase-postgres-best-practices` | Postgres performance from Supabase |
| `neon-postgres` | Serverless Postgres with Neon |

### Architecture & System Design
| Skill | Description |
|-------|-------------|
| `system-design-coach` | System design coach — scalability, distributed systems, and interview prep (28 topics from Alex Xu's books) |

### Cloud & Infrastructure
| Skill | Description |
|-------|-------------|
| `cloudflare` | Workers, Pages, D1, R2, KV, AI, Agents SDK |
| `docker-expert` | Multi-stage builds, orchestration, security hardening |

### Quality & Testing
| Skill | Description |
|-------|-------------|
| `systematic-debugging` | Structured bug investigation |
| `verification-before-completion` | Run commands before claiming success |
| `receiving-code-review` | Handle feedback with technical rigor |
| `requesting-code-review` | Get quality feedback before merge |
| `performance` | Measure-first Core Web Vitals improvement |
| `core-web-vitals` | Optimize LCP, INP, CLS |
| `ultrareview` | Multi-agent parallel code review |
| `security-audit` | Security guidance and vulnerability audits — codebases, APIs, services; full audit/pen-test workflow with report schema and validators |
| `playwright-cli` | Playwright CLI automation, testing, and session management |

### 3D & Graphics
| Skill | Description |
|-------|-------------|
| `3d-web-experience` | Three.js, React Three Fiber, Spline, WebGL |
| `threejs-webgl` | Interactive 3D scenes, materials, lighting |
| `world-taste` | Art direction, real reference photos, and real-browser visual checks for 3D worlds (three.js/R3F/WebGPU) that read as real places |

### Video & Motion

| Skill | Description |
|-------|-------------|
| `remotion-best-practices` | Router for all Remotion skills (v4.0.526) — loads the matching `remotion-<module>/REFERENCE.md` per task: create, captions, docs, interactivity, maps, markup, multimedia, render, saas, studio, upgrade. Self-contained (relative refs only). Replaced the former hyperframes suite. |
| `rossark-motion-skill` | Bring anything drawn to life with calm, believable motion — characters, creatures, plants, fabric, fire/smoke/water, machines, icons, logos, charts, whole scenes; motion engine + templates for React Native (Reanimated) and SwiftUI (Canvas), reference-video frame measurement tools |
| `video-report` | Record video evidence with FFmpeg after a visual bug fix or for a recorded demo (web, native app, game) — window-scoped capture, preflight, graceful lifecycle, decode verification |

### Documentation
| Skill | Description |
|-------|-------------|
| `docs-writing` | Diataxis framework, Stripe-style clarity |
| `code-wiki` | Generate wiki docs + Mermaid diagrams for codebase |
| `doc-coauthoring` | Structured workflow for co-authoring docs |
| `humanizer` | Remove AI writing patterns, make text sound natural |
| `docx` | Word document generation and manipulation |
| `pptx` | PowerPoint deck creation and editing |
| `xlsx` | Spreadsheet creation, editing, data cleaning |
| `pdf` | PDF read, merge, split, OCR, form filling |

### Business
| Skill | Description |
|-------|-------------|
| `business-analyst` | Product discovery and requirements analysis |
| `cold-email` | B2B cold emails and follow-up sequences that get replies |
| `sales-enablement` | Sales collateral, pitch decks, demo scripts |
| `marketing-psychology` | Behavioral science applied to marketing |
| `brag-document` | Work accomplishments reports and self-reviews |
| `linkedin-post-writer` | Technical LinkedIn posts that read like hands-on developer results |
| `product-management` | Product management suite — discovery, strategy, PRDs, roadmaps, prioritization, analytics, go-to-market |

### Design & Creativity
| Skill | Description |
|-------|-------------|
| `frontend-design` | Guidance for distinctive, intentional visual design for UI |
| `figma-developer` | Figma to React component conversion |
| `theme-factory` | Styling artifacts with pre-set themes |

### Languages
| Skill | Description |
|-------|-------------|
| `javascript-pro` | Modern ES2023+ JavaScript patterns |
| `python-performance-optimization` | Profile and optimize Python code |
| `syntax-rules` | Language-specific coding standards for 18 languages |

### SEO
| Skill | Description |
|-------|-------------|
| `seo-audit` | Diagnose SEO issues on websites |

### Meta & Dev Tools
| Skill | Description |
|-------|-------------|
| `skill-creator` | Build new skills with evaluation |
| `find-skills` | Discover skills for specific tasks |
| `agent-browser` | Browser automation for AI agents |
| `mcp-builder` | Build MCP server integrations |
| `context7` | Retrieve up-to-date library docs |
| `duckduckgo-search` | Web search without API keys |
| `using-git-worktrees` | Isolated workspace for feature work |
| `using-superpowers` | Find and use skills effectively |
| `dispatching-parallel-agents` | Run independent tasks concurrently |
| `finishing-a-development-branch` | Guide completion of dev work |
| `clone-website` | Reverse-engineer and clone websites from URLs |
| `caveman` | Ultra-compressed communication mode |
| `grill-me` | Interview user about a plan or design |
| `agent-personas` | 142 expert agent personas across 23 categories |

---

## MCP Server Integration

The system connects to 9 external tools via Model Context Protocol (`mcps/mcp.json`):

| Server | Purpose | Status |
|--------|---------|--------|
| `@vkhanhqui/figma-mcp-go` | Figma design integration | Configured |
| `@21st-dev/magic` | 21st.dev component marketplace | Configured |
| `playwright` | Browser automation | Configured |
| `chrome-devtools` | Chrome DevTools access | Configured |
| `context7` | Upstash Context7 for library docs | Configured |
| `storybook-mcp` | Storybook component explorer | Requires URL |
| `firecrawl` | Web crawling | Requires API key |
| `typescript-lsp` | TypeScript language server | Configured |
| `vercel` | Vercel deployment | Requires API token |

---

## Adding a New Skill

1. Create `skills/<skill-name>/SKILL.md` with YAML frontmatter:
   ```yaml
   ---
   name: your-skill-name
   description: What triggers this skill
   ---
   ```
2. Add workflow steps, verification gates, and anti-rationalization sections.
3. Optionally add `references/`, `scripts/`, `assets/`, or `evals/` subdirectories.
4. Register the skill in AGENTS.md under the appropriate category.
5. Use the `skill-creator` skill for detailed guidance.

---

## Migration Log — Folders Converted to Skills

During the shift to a skill-first architecture, several top-level directories were absorbed into skills. Skills are the better home for this content because they get progressive loading (metadata first, full content on trigger), automatic context-based activation, bundled references that load only when needed, and a single `skills/` entry point instead of scattered root-level directories.

### `agents/` → `skills/agent-personas/` (converted)

142 agent persona `.md` files across 23 categories (core, development, data-ai, infrastructure, quality-testing, security, reviewers, build-resolvers, specialized, orchestrators, etc.) moved into `skills/agent-personas/references/`.

**Why skills work better**: Agent personas were standalone `.md` files in a directory tree with no triggering mechanism — they only activated when manually referenced or via commands. As a skill, the personas get a unified SKILL.md that explains when and how to use each agent, auto-triggers on agent-related queries ("which agent should I use", "set up a code review team"), and bundles the full persona catalog as reference files that load on demand instead of sitting in context permanently.

### `rules/` → `skills/syntax-rules/` (converted)

104 rule files across 18 languages (TypeScript, Python, Rust, Go, Java, Kotlin, Swift, C++, C#, PHP, Dart, Angular, ArkTS, F#, Perl, web, zh) plus 10 common universal rules moved into `skills/syntax-rules/references/`.

**Why skills work better**: Rules lived in a flat directory tree with no triggering — they had to be manually installed into `~/.claude/rules/` and were always in context even when writing a different language. As a skill, the rules auto-trigger only when writing or reviewing code in the relevant language, load language-specific rules on demand (no need to keep all 18 languages in context), and include a structured workflow (detect language → load rules → apply → report violations) that the raw directory never had.

### `references/` (deleted)

5 domain checklists (security-checklist.md, testing-patterns.md, performance-checklist.md, accessibility-checklist.md, orchestration-patterns.md) removed.

**Why deleted**: These were static markdown files that required manual lookup and had no triggering mechanism. Their content is now redundant — every topic they covered is handled more thoroughly by dedicated skills (`security` skill for security checks, `test-driven-development` for testing patterns, `performance` for performance optimization, `accessibility` for WCAG compliance, and `dispatching-parallel-agents` for orchestration patterns). Skills provide the same information plus actionable workflows, verification gates, and auto-triggering.

### `docs/` (deleted)

3 documentation files (best-practices.md, creating-agents.md, dependencies.md) removed.

**Why deleted**: These were one-time setup guides that don't benefit from being in context during normal operation. `best-practices.md` and `creating-agents.md` were about how to configure the agent system itself — useful for humans setting up the repo, not something the AI needs loaded at runtime. `dependencies.md` was a Context7 MCP setup instruction that's now covered by the `context7` skill. Keeping these as root-level docs meant they were always visible but rarely useful — the skill-based approach loads equivalent guidance only when relevant.

### `commands/` (deleted)

86 slash command definitions (`/spec`, `/plan`, `/build`, `/test`, `/review`, `/ship`, etc.) removed.

**Why deleted**: Slash commands were a convention specific to Claude Code's `.claude/commands/` directory structure — they don't port to other AI systems (Cursor, Copilot, Windsurf, etc.) and required manual installation into `~/.claude/commands/`. The workflows these commands encoded — spec → plan → build → test → review → ship — are already captured as skills (`brainstorming`, `planning-and-task-breakdown`, `incremental-implementation`, `test-driven-development`, `best-practices`, `finishing-a-development-branch`). Skills are universal, self-documenting, and work across any AI tool that reads a markdown file. Commands were thin orchestration wrappers around skills; removing them eliminates a layer of indirection without losing any capability.

### Skills removed

| Skill | Reason |
|-------|--------|
| `documentation-writer` | Overlapped with `docs-writing` (both Diátaxis-based). Consolidated into the more comprehensive `docs-writing` skill which has 52 rules across 9 categories. |
| `sql-optimization-patterns` | Overlapped with `sql-pro` which already covers query optimization, EXPLAIN analysis, and indexing strategies more comprehensively. |
| `mirror-website` | Empty skill directory with no SKILL.md — never had content. |
| `prisma` + `prisma-expert` | Overlapped significantly. Consolidated into a single `prisma-pro` skill covering schema design, migrations, query optimization, and relations modeling. |
| `gsd` (68 sub-skills) | Get Shit Done project-management skill removed in full — 1 parent skill + 68 sub-skills (11 agents, 34 commands, 7 references, 16 workflows). Its milestone/phase/checkpoint workflow duplicated the generic lifecycle skills already in the toolkit (`brainstorming`, `planning-and-task-breakdown`, `writing-plans`/`executing-plans`, `incremental-implementation`, `test-driven-development`, `finishing-a-development-branch`), so it added a parallel vocabulary without new capability. Removing it collapses the "101 core + 68 GSD" count down to **100 skills**. |
| `book-to-skill` | Python CLI for converting books (PDF/EPUB/DOCX/HTML/RTF) into skills, removed in the same change that added `security-audit`. Top-level count stays at **100**. |
| `nodejs-best-practices` | Conceptual decision-making guidance that overlapped heavily with `nodejs-backend-patterns` and `javascript-pro`; removed in the same change that added `antislop-suite`. Top-level count stays at **100**. |
| `canvas-design`, `algorithmic-art` | Deprecated generative-art skills removed (87 files, including the bundled OFL font payload). Programmatic hand-drawn image/video generation is now covered by `rossark-motion-skill` (which replaced `roughjs-character-video`). Net top-level count: **99** (−2, +1). |
| `roughjs-character-video` | rough.js hand-drawn animation skill (IK skeleton rig, walk/run cycles, story scenes), removed in the same change that added `rossark-motion-skill` — a broader motion method (characters, creatures, objects, whole scenes) with a motion engine and React Native/SwiftUI templates. Top-level count stays at **100**. |
| `migrate-to-vinext` | Next.js → vinext migration skill, removed in the same change that added `world-taste` (3D world art direction and visual-check skill). Top-level count stays at **100**. |

### Hyperframes suite → `skills/hyperframes/` (consolidated)

21 sibling skill folders installed from `heygen-com/hyperframes` were consolidated into a single `skills/hyperframes/` folder: the entry-point skill's `SKILL.md` stays at the folder root, and the 20 sibling skills (`hyperframes-core`, `hyperframes-cli`, `hyperframes-animation`, `hyperframes-audio`, `hyperframes-creative`, `hyperframes-keyframes`, `hyperframes-registry`, `hyperframes-studio`, `media-use`, `general-video`, `motion-graphics`, `product-launch-video`, `pr-to-video`, `music-to-video`, `faceless-explainer`, `embedded-captions`, `talking-head-recut`, `slideshow`, `remotion-to-hyperframes`, `figma`) moved inside it with contents unchanged. `.skill-lock.json` `skillPath` entries were updated to the nested locations so registry lookups keep working.

### hyperframes suite → `remotion-best-practices` (replaced)

The entire 21-skill hyperframes suite (`skills/hyperframes/`) was removed and replaced by the single self-contained `remotion-best-practices` router skill — one folder, 12 relative-reference modules, no sibling-skill dependencies, so it cannot trigger the flattening/nesting issues the hyperframes suite had. Top-level count stays at 100.

### `antislop` suite → `skills/antislop-suite/` (bundled)

The 6-part Anti-Slop system (`antislop` core filter, `antislop-ui`, `antislop-layoutmobile`, `antislop-human` with WCAG contrast checker CLI/MCP tools, `antislop-copywriting`, and `antislop-code`) was bundled into a single self-contained `skills/antislop-suite/` router skill with a unified root `SKILL.md`. Swapped in place of `nodejs-best-practices` to keep the top-level count at **100**.

---

## Design Philosophy

- **Progressive Disclosure** — Skill metadata loads first; full content loads on demand.
- **Verification Gates** — Every skill includes proof steps. Never skip "prove it works."
- **Anti-Rationalization** — Skills rebut common excuses to enforce discipline.
- **No Meta-Orchestration** — Personas don't call other personas. Skills handle composition.
- **Quality Is Not Optional** — Skills enforce standards used by top engineering organizations.

---

## License

Refer to individual skill directories for license information. Several skills include `LICENSE.txt` files specifying their terms.
