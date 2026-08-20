# AI Tutor Page Layout

## 🎨 **Updated Layout with AI Chat Panel**

The AI Tutor page now includes **three panels** for a complete learning experience:

```
┌─────────────────────────────────────────────────────────────────────────┐
│  AI Tutor - Code Editor                              [Status: Ready]    │
│                                                                          │
│  Exercise: Functions and String Interpolation                           │
│  Required: greet | Constraints: Use template literals, Return string    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  [Check my code (Ctrl+Enter)]  [Explain failure]  [Auto-check ○]       │
│                                                                          │
├──────────────────────────┬──────────────────┬──────────────────────────┤
│                          │                  │                          │
│   MONACO EDITOR          │  FEEDBACK/HINTS  │   AI CHAT ASSISTANT      │
│   (2 columns wide)       │  (1 column)      │   (1 column)             │
│                          │                  │                          │
│  ┌────────────────────┐  │  ┌────────────┐  │  ┌────────────────────┐ │
│  │ main.js            │  │  │[Feedback]  │  │  │ AI Assistant       │ │
│  │ ─────────────────  │  │  │[Hints]     │  │  │ ─────────────────  │ │
│  │                    │  │  └────────────┘  │  │                    │ │
│  │ export function    │  │                  │  │ 🤖 Hi! I'm your    │ │
│  │ greet(name) {      │  │  Test Results:   │  │    coding          │ │
│  │   // Your code     │  │  ✓ 2/2 passed    │  │    assistant...    │ │
│  │ }                  │  │                  │  │                    │ │
│  │                    │  │  Verdict: Pass!  │  │ ──────────────────  │ │
│  │                    │  │                  │  │                    │ │
│  │                    │  │  Quality Note:   │  │ 👤 Can you help    │ │
│  │                    │  │  Good use of     │  │    me with...      │ │
│  │                    │  │  template        │  │                    │ │
│  │                    │  │  literals!       │  │ 🤖 Sure! Let me    │ │
│  │                    │  │                  │  │    explain...      │ │
│  │                    │  │  Next Challenge: │  │                    │ │
│  │                    │  │  Handle edge     │  │ ──────────────────  │ │
│  │                    │  │  cases...        │  │                    │ │
│  └────────────────────┘  │                  │  │ [Type message...]  │ │
│                          │                  │  │            [Send→] │ │
│  Console Output:         │                  │  └────────────────────┘ │
│  ┌────────────────────┐  │                  │                          │
│  │ [LOG] Test passed  │  │                  │  Features:               │
│  └────────────────────┘  │                  │  • Chat with AI          │
│                          │                  │  • Check My Work         │
│                          │                  │  • Generate Challenge    │
│                          │                  │  • Auto-sync code        │
└──────────────────────────┴──────────────────┴──────────────────────────┘
```

## 📐 **Layout Breakdown**

### **Grid Structure: 4 Columns**

| Panel | Width | Purpose |
|-------|-------|---------|
| **Editor** | 2 columns | Monaco code editor + console output |
| **Feedback/Hints** | 1 column | Structured AI grading feedback & live hints |
| **AI Chat** | 1 column | Conversational AI assistant |

### **Responsive Behavior**

- **Desktop (lg+)**: 3-panel layout as shown above
- **Tablet/Mobile**: Stacks vertically (Editor → Feedback → Chat)

## 🎯 **Three Ways to Get Help**

### 1️⃣ **Structured Grading (Ctrl+Enter)**
- **What**: Automated test execution + AI grading
- **When**: You want to check if your code is correct
- **Output**: Structured feedback with:
  - Pass/Fail verdict
  - Pinpoint errors
  - Fix steps (3-6 concrete actions)
  - Quality notes
  - Next challenge

### 2️⃣ **AI Chat Assistant (Right Panel)**
- **What**: Conversational AI help
- **When**: You have questions or need explanations
- **Features**:
  - Free-form questions
  - "Check My Work" button
  - "Give Me a Challenge" button
  - Auto-sync code toggle
  - Terminal context

### 3️⃣ **Live Hints (Hints Tab)**
- **What**: Local code quality checks
- **When**: Real-time as you type
- **Detects**:
  - Missing exports
  - Functions without returns
  - Unused parameters
  - Shadowed variables
  - Unreachable code

## 🔄 **Workflow Example**

```
1. Read exercise prompt
   ↓
2. Write code in editor
   ↓
3. See live hints (if any issues)
   ↓
4. Press Ctrl+Enter to check
   ↓
5. Review structured feedback
   ↓
6. If stuck, ask AI chat for help
   ↓
7. Iterate until passing
   ↓
8. Try next challenge!
```

## 🎨 **Visual Features**

### **Status Chip (Top Right)**
- 🔵 Idle
- 🟢 Ready to check
- 🟡 Checking... (animated)
- 🟣 Feedback ready
- 🔴 Error

### **Feedback Panel**
- ✅ Green checkmark for pass
- ❌ Red X for fail
- 🎯 Pinpoint with line numbers
- 📝 Numbered fix steps
- 💡 Quality improvements
- 🚀 Next challenge

### **AI Chat Panel**
- 🤖 AI avatar
- 💬 Chat bubbles
- ⚡ Insert code to editor
- 📋 Copy code snippets
- 🔄 Auto-sync toggle
- ✅ Check My Work button
- 🏋️ Generate Challenge button

## 🆚 **Comparison: Old vs New**

| Feature | Old Editor | New AI Tutor |
|---------|-----------|--------------|
| Layout | 2 panels | 3 panels |
| Code Check | Chat-based | Structured + Chat |
| Test Execution | ❌ | ✅ Sandboxed |
| Live Hints | ❌ | ✅ Real-time |
| Keyboard Shortcuts | ❌ | ✅ Ctrl+Enter, Ctrl+Shift+E |
| Exercise Prompts | ❌ | ✅ Displayed |
| Status Indicator | ❌ | ✅ Color-coded chip |
| Feedback Structure | Unstructured | Structured (5 sections) |

## 🚀 **Access the New Page**

Navigate to:
```
http://localhost:3002/code-learning/ai-tutor
```

## 💡 **Pro Tips**

1. **Use Ctrl+Enter** for quick checks (faster than clicking)
2. **Enable Auto-sync** in chat panel to keep AI updated
3. **Check Hints tab** before asking AI (might be a simple fix)
4. **Read Quality Notes** even when passing (learn best practices)
5. **Try Next Challenge** to level up your skills

## 🎓 **Best For**

- **Structured Grading**: When you want definitive pass/fail
- **AI Chat**: When you need explanations or are stuck
- **Live Hints**: When you want real-time code quality feedback

---

**All three work together to create a comprehensive learning experience!** 🎉

