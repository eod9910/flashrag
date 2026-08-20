"""
A prompt for trying expressions against the algebra service by hand.

The checks cover what we already decided should work. This is for the other
question - what happens to something a student actually wrote - and it talks to
the code directly, so there is no server to start and no JSON to escape through
a shell.

    python backend/cas-service/try.py                 # a prompt to type into
    python backend/cas-service/try.py "3/4 == 0.75"   # or just ask once

Three things it understands:

    3/4 == 0.75        are these the same answer
    solve 2x + 3 = 11  what is the answer to this
    1/3 + 1/6          what is this worth exactly
"""

import sys
from pathlib import Path

# √, × and ÷ come straight off the recognizer, and a Windows console defaults to
# an encoding that cannot print them.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

sys.path.insert(0, str(Path(__file__).parent))

from server import (  # noqa: E402
    ParseError,
    answers_equivalent,
    evaluate,
    solve,
    EvaluateRequest,
    SolveRequest,
)


def respond(line: str) -> None:
    line = line.strip()
    if not line:
        return

    try:
        if "==" in line:
            student, expected = line.split("==", 1)
            outcome = answers_equivalent(student, expected)
            verdict = "same answer" if outcome["equivalent"] else "different answers"
            print(f"  {verdict}  (decided by {outcome['basis']})")
            return

        if line.lower().startswith("solve "):
            outcome = solve(SolveRequest(equation=line[6:]))
            if not outcome["success"]:
                print(f"  no answer: {outcome['error']}")
                return
            answers = ", ".join(outcome["solutions"])
            print(f"  {outcome['variable']} = {answers}")
            return

        outcome = evaluate(EvaluateRequest(expression=line))
        if not outcome["success"]:
            print(f"  no value: {outcome['error']}")
            return
        if outcome["decimal"] and outcome["decimal"].rstrip("0.") != outcome["exact"]:
            print(f"  {outcome['exact']}   ({outcome['decimal'].rstrip('0').rstrip('.')})")
        else:
            print(f"  {outcome['exact']}")

    except ParseError as error:
        print(f"  cannot read that: {error}")
    except Exception as error:  # noqa: BLE001
        print(f"  failed: {error}")


if len(sys.argv) > 1:
    respond(" ".join(sys.argv[1:]))
    raise SystemExit(0)

print(__doc__.split("Three things it understands:")[1].rstrip())
print("\nBlank line or Ctrl+C to stop.\n")

while True:
    try:
        entry = input("> ")
    except (EOFError, KeyboardInterrupt):
        print()
        break
    if not entry.strip():
        break
    respond(entry)
