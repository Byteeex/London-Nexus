const KEYWORD_GROUPS = Object.freeze({
  foodie: [
    'restaurant',
    'food',
    'market',
    'cafe',
    'coffee',
    'brunch',
    'bakery',
    'dinner',
    'street food',
    'pub',
  ],
  culture: ['museum', 'gallery', 'theatre', 'art', 'historic', 'heritage', 'exhibition', 'cathedral', 'palace'],
  nightlife: ['night', 'bar', 'club', 'cocktail', 'late', 'jazz', 'speakeasy', 'rooftop'],
  nature: ['park', 'garden', 'river', 'walk', 'outdoor', 'canal', 'green', 'trail'],
  shopping: ['mall', 'shopping', 'boutique', 'market', 'fashion', 'store'],
  family: ['family', 'kids', 'child', 'play', 'zoo', 'aquarium', 'science'],
})

const DEFAULT_PREFERENCE = { foodie: 1, culture: 1, nightlife: 0.5, nature: 0.5, shopping: 0.5, family: 0.5 }

export class ExplorerProfile {
  constructor({ user = null, visits = [], affinity = {}, keywordGroups = KEYWORD_GROUPS } = {}) {
    this.user = user
    this.visits = Array.isArray(visits) ? visits : []
    this.keywordGroups = keywordGroups
    this.affinity = { ...DEFAULT_PREFERENCE, ...affinity }
    this.type = 'generalist'
    this.title = 'Curious Explorer'
    this.summary =
      'You enjoy a balanced mix of London experiences. Expect recommendations across food, culture, and hidden gems.'
  }

  getPreferredTags() {
    return Object.entries(this.affinity)
      .filter(([, score]) => score >= 0.75)
      .map(([key]) => key)
  }

  getAffinityFor(tag) {
    return this.affinity[String(tag).toLowerCase()] || 0
  }

  describeFocus() {
    const preferred = this.getPreferredTags()
    if (!preferred.length) return this.summary
    return `${this.title} focused on ${preferred.join(', ')} outings across London.`
  }

  scoreExperience(experience) {
    if (!experience) return 0
    const tags = Array.isArray(experience.tags) ? experience.tags : []
    if (!tags.length) return 0.1
    const base = tags.reduce((sum, tag) => sum + this.getAffinityFor(tag), 0)
    return base + (experience.rating || 0)
  }

  buildNarrative(experience) {
    return `${experience.name} lines up nicely with your balanced appetite for food, culture, and surprise moments.`
  }
}

export class FoodieExplorerProfile extends ExplorerProfile {
  constructor(options) {
    super(options)
    this.type = 'foodie'
    this.title = 'Culinary Seeker'
    this.summary =
      'London is a tasting menu for you. Hidden markets, chef-led pop-ups, and late-night bites are the north star.'
  }

  getPreferredTags() {
    return ['foodie', 'nightlife']
  }

  scoreExperience(experience) {
    const tags = Array.isArray(experience.tags) ? experience.tags : []
    const culinaryScore = tags.includes('foodie') ? 2.5 : 0
    const ambienceScore = tags.includes('nightlife') ? 0.5 : 0
    return super.scoreExperience(experience) + culinaryScore + ambienceScore
  }

  buildNarrative(experience) {
    return `${experience.name} keeps your culinary quest alive. Expect standout flavours and plenty of atmosphere.`
  }
}

export class CultureExplorerProfile extends ExplorerProfile {
  constructor(options) {
    super(options)
    this.type = 'culture'
    this.title = 'Culture Connoisseur'
    this.summary =
      'You follow the pulse of galleries, theatres, and landmark institutions. London’s narratives are your fuel.'
  }

  getPreferredTags() {
    return ['culture', 'family']
  }

  scoreExperience(experience) {
    const tags = Array.isArray(experience.tags) ? experience.tags : []
    const cultureBonus = tags.includes('culture') ? 2 : 0
    const heritageBonus = tags.includes('heritage') ? 1.2 : 0
    return super.scoreExperience(experience) + cultureBonus + heritageBonus
  }

  buildNarrative(experience) {
    return `${experience.name} layers history, design, and storytelling—perfect for your cultural itinerary.`
  }
}

export class NightOwlExplorerProfile extends ExplorerProfile {
  constructor(options) {
    super(options)
    this.type = 'nightlife'
    this.title = 'Nightfall Voyager'
    this.summary = 'Twilight is your canvas. Rooftops, jazz dens, and neon-lit institutions guide your adventures.'
  }

  getPreferredTags() {
    return ['nightlife', 'foodie']
  }

  scoreExperience(experience) {
    const tags = Array.isArray(experience.tags) ? experience.tags : []
    const nightlifeBonus = tags.includes('nightlife') ? 2.8 : 0
    const scenicBonus = tags.includes('view') ? 0.8 : 0
    return super.scoreExperience(experience) + nightlifeBonus + scenicBonus
  }

  buildNarrative(experience) {
    return `${experience.name} keeps the energy high after dusk—expect mood lighting, signature menus, and skyline views.`
  }
}

export class NatureExplorerProfile extends ExplorerProfile {
  constructor(options) {
    super(options)
    this.type = 'nature'
    this.title = 'Greenway Nomad'
    this.summary = 'You recharge where the city softens—parks, canals, conservatories, and sky gardens.'
  }

  getPreferredTags() {
    return ['nature', 'culture']
  }

  scoreExperience(experience) {
    const tags = Array.isArray(experience.tags) ? experience.tags : []
    const natureBonus = tags.includes('nature') ? 2.4 : 0
    const calmBonus = tags.includes('calm') ? 0.7 : 0
    return super.scoreExperience(experience) + natureBonus + calmBonus
  }

  buildNarrative(experience) {
    return `${experience.name} blends greenery and design—ideal for your slower, sensory-led pace.`
  }
}

export class FamilyExplorerProfile extends ExplorerProfile {
  constructor(options) {
    super(options)
    this.type = 'family'
    this.title = 'Family Field Guide'
    this.summary = 'Interactive experiences, inclusive programming, and memory-making lead the way for your crew.'
  }

  getPreferredTags() {
    return ['family', 'culture', 'nature']
  }

  scoreExperience(experience) {
    const tags = Array.isArray(experience.tags) ? experience.tags : []
    const familyBonus = tags.includes('family') ? 2.2 : 0
    const learningBonus = tags.includes('learning') ? 1 : 0
    return super.scoreExperience(experience) + familyBonus + learningBonus
  }

  buildNarrative(experience) {
    return `${experience.name} mixes discovery and hands-on moments—ideal for shared memories with your favourite people.`
  }
}

export const PROFILE_REGISTRY = Object.freeze({
  foodie: FoodieExplorerProfile,
  culture: CultureExplorerProfile,
  nightlife: NightOwlExplorerProfile,
  nature: NatureExplorerProfile,
  family: FamilyExplorerProfile,
})

export { KEYWORD_GROUPS }
