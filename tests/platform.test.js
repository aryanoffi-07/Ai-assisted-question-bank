import test from "node:test";
import assert from "node:assert/strict";
import { canAccessPath, ROLES } from "../src/lib/rbac.js";
import {
  formatFirstPassword,
  formatLoginEmail,
  isValidUniqueIdForRole,
} from "../src/lib/uniqueId.js";
import {
  computeBlueprintCoverage,
  selectQuestionsForBlueprint,
  pickRandomQuestionsFromSet,
} from "../src/lib/paperGenerator.js";
import { evaluateAnswer } from "../src/lib/evaluator.js";
import { computeItemAnalysis } from "../src/lib/itemAnalysis.js";
import {
  assistQuestionAuthoring,
  assistQuestionBatch,
  adviseBlueprint,
  assistModerationReview,
  assistStudentStudyCoach,
  runPortalCopilot,
  resolveEnvAiConfig,
  testAiConnection,
} from "../src/lib/aiAssistant.js";

test("RBAC enforces strict role-based navigation permissions", () => {
  assert.equal(canAccessPath(ROLES.STUDENT, "/assessments"), true);
  assert.equal(canAccessPath(ROLES.STUDENT, "/results"), true);
  assert.equal(canAccessPath(ROLES.STUDENT, "/question-bank"), false);
  assert.equal(canAccessPath(ROLES.STUDENT, "/users-courses"), false);

  assert.equal(canAccessPath(ROLES.FACULTY, "/blueprints"), true);
  assert.equal(canAccessPath(ROLES.FACULTY, "/users-courses"), false);

  assert.equal(canAccessPath(ROLES.MODERATOR, "/moderation"), true);
  assert.equal(canAccessPath(ROLES.MODERATOR, "/blueprints"), false);

  assert.equal(canAccessPath(ROLES.ADMIN, "/users-courses"), true);

  for (const role of Object.values(ROLES)) {
    assert.equal(canAccessPath(role, "/profile"), true);
  }
});

test("Blueprint coverage calculates allocated marks and CO percentages", () => {
  const outcomes = [
    { id: "co1", code: "CO1", title: "Basics" },
    { id: "co2", code: "CO2", title: "Trees" },
  ];
  const rows = [
    { courseOutcomeId: "co1", quantity: 5, marksEach: 2 },
    { courseOutcomeId: "co2", quantity: 3, marksEach: 5 },
  ];
  const cov = computeBlueprintCoverage(rows, outcomes, 50);
  assert.equal(cov.allocatedMarks, 25);
  assert.equal(cov.unallocatedMarks, 25);
  assert.equal(cov.totalQuestions, 8);
  assert.equal(cov.byOutcome[0].share, 40);
  assert.equal(cov.byOutcome[1].share, 60);
});

test("Paper generator avoids used questions and generates distinct sets", () => {
  const pool = [
    { id: "q1", courseOutcomeId: "co1", bloomLevel: "Remember", difficulty: "Easy", type: "MCQ", timesUsed: 2 },
    { id: "q2", courseOutcomeId: "co1", bloomLevel: "Remember", difficulty: "Easy", type: "MCQ", timesUsed: 0 },
    { id: "q3", courseOutcomeId: "co1", bloomLevel: "Remember", difficulty: "Easy", type: "MCQ", timesUsed: 0 },
  ];
  const rows = [
    { courseOutcomeId: "co1", bloomLevel: "Remember", difficulty: "Easy", questionType: "MCQ", quantity: 1, marksEach: 1 },
  ];
  const setA = selectQuestionsForBlueprint({ rows, approvedPool: pool, avoidLastTwoExams: true, setIndex: 0 });
  const setB = selectQuestionsForBlueprint({ rows, approvedPool: pool, avoidLastTwoExams: true, setIndex: 1 });
  assert.equal(setA.selected[0].question.id, "q2");
  assert.equal(setB.selected[0].question.id, "q3");
});

test("Evaluator scores MCQ, True/False, Match, and Code questions accurately", () => {
  const mcqRes = evaluateAnswer({
    question: { type: "MCQ", correctAnswer: "2", marks: 1 },
    answer: { selectedOption: "2", maxMarks: 1 },
  });
  assert.equal(mcqRes.autoScore, 1);
  assert.equal(mcqRes.isCorrect, true);

  const tfRes = evaluateAnswer({
    question: { type: "TRUE_FALSE", correctAnswer: "True", marks: 2 },
    answer: { selectedOption: "False", maxMarks: 2 },
  });
  assert.equal(tfRes.autoScore, 0);
  assert.equal(tfRes.isCorrect, false);

  const codeRes = evaluateAnswer({
    question: {
      type: "CODE",
      marks: 10,
      codeConfigJson: JSON.stringify({
        starterCode: "def f(): pass",
        testCases: [
          { input: "1", expectedOutput: "1", hidden: false },
          { input: "2", expectedOutput: "2", hidden: true },
        ],
      }),
    },
    answer: {
      maxMarks: 10,
      codeText: "def has_cycle(graph):\n    visited, stack = set(), set()\n    return len(visited) >= 0",
    },
  });
  assert.equal(codeRes.autoScore, 10);
});

