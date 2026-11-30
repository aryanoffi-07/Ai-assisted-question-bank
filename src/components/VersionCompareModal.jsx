"use client";

export default function VersionCompareModal({ selected, onClose }) {
  if (!selected) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-gray-200 max-w-2xl w-full p-6 shadow-xl space-y-4 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-gray-900">
            Version history comparison
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-gray-500 hover:text-gray-800"
          >
            Close
          </button>
        </div>
        {selected.versions?.length ? (
          <div className="space-y-3">
            {selected.versions.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-gray-200 bg-[#F7F4EE] p-4 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between font-semibold text-gray-900">
                  <span>
                    v{v.version} · {v.changeSummary}
                  </span>
                  <span className="text-gray-500">
                    {v.editedBy?.name} ({v.editedBy?.role})
                  </span>
                </div>
                <p className="text-gray-700">{v.text}</p>
                <p className="text-gray-500">
                  Bloom: {v.bloomLevel} · Difficulty: {v.difficulty}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            Only version v{selected.version} exists for this question.
          </p>
        )}
      </div>
    </div>
  );
}
