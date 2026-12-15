"use client";

import { ExternalLink, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { isPdfUrl } from "../lib/format";

export function ProofModal({ url, onClose, title }) {
  const { t } = useLanguage();
  if (!url) return null;

  const isPdf = isPdfUrl(url);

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
          <h3 className="text-sm font-semibold text-gcc-text">
            {title || t.receiptProof}
          </h3>
          <div className="flex items-center gap-2">
            <a
              href={url}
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

        {isPdf ? (
          <iframe
            src={url}
            title={title || "PDF Document"}
            className="h-[70vh] w-full rounded-lg border border-gcc-border"
          />
        ) : (
          <img
            src={url}
            alt={title || "Receipt"}
            className="w-full rounded-lg object-contain"
          />
        )}
      </div>
    </div>
  );
}
