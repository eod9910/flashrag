# AI Tutor Implementation - Test Plan

## Manual Testing Checklist

### Prerequisites
- [ ] Backend server running on port 3001
- [ ] Frontend dev server running on port 3000
- [ ] OpenAI API key configured in `backend/.env`
- [ ] Browser with Web Worker support (Chrome, Firefox, Edge)

### Test 1: Page Load
1. Navigate to `http://localhost:3000/code-learning/ai-tutor`
2. **Expected:**
   - Page loads without errors
   - Exercise prompt is visible
   - Code editor displays with sample code
   - Status chip shows "Ready"
   - Controls are visible (Check my code, Explain failure, Auto-check toggle)
   - Feedback and Hints tabs are present

### Test 2: Monaco Snapshot System
1. Type in the editor
2. Wait 2 seconds (debounce)
3. **Expected:**
   - Status chip changes to "Snapshot updated"
   - After 500ms, changes to "Ready to check"
   - No errors in console

### Test 3: Live Hints
1. Delete the `export` keyword from the function
2. Wait for snapshot update
3. Switch to "Hints" tab
4. **Expected:**
   - Hint appears: "Missing required export: greet"
   - Hint shows line number
   - Hint is dismissible (X button works)

### Test 4: Code Execution (Pass)
1. Write correct code:
```javascript
export function greet(name) {
  return `Hello, ${name}!`;
}
```
2. Click "Check my code" or press Ctrl+Enter
3. **Expected:**
   - Status chip shows "Checking..." with animation
   - After execution, shows "Passed!"
   - Test results show 2/2 passed
   - Feedback shows green checkmark "Passed!"
   - Quality note and next challenge are displayed

### Test 5: Code Execution (Fail)
1. Write incorrect code:
```javascript
export function greet(name) {
  return "Hello World"; // Missing comma and name
}
```
2. Click "Check my code"
3. **Expected:**
   - Status chip shows "Checking..." then "Needs work"
   - Test results show failures (e.g., 1/2 passed)
   - Failed assertion is displayed
   - Feedback shows red X "Needs Work"
   - Pinpoint cause identifies the issue
   - Fix steps are numbered and actionable
   - Quality note provides improvement suggestions

### Test 6: Explain Failure
1. After a failed check (Test 5)
2. Click "Explain this failure" or press Ctrl+Shift+E
3. **Expected:**
   - Status chip shows "Getting explanation..."
   - Explanation appears in feedback panel
   - Conceptual hint is provided
   - No full solution is given

### Test 7: Console Output
1. Add console.log to code:
```javascript
export function greet(name) {
  console.log("Greeting:", name);
  return `Hello, ${name}!`;
}
```
2. Click "Check my code"
3. **Expected:**
   - Console output section appears below editor
   - Shows captured logs: "[LOG] Greeting: World"

### Test 8: Throttling
1. Click "Check my code"
2. Immediately click "Check my code" again (within 5 seconds)
3. **Expected:**
   - Status chip shows error
   - Message: "Please wait before checking again"
   - Second check is blocked

### Test 9: Auto-Check Mode
1. Toggle "Auto-check on pause" ON
2. Type in editor
3. Stop typing and wait 8+ seconds
4. **Expected:**
   - After 8 seconds of idle, check runs automatically
   - Won't run again for 30 seconds minimum
   - Toggle OFF disables auto-check

### Test 10: Security Validation
1. Try to use unsafe code:
```javascript
export function greet(name) {
  eval("console.log('test')");
  return `Hello, ${name}!`;
}
```
2. Click "Check my code"
3. **Expected:**
   - Security error is caught
   - Error message: "Security Error: eval() is not allowed"

### Test 11: Private Comments
1. Add private comment:
```javascript
// PRIVATE: This is my secret note
export function greet(name) {
  return `Hello, ${name}!`;
}
```
2. Click "Check my code"
3. **Expected:**
   - Code is graded successfully
   - Private comment is NOT sent to AI (check network tab)

### Test 12: Keyboard Shortcuts
1. Press Ctrl+Enter
2. **Expected:** Triggers "Check my code"
3. After a failure, press Ctrl+Shift+E
4. **Expected:** Triggers "Explain this failure"

