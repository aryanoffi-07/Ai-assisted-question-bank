import crypto from "crypto";

export function cryptoShuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function computeBlueprintCoverage(rows, outcomes, totalMarks) {
  const allocatedMarks = rows.reduce(
    (sum, r) => sum + Number(r.quantity || 0) * Number(r.marksEach || 0),
    0
  );
  const totalQuestions = rows.reduce((sum, r) => sum + Number(r.quantity || 0), 0);

  const byOutcome = outcomes.map((co) => {
    const coMarks = rows
      .filter((r) => r.courseOutcomeId === co.id)
      .reduce(
        (sum, r) => sum + Number(r.quantity || 0) * Number(r.marksEach || 0),
        0
      );
    const share =
      allocatedMarks > 0 ? Math.round((coMarks / allocatedMarks) * 100) : 0;
    return {
      courseOutcomeId: co.id,
      code: co.code,
      title: co.title,
      marks: coMarks,
      share,
    };
  });

  return {
    allocatedMarks,
    totalQuestions,
    unallocatedMarks: Math.max(0, Number(totalMarks || 0) - allocatedMarks),
    byOutcome,
  };
}

export function selectQuestionsForBlueprint({
  rows,
  approvedPool,
  avoidLastTwoExams = true,
  setIndex = 0,
  excludeQuestionIds = [],
  extraPoolCount = 0,
}) {
  const excludedSet = new Set(excludeQuestionIds);
  const chosenIds = new Set();
  const selected = [];
  const warnings = [];

  // Prioritize questions NOT already assigned to other papers of this course, then unused questions
  const sortedPool = [...approvedPool].sort((a, b) => {
    const aExcl = excludedSet.has(a.id) ? 1 : 0;
    const bExcl = excludedSet.has(b.id) ? 1 : 0;
    if (aExcl !== bExcl) return aExcl - bExcl;

    if (avoidLastTwoExams && a.timesUsed !== b.timesUsed) {
      return a.timesUsed - b.timesUsed;
    }
    return a.id.localeCompare(b.id);
  });

  for (const row of rows) {
    const qty = Math.max(1, Number(row.quantity || 1));
    const marksEach = Math.max(1, Number(row.marksEach || 1));

    // Tier 1: exact match CO + Bloom + Difficulty + Type
    let candidates = sortedPool.filter(
      (q) =>
        !chosenIds.has(q.id) &&
        q.courseOutcomeId === row.courseOutcomeId &&
        q.bloomLevel === row.bloomLevel &&
        q.difficulty === row.difficulty &&
        q.type === row.questionType
    );

    // Tier 2: CO + Type
    if (candidates.length < qty) {
      const tier2 = sortedPool.filter(
        (q) =>
          !chosenIds.has(q.id) &&
          !candidates.some((c) => c.id === q.id) &&
          q.courseOutcomeId === row.courseOutcomeId &&
          q.type === row.questionType
      );
      candidates = [...candidates, ...tier2];
    }

    // Tier 3: same CO
    if (candidates.length < qty) {
      const tier3 = sortedPool.filter(
        (q) =>
          !chosenIds.has(q.id) &&
          !candidates.some((c) => c.id === q.id) &&
          q.courseOutcomeId === row.courseOutcomeId
      );
      candidates = [...candidates, ...tier3];
    }

    // Rotate starting offset by setIndex so Set B / Set C pick distinct questions where available
    if (candidates.length > qty && setIndex > 0) {
      const offset = setIndex % candidates.length;
      candidates = [
        ...candidates.slice(offset),
        ...candidates.slice(0, offset),
      ];
    }

    const picked = candidates.slice(0, qty);
    if (picked.length < qty) {
      warnings.push(
        `Shortage for ${row.questionType} (${row.bloomLevel}, ${row.difficulty}): needed ${qty}, found ${picked.length}.`
      );
    }

    for (const q of picked) {
      chosenIds.add(q.id);
      selected.push({
        question: q,
        marks: marksEach,
      });
    }
  }

  // Optionally add extra approved questions into the paper's Question Set (pool)
  if (extraPoolCount > 0) {
    const extras = sortedPool
      .filter((q) => !chosenIds.has(q.id))
      .slice(0, extraPoolCount);
    for (const q of extras) {
      chosenIds.add(q.id);
      selected.push({
        question: q,
        marks: q.marks || 1,
      });
    }
  }

  return { selected, warnings };
}

/**
 * Randomly picks `targetCount` questions from an isolated paper's Question Set
 * for an individual student attempt.
 * If blueprintRows are available and the pool is larger than targetCount,
 * satisfies CO quotas randomly first before filling remaining slots.
 */
export function pickRandomQuestionsFromSet({
  paperQuestions,
  blueprintRows = [],
  targetCount = 0,
}) {
  const pool = [...paperQuestions];
  if (pool.length === 0) return [];

  const desiredCount =
    targetCount > 0 ? Math.min(targetCount, pool.length) : pool.length;

  if (desiredCount >= pool.length) {
    return cryptoShuffle(pool);
  }

  const pickedIds = new Set();
  const picked = [];

  if (blueprintRows.length > 0) {
    // Shuffle the pool once so each CO quota draws randomly
    const shuffledPool = cryptoShuffle(pool);

    for (const row of blueprintRows) {
      if (picked.length >= desiredCount) break;
      const quota = Math.max(1, Number(row.quantity || 1));
      let takenForRow = 0;

      // Exact CO + Type match first
      for (const pq of shuffledPool) {
        if (takenForRow >= quota || picked.length >= desiredCount) break;
        if (
          !pickedIds.has(pq.id) &&
          pq.question.courseOutcomeId === row.courseOutcomeId &&
          pq.question.type === row.questionType
        ) {
          pickedIds.add(pq.id);
          picked.push(pq);
          takenForRow++;
        }
      }

      // Fallback: same CO
      for (const pq of shuffledPool) {
        if (takenForRow >= quota || picked.length >= desiredCount) break;
        if (
          !pickedIds.has(pq.id) &&
          pq.question.courseOutcomeId === row.courseOutcomeId
        ) {
          pickedIds.add(pq.id);
          picked.push(pq);
          takenForRow++;
        }
      }
    }
  }

  // Fill remaining slots up to desiredCount randomly from leftover pool
  if (picked.length < desiredCount) {
    const leftovers = cryptoShuffle(pool.filter((pq) => !pickedIds.has(pq.id)));
    for (const pq of leftovers) {
      if (picked.length >= desiredCount) break;
      pickedIds.add(pq.id);
      picked.push(pq);
    }
  }

  return cryptoShuffle(picked);
}
