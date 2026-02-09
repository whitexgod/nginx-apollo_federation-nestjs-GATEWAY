# Agent Instructions for This Workspace

## 📝 Markdown File Creation Policy

### ⚠️ CRITICAL RULES:

1. **DO NOT create `.md` files unless explicitly requested by the user**
   - This applies to all documentation, plans, notes, summaries, and analysis
   - If you need to document something, provide it directly in your response or stream to console
   - Exception: Only create `.md` files when the user specifically asks for them

2. **Always create `.md` files inside the `docs/` folder**
   - ✅ Correct: `docs/my-document.md`
   - ❌ Wrong: `my-document.md` (root level)
   - ❌ Wrong: `src/docs/my-document.md`
   - ❌ Wrong: Any other location

3. **Examples of when NOT to create `.md` files:**
   - Planning or decision documentation → Include in response
   - Notes or analysis → Include in response
   - Summaries of work → Include in response
   - Implementation plans → Use exit_plan_mode or include in response
   - Todo lists → Use update_todo tool

4. **Examples of when TO create `.md` files (only if explicitly requested):**
   - User says: "Create a markdown file documenting this feature"
   - User says: "Write this to a README"
   - User says: "Save this documentation as an .md file"
   - User says: "Create API documentation in markdown"

## 📁 Documentation File Locations

All documentation files should be organized in the `docs/` folder:

```
workspace/
├── docs/                          # All markdown documentation here
│   ├── API.md                     # API documentation
│   ├── SETUP.md                   # Setup guides
│   ├── DEPLOYMENT.md              # Deployment guides
│   └── RATE_LIMITING_AND_JWT.md   # Feature documentation
├── README.md                      # Only project README at root
├── DOCKER.md                      # Only if already exists at root
├── GATEWAY_SETUP.md              # Only if already exists at root
└── src/                           # Source code (no .md files here)
```

## 🎯 Best Practices

1. **Always check before creating .md files**
   - Ask yourself: "Did the user explicitly ask for this as a markdown file?"
   - If no, provide the information in your response instead

2. **Avoid content duplication**
   - Don't create .md files that duplicate console output
   - Don't create .md files and also show the same content in response

3. **Use appropriate tools**
   - Plans → `exit_plan_mode` or direct response
   - Task tracking → `update_todo`
   - Quick notes → Include in your response
   - Documentation (when requested) → `docs/*.md`

## 🔄 Migration Note

If you find `.md` files in the root or other incorrect locations during your work:
- Move them to `docs/` folder
- Update any references to the old location
- Inform the user about the cleanup

---

**Remember:** The goal is to keep the workspace clean and organized. Only create `.md` files when the user explicitly needs persistent documentation, and always place them in the `docs/` folder.
