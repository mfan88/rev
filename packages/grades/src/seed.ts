import type { Category, Course, Item, PassRule } from './types.ts'

const items = (prefix: string, names: string[], weights?: number[]): Item[] =>
  names.map((name, k) => ({ id: `${prefix}-${k + 1}`, name, weight: weights?.[k], score: null }))

const one = (id: string, name: string): Item[] => [{ id: `${id}-1`, name, score: null }]

const rule = (categoryId: string, min: number, label: string): PassRule => ({
  id: `rule-${categoryId}-${min}`,
  categoryId,
  min,
  capAt: 48,
  label,
})

/** "At least 50% in each category worth 10% or more" (SE 3351, SE 3352). */
const categoryMinimums = (cats: Category[]) =>
  cats.filter((c) => c.weight >= 10).map((c) => rule(c.id, 50, `${c.name} 50% or more`))

const range = (label: string, n: number) => Array.from({ length: n }, (_, k) => `${label} ${k + 1}`)

const ece4436: Course = {
  id: 'ece4436',
  code: 'ECE 4436A',
  name: 'Networking: Principles, Protocols and Architecture',
  term: 'Fall 2026',
  color: '#0E7C86',
  target: 80,
  categories: [
    {
      id: 'ece4436-a12',
      name: 'Assignments 1–2',
      weight: 20,
      items: items('ece4436-a12', ['Assignment 1', 'Assignment 2']),
      note: 'Individual, equal weight',
    },
    {
      id: 'ece4436-a3',
      name: 'Assignment 3',
      weight: 10,
      items: one('ece4436-a3', 'Assignment 3'),
      note: 'Team assignment',
    },
    {
      id: 'ece4436-mid',
      name: 'Midterm exam',
      weight: 30,
      items: one('ece4436-mid', 'Midterm'),
      reweightTo: 'ece4436-final',
      note: 'If missed with documentation, its 30% moves to the final',
    },
    {
      id: 'ece4436-final',
      name: 'Final exam',
      weight: 40,
      items: one('ece4436-final', 'Final exam'),
      note: 'Must be 60% or more to pass',
    },
  ],
  rules: [rule('ece4436-final', 60, 'Final exam 60% or more')],
  bonus: {
    label: 'Attendance bonus',
    max: 2,
    value: 0,
    note: '0–3 lectures missed: +2%. 4–5 missed: +1%. 6 or more: none.',
  },
}

const se3309: Course = {
  id: 'se3309',
  code: 'SE 3309A',
  name: 'Database Management Systems',
  term: 'Fall 2026',
  color: '#7A3FC2',
  target: 80,
  categories: [
    {
      id: 'se3309-asg',
      name: 'Assignments',
      weight: 35,
      items: items(
        'se3309-asg',
        ['A1 · Requirements', 'A2 · Relational model', 'A3 · DBMS build', 'A4 · Web interface'],
        [5, 10, 10, 10],
      ),
      note: 'Group project: 5% + 10% + 10% + 10%',
    },
    {
      id: 'se3309-mid',
      name: 'Midterm test',
      weight: 20,
      items: one('se3309-mid', 'Midterm'),
      reweightTo: 'se3309-final',
      note: 'If missed and the department allows it, its 20% moves to the final',
    },
    {
      id: 'se3309-final',
      name: 'Final exam',
      weight: 45,
      items: one('se3309-final', 'Final exam'),
      note: 'Must be 50% or more to pass',
    },
  ],
  rules: [rule('se3309-final', 50, 'Final exam 50% or more')],
}

const se3310: Course = {
  id: 'se3310',
  code: 'SE 3310A',
  name: 'Theoretical Foundations of Software Engineering',
  term: 'Fall 2026',
  color: '#C2410C',
  target: 80,
  categories: [
    {
      id: 'se3310-asg',
      name: 'Assignments',
      weight: 25,
      items: items('se3310-asg', range('Assignment', 5)),
      note: '5 assignments, 5% each',
    },
    {
      id: 'se3310-mid',
      name: 'Midterm test',
      weight: 25,
      items: one('se3310-mid', 'Midterm'),
      reweightTo: 'se3310-final',
      note: 'If missed, its 25% moves to the final',
    },
    {
      id: 'se3310-final',
      name: 'Final exam',
      weight: 50,
      items: one('se3310-final', 'Final exam'),
      note: 'No minimum needed to pass',
    },
  ],
  rules: [],
}

const se3316: Course = {
  id: 'se3316',
  code: 'SE 3316A',
  name: 'Web Technology',
  term: 'Fall 2026',
  color: '#2F4FD6',
  target: 80,
  categories: [
    {
      id: 'se3316-quiz',
      name: 'Weekly quizzes',
      weight: 10,
      items: items('se3316-quiz', range('Quiz', 10)),
      dropLowest: 2,
      note: 'Best 8 of 10 count',
    },
    {
      id: 'se3316-lab',
      name: 'Laboratory',
      weight: 40,
      items: items(
        'se3316-lab',
        ['Lab 1 · HTML+CSS', 'Lab 2 · JavaScript', 'Lab 3 · REST API', 'Lab 4 · Full Stack'],
        [15, 10, 24, 51],
      ),
      note: 'Lab 1 15%, Lab 2 10%, Lab 3 24%, Lab 4 51% of the lab mark',
    },
    {
      id: 'se3316-mid',
      name: 'Midterm test',
      weight: 10,
      items: one('se3316-mid', 'Midterm'),
      shiftIfHigher: { to: 'se3316-final', share: 1 },
      note: 'If your final is higher, this 10% moves to the final',
    },
    {
      id: 'se3316-final',
      name: 'Final exam',
      weight: 40,
      items: one('se3316-final', 'Final exam'),
      note: 'Must be 50% or more to pass',
    },
  ],
  rules: [
    rule('se3316-final', 50, 'Final exam 50% or more'),
    rule('se3316-lab', 60, 'Lab average 60% or more'),
  ],
  outlineNotes: [
    'The outline gives the lab minimum as 50% in one place and 60% in another. This uses 60%.',
  ],
}

