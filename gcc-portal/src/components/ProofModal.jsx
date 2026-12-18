/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { isPdfUrl } from "../lib/format";

export function ProofModal({ url, urls, onClose, title }) {
  const { t } = useLanguage();
  const list = Array.isArray(urls) && urls.length > 0 ? urls : url ? [url] : [];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [url, urls]);

  if (list.length === 0) return null;

  const currentUrl = list[activeIndex] || list[0];
  const isPdf = isPdfUrl(currentUrl);
  const hasMultiple = list.length > 1;

  const goPrev = () =>
    setActiveIndex((prev) => (prev - 1 + list.length) % list.length);
  const goNext = () =>
    setActiveIndex((prev) => (prev + 1) % list.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl border border-gcc-border bg-white p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-gcc-text">
              {title || t.receiptProof}
            </h3>
            {hasMultiple && (
              <span className="rounded-md bg-gcc-bg px-2 py-0.5 text-[11px] font-semibold text-gcc-muted tabular-nums">
                {activeIndex + 1} / {list.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={currentUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-gcc-border px-3 text-xs font-medium text-gcc-green hover:bg-gray-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t.openFile}
            </a>
            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gcc-border text-gcc-muted hover:bg-gray-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative">
          {isPdf ? (
            <iframe
              src={currentUrl}
              title={title || "PDF Document"}
              className="h-[70vh] w-full rounded-lg border border-gcc-border"
            />
          ) : (
            <img
              src={currentUrl}
              alt={title || "Receipt"}
              className="w-full rounded-lg object-contain"
            />
          )}

          {hasMultiple && (
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={goPrev}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-gcc-border bg-white px-3 text-xs font-medium text-gcc-text hover:bg-gray-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <div className="flex gap-1.5 overflow-x-auto py-1">
                {list.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`h-2.5 w-2.5 rounded-full transition ${
                      idx === activeIndex ? "bg-gcc-green" : "bg-gcc-border"
                    }`}
                    aria-label={`View file ${idx + 1}`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={goNext}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-gcc-border bg-white px-3 text-xs font-medium text-gcc-text hover:bg-gray-50"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}