"""
Computer Algebra Service
Symbolic equivalence, equation solving and exact arithmetic for grading
Port: 8002

Grading currently decides whether two answers agree by comparing text, then
comparing numbers, and failing both, by asking a language model. That last step
is the weakest link in the chain and it carries the cases that matter most:
whether 3/4 is 0.75, whether (x+1)^2 is x^2+2x+1. Those are decidable, and this
decides them.

It also computes answer keys. A problem containing an equals sign gets no key
today, because the evaluator hands equations back unevaluated and a key derived
from that would mark every correct answer wrong - so the tutor cannot reliably
set algebra at all. Solving the equation removes that restriction.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import logging
import re

import sympy
from sympy import Eq, S, simplify, solveset, symbols
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication_application,
    parse_expr,
    standard_transformations,
)

logging.basicConfig(level=logging.INFO, format="[%(asctime)s] %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Computer Algebra Service",
    description="Symbolic grading support for FlashRAG",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Parsing
# ---------------------------------------------------------------------------

# SymPy parses by handing a rewritten string to eval, so the namespace it is
# given is a security boundary and not a convenience. Everything a student may
# name is listed here; anything else fails to parse rather than resolving to
# whatever happens to be importable.
_ALLOWED = {
    name: getattr(sympy, name)
    for name in (
        "sqrt", "root", "Abs", "exp", "log", "ln",
        "sin", "cos", "tan", "asin", "acos", "atan",
        "sinh", "cosh", "tanh",
        "pi", "E", "I", "oo",
        "factorial", "binomial", "gcd", "lcm",
        "Rational", "Integer", "Float",
    )
    if hasattr(sympy, name)
}
for _letter in "abcdefghijklmnopqrstuvwxyz":
    _ALLOWED[_letter] = symbols(_letter)
for _letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
    _ALLOWED.setdefault(_letter, symbols(_letter))

# The transformations below rewrite the source before it is evaluated - a bare
# `9` becomes `Integer(9)` - so these constructors have to be reachable at
# evaluation time even though no student types them. They are the whole of the
# global namespace: nothing else, including the builtins, is in scope.
_GLOBAL = {
    **_ALLOWED,
    "Symbol": sympy.Symbol,
    "Integer": sympy.Integer,
    "Float": sympy.Float,
    "Rational": sympy.Rational,
    "Number": sympy.Number,
}

# `2x` and `x y` are how people write multiplication by hand, and `^` is how
# they write a power. None of that is Python, so it is transformed in.
_TRANSFORMATIONS = standard_transformations + (
    implicit_multiplication_application,
    convert_xor,
)


_RADICAL = re.compile(r"√\s*(\([^()]*\)|\d+(?:\.\d+)?|[A-Za-z])")


class ParseError(ValueError):
    """Raised when input is not something we are willing to interpret."""


def _parse_one(text: str):
    cleaned = (text or "").strip()
    if not cleaned:
        raise ParseError("empty expression")

    cleaned = (
        cleaned.replace("×", "*")
        .replace("÷", "/")
        .replace("−", "-")
        .replace("–", "-")
        .replace("—", "-")
    )
    # A radical sign carries its own brackets. Swapping in the bare word gives
    # `sqrt9`, one meaningless name, so the operand is wrapped as it is replaced.
    cleaned = _RADICAL.sub(r"sqrt(\1)", cleaned)

    try:
        return parse_expr(
            cleaned,
            local_dict=_ALLOWED,
            global_dict=_GLOBAL,
            transformations=_TRANSFORMATIONS,
            evaluate=True,
        )
    except Exception as error:  # noqa: BLE001 - any parse failure is the same to us
        raise ParseError(f"could not parse {text!r}: {error}") from error


def parse_answer(text: str):
    """
    Parses a student answer or an answer key.

    `x = 3` is how a student writes the answer to an equation and `3` is how the
    key stores it, so both have to arrive here and come out comparable. An
    equals sign becomes a real equation rather than being stripped, because the
    two sides carry different meanings and only the caller knows which it wants.
    """
    cleaned = (text or "").strip()
    if cleaned.count("=") == 1:
        left, right = cleaned.split("=")
        return Eq(_parse_one(left), _parse_one(right))
    if cleaned.count("=") > 1:
        raise ParseError("more than one equals sign")
    return _parse_one(cleaned)


# ---------------------------------------------------------------------------
# Equivalence
# ---------------------------------------------------------------------------

def _solutions_of(equation: Eq) -> Optional[set]:
    """Every value satisfying an equation, or None when that is not a finite set."""
    free = equation.free_symbols
    if len(free) != 1:
        return None

    variable = next(iter(free))
    result = solveset(equation, variable, domain=S.Complexes)
    try:
        return set(result)
    except TypeError:
        return None


def _same_expression(left, right) -> bool:
    difference = simplify(left - right)
    return difference == 0


def answers_equivalent(student: str, expected: str) -> dict:
    """
    Whether two answers say the same thing.

    Deliberately strict about decimals. 1/3 and 0.333 are not the same number,
    and a grader that waves that through teaches a student that rounding early
    is fine, so exact values are compared exactly.
    """
    a = parse_answer(student)
    b = parse_answer(expected)

    a_is_equation = isinstance(a, Eq)
    b_is_equation = isinstance(b, Eq)

    if a_is_equation and b_is_equation:
        left = _solutions_of(a)
        right = _solutions_of(b)
        if left is not None and right is not None:
            return {"equivalent": left == right, "basis": "solution-set"}
        return {"equivalent": _same_expression(a.lhs - a.rhs, b.lhs - b.rhs), "basis": "equation"}

    # A student writing `x = 3` against a key of `3` has answered correctly, and
    # this is the ordinary shape of an algebra answer, not an edge case.
    if a_is_equation != b_is_equation:
        equation = a if a_is_equation else b
        value = b if a_is_equation else a
        solutions = _solutions_of(equation)
        if solutions is not None:
            if any(_same_expression(candidate, value) for candidate in solutions):
                return {"equivalent": True, "basis": "solved"}
            return {"equivalent": False, "basis": "solved"}
        return {"equivalent": False, "basis": "unsolvable"}

    return {"equivalent": _same_expression(a, b), "basis": "symbolic"}


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------

class EquivalentRequest(BaseModel):
    student: str
    expected: str


class SolveRequest(BaseModel):
    equation: str
    variable: Optional[str] = None


class EvaluateRequest(BaseModel):
    expression: str


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "sympy": sympy.__version__}


@app.post("/equivalent")
def equivalent(request: EquivalentRequest) -> dict:
    try:
        return {"success": True, **answers_equivalent(request.student, request.expected)}
    except ParseError as error:
        return {"success": False, "equivalent": False, "error": str(error)}
    except Exception as error:  # noqa: BLE001
        logger.exception("equivalence check failed")
        return {"success": False, "equivalent": False, "error": str(error)}


@app.post("/solve")
def solve(request: SolveRequest) -> dict:
    """An answer key for a problem that states an equation rather than a sum."""
    try:
        parsed = parse_answer(request.equation)
        if not isinstance(parsed, Eq):
            parsed = Eq(parsed, 0)

        if request.variable:
            variable = _parse_one(request.variable)
        else:
            free = parsed.free_symbols
            if len(free) != 1:
                return {
                    "success": False,
                    "error": f"expected exactly one unknown, found {len(free)}",
                }
            variable = next(iter(free))

        result = solveset(parsed, variable, domain=S.Reals)
        try:
            solutions = sorted(result, key=lambda value: str(value))
        except TypeError:
            return {"success": False, "error": "solution set is not finite"}

        return {
            "success": True,
            "variable": str(variable),
            "solutions": [str(value) for value in solutions],
            "decimals": [
                str(value.evalf(10)) if value.is_number else None for value in solutions
            ],
        }
    except ParseError as error:
        return {"success": False, "error": str(error)}
    except Exception as error:  # noqa: BLE001
        logger.exception("solve failed")
        return {"success": False, "error": str(error)}


@app.post("/evaluate")
def evaluate(request: EvaluateRequest) -> dict:
    """
    Exact arithmetic. The existing evaluator works in floating point, which is
    why an answer key had to be a whole number: 1/3 has no float that a student
    could write down. Here a third stays a third.
    """
    try:
        parsed = parse_answer(request.expression)
        if isinstance(parsed, Eq):
            return {"success": False, "error": "an equation has no single value"}

        simplified = simplify(parsed)
        return {
            "success": True,
            "exact": str(simplified),
            "decimal": str(simplified.evalf(12)) if simplified.is_number else None,
            "isNumber": bool(simplified.is_number),
        }
    except ParseError as error:
        return {"success": False, "error": str(error)}
    except Exception as error:  # noqa: BLE001
        logger.exception("evaluate failed")
        return {"success": False, "error": str(error)}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8002)
