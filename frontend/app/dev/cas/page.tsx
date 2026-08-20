"use client";

/**
 * A bench for the algebra service.
 *
 * The question this answers is the one grading has to get right: given what a
 * student wrote and what the answer key says, do those agree? Today that
 * decision falls through to a language model. Here you can put both forms in
 * front of the thing that would decide it exactly, and see the verdict and the
 * reasoning behind it.
 *
 * It talks to the Python service directly rather than through the Node backend,
 * because none of this is wired into grading yet and this page is not what
 * should wire it.
 */

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const CAS_URL = process.env.NEXT_PUBLIC_CAS_URL || "http://127.0.0.1:8002";

/** Plain English for how the service reached its verdict. */
const BASIS_MEANING: Record<string, string> = {
  symbolic: "compared the two expressions directly",
  solved: "solved the equation, then compared the answer",
  "solution-set": "compared every value that satisfies each side",
  equation: "compared both equations as a whole",
  unsolvable: "could not pin the equation down to an answer",
};

interface EquivalenceOutcome {
  success: boolean;
  equivalent: boolean;
  basis?: string;
  error?: string;
}

interface Preset {
  student: string;
  expected: string;
  note: string;
}

interface PresetGroup {
  heading: string;
  blurb: string;
  /** Which layer of the existing grader settles these cases without any of this. */
  today: "arithmetic" | "language model" | "nothing";
  cases: Preset[];
}

/**
 * Grouped by what decides each case in the app as it stands, because that is
 * the only grouping that answers whether this service is worth having. An
 * answer that already comes back from arithmetic is not an argument for it,
 * however good the verdict looks here.
 */
const PRESETS: PresetGroup[] = [
  {
    heading: "Already settled by arithmetic",
    today: "arithmetic",
    blurb:
      "The existing grader reads these as numbers and compares them, instantly and offline. This service agrees, but agreeing is not a reason to add it.",
    cases: [
      { student: "3/4", expected: "0.75", note: "read as 0.75 either way" },
      { student: "1/2 + 1/4", expected: "3/4", note: "the evaluator already does this" },
      { student: "x = 3", expected: "3", note: "the leading x= is already stripped" },
      { student: "√9", expected: "3", note: "already evaluates to a number" },
      { student: "0.333", expected: "1/3", note: "already refused, and should be" },
    ],
  },
  {
    heading: "Currently decided by the language model",
    today: "language model",
    blurb:
      "An answer holding a variable comes back from the evaluator as text rather than a number, so it falls past every deterministic check to the model. That call takes up to eight seconds and returns false when it times out, which marks a correct answer wrong. This is the actual argument for the service.",
    cases: [
      { student: "(x+1)^2", expected: "x^2+2x+1", note: "expanded or not" },
      { student: "x^2-1", expected: "(x-1)(x+1)", note: "factored or not" },
      { student: "2(x+3)", expected: "2x+6", note: "brackets multiplied out or not" },
      { student: "x+x", expected: "2x", note: "collected or not" },
      { student: "3.14", expected: "pi", note: "must be refused, and no model is reliable at that" },
      { student: "x^2+x", expected: "x^2+2x", note: "must be refused" },
    ],
  },
  {
    heading: "Nothing handles this today",
    today: "nothing",
    blurb:
      "A problem containing an equals sign gets no answer key at all, so the tutor cannot set algebra and have it marked. Try the solver below for the other half of this.",
    cases: [
      { student: "2x+3 = 11", expected: "4", note: "an equation against its answer" },
      { student: "x^2-5x+6 = 0", expected: "2", note: "one root of two" },
    ],
  },
  {
    heading: "Known weak spot",
    today: "nothing",
    blurb:
      "A word is read as a product of single letters rather than refused, because that is the same rule that lets 2x mean two times x. Your recognizer does sometimes emit prose, so this is a path to a confidently wrong grade and needs a guard before any of this reaches grading.",
    cases: [{ student: "banana", expected: "b*a*n*a*n*a", note: "prose silently becomes algebra" }],
  },
];

