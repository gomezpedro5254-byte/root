import type { CvLang } from '../types'

/** Words printed on the CV itself, in the CV's language (not the interface language). */
export const CV_LABELS: Record<
  CvLang,
  { contact: string; profile: string; experience: string; projects: string; education: string; skills: string; languages: string; extra: string; present: string; title: string }
> = {
  it: { contact: 'Contatti', profile: 'Profilo', experience: 'Esperienza professionale', projects: 'Progetti', education: 'Formazione', skills: 'Competenze', languages: 'Lingue', extra: 'Altro', present: 'oggi', title: 'Curriculum vitae' },
  de: { contact: 'Kontakt', profile: 'Profil', experience: 'Berufserfahrung', projects: 'Projekte', education: 'Ausbildung', skills: 'Kompetenzen', languages: 'Sprachen', extra: 'Weiteres', present: 'heute', title: 'Lebenslauf' },
  fr: { contact: 'Contact', profile: 'Profil', experience: 'Expérience professionnelle', projects: 'Projets', education: 'Formation', skills: 'Compétences', languages: 'Langues', extra: 'Divers', present: 'aujourd’hui', title: 'Curriculum vitae' },
  en: { contact: 'Contact', profile: 'Profile', experience: 'Work experience', projects: 'Projects', education: 'Education', skills: 'Skills', languages: 'Languages', extra: 'Other', present: 'present', title: 'Curriculum vitae' },
  es: { contact: 'Contacto', profile: 'Perfil', experience: 'Experiencia laboral', projects: 'Proyectos', education: 'Formación', skills: 'Competencias', languages: 'Idiomas', extra: 'Otros', present: 'actualidad', title: 'Currículum vitae' },
}

/** "2019 – 2023", "03/2021 – oggi", "2018", "" */
export function period(from: string, to: string, lang: CvLang): string {
  const f = from.trim()
  const t = to.trim()
  if (!f && !t) return ''
  if (!f) return t
  return `${f} – ${t || CV_LABELS[lang].present}`
}

/** Skills typed one per line or separated by commas / semicolons. */
export function splitSkills(s: string): string[] {
  return s
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean)
}

export function bullets(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^\s*[-–•*·]\s*/, '').trim())
    .filter(Boolean)
}

export function contactLines(cv: { email: string; phone: string; address: string; website: string }): string[] {
  return [cv.email, cv.phone, cv.address, cv.website].map((s) => s.replace(/\s*\n\s*/g, ', ').trim()).filter(Boolean)
}

export function personalLines(personal: string): string[] {
  return personal
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}
