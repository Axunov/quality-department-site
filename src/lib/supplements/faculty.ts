import rubric from "./faculty-rubric.json";

export const academicYear = "2026/2027";
export const facultyRubric = rubric;
export const facultySections = ["teaching", "student", "research", "development", "personal"] as const;
export const maxFacultyScore = facultyRubric.reduce((sum, criterion) => sum + criterion.max, 0);
export type Scores = Record<string, number>;
export const evidenceUploads = "faculty-evaluation-files";

export function sectionScore(section: string, scores: Scores) {
  return facultyRubric.filter(item => item.section === section).reduce((sum, item) => sum + (scores[item.id] ?? 0), 0);
}

export function sectionMax(section: string) {
  return facultyRubric.filter(item => item.section === section).reduce((sum, item) => sum + item.max, 0);
}

export const allowedScoreChoices: Readonly<Record<string, readonly number[]>> = {
  "6": [0, 1, 3], "8": [0, 1, 2, 3], "11": [0, 1, 3, 5], "15": [0, 2, 3],
};

export const facultyBreakdown = {
  teaching_survey: [
    { id:"survey", max:3, label:{ru:"Опрос студентов",uz:"Talabalar soʻrovi",en:"Student survey"} },
    { id:"achievement", max:4, label:{ru:"Успеваемость",uz:"Oʻzlashtirish",en:"Student achievement"} },
  ],
  outreach: [
    { id:"plan", max:2, label:{ru:"Индивидуальный план",uz:"Individual reja",en:"Individual plan"} },
    { id:"rights", max:1, label:{ru:"Разъяснение правовых норм",uz:"Huquqiy tushuntirish",en:"Legal awareness"} },
    { id:"conduct", max:1, label:{ru:"Культура и этика",uz:"Madaniyat va odob",en:"Conduct and ethics"} },
    { id:"clubs", max:2, label:{ru:"Кружки и посещения",uz:"Toʻgarak va tashriflar",en:"Clubs and visits"} },
  ],
  publications: [
    { id:"quartile", max:9, label:{ru:"Статьи Q1–Q4",uz:"Q1–Q4 maqolalari",en:"Q1–Q4 articles"} },
    { id:"scopus", max:6, label:{ru:"Материалы конференций Scopus",uz:"Scopus konferensiya materiallari",en:"Scopus conference papers"} },
    { id:"oak", max:2, label:{ru:"Статьи в журналах ВАК",uz:"OAK jurnallaridagi maqolalar",en:"Recognized journal articles"} },
    { id:"monograph", max:3, label:{ru:"Монографии",uz:"Monografiyalar",en:"Monographs"} },
  ],
} as const;

export function totalFacultyScore(scores: Scores, defense = false, award = false) {
  const base = Object.values(scores).reduce((total,score) => total + score,0);
  return Math.min(maxFacultyScore, Math.round((base + (defense ? 3 : 0) + (award ? 4 : 0)) * 100) / 100);
}