const se3351Cats: Category[] = [
  {
    id: 'se3351-inclass',
    name: 'In-class activities',
    weight: 5,
    items: [],
    note: 'Add each activity as it is graded',
  },
  { id: 'se3351-proj', name: 'Project assignments', weight: 25, items: [] },
  { id: 'se3351-tut', name: 'Tutorials', weight: 20, items: [] },
  { id: 'se3351-mid', name: 'Midterm exam', weight: 25, items: one('se3351-mid', 'Midterm') },
  { id: 'se3351-final', name: 'Final exam', weight: 25, items: one('se3351-final', 'Final exam') },
]
const se3351: Course = {
  id: 'se3351',
  code: 'SE 3351',
  name: 'Software Process & Project Management',
  term: 'Fall/Winter 2026–27',
  color: '#1F7A3F',
  target: 80,
  categories: se3351Cats,
  rules: categoryMinimums(se3351Cats),
  outlineNotes: ['Full-year course. Each part worth 10% or more needs 50% to pass.'],
}

const se3352Cats: Category[] = [
  { id: 'se3352-inclass', name: 'In-class activities', weight: 5, items: [] },
  { id: 'se3352-review', name: 'Review questions', weight: 5, items: [] },
  { id: 'se3352-proj', name: 'Group project', weight: 20, items: [] },
  { id: 'se3352-labs', name: 'Individual labs', weight: 20, items: [] },
  { id: 'se3352-mid', name: 'Midterm exam', weight: 25, items: one('se3352-mid', 'Midterm') },
  { id: 'se3352-final', name: 'Final exam', weight: 25, items: one('se3352-final', 'Final exam') },
]
const se3352: Course = {
  id: 'se3352',
  code: 'SE 3352',
  name: 'Requirements Analysis and Engineering',
  term: 'Fall/Winter 2026–27',
  color: '#9A3412',
  target: 80,
  categories: se3352Cats,
  rules: categoryMinimums(se3352Cats),
  outlineNotes: [
    'Full-year course. Each part worth 10% or more needs 50% to pass.',
    'The outline on file is labelled 2025–26. Check the weights against this year’s outline.',
  ],
}

const phys2300: Course = {
  id: 'phys2300',
  code: 'PHYS 2300B',
  name: 'Quantum Computation',
  term: 'Winter 2027',
  semester: 'Winter 2027',
  color: '#B4236A',
  target: 80,
  categories: [
    {
      id: 'phys2300-asg',
      name: 'Assignments',
      weight: 30,
      items: items('phys2300-asg', range('Assignment', 5)),
      dropLowest: 1,
      missedTo: 'phys2300-final',
      note: 'Best 4 of 5, 7.5% each. Each one short of 4 submitted moves 7.5% to the final',
    },
    {
      id: 'phys2300-mid1',
      name: 'Midterm I',
      weight: 15,
      items: one('phys2300-mid1', 'Midterm I'),
      reweightTo: 'phys2300-final',
      shiftIfHigher: { to: 'phys2300-final', share: 1 },
      note: 'Feb 1. Its 15% moves to the final if missed or if the final is higher',
    },
    {
      id: 'phys2300-mid2',
      name: 'Midterm II',
      weight: 15,
      items: one('phys2300-mid2', 'Midterm II'),
      reweightTo: 'phys2300-final',
      shiftIfHigher: { to: 'phys2300-final', share: 1 },
      note: 'Mar 10. Its 15% moves to the final if missed or if the final is higher',
    },
    {
      id: 'phys2300-final',
      name: 'Final exam',
      weight: 40,
      items: one('phys2300-final', 'Final exam'),
      note: 'Cumulative, April 12–30. No minimum needed to pass',
    },
  ],
  rules: [],
  outlineNotes: ['Final grades are rounded to the nearest whole number (74.5 rounds to 75).'],
}

export const seedCourses: Course[] = [se3316, ece4436, se3309, se3310, se3351, se3352, phys2300]

/**
 * Adds courses that were added to the seed data after the app was first used (e.g. a new semester).
 * `seeded` lists the seed ids already offered, so a course you deleted doesn't come back.
 * Older saves have no list; for them, the original six courses count as already offered.
 */
export function addNewSeeds(courses: Course[], seeded?: string[]): Course[] {
  const offered = new Set(seeded ?? ORIGINAL_SEED_IDS)
  const have = new Set(courses.map((c) => c.id))
  const extra = seedCourses
    .filter((c) => !offered.has(c.id) && !have.has(c.id))
    .map((c) => JSON.parse(JSON.stringify(c)) as Course)
  return extra.length ? [...courses, ...extra] : courses
}

const ORIGINAL_SEED_IDS = ['se3316', 'ece4436', 'se3309', 'se3310', 'se3351', 'se3352']
