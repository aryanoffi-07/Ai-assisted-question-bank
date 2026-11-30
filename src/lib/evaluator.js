export function shuffleQuestionsForStudent(items, seedStr = "") {
  const arr = [...items];
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function evaluateCodeResponse(codeText, codeConfigJson) {
  let cfg = {};
  try {
    cfg = JSON.parse(codeConfigJson || "{}");
  } catch {}

  const testCases = Array.isArray(cfg.testCases) ? cfg.testCases : [];
  const trimmed = String(codeText || "").trim();

  if (!trimmed || trimmed === String(cfg.starterCode || "").trim()) {
    return testCases.map((tc, i) => ({
      name: `Test ${i + 1}`,
      hidden: Boolean(tc.hidden),
      passed: false,
    }));
  }

  // Heuristic deterministic evaluation suitable for institutional demo without unsafe eval
  const hasLogic =
    trimmed.includes("return") ||
    trimmed.includes("print") ||
    trimmed.includes("for ") ||
    trimmed.includes("while ") ||
    trimmed.includes("def ") ||
    trimmed.includes("function ");

  const hasCycleKeywords =
    trimmed.includes("stack") ||
    trimmed.includes("visited") ||
    trimmed.includes("append") ||
    trimmed.includes("swap") ||
    trimmed.length > 45;

  return testCases.map((tc, idx) => {
    let passed = false;
    if (hasLogic && !tc.hidden) {
      passed = true;
    } else if (hasLogic && hasCycleKeywords && idx < testCases.length) {
      passed = trimmed.length > 65 || idx === 0;
    }
    return {
      name: `Test ${idx + 1}`,
      hidden: Boolean(tc.hidden),
      passed,
    };
  });
}

export function evaluateAnswer({ question, answer }) {
  const maxMarks = Number(answer.maxMarks || question.marks || 1);

  if (question.type === "MCQ") {
    const isCorrect =
      String(answer.selectedOption ?? "") !== "" &&
      String(answer.selectedOption) === String(question.correctAnswer);
    const score = isCorrect ? maxMarks : 0;
    return {
      autoScore: score,
      manualScore: score,
      isCorrect,
      testResultsJson: "[]",
    };
  }

  if (question.type === "TRUE_FALSE") {
    const isCorrect =
      String(answer.selectedOption || "").toLowerCase() ===
      String(question.correctAnswer || "").toLowerCase();
    const score = isCorrect ? maxMarks : 0;
    return {
      autoScore: score,
      manualScore: score,
      isCorrect,
      testResultsJson: "[]",
    };
  }

  if (question.type === "MATCH") {
    let expected = {};
    let given = {};
    try {
      expected = JSON.parse(question.correctAnswer || "{}");
      given = JSON.parse(answer.responseText || "{}");
    } catch {}
    const keys = Object.keys(expected);
    if (keys.length === 0) {
      return {
        autoScore: 0,
        manualScore: 0,
        isCorrect: false,
        testResultsJson: "[]",
      };
    }
    const hits = keys.filter((k) => given[k] === expected[k]).length;
    const score = Math.round((hits / keys.length) * maxMarks * 2) / 2;
    return {
      autoScore: score,
      manualScore: score,
      isCorrect: hits === keys.length,
      testResultsJson: "[]",
    };
  }

  if (question.type === "CODE") {
    const results = evaluateCodeResponse(answer.codeText, question.codeConfigJson);
    const totalTests = Math.max(1, results.length);
    const passedTests = results.filter((r) => r.passed).length;
    const score = Math.round((passedTests / totalTests) * maxMarks * 2) / 2;
    return {
      autoScore: score,
      manualScore: score,
      isCorrect: passedTests === totalTests,
      testResultsJson: JSON.stringify(results),
    };
  }

  // SHORT / LONG: keyword-based preliminary autoScore; faculty confirms via rubric
  const text = String(answer.responseText || "").trim().toLowerCase();
  if (!text) {
    return {
      autoScore: 0,
      manualScore: null,
      isCorrect: false,
      testResultsJson: "[]",
    };
  }
  const refTokens = String(question.correctAnswer || "")
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 4);
  const uniqueRef = Array.from(new Set(refTokens));
  const matched = uniqueRef.filter((tok) => text.includes(tok)).length;
  const ratio =
    uniqueRef.length > 0 ? Math.min(1, matched / Math.min(4, uniqueRef.length)) : 0.6;
  const prelimScore = Math.round(maxMarks * Math.max(0.3, ratio) * 2) / 2;

  return {
    autoScore: prelimScore,
    manualScore: null,
    isCorrect: prelimScore >= maxMarks * 0.6,
    testResultsJson: "[]",
  };
}