const TODAY_LABEL: Record<PresetGroup["today"], string> = {
  arithmetic: "already works",
  "language model": "asks a model",
  nothing: "no answer key",
};

const TODAY_STYLE: Record<PresetGroup["today"], string> = {
  arithmetic: "bg-muted text-muted-foreground",
  "language model": "bg-amber-100 text-amber-900",
  nothing: "bg-red-100 text-red-900",
};

export default function CasBenchPage() {
  const [health, setHealth] = useState<"checking" | "up" | "down">("checking");
  const [version, setVersion] = useState<string | null>(null);

  const [student, setStudent] = useState("3/4");
  const [expected, setExpected] = useState("0.75");
  const [outcome, setOutcome] = useState<EquivalenceOutcome | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const [equation, setEquation] = useState("2x + 3 = 11");
  const [solved, setSolved] = useState<string | null>(null);

  const [expression, setExpression] = useState("1/3 + 1/6");
  const [evaluated, setEvaluated] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch(`${CAS_URL}/health`);
      const data = await res.json();
      setVersion(data.sympy ?? null);
      setHealth("up");
    } catch {
      setHealth("down");
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const compare = useCallback(async (a: string, b: string) => {
    setBusy(true);
    setOutcome(null);
    const startedAt = performance.now();
    try {
      const res = await fetch(`${CAS_URL}/equivalent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student: a, expected: b }),
      });
      setOutcome(await res.json());
      setHealth("up");
    } catch (error) {
      setHealth("down");
      setOutcome({
        success: false,
        equivalent: false,
        error: error instanceof Error ? error.message : "could not reach the service",
      });
    } finally {
      setElapsed(Math.round(performance.now() - startedAt));
      setBusy(false);
    }
  }, []);

  const runPreset = (preset: Preset) => {
    setStudent(preset.student);
    setExpected(preset.expected);
    void compare(preset.student, preset.expected);
  };

  const runSolve = async () => {
    setSolved("working...");
    try {
      const res = await fetch(`${CAS_URL}/solve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ equation }),
      });
      const data = await res.json();
      setSolved(
        data.success
          ? `${data.variable} = ${data.solutions.join(", ")}`
          : `no answer: ${data.error}`
      );
    } catch {
      setSolved("could not reach the service");
    }
  };

  const runEvaluate = async () => {
    setEvaluated("working...");
    try {
      const res = await fetch(`${CAS_URL}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expression }),
      });
      const data = await res.json();
      if (!data.success) {
        setEvaluated(`no value: ${data.error}`);
        return;
      }
      const decimal = data.decimal ? Number(data.decimal) : null;
      const approx =
        decimal !== null && String(decimal) !== data.exact ? `  (${decimal})` : "";
      setEvaluated(`${data.exact}${approx}`);
    } catch {
      setEvaluated("could not reach the service");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Algebra service bench</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Decides whether two answers say the same thing, computes answer keys from equations,
          and does exact arithmetic. Nothing here is wired into grading yet.
        </p>

        <div className="mt-3 flex items-center gap-2 text-sm">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              health === "up"
                ? "bg-emerald-500"
                : health === "down"
                ? "bg-red-500"
                : "bg-amber-400"
            }`}
          />
          {health === "up" && (
            <span className="text-muted-foreground">
              Running on {CAS_URL}
              {version ? ` with SymPy ${version}` : ""}
            </span>
          )}
          {health === "checking" && <span className="text-muted-foreground">Looking for the service...</span>}
          {health === "down" && <span className="text-red-600">Not running</span>}
          <Button variant="ghost" size="sm" onClick={checkHealth} className="h-6 px-2 text-xs">
            recheck
          </Button>
        </div>

        {health === "down" && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm">
            <p className="text-red-800">Start it from the repository root, then press recheck:</p>
            <code className="mt-2 block rounded bg-red-100 px-2 py-1 font-mono text-xs text-red-900">
              python backend/cas-service/server.py
            </code>
          </div>
        )}
      </header>

      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <h2 className="text-base font-medium">Do these two answers agree?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This is the decision grading has to make, and the one that currently falls through to a
          language model.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              What the student wrote
            </span>
            <Input
              value={student}
              onChange={(event) => setStudent(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && compare(student, expected)}
              className="font-mono"
              placeholder="3/4"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              The answer key
            </span>
            <Input
              value={expected}
              onChange={(event) => setExpected(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && compare(student, expected)}
              className="font-mono"
              placeholder="0.75"
            />
          </label>
        </div>

        <Button onClick={() => compare(student, expected)} disabled={busy} className="mt-4">
          {busy ? "Deciding..." : "Compare"}
        </Button>

        {outcome && (
          <div
            className={`mt-4 rounded-md border p-4 ${
              !outcome.success
                ? "border-amber-200 bg-amber-50"
                : outcome.equivalent
                ? "border-emerald-200 bg-emerald-50"
                : "border-red-200 bg-red-50"
            }`}
          >
            {!outcome.success ? (
              <>
                <p className="font-medium text-amber-900">Could not decide</p>
                <p className="mt-1 text-sm text-amber-800">{outcome.error}</p>
              </>
            ) : (
              <>
                <p
                  className={`text-lg font-semibold ${
                    outcome.equivalent ? "text-emerald-900" : "text-red-900"
                  }`}
                >
                  {outcome.equivalent ? "Same answer" : "Different answers"}
                </p>
                <p
                  className={`mt-1 text-sm ${
                    outcome.equivalent ? "text-emerald-800" : "text-red-800"
                  }`}
                >
                  {BASIS_MEANING[outcome.basis ?? ""] ?? outcome.basis}
                  {elapsed !== null ? `, in ${elapsed}ms` : ""}
                </p>
              </>
            )}
          </div>
        )}
      </section>

      <section className="mt-6 space-y-5">
        {PRESETS.map((group) => (
          <div key={group.heading} className="rounded-lg border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">{group.heading}</h3>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${TODAY_STYLE[group.today]}`}
              >
                today: {TODAY_LABEL[group.today]}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{group.blurb}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {group.cases.map((preset) => (
                <button
                  key={`${preset.student}|${preset.expected}`}
                  onClick={() => runPreset(preset)}
                  title={preset.note}
                  className="rounded-md border bg-background px-3 py-2 text-left transition hover:border-foreground/30 hover:bg-accent"
                >
                  <span className="block font-mono text-sm">
                    {preset.student} <span className="text-muted-foreground">vs</span>{" "}
                    {preset.expected}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{preset.note}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="mt-6 grid gap-5 md:grid-cols-2">
        <div className="rounded-lg border bg-card p-5 shadow-sm">
          <h3 className="text-sm font-medium">Work out an answer key</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            A problem with an equals sign gets no key today, which is why the tutor cannot reliably
            set algebra.
          </p>
          <div className="mt-3 flex gap-2">
            <Input
              value={equation}
              onChange={(event) => setEquation(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && runSolve()}
              className="font-mono"
              placeholder="2x + 3 = 11"
            />
            <Button variant="secondary" onClick={runSolve}>
              Solve
            </Button>
          </div>
          {solved && (
            <p className="mt-3 rounded bg-muted px-3 py-2 font-mono text-sm">{solved}</p>
          )}
        </div>

        <div className="rounded-lg border bg-card p-5 shadow-sm">
          <h3 className="text-sm font-medium">Exact arithmetic</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            The current evaluator works in floating point, which is why keys had to be whole
            numbers. Here a third stays a third.
          </p>
          <div className="mt-3 flex gap-2">
            <Input
              value={expression}
              onChange={(event) => setExpression(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && runEvaluate()}
              className="font-mono"
              placeholder="1/3 + 1/6"
            />
            <Button variant="secondary" onClick={runEvaluate}>
              Evaluate
            </Button>
          </div>
          {evaluated && (
            <p className="mt-3 rounded bg-muted px-3 py-2 font-mono text-sm">{evaluated}</p>
          )}
        </div>
      </section>
    </div>
  );
}