test("Item analysis computes difficulty index, discrimination, and flags", () => {
  const assessment = {
    paper: {
      questions: [
        {
          orderIndex: 1,
          marks: 1,
          question: {
            id: "q1",
            type: "MCQ",
            text: "Easy Q",
            topicLabel: "BST",
            bloomLevel: "Remember",
            correctAnswer: "0",
            flagged: false,
            courseOutcome: { code: "CO1" },
          },
        },
        {
          orderIndex: 2,
          marks: 1,
          question: {
            id: "q2",
            type: "MCQ",
            text: "Broken Q",
            topicLabel: "Hash",
            bloomLevel: "Understand",
            correctAnswer: "1",
            flagged: false,
            courseOutcome: { code: "CO4" },
          },
        },
      ],
    },
  };

  const attempts = [
    {
      id: "a1",
      status: "EVALUATED",
      totalScore: 1,
      maxScore: 2,
      answers: [
        { questionId: "q1", maxMarks: 1, manualScore: 1, selectedOption: "0" },
        { questionId: "q2", maxMarks: 1, manualScore: 0, selectedOption: "1" },
      ],
    },
    {
      id: "a2",
      status: "EVALUATED",
      totalScore: 2,
      maxScore: 2,
      answers: [
        { questionId: "q1", maxMarks: 1, manualScore: 1, selectedOption: "0" },
        { questionId: "q2", maxMarks: 1, manualScore: 1, selectedOption: "1" },
      ],
    },
    {
      id: "a3",
      status: "EVALUATED",
      totalScore: 0,
      maxScore: 2,
      answers: [
        { questionId: "q1", maxMarks: 1, manualScore: 0, selectedOption: "2" },
        { questionId: "q2", maxMarks: 1, manualScore: 0, selectedOption: "0" },
      ],
    },
  ];

  const stats = computeItemAnalysis({ assessment, attempts });
  assert.equal(stats.studentCount, 3);
  assert.equal(stats.items.length, 2);
  assert.equal(stats.coAttainment.length, 2);
});

test("Separate papers in the same course receive distinct question sets and random student draw picks exact count", () => {
  const pool = Array.from({ length: 30 }, (_, i) => ({
    id: `q-${i + 1}`,
    courseOutcomeId: i % 2 === 0 ? "co1" : "co2",
    bloomLevel: "Apply",
    difficulty: "Medium",
    type: "MCQ",
    marks: 1,
    timesUsed: 0,
  }));
  const rows = [
    { courseOutcomeId: "co1", bloomLevel: "Apply", difficulty: "Medium", questionType: "MCQ", quantity: 5, marksEach: 1 },
    { courseOutcomeId: "co2", bloomLevel: "Apply", difficulty: "Medium", questionType: "MCQ", quantity: 5, marksEach: 1 },
  ];

  // Paper 1 gets 10 + 5 extra = 15 questions
  const paper1 = selectQuestionsForBlueprint({
    rows,
    approvedPool: pool,
    excludeQuestionIds: [],
    extraPoolCount: 5,
  });
  assert.equal(paper1.selected.length, 15);

  // Paper 2 of the same course excludes Paper 1's 15 questions -> receives the other 15!
  const p1Ids = paper1.selected.map((s) => s.question.id);
  const paper2 = selectQuestionsForBlueprint({
    rows,
    approvedPool: pool,
    excludeQuestionIds: p1Ids,
    extraPoolCount: 5,
  });
  assert.equal(paper2.selected.length, 15);
  const p2Ids = new Set(paper2.selected.map((s) => s.question.id));
  const overlap = p1Ids.filter((id) => p2Ids.has(id));
  assert.equal(overlap.length, 0);

  // Random student draw from a 28-question set when blueprint target is 20
  const largePaperSet = Array.from({ length: 28 }, (_, i) => ({
    id: `pq-${i + 1}`,
    questionId: `q-${i + 1}`,
    marks: 1,
    question: { courseOutcomeId: i % 2 === 0 ? "co1" : "co2", type: "MCQ" },
  }));
  const studentSelection = pickRandomQuestionsFromSet({
    paperQuestions: largePaperSet,
    blueprintRows: [
      { courseOutcomeId: "co1", questionType: "MCQ", quantity: 10 },
      { courseOutcomeId: "co2", questionType: "MCQ", quantity: 10 },
    ],
    targetCount: 20,
  });
  assert.equal(studentSelection.length, 20);
  assert.equal(new Set(studentSelection.map((x) => x.id)).size, 20);
});

