/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { createContext, useContext, useEffect, useState } from "react";
import si from "../locales/si.json";
import en from "../locales/en.json";
import { createClient } from "../lib/supabase/client";

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("si");
  const [showPicker, setShowPicker] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    const saved = localStorage.getItem("gcc_language");
    if (saved === "si" || saved === "en") {
      setLangState(saved);
    } else {
      setShowPicker(true);
    }
  }, []);

  const setLang = async (newLang) => {
    setLangState(newLang);
    localStorage.setItem("gcc_language", newLang);
    setShowPicker(false);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("profiles")
        .update({ preferred_language: newLang })
        .eq("id", user.id);
    }
  };

  const localizedField = (siVal, enVal) => {
    if (lang === "en" && enVal && enVal.trim().length > 0) return enVal;
    return siVal || "";
  };

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, t: lang === "si" ? si : en, localizedField }}
    >
      {showPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-gcc-border bg-white p-6 text-center">
            <h2 className="mb-1 text-lg font-semibold text-gcc-text">භාෂාව තෝරන්න</h2>
            <p className="mb-5 text-sm text-gcc-muted">Select Language</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setLang("si")}
                className="min-h-[44px] rounded-xl bg-gcc-green px-4 py-2.5 text-sm font-medium text-white"
              >
                සිංහල (Sinhala)
              </button>
              <button
                onClick={() => setLang("en")}
                className="min-h-[44px] rounded-xl border border-gcc-border bg-white px-4 py-2.5 text-sm font-medium text-gcc-text hover:bg-gray-50"
              >
                English
              </button>
            </div>
          </div>
        </div>
      )}
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
};