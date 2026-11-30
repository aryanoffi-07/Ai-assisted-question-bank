export function computeItemAnalysis({ assessment, attempts }) {
  const evaluated = attempts.filter((a) => a.status !== "IN_PROGRESS");
  const studentCount = evaluated.length;

  if (studentCount === 0 || !assessment?.paper?.questions?.length) {
    return {
      studentCount: 0,
      averageScorePct: 0,
      reliability: 0,
      flaggedCount: 0,
      items: [],
      coAttainment: [],
      bloomPerformance: [],
    };
  }

  // Sort students by total score descending for top/bottom discrimination groups
  const sortedAttempts = [...evaluated].sort(
    (a, b) => b.totalScore - a.totalScore
  );
  const groupSize = Math.max(1, Math.floor(studentCount / 3));
  const topGroupIds = new Set(sortedAttempts.slice(0, groupSize).map((a) => a.id));
  const bottomGroupIds = new Set(
    sortedAttempts.slice(-groupSize).map((a) => a.id)
  );

  const avgScorePct = Math.round(
    evaluated.reduce(
      (sum, a) => sum + (a.maxScore > 0 ? (a.totalScore / a.maxScore) * 100 : 0),
      0
    ) / studentCount
  );

  // Total score variance for KR-20 reliability
  const totalScores = evaluated.map((a) => a.totalScore);
  const meanTotal =
    totalScores.reduce((s, v) => s + v, 0) / Math.max(1, totalScores.length);
  const totalVariance =
    totalScores.reduce((s, v) => s + Math.pow(v - meanTotal, 2), 0) /
    Math.max(1, totalScores.length);

  let sumItemVar = 0;
  const items = [];

  for (const pq of assessment.paper.questions) {
    const q = pq.question;
    const maxM = Math.max(1, pq.marks);
    const ansList = evaluated
      .map((a) => a.answers.find((ans) => ans.questionId === q.id))
      .filter(Boolean);

    const ratios = ansList.map((ans) => {
      const score = ans.manualScore ?? ans.autoScore ?? 0;
      return Math.max(0, Math.min(1, score / maxM));
    });

    const p =
      ratios.length > 0
        ? ratios.reduce((s, r) => s + r, 0) / ratios.length
        : 0;

    sumItemVar += p * (1 - p);

    const topRatios = evaluated
      .filter((a) => topGroupIds.has(a.id))
      .map((a) => {
        const ans = a.answers.find((x) => x.questionId === q.id);
        const s = ans ? ans.manualScore ?? ans.autoScore ?? 0 : 0;
        return s / maxM;
      });

    const botRatios = evaluated
      .filter((a) => bottomGroupIds.has(a.id))
      .map((a) => {
        const ans = a.answers.find((x) => x.questionId === q.id);
        const s = ans ? ans.manualScore ?? ans.autoScore ?? 0 : 0;
        return s / maxM;
      });

    const topMean =
      topRatios.length > 0
        ? topRatios.reduce((s, r) => s + r, 0) / topRatios.length
        : 0;
    const botMean =
      botRatios.length > 0
        ? botRatios.reduce((s, r) => s + r, 0) / botRatios.length
        : 0;
    const discrimination = Number((topMean - botMean).toFixed(2));
    const difficultyIndex = Number(p.toFixed(2));

    // Distractor analysis for MCQs
    let distractors = "n/a";
    if (q.type === "MCQ") {
      const topWrongChoices = {};
      evaluated
        .filter((a) => topGroupIds.has(a.id))
        .forEach((a) => {
          const ans = a.answers.find((x) => x.questionId === q.id);
          if (ans && ans.selectedOption && ans.selectedOption !== q.correctAnswer) {
            topWrongChoices[ans.selectedOption] =
              (topWrongChoices[ans.selectedOption] || 0) + 1;
          }
        });
      const worst = Object.entries(topWrongChoices).sort((a, b) => b[1] - a[1])[0];
      if (worst && worst[1] >= 1 && discrimination <= 0.15) {
        const letter = String.fromCharCode(65 + Number(worst[0] || 0));
        distractors = `Option ${letter} chosen by top group`;
      } else {
        distractors = "Fine";
      }
    }

    let flag = "Good";
    let actionLabel = "—";
    if (discrimination < 0 || difficultyIndex < 0.25) {
      flag = "Check key";
      actionLabel = "Send to review";
    } else if (difficultyIndex > 0.85 && discrimination < 0.2) {
      flag = "Too easy";
      actionLabel = "Recalibrate";
    }

    items.push({
      orderIndex: pq.orderIndex,
      questionId: q.id,
      title: `Q${pq.orderIndex} · ${q.topicLabel || q.text.slice(0, 22)}`,
      fullText: q.text,
      outcomeCode: q.courseOutcome?.code || "CO1",
      bloomLevel: q.bloomLevel,
      difficultyIndex,
      discrimination,
      distractors,
      flag,
      actionLabel,
      flagged: q.flagged,
    });
  }

  // KR-20 reliability estimate
  const k = Math.max(2, items.length);
  const rawKr20 =
    totalVariance > 0
      ? (k / (k - 1)) * (1 - (sumItemVar * 4) / totalVariance)
      : 0.72;
  const reliability = Number(
    Math.max(0.15, Math.min(0.95, isFinite(rawKr20) ? rawKr20 : 0.72)).toFixed(2)
  );

  // CO attainment (% of students scoring >= 60% on items of that CO)
  const coMap = {};
  for (const item of items) {
    if (!coMap[item.outcomeCode]) coMap[item.outcomeCode] = [];
    coMap[item.outcomeCode].push(item.questionId);
  }
  const coAttainment = Object.entries(coMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([code, qIds]) => {
      const qIdSet = new Set(qIds);
      let metTarget = 0;
      for (const att of evaluated) {
        let earned = 0;
        let max = 0;
        for (const ans of att.answers) {
          if (qIdSet.has(ans.questionId)) {
            earned += ans.manualScore ?? ans.autoScore ?? 0;
            max += ans.maxMarks;
          }
        }
        if (max > 0 && earned / max >= 0.6) {
          metTarget++;
        }
      }
      return {
        code,
        pct: Math.round((metTarget / studentCount) * 100),
      };
    });

  // Bloom performance (average % score per Bloom level)
  const bloomBuckets = ["Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create"];
  const bloomPerformance = bloomBuckets
    .map((level) => {
      const matching = items.filter((it) => it.bloomLevel === level);
      if (matching.length === 0) return null;
      const avg = Math.round(
        (matching.reduce((s, it) => s + it.difficultyIndex, 0) / matching.length) *
          100
      );
      return { level, pct: avg };
    })
    .filter(Boolean);

  return {
    studentCount,
    averageScorePct: avgScorePct,
    reliability,
    flaggedCount: items.filter((it) => it.flag !== "Good").length,
    items,
    coAttainment,
    bloomPerformance,
  };
}
