import { ExplorerProfile, PROFILE_REGISTRY, KEYWORD_GROUPS } from './ExplorerProfile.js'

const KEYWORD_SCORING = Object.entries(KEYWORD_GROUPS).map(([segment, keywords]) => ({
  segment,
  keywords: keywords.map((k) => k.toLowerCase()),
}))

const NOTE_FOCUS_HINTS = {
  foodie: ['taste', 'flavour', 'menu', 'chef', 'dish', 'cocktail'],
  culture: ['exhibition', 'curation', 'installation', 'performance', 'history'],
  nightlife: ['night', 'late', 'dj', 'gig', 'after hours'],
  nature: ['nature', 'quiet', 'sunset', 'walk', 'fresh air'],
  family: ['kids', 'family', 'play', 'interactive', 'learning'],
}

const BASELINE_SEGMENTS = ['foodie', 'culture', 'nightlife', 'nature', 'shopping', 'family']

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export const analyseVisitAffinities = (visits = []) => {
  const counters = Object.fromEntries(BASELINE_SEGMENTS.map((segment) => [segment, 0]))
  if (!Array.isArray(visits)) return counters

  for (const visit of visits) {
    const haystack = [
      visit.place || '',
      visit.notes || '',
      Array.isArray(visit.tags) ? visit.tags.join(' ') : '',
    ]
      .join(' ')
      .toLowerCase()

    for (const entry of KEYWORD_SCORING) {
      if (entry.keywords.some((keyword) => haystack.includes(keyword))) {
        counters[entry.segment] += 1
      }
    }

    if (visit.notes) {
      const lower = visit.notes.toLowerCase()
      for (const [segment, hints] of Object.entries(NOTE_FOCUS_HINTS)) {
        if (hints.some((hint) => lower.includes(hint))) {
          counters[segment] += 0.5
        }
      }
    }
  }
  return counters
}

const determineSegmentKey = (affinity) => {
  const entries = Object.entries(affinity || {})
  if (!entries.length) return 'generalist'
  const [topSegment, topValue] = entries.reduce(
    (best, current) => (current[1] > best[1] ? current : best),
    ['generalist', 0],
  )
  if (topValue <= 1.5) return 'generalist'
  if (topSegment === 'shopping') return 'foodie'
  return topSegment
}

export const buildExplorerProfile = ({ user = null, visits = [] } = {}) => {
  const affinityRaw = analyseVisitAffinities(visits)
  const affinity = {}
  for (const [segment, value] of Object.entries(affinityRaw)) {
    affinity[segment] = clamp(value / Math.max(visits.length || 1, 1), 0, 2.5)
  }
  const segmentKey = determineSegmentKey(affinity)
  const ProfileClass = PROFILE_REGISTRY[segmentKey] || ExplorerProfile
  const profile = new ProfileClass({ user, visits, affinity })
  return { profile, segmentKey, affinity }
}
