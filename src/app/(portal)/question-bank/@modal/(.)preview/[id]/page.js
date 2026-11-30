import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import StatusBadge from "@/components/StatusBadge";
import QuestionModalShell from "@/components/QuestionModalShell";

export default async function InterceptedQuestionPreviewModal({ params }) {
  const { id } = await params;
  const question = await prisma.question.findUnique({
    where: { id },
    include: {
      course: true,
      courseOutcome: true,
      author: { select: { name: true } },
    },
  });

  if (!question) notFound();

  let options = [];
  let codeConfig = {};
  try {
    options = JSON.parse(question.optionsJson || "[]");
    codeConfig = JSON.parse(question.codeConfigJson || "{}");
  } catch {}

  return (
    <QuestionModalShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={question.courseOutcome.code} variant="CO" />
            <StatusBadge value={question.bloomLevel} variant="BLOOM" />
            <StatusBadge value={question.difficulty} />
            <StatusBadge value={question.status} />
          </div>
          <span className="text-xs font-semibold text-gray-500">
            {question.marks} mark{question.marks > 1 ? "s" : ""} · v
            {question.version}
          </span>
        </div>

        <h2 className="text-lg font-bold text-gray-900 leading-snug">
          {question.text}
        </h2>

        {question.type === "MCQ" && options.length > 0 ? (
          <ul className="space-y-1.5 text-sm">
            {options.map((opt, idx) => (
              <li
                key={idx}
                className={`px-3 py-2 rounded-lg border ${
                  String(idx) === String(question.correctAnswer)
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900 font-medium"
                    : "bg-stone-50 border-gray-200 text-gray-700"
                }`}
              >
                {String.fromCharCode(65 + idx)}. {opt}
              </li>
            ))}
          </ul>
        ) : null}

        {question.type === "CODE" ? (
          <pre className="rounded-xl bg-[#0F172A] text-slate-100 p-4 text-xs font-mono overflow-x-auto">
            {codeConfig.starterCode || question.correctAnswer}
          </pre>
        ) : null}

        {question.explanation ? (
          <div className="rounded-lg bg-[#F7F4EE] border border-gray-200 p-3 text-xs text-gray-700">
            <span className="font-semibold">Marking scheme: </span>
            {question.explanation}
          </div>
        ) : null}

        <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span>
            {question.course.code} · {question.topicLabel} · Author:{" "}
            {question.author?.name}
          </span>
          <div className="flex gap-2">
            <Link
              href={`/question-bank/${question.id}/edit`}
              className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white font-medium hover:bg-[#1E40AF]"
            >
              Edit question
            </Link>
          </div>
        </div>
      </div>
    </QuestionModalShell>
  );
}
