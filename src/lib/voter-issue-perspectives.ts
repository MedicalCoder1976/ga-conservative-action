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
    pattern: /school|education|curriculum|parental/i,
    value: {
      left: 'Increase transparent public-school investment, educator capacity, student supports, and published academic and safety outcomes with attention to underserved communities.',
      centerRight: 'Strengthen parent choice and local accountability, expand charter and private options with public funding, publish performance results, and evaluate spending by measurable student outcomes.',
    },
  },
  {
    pattern: /health|hospital|medicaid|medicare/i,
    value: {
      left: 'Expand coverage, rural care capacity, preventive services, and negotiated or subsidized costs, with public reporting on access and outcomes.',
      centerRight: 'Increase provider competition, price transparency, deregulate telehealth, and empower health savings accounts — let patients and doctors make decisions, not bureaucrats.',
    },
  },
  {
    pattern: /traffic|infrastructure|i-75|i-85|marta|transportation/i,
    value: {
      left: 'Prioritize public transit, safety, maintenance, and projects serving the most constrained corridors, with congestion, access, and environmental measures.',
      centerRight: 'Rank projects by cost-benefit, use competitive contracting, reduce permitting delays, and prioritize roads that drive commerce and reduce commute times.',
    },
  },
  {
    pattern: /tax|inflation|cost of living|energy|gas price/i,
    value: {
      left: 'Use targeted relief, consumer protections, and public investment for lower-income and vulnerable households, while publishing costs and measured benefits.',
      centerRight: 'Cut unnecessary taxes and regulations that drive up prices, increase domestic energy production, and let free-market competition bring costs down.',
    },
  },
  {
    pattern: /crime|safety|police|law enforcement/i,
    value: {
      left: 'Pair effective enforcement with prevention, clear oversight, due process, service capacity, and publicly reported outcome measures.',
      centerRight: 'Fund and support law enforcement, enforce existing laws consistently, hold repeat offenders accountable, and restore consequences that deter crime.',
    },
  },
  {
    pattern: /election|ballot|voting|voter/i,
    value: {
      left: 'Expand voting access, automatic registration, and clear audit trails while protecting against suppression and ensuring every eligible vote counts.',
      centerRight: 'Require voter ID, clean voter rolls regularly, audit results transparently, and restore public confidence through rigorous but fair election administration.',
    },
  },
  {
    pattern: /border|immigration/i,
    value: {
      left: 'Create legal pathways, protect asylum seekers, and address root causes of migration while maintaining orderly processing.',
      centerRight: 'Secure the border first — finish physical barriers, increase Border Patrol staffing, end catch-and-release, and enforce immigration law consistently.',
    },
  },
  {
    pattern: /broadband|internet|digital/i,
    value: {
      left: 'Fund public broadband infrastructure in underserved rural areas and treat internet access as a public utility.',
      centerRight: 'Remove local monopoly protections, deregulate to invite competition, and use targeted grants only where the private market genuinely cannot serve — not government takeovers.',
    },
  },
  {
    pattern: /job|wage|employ|workforce|unemployment/i,
    value: {
      left: 'Use targeted workforce training, public infrastructure investment, wage standards, and union protections measured by participation and durable employment.',
      centerRight: 'Cut business taxes and regulations that discourage hiring, expand trade apprenticeships, and let employers and workers set wages through competitive markets.',
    },
  },
  {
    pattern: /agricultur|farm|crop|livestock/i,
    value: {
      left: 'Support small farmers with subsidies, rural co-ops, and crop insurance programs that prevent consolidation by large agribusiness.',
      centerRight: 'Reduce EPA and USDA regulatory burdens, expand export markets, reform land-use rules, and let Georgia farmers compete freely without picking winners and losers.',
    },
  },
  {
    pattern: /youth|child|teen|juvenile/i,
    value: {
      left: 'Invest in after-school programs, mental health services, and youth employment pipelines in underserved communities.',
      centerRight: 'Expand apprenticeship and vocational paths, hold schools accountable for real job-ready outcomes, and empower families — not government programs — to guide young people.',
    },
  },
  {
    pattern: /property tax/i,
    value: {
      left: 'Provide homestead exemptions and targeted relief for long-term lower-income residents facing displacement from rising assessments.',
      centerRight: 'Cap annual property tax increases, require voter approval for rate hikes, and let homeowners keep more of what they earn instead of funding government growth.',
    },
  },
]

export function buildIssuePerspectives(topic: string): PerspectiveSet {
  return perspectiveRules.find((rule) => rule.pattern.test(topic))?.value || defaultPerspective
}

export const perspectiveDisclaimer =
  'AI-generated comparison of broad policy approaches, not a statement by any person or organization. Verify the linked official source before relying on it.'