### Test 13: Patch Display
1. Get a failing result with suggested patch
2. Click "Show Patch" button
3. **Expected:**
   - Patch content is displayed
   - Code diff or edit suggestions are visible
   - "Hide Patch" button works

### Test 14: Multiple Hints
1. Write code with multiple issues:
```javascript
function greet(name, unused) {  // Missing export, unused param
  console.log("test");
  return "Hello";
  console.log("unreachable");  // Unreachable code
}
```
2. Wait for snapshot
3. Switch to Hints tab
4. **Expected:**
   - Multiple hints appear
   - Each hint is dismissible independently
   - Line numbers are correct

### Test 15: Error Handling
1. Stop the backend server
2. Click "Check my code"
3. **Expected:**
   - Status chip shows "error"
   - Friendly error message displayed
   - No app crash

### Test 16: Long Code
1. Paste code > 500 lines
2. Click "Check my code"
3. **Expected:**
   - Function slice extraction attempts
   - If successful, only relevant function sent to AI
   - If fails, full code sent
   - No timeout or crash

## Backend API Testing

### Test API Endpoint: Grade
```bash
curl -X POST http://localhost:3001/api/code-grading/grade \
  -H "Content-Type: application/json" \
  -d '{
    "exerciseId": "test",
    "prompt": "Write a greeting function",
    "rubric": {
      "requiredExports": ["greet"]
    },
    "code": "export function greet(name) { return \"Hello\"; }",
    "cursorRange": {"start": {"line": 1, "column": 1}, "end": {"line": 1, "column": 1}},
    "testResults": {
      "ok": false,
      "ms": 10,
      "firstError": null,
      "assertion": {"name": "equal", "message": "Expected Hello, World!, got Hello"},
      "logs": [],
      "testCount": 1,
      "passedCount": 0
    },
    "consoleLogs": [],
    "editorMeta": {"language": "javascript", "lineCount": 1, "charCount": 50, "hash": "abc"},
    "clientLimits": {"maxTokensHint": 1500}
  }'
```

**Expected:** JSON response with feedback object

### Test API Endpoint: Explain Failure
```bash
curl -X POST http://localhost:3001/api/code-grading/explain-failure \
  -H "Content-Type: application/json" \
  -d '{
    "exerciseId": "test",
    "codeSlice": "export function greet(name) { return \"Hello\"; }",
    "firstAssertion": {"name": "equal", "message": "Expected Hello, World!, got Hello"},
    "stackTopFrame": "at line 1",
    "cursorRange": {"start": {"line": 1, "column": 1}, "end": {"line": 1, "column": 1}}
  }'
```

**Expected:** JSON response with explanation

## Browser Console Checks

### No Errors Expected
- No uncaught exceptions
- No CORS errors
- No 404s for resources
- No Web Worker initialization errors

### Expected Logs
- "Monaco Editor Mounted"
- "[Code Grading] Received grading request for exercise: ..."
- "[Code Grading] Verdict: pass" or "fail"

## Performance Checks

### Metrics
- [ ] Snapshot update < 50ms
- [ ] Code execution < 2000ms
- [ ] Hint analysis < 100ms
- [ ] API response < 5000ms
- [ ] UI remains responsive during checks

## Accessibility Checks

- [ ] Keyboard navigation works
- [ ] Focus indicators visible
- [ ] Color contrast sufficient
- [ ] Screen reader compatible (basic)

## Browser Compatibility

Test in:
- [ ] Chrome/Edge (Chromium)
- [ ] Firefox
- [ ] Safari (if available)

## Known Limitations

1. **DrawingCanvas Error**: Unrelated pre-existing error in calculator component
2. **OpenAI Credits**: Requires valid API key with credits
3. **Web Worker Support**: Requires modern browser
4. **Local Tests**: Mock tests used; real exercise tests need to be configured

## Success Criteria

✅ All core features work:
- Monaco snapshot system
- Live hints
- Code execution in worker
- AI grading integration
- Feedback display
- Keyboard shortcuts
- Security validation
- Throttling

✅ No critical errors
✅ UI is responsive
✅ API endpoints return valid responses
✅ Documentation is complete

## Next Steps After Testing

1. Fix any discovered bugs
2. Add more exercise configurations
3. Implement telemetry (optional)
4. Add AST-aware hints (phase 2)
5. Implement diff apply feature (phase 2)
6. Add curriculum mode (phase 2)

