// The parts of the app the main app counts (src/data/usage-rules.ts and feature-use-rules.ts there).
// `path` is the page each opens, for "What they open next". Add a line when the main app adds a feature.
export const COUNTING_SINCE = '2027-01-01'; // the day the names were added to Google Analytics, which counts from then
export const FEW = 5; // a group smaller than this is never shown

const list = [
  ['lessons', 'Lessons', '/learn/lesson'], ['practice', 'Practice questions', '/learn/hb-practice'], ['highYield', 'Past questions (High Yield)', '/learn/past-questions'],
  ['mock', 'Mock exams', '/learn/mock-exam'], ['review', 'Spaced review', '/learn/review'], ['flashcards', 'Flashcards', '/learn/flashcards'],
  ['apexChallenge', 'Apex Challenge', '/learn/apex'], ['daily', 'Daily 10'], ['ai', 'Apex AI', '/learn/chat'], ['focus', 'Focus timer', '/learn/focus'],
  ['readiness', 'Exam readiness', '/learn/readiness'], ['weakest', 'Your weakest 20'], ['spotter', 'Spotter', '/learn/spotter'], ['sprint', '2-minute sprint'],
  ['pairs', 'Confused pairs'], ['customQuiz', 'Custom quiz', '/learn/custom-quiz'], ['scheduledMock', 'Scheduled mocks', '/learn/mocks'], ['label', 'Label a diagram', '/learn/label'],
  ['drills', 'Anatomy drills', '/learn/anatomy-drills'], ['tutor', 'Voice tutor', '/learn/tutor'], ['planner', 'Timetable and plans', '/learn/planner'],
  ['simulations', 'Simulations', '/learn/simulation'], ['starred', 'Starred questions', '/learn/starred'], ['battles', 'XP battles', '/social/battle'],
  ['liveQuiz', 'Live Quiz', '/live'], ['groups', 'Study groups', '/social/groups'], ['messages', 'Messages', '/social/messages'], ['stumps', 'Stamp a friend'],
  ['stories', 'Stories'], ['games', 'Games', '/games'], ['goals', 'Goals', '/goals'],
  ['feed', 'Feed', '/', 1], ['studyHome', 'Study page', '/learn', 1], ['connect', 'Connect page', '/social', 1], ['explore', 'Explore page', '/explore', 1], ['profile', 'You page', '/profile', 1],
  ['videos', 'Videos', '/explore/videos'], ['signLanguage', 'Sign language', '/learn/sign-language'], ['atlas', '3D atlas'], ['notes', 'Lesson notes', '/learn/notes'],
  ['topicSummary', 'Topic summary', '/learn/topic-summary'], ['courseHome', 'Course pages', '/learn/hb-course', 1], ['conferences', 'Conferences', '/social/conferences'],
  ['progress', 'Progress', '/progress'], ['achievements', 'Achievements', '/achievements'], ['wrapped', 'Apex Wrapped', '/wrapped'], ['suggested', 'Suggested people', '/suggested'],
];
/** `place`: a page people pass through (Feed, Study), kept apart from things they choose to use. */
export const FEATURES = list.map(([id, name, path = null, place = 0]) => ({ id, name, path, place: Boolean(place) }));
export const featureById = (id) => FEATURES.find((item) => item.id === id) ?? null;

const MORE_PATHS = { '/learn/hb-lesson': 'Lessons', '/learn/quiz': 'A quiz', '/learn/results': 'Quiz results', '/learn/topic': 'Course pages', '/explore/watch': 'Videos', '/watch': 'Videos', '/learn/lesson-videos': 'Videos', '/learn/sign-lesson': 'Sign language', '/live/host': 'Live Quiz', '/social/group': 'Study groups', '/social/message': 'Messages', '/social/friends': 'Friends', '/learn/mock-session': 'Scheduled mocks', '/settings': 'Settings' };
/** A page's name, never its address: an address that isn't known here is "Another page". */
export function pageName(path) {
  const clean = String(path ?? '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (clean.startsWith('/games')) return 'Games';
  return FEATURES.find((item) => item.path === clean)?.name ?? MORE_PATHS[clean] ?? 'Another page';
}
