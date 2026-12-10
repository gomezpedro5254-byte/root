export type CvLang = 'it' | 'de' | 'fr' | 'en' | 'es'
export const CV_LANGS: readonly CvLang[] = ['it', 'de', 'fr', 'en', 'es']

export type CvTemplate = 'classic' | 'sidebar'
export const CV_TEMPLATES: readonly CvTemplate[] = ['classic', 'sidebar']

/** A job or a school. `text`: one bullet point per line. */
export interface CvEntry {
  id: string
  title: string
  org: string
  place: string
  from: string
  to: string
  text: string
}

export interface CvLanguage {
  id: string
  name: string
  level: string
}

export interface Cv {
  lang: CvLang
  template: CvTemplate
  accent: boolean
  name: string
  headline: string
  email: string
  phone: string
  address: string
  website: string
  /** Free lines: date of birth, nationality, permit… */
  personal: string
  /** '' or a JPEG data URL, already cropped to 4:5. */
  photo: string
  summary: string
  experience: CvEntry[]
  /** Side projects, open source, thesis… `org` = technologies, `place` = link. */
  projects: CvEntry[]
  education: CvEntry[]
  skills: string
  languages: CvLanguage[]
  extra: string
  updatedAt: number
}
