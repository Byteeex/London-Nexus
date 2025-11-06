import { ExplorerProfile } from './ExplorerProfile.js'
import { getSampleExperiences } from './sampleExperiences.js'

export class RecommendationEngine {
  constructor({ profile, experiences = getSampleExperiences(), now = new Date() } = {}) {
    if (!(profile instanceof ExplorerProfile)) {
      throw new Error('RecommendationEngine requires an ExplorerProfile instance')
    }
    this.profile = profile
    this.experiences = Array.isArray(experiences) ? experiences : []
    this.generatedAt = now
  }

  rankExperiences(limit = 6) {
    const enriched = this.experiences.map((exp) => ({
      ...exp,
      score: this.profile.scoreExperience(exp),
    }))
    return enriched
      .filter((exp) => exp.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((exp, index) => ({
        ...exp,
        rank: index + 1,
        explanation: this.profile.buildNarrative(exp),
      }))
  }

  buildResponse(limit = 6) {
    return {
      generatedAt: this.generatedAt.toISOString(),
      profile: {
        type: this.profile.type,
        title: this.profile.title,
        summary: this.profile.summary,
        focus: this.profile.describeFocus(),
        preferredTags: this.profile.getPreferredTags(),
      },
      recommendations: this.rankExperiences(limit),
    }
  }
}

export const createRecommendationEngine = ({ profile, experiences }) =>
  new RecommendationEngine({ profile, experiences })
