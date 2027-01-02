import { en as kitEn, es as kitEs } from "@jsisques/react-kit/i18n";
import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import boardEn from "@/contexts/board/i18n/en.json";
import boardEs from "@/contexts/board/i18n/es.json";
import projectsEn from "@/contexts/projects/i18n/en.json";
import projectsEs from "@/contexts/projects/i18n/es.json";
import repositoriesEn from "@/contexts/repositories/i18n/en.json";
import repositoriesEs from "@/contexts/repositories/i18n/es.json";
import sharedEn from "@/shared/i18n/en.json";
import sharedEs from "@/shared/i18n/es.json";

// The texts of a context go under its name, so two contexts cannot collide.
const en = {
  ...sharedEn,
  board: boardEn,
  projects: projectsEn,
  repositories: repositoriesEn,
};
const es = {
  ...sharedEs,
  board: boardEs,
  projects: projectsEs,
  repositories: repositoriesEs,
};

i18n.on("languageChanged", () => {
  document.documentElement.lang = i18n.resolvedLanguage ?? "en";
});

// The resources are in the bundle, so the texts are ready before the first render.
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    initAsync: false,
    resources: {
      en: {
        translation: en,
        errors: {
          ...kitEn,
          ...sharedEn.errors,
          ...repositoriesEn.errors,
          ...boardEn.errors,
        },
      },
      es: {
        translation: es,
        errors: {
          ...kitEs,
          ...sharedEs.errors,
          ...repositoriesEs.errors,
          ...boardEs.errors,
        },
      },
    },
    supportedLngs: ["en", "es"],
    nonExplicitSupportedLngs: true,
    load: "languageOnly",
    fallbackLng: "en",
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
    },
    interpolation: { escapeValue: false },
  });
