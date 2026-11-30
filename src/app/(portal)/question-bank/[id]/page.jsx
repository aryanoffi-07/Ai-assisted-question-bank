import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import StatusBadge from "@/components/StatusBadge";

export const metadata = {
  title: "Question Details",
};

export default async function QuestionDetailPage({ params }) {
  const { id } = await params;
  const question = await prisma.question.findUnique({
    where: { id },
    include: {
      course: true,
      courseOutcome: true,
      author: { select: { name: true, email: true } },
      versions: {
        include: { editedBy: { select: { name: true, role: true } } },
        orderBy: { version: "desc" },
      },
      comments: {
        include: { reviewer: { select: { name: true, role: true } } },
        orderBy: { createdAt: "desc" },
      },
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/question-bank"
            className="text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            ← Back to Question Bank
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">
            Question · {question.course.code} ({question.courseOutcome.code})
          </h1>
        </div>
        <Link
          href={`/question-bank/${question.id}/edit`}
          className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-medium"
        >
          Edit question
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={question.courseOutcome.code} variant="CO" />
            <StatusBadge value={question.bloomLevel} variant="BLOOM" />
            <StatusBadge value={question.difficulty} />
            <StatusBadge value={question.status} />
            <span className="ml-auto text-xs font-semibold text-gray-500">
              {question.type} · {question.marks} marks · v{question.version}
            </span>
          </div>

          <p className="text-base font-semibold text-gray-900 leading-relaxed">
            {question.text}
          </p>

          {question.type === "MCQ" && options.length > 0 ? (
            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div
                  key={idx}
                  className={`px-3.5 py-2.5 rounded-lg border text-sm ${
                    String(idx) === String(question.correctAnswer)
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900 font-medium"
                      : "bg-stone-50 border-gray-200 text-gray-700"
                  }`}
                >
                  {String.fromCharCode(65 + idx)}. {opt}
                </div>
              ))}
            </div>
          ) : null}

          {question.type === "CODE" ? (
            <div className="space-y-2">
              <pre className="rounded-xl bg-[#0F172A] text-slate-100 p-4 text-xs font-mono overflow-x-auto">
                {codeConfig.starterCode || question.correctAnswer}
              </pre>
            </div>
          ) : null}

          {question.explanation ? (
            <div className="rounded-xl bg-[#F7F4EE] border border-gray-200 p-4 text-xs sm:text-sm text-gray-700">
              <p className="font-semibold text-gray-900 mb-1">
                Explanation / Marking scheme
              </p>
              <p>{question.explanation}</p>
            </div>
          ) : null}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-gray-900">Version history</h2>
            {question.versions.length === 0 ? (
              <p className="text-xs text-gray-500">Initial version v1.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {question.versions.map((v) => (
                  <li
                    key={v.id}
                    className="border-l-2 border-[#1D4ED8] pl-3 py-1"
                  >
                    <p className="font-semibold text-gray-800">
                      v{v.version} · {v.changeSummary}
                    </p>
                    <p className="text-gray-500">{v.editedBy?.name}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-gray-900">
              Moderation comments
            </h2>
            {question.comments.length === 0 ? (
              <p className="text-xs text-gray-500">No review notes yet.</p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {question.comments.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-lg bg-stone-50 border border-gray-200 p-2.5"
                  >
                    <p className="font-semibold text-gray-800">
                      {c.reviewer?.name} ({c.action})
                    </p>
                    <p className="text-gray-600 mt-1">{c.comment}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
