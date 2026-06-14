# AI Tutor - Quick Start Guide

## 🚀 Get Started in 5 Minutes

### Prerequisites
- FlashRAG app running (frontend + backend)
- OpenAI API key with credits

### Step 1: Start the App

```powershell
# Terminal 1: Start LightRAG
.\start-lightrag.ps1

# Terminal 2: Start FlashRAG (includes backend)
.\start-flashrag.ps1
```

Wait for all services to be ready (green checkmarks).

### Step 2: Navigate to AI Tutor

Open your browser and go to:
```
http://localhost:3000/code-learning/ai-tutor
```

### Step 3: Read the Exercise

At the top of the page, you'll see:
- **Exercise prompt**: What you need to build
- **Required exports**: Function names you must export
- **Constraints**: Rules you must follow

### Step 4: Write Your Code

The editor starts with a template:
```javascript
// Write a function that greets a person by name
// Export it as 'greet'
// Example: greet("Alice") should return "Hello, Alice!"

export function greet(name) {
  // Your code here
}
```

Replace `// Your code here` with your solution.

### Step 5: Check Your Code

**Option 1:** Click the "Check my code" button  
**Option 2:** Press `Ctrl+Enter`

The system will:
1. Run your code in a sandbox
2. Execute tests
3. Send to AI for grading
4. Show you feedback

### Step 6: Review Feedback

Switch between tabs on the right:

**Feedback Tab:**
- ✅ or ❌ Test results
- 🎯 What's wrong (if failed)
- 📝 How to fix it (step by step)
- 💡 Code quality tips
- 🚀 Next challenge

**Hints Tab:**
- 💡 Live code quality hints
- ⌨️ Keyboard shortcuts

### Step 7: Iterate

If your code failed:
1. Read the fix steps
2. Update your code
3. Press `Ctrl+Enter` again
4. Repeat until you pass!

## 🎯 Example: Solving the Greeting Exercise

### ❌ Wrong Approach
```javascript
export function greet(name) {
  return "Hello World";  // Missing the name!
}
```

**Result:** Test fails  
**Feedback:** "Expected 'Hello, Alice!' but got 'Hello World'"

### ✅ Correct Approach
```javascript
export function greet(name) {
  return `Hello, ${name}!`;  // Using template literals
}
```

**Result:** All tests pass! 🎉  
**Feedback:** Quality tips + next challenge

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Enter` | Check my code |
| `Ctrl+Shift+E` | Explain this failure |

## 💡 Pro Tips

### 1. Watch for Live Hints
As you type, the system checks for common issues:
- Missing exports
- Functions without returns
- Unused parameters
- And more!

Switch to the "Hints" tab to see them.

### 2. Use Console.log
```javascript
export function greet(name) {
  console.log("Greeting:", name);  // This will show in Console Output
  return `Hello, ${name}!`;
}
```

Your console output appears below the editor after checking.

### 3. Read the Quality Notes
Even if you pass, read the quality feedback:
- Naming suggestions
- Performance tips
- Best practices

### 4. Try the Next Challenge
After passing, the AI suggests a harder version:
- Edge cases to handle
- Optimizations to make
- Features to add

### 5. Enable Auto-Check (Optional)
Toggle "Auto-check on pause" to automatically check your code after 8 seconds of idle time.

⚠️ **Note:** This uses API credits, so use sparingly!

## 🔒 Security Features

Your code runs in a **sandboxed environment**:
- ✅ No access to your files
- ✅ No network access
- ✅ 2-second timeout
- ✅ No eval() or dangerous functions

It's **completely safe** to experiment!

## 🐛 Troubleshooting

### "Please wait before checking again"
You can only check once every 5 seconds. Wait a moment and try again.

### "Grading request failed"
1. Check backend is running (port 3001)
2. Verify OpenAI API key in `backend/.env`
3. Ensure you have API credits

### No feedback appears
1. Open browser console (F12)
2. Look for errors
3. Check network tab for failed requests

### Tests fail but code looks correct
1. Read the exact error message
2. Check you're exporting the right name
3. Verify return type matches expectations

## 📚 Learn More

- **Full Documentation**: `AI_TUTOR_IMPLEMENTATION.md`
- **Architecture**: `AI_TUTOR_ARCHITECTURE.md`
- **Test Plan**: `AI_TUTOR_TEST_PLAN.md`

## 🎓 Learning Path

1. **Start Simple**: Solve the basic greeting exercise
2. **Add Complexity**: Try the suggested next challenges
3. **Explore Hints**: Learn from live code quality suggestions
4. **Read Feedback**: Understand *why* something is wrong
5. **Iterate**: Keep improving until you master it

## 🎉 Success Criteria

You've mastered the AI Tutor when you can:
- ✅ Write code that passes tests on first try
- ✅ Understand and apply quality feedback
- ✅ Tackle next challenges independently
- ✅ Write clean, well-structured code

## 🆘 Need Help?

If you're stuck:
1. Click "Explain this failure" for detailed help
2. Read the fix steps carefully
3. Try implementing one step at a time
4. Use console.log to debug

## 🚀 Ready to Code?

That's it! You're ready to start learning with the AI Tutor.

**Remember:**
- Mistakes are learning opportunities
- Read the feedback carefully
- Iterate and improve
- Have fun coding! 🎉

---

**Happy Learning!** 🎓✨

