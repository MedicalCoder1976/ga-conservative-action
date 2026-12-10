interface PerspectiveSet {
  left: string
  centerRight: string
}

const defaultPerspective: PerspectiveSet = {
  left: 'Prioritize public investment, targeted assistance, consumer safeguards, and measurable access standards while monitoring cost and distributional effects.',
  centerRight: 'Prioritize local accountability, transparent spending, regulatory reform, and market or community-led alternatives while measuring results and taxpayer cost.',
}

const perspectiveRules: Array<{
  pattern: RegExp
  value: PerspectiveSet
}> = [
  {
    pattern: /housing|homeless/i,
    value: {
      left: 'Use housing vouchers, supported housing, zoning reform near jobs and transit, and public investment measured against housing stability and service access.',
      centerRight: 'Streamline permits, reduce barriers to construction, preserve property rights, and coordinate local safety and service enforcement while tracking supply and cost.',
    },
  },
  {
    pattern: /school|education|curriculum/i,
    value: {
      left: 'Increase transparent public-school investment, educator capacity, student supports, and published academic and safety outcomes with attention to underserved communities.',
      centerRight: 'Strengthen parent access and local accountability, expand school options, publish performance and safety results, and evaluate spending by measurable outcomes.',
    },
  },
  {
    pattern: /health/i,
    value: {
      left: 'Expand coverage, rural care capacity, preventive services, and negotiated or subsidized costs, with public reporting on access and outcomes.',
      centerRight: 'Increase provider competition, price transparency, telehealth, and local public-private capacity while reporting access, quality, and total cost.',
    },
  },
  {
    pattern: /traffic|infrastructure|i-75|i-85|marta|transportation/i,
    value: {
      left: 'Prioritize public transit, safety, maintenance, and projects serving the most constrained corridors, with congestion, access, and environmental measures.',
      centerRight: 'Prioritize maintenance, cost-benefit ranking, congestion relief, competitive contracting, and user-focused improvements with transparent delivery metrics.',
    },
  },
  {
    pattern: /tax|inflation|cost|energy|gas/i,
    value: {
      left: 'Use targeted relief, consumer protections, and public investment for lower-income and vulnerable households, while publishing costs and measured benefits.',
      centerRight: 'Reduce avoidable taxes and regulatory costs, support domestic competition and supply, and target durable relief with transparent fiscal limits.',
    },
  },
  {
    pattern: /crime|safety|police|election integrity|border/i,
    value: {
      left: 'Pair effective enforcement with prevention, clear oversight, due process, service capacity, and publicly reported outcome measures.',
      centerRight: 'Emphasize consistent enforcement, agency capacity, auditability, and public accountability, with transparent results and protections against abuse.',
    },
  },
  {
    pattern: /job|wage|agricultur|broadband|youth/i,
    value: {
      left: 'Use targeted workforce training, public infrastructure, wage and benefit standards, and access programs measured by participation and durable employment.',
      centerRight: 'Reduce barriers to hiring and investment, strengthen skills aligned with employers, expand competition, and measure job creation and durable earnings.',
    },
  },
]

export function buildIssuePerspectives(topic: string): PerspectiveSet {
  return perspectiveRules.find((rule) => rule.pattern.test(topic))?.value || defaultPerspective
}

export const perspectiveDisclaimer =
  'AI-generated comparison of broad policy approaches, not a statement by any person or organization. Verify the linked official source before relying on it.'
