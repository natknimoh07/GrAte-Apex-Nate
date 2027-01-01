// An icon from GrAte Apex's own set for each feature, as its Study page gives its tiles.
const ICONS = {
  lessons: 'lesson', practice: 'edit', highYield: 'book', mock: 'timer', review: 'reinforce', flashcards: 'course', apexChallenge: 'challenge', daily: 'check', ai: 'sparkle', focus: 'clock', readiness: 'mastery',
  weakest: 'trend', spotter: 'eye', sprint: 'xp', pairs: 'connection', customQuiz: 'filter', scheduledMock: 'calendar', label: 'pin', drills: 'anatomy', tutor: 'mic', planner: 'calendar', simulations: 'physiology', starred: 'star',
  battles: 'swords', liveQuiz: 'play', groups: 'social', messages: 'comment', stumps: 'send', stories: 'camera', games: 'grid', goals: 'flag', feed: 'home', studyHome: 'learn', connect: 'social', explore: 'explore', profile: 'profile',
  videos: 'play', signLanguage: 'volume', atlas: 'anatomy', notes: 'edit', topicSummary: 'book', courseHome: 'course', conferences: 'announcement', progress: 'chart', achievements: 'achievement', wrapped: 'sparkle', suggested: 'profile',
};
export const featureIcon = (id) => ICONS[id] ?? 'dot';