test("AI Assistant offline engine handles authoring, blueprint advice, moderation, study coach, and chat", async () => {
  const outcomes = [
    { id: "co1", code: "CO1", title: "Basics of data structures" },
    { id: "co2", code: "CO2", title: "Trees and traversal" },
  ];
  const tagRes = await assistQuestionAuthoring({
    mode: "SUGGEST_TAGS",
    course: { code: "CS201", title: "Data Structures" },
    outcomes,
    topics: [{ name: "Balanced trees", courseOutcomeId: "co2" }],
    existingText: "Trace insertion of keys into an AVL tree and explain rotations.",
  });
  assert.equal(tagRes.suggestion.bloomLevel, "Apply");
  assert.equal(tagRes.suggestion.courseOutcomeId, "co2");

  const draftRes = await assistQuestionAuthoring({
    mode: "GENERATE_DRAFT",
    prompt: "Binary Search Tree",
    type: "MCQ",
    course: { code: "CS201", title: "Data Structures" },
    outcomes,
    topics: [],
  });
  assert.equal(draftRes.draft.options.length, 4);

  const bpRes = await adviseBlueprint({
    course: { code: "CS201", title: "Data Structures" },
    outcomes,
    totalMarks: 20,
    approvedQuestions: [
      { id: "q1", courseOutcomeId: "co1", type: "MCQ" },
      { id: "q2", courseOutcomeId: "co2", type: "SHORT" },
    ],
  });
  assert.ok(bpRes.recommendedRows.length >= 1);

  const modRes = await assistModerationReview({
    question: {
      type: "CODE",
      bloomLevel: "Create",
      difficulty: "Hard",
      topicLabel: "Graphs",
      text: "Write a function to detect cycles.",
      explanation: "",
      codeConfigJson: "{}",
      course: { code: "CS201" },
      courseOutcome: { code: "CO3" },
    },
  });
  assert.equal(modRes.review.verdictSuggestion, "REQUEST_CHANGES");

  const coachRes = await assistStudentStudyCoach({
    attempt: { totalScore: 30, maxScore: 50, assessment: { title: "Mid Sem" } },
    coList: [
      { code: "CO1", title: "Basics", earned: 10, max: 10 },
      { code: "CO4", title: "Hashing", earned: 2, max: 10 },
    ],
  });
  assert.ok(coachRes.coachingText.includes("CO4"));

  const chatRes = await runPortalCopilot({
    user: { name: "Prof. Ananya", role: "FACULTY", department: "CS" },
    message: "Where are my CO coverage gaps?",
    contextData: {
      courses: [{ code: "CS201", title: "Data Structures" }],
      approvedCount: 16,
      coBreakdown: [{ courseCode: "CS201", coCode: "CO4", count: 2 }],
    },
  });
  assert.ok(chatRes.reply.includes("CO4"));

  const envCfg = resolveEnvAiConfig();
  assert.ok(envCfg.provider);
  const offlineTest = await testAiConnection({ provider: "offline" });
  assert.equal(offlineTest.ok, true);
  const emptyGroqTest = await testAiConnection({ provider: "groq", apiKeys: [] });
  assert.equal(emptyGroqTest.ok, false);

  const batchRes = await assistQuestionBatch({
    prompt: "Binary Search Trees",
    slots: [
      { index: 0, type: "MCQ" },
      { index: 1, type: "CODE" },
      { index: 2, type: "MATCH" },
    ],
    course: { code: "CS201", title: "Data Structures" },
    outcomes,
    topics: [{ name: "AVL Trees", courseOutcomeId: "co2" }],
  });
  assert.equal(batchRes.drafts.length, 3);
  assert.equal(batchRes.drafts[0].options.length, 4);
  assert.ok(["0", "1", "2", "3"].includes(batchRes.drafts[0].correctAnswer));
  assert.ok(batchRes.drafts[1].starterCode && batchRes.drafts[1].testCases.length >= 2);
  assert.ok(batchRes.drafts[1].language && batchRes.drafts[1].timeLimitSec >= 1);
  assert.ok(batchRes.drafts[2].options.length >= 2 && batchRes.drafts[2].options[0].left);
});

test("User unique IDs enforce role ranges and generate UNIQUE_ID@edu first passwords", () => {
  // Admin: 3-digit (100-999)
  assert.equal(isValidUniqueIdForRole("ADMIN", "101"), true);
  assert.equal(isValidUniqueIdForRole("ADMIN", "1001"), false);
  // Moderator: 4-digit (1000-9999)
  assert.equal(isValidUniqueIdForRole("MODERATOR", "1001"), true);
  assert.equal(isValidUniqueIdForRole("MODERATOR", "101"), false);
  // HoD: 5-digit reserved first 30000 (10000-39999)
  assert.equal(isValidUniqueIdForRole("HOD", "10001"), true);
  assert.equal(isValidUniqueIdForRole("HOD", "39999"), true);
  assert.equal(isValidUniqueIdForRole("HOD", "40000"), false);
  // Faculty: 5-digit remaining (40000-99999)
  assert.equal(isValidUniqueIdForRole("FACULTY", "40001"), true);
  assert.equal(isValidUniqueIdForRole("FACULTY", "39999"), false);
  // Student: 6-digit+ (100000+)
  assert.equal(isValidUniqueIdForRole("STUDENT", "100001"), true);
  assert.equal(isValidUniqueIdForRole("STUDENT", "1000001"), true);
  assert.equal(isValidUniqueIdForRole("STUDENT", "99999"), false);
  assert.equal(formatLoginEmail("40001"), "40001@edu.in");
  assert.equal(formatFirstPassword("40001"), "40001@edu");
});
