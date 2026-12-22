'use client'

export interface Badge {
  id: string
  name: string
  emoji: string
  description: string
  minPoints: number
  color: string        // Tailwind border/bg color classes (earned)
  textColor: string
}

export const BADGES: Badge[] = [
  {
    id: 'new-neighbor',
    name: 'New Neighbor',
    emoji: '🏠',
    description: 'Joined the campaign',
    minPoints: 0,
    color: 'border-slate-500 bg-slate-800',
    textColor: 'text-slate-200',
  },
  {
    id: 'issue-spotter',
    name: 'Issue Spotter',
    emoji: '🔍',
    description: 'Report 5 voter issues',
    minPoints: 50,
    color: 'border-amber-700 bg-amber-950/60',
    textColor: 'text-amber-300',
  },
  {
    id: 'community-advocate',
    name: 'Community Advocate',
    emoji: '📣',
    description: 'Log 15 voter contacts',
    minPoints: 150,
    color: 'border-slate-400 bg-slate-700/60',
    textColor: 'text-slate-100',
  },
  {
    id: 'precinct-organizer',
    name: 'Precinct Organizer',
    emoji: '📋',
    description: 'Engage 30 voters',
    minPoints: 300,
    color: 'border-yellow-500 bg-yellow-950/50',
    textColor: 'text-yellow-300',
  },
  {
    id: 'county-connector',
    name: 'County Connector',
    emoji: '🤝',
    description: 'Build real county momentum',
    minPoints: 600,
    color: 'border-cyan-500 bg-cyan-950/50',
    textColor: 'text-cyan-200',
  },
  {
    id: 'county-champion',
    name: 'County Champion',
    emoji: '🏆',
    description: 'Lead your county',
    minPoints: 1200,
    color: 'border-orange-400 bg-orange-950/50',
    textColor: 'text-orange-200',
  },
  {
    id: 'georgia-trailblazer',
    name: 'Georgia Trailblazer',
    emoji: '🌟',
    description: 'Make statewide impact',
    minPoints: 2500,
    color: 'border-red-500 bg-red-950/50',
    textColor: 'text-red-200',
  },
]

export function getCurrentBadge(points: number): Badge {
  return [...BADGES].reverse().find((b) => points >= b.minPoints) ?? BADGES[0]
}

export function getNextBadge(points: number): Badge | null {
  return BADGES.find((b) => b.minPoints > points) ?? null
}

interface BadgeRowProps {
  points: number
  compact?: boolean
}

export default function BadgeRow({ points, compact = false }: BadgeRowProps) {
  const current = getCurrentBadge(points)
  const next = getNextBadge(points)

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black ${current.color} ${current.textColor}`}>
          {current.emoji} {current.name}
        </span>
        {next && (
          <span className="text-xs text-slate-500">
            {next.minPoints - points} pts to {next.emoji} {next.name}
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
      <p className="mb-3 text-[10px] font-black uppercase tracking-widest text-slate-400">Your badges</p>

      {/* Badge progression row */}
      <div className="flex flex-wrap gap-2">
        {BADGES.map((badge) => {
          const earned = points >= badge.minPoints
          const isCurrent = badge.id === current.id
          return (
            <div
              key={badge.id}
              title={`${badge.name}: ${badge.description} (${badge.minPoints} pts)`}
              className={`flex flex-col items-center gap-1 rounded-xl border-2 px-3 py-2 transition ${
                isCurrent
                  ? `${badge.color} ${badge.textColor} shadow-lg scale-105`
                  : earned
                    ? `${badge.color} ${badge.textColor} opacity-70`
                    : 'border-slate-700 bg-slate-900/40 opacity-30 grayscale'
              }`}
            >
              <span className="text-2xl leading-none">{badge.emoji}</span>
              <span className="text-[10px] font-black leading-tight text-center whitespace-nowrap">
                {badge.name}
              </span>
              {!earned && (
                <span className="text-[9px] text-slate-500">{badge.minPoints} pts</span>
              )}
              {isCurrent && (
                <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[8px] font-black text-slate-950">NOW</span>
              )}
            </div>
          )
        })}
      </div>

      {/* Next badge progress */}
      {next && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-300">
              {next.emoji} {next.name} in {next.minPoints - points} pts
            </span>
            <span className="text-slate-500">{points}/{next.minPoints}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-700"
              style={{ width: `${Math.round((points / next.minPoints) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {!next && (
        <p className="mt-3 text-center text-sm font-black text-amber-300">🌟 You&apos;ve earned every badge. Georgia thanks you.</p>
      )}
    </div>
  )
}
