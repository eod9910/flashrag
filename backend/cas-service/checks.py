"""
Executable checks for the computer algebra service.

Two kinds of case matter here and they pull in opposite directions. Marking a
correct answer wrong is the failure the whole confirmation step exists to
prevent, so equivalent forms must be accepted. But a grader that accepts
anything close teaches a student that rounding early is fine, so the strictness
cases are here in equal number and are the ones to worry about when changing
this file.

    python backend/cas-service/checks.py
"""

import sys
from pathlib import Path

# The recognizer emits √, × and ÷, so they appear in these cases. A Windows
# console defaults to cp1252 and cannot encode them, which kills the run on the
# print rather than on anything mathematical.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

sys.path.insert(0, str(Path(__file__).parent))

from server import ParseError, answers_equivalent, parse_answer  # noqa: E402

failures = 0


def check_equivalent(student: str, expected: str, want: bool) -> None:
    global failures
    try:
        got = answers_equivalent(student, expected)["equivalent"]
    except Exception as error:  # noqa: BLE001
        got = f"raised {error}"

    ok = got is want
    if not ok:
        failures += 1
    print(f"{'PASS' if ok else 'FAIL'}  {student!r} vs {expected!r}")
    if not ok:
        print(f"        expected {want}, got {got}")


def check_rejects(text: str) -> None:
    global failures
    try:
        parse_answer(text)
        failures += 1
        print(f"FAIL  {text!r} should not have parsed")
    except (ParseError, Exception):
        print(f"PASS  {text!r} rejected")


print("--- the same number written differently ---")
check_equivalent("3/4", "0.75", True)
check_equivalent("0.75", "3/4", True)
check_equivalent("2/4", "1/2", True)
check_equivalent("1/2 + 1/4", "3/4", True)
check_equivalent("sqrt(16)", "4", True)

print("\n--- close is not the same ---")
# The reason to have a CAS at all is to decide these exactly rather than asking
# a language model, which will talk itself into calling them equal.
check_equivalent("0.333", "1/3", False)
check_equivalent("3.14", "pi", False)
check_equivalent("0.5", "0.6", False)

print("\n--- the same expression written differently ---")
check_equivalent("(x+1)^2", "x^2+2x+1", True)
check_equivalent("2(x+3)", "2x+6", True)
check_equivalent("x^2-1", "(x-1)(x+1)", True)
check_equivalent("x+x", "2x", True)
check_equivalent("x^2+x", "x^2+2x", False)

print("\n--- an answer to an equation, however the student writes it ---")
# A student writes "x = 3" and the key stores "3". Both are the same answer and
# neither form should be the one that fails.
check_equivalent("x=3", "3", True)
check_equivalent("3", "x=3", True)
check_equivalent("x=3", "x=3", True)
check_equivalent("x=4", "3", False)
check_equivalent("2x+3=11", "4", True)

print("\n--- notation a student actually writes ---")
check_equivalent("2x", "2*x", True)
check_equivalent("x^2", "x**2", True)
check_equivalent("√9", "3", True)
check_equivalent("6 × 7", "42", True)
check_equivalent("84 ÷ 2", "42", True)

print("\n--- input we will not interpret ---")
# SymPy parses by evaluating, so the namespace is a security boundary. These
# must fail to parse rather than resolving to something importable.
check_rejects("__import__('os').system('echo pwned')")
check_rejects("open('/etc/passwd')")
check_rejects("")

print(f"\n{'All checks passed.' if failures == 0 else f'{failures} check(s) failed.'}")
sys.exit(0 if failures == 0 else 1)
