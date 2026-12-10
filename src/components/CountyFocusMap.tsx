'use client'

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react'

interface CountyFocusMapProps {
  county: string
  activityScore: number
}

interface PublicIssue {
  id: string
  concern_topic: string
  level: 'local' | 'state' | 'national'
  county?: string | null
  source_type?: string
}

interface DailyIssueSnapshot {
  date: string
  issues: PublicIssue[]
}

const localDateKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const smoothRing = (ring: number[][], iterations = 2): number[][] => {
  let points = ring
  for (let pass = 0; pass < iterations; pass++) {
    if (points.length < 4) break
    const closed = points[0][0] === points[points.length - 1][0] &&
      points[0][1] === points[points.length - 1][1]
    const source = closed ? points.slice(0, -1) : points
    if (source.length < 3) break

    const smoothed: number[][] = []
    for (let index = 0; index < source.length; index++) {
      const current = source[index]
      const next = source[(index + 1) % source.length]
      smoothed.push([
        current[0] * 0.75 + next[0] * 0.25,
        current[1] * 0.75 + next[1] * 0.25,
      ])
      smoothed.push([
        current[0] * 0.25 + next[0] * 0.75,
        current[1] * 0.25 + next[1] * 0.75,
      ])
    }
    smoothed.push(smoothed[0])
    points = smoothed
  }
  return points
}

const smoothFeature = (feature: any) => {
  if (!feature?.geometry) return feature
  if (feature.geometry.type === 'Polygon') {
    return {
      ...feature,
      geometry: {
        ...feature.geometry,
        coordinates: feature.geometry.coordinates.map((ring: number[][]) => smoothRing(ring)),
      },
    }
  }
  if (feature.geometry.type === 'MultiPolygon') {
    return {
      ...feature,
      geometry: {
        ...feature.geometry,
        coordinates: feature.geometry.coordinates.map((polygon: number[][][]) =>
          polygon.map((ring: number[][]) => smoothRing(ring))
        ),
      },
    }
  }
  return feature
}

const CITY_LABELS: Record<string, string[]> = {
  Fulton: ['Atlanta', 'Sandy Springs', 'Roswell'],
  Gwinnett: ['Lawrenceville', 'Norcross', 'Snellville'],
  Cobb: ['Marietta', 'Kennesaw', 'Smyrna'],
  DeKalb: ['Decatur', 'Chamblee', 'Lithonia'],
  Clayton: ['Jonesboro', 'Riverdale', 'Forest Park'],
  Chatham: ['Savannah', 'Pooler', 'Bloomingdale'],
  Richmond: ['Augusta', 'Hephzibah', 'Grovetown'],
  Muscogee: ['Columbus', 'Midland', 'Cusseta'],
  Hall: ['Gainesville', 'Oakwood', 'Flowery Branch'],
  Bibb: ['Macon', 'Payne', 'Lizella'],
  Houston: ['Warner Robins', 'Kathleen', 'Centerville'],
  Clarke: ['Athens', 'Bogart', 'Winterville'],
  Douglas: ['Douglasville', 'Lithia Springs', 'Villa Rica'],
  Cherokee: ['Canton', 'Woodstock', 'Holly Springs'],
  Forsyth: ['Cumming', 'Alpharetta', 'Dahlonega'],
  Coweta: ['Newnan', 'Senoia', 'Grantville'],
  Floyd: ['Rome', 'Cave Spring', 'Silver Creek'],
  Glynn: ['Brunswick', 'St Simons', 'Jekyll Island'],
  Lowndes: ['Valdosta', 'Lake Park', 'Hahira'],
  Columbia: ['Evans', 'Grovetown', 'Martinez'],
  Whitfield: ['Dalton', 'Tunnel Hill', 'Varnell'],
  Bartow: ['Cartersville', 'Adairsville', 'Emerson'],
  Henry: ['McDonough', 'Stockbridge', 'Locust Grove'],
  Paulding: ['Dallas', 'Hiram', 'Braswell'],
  Newton: ['Covington', 'Oxford', 'Porterdale'],
  Carroll: ['Carrollton', 'Villa Rica', 'Bowdon'],
  Bulloch: ['Statesboro', 'Brooklet', 'Portal'],
  Dougherty: ['Albany', 'Warner Robins', 'Sylvester'],
  Troup: ['LaGrange', 'Hogansville', 'West Point'],
  Baldwin: ['Milledgeville', 'Hardwick', 'Scottsboro'],
  Coffee: ['Douglas', 'Ambrose', 'Nicholls'],
  Thomas: ['Thomasville', 'Boston', 'Ochlocknee'],
  Camden: ['Kingsland', 'St Marys', 'Woodbine'],
  Bryan: ['Richmond Hill', 'Pembroke', 'Ellabell'],
  Laurens: ['Dublin', 'East Dublin', 'Dexter'],
  Effingham: ['Springfield', 'Guyton', 'Rincon'],
  Walker: ['LaFayette', 'Rossville', 'Chickamauga'],
  Liberty: ['Hinesville', 'Midway', 'Flemington'],
}

export default function CountyFocusMap({ county }: CountyFocusMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const [ready, setReady] = useState(false)
  const [fallbackPath, setFallbackPath] = useState('')
  const [placeData, setPlaceData] = useState<Record<string, Array<{ name: string; lat: number; lng: number }>>>({})
  const [countyIssues, setCountyIssues] = useState<PublicIssue[]>([])
  const flags = countyIssues.length

  useEffect(() => {
    let active = true

    const loadIssues = async () => {
      const snapshotKey = `ga-issues:v2:${county.toLowerCase()}:flags`
      const today = localDateKey()
      try {
        const cached = window.localStorage.getItem(snapshotKey)
        if (cached) {
          const snapshot = JSON.parse(cached) as DailyIssueSnapshot
          if (snapshot.date === today && Array.isArray(snapshot.issues)) {
            if (active) setCountyIssues(snapshot.issues)
            return
          }
        }

        const response = await fetch(`/api/concerns?county=${encodeURIComponent(county)}`, { cache: 'no-store' })
        if (!response.ok) throw new Error('Failed to load county issue flags')
        const data = await response.json()
        if (!active) return
        const issues = (data.issues || []).filter((issue: PublicIssue) =>
          issue.level === 'local' &&
          issue.source_type === 'community_feedback' &&
          issue.county?.toLowerCase() === county.toLowerCase()
        )
        setCountyIssues(issues)
        window.localStorage.setItem(snapshotKey, JSON.stringify({ date: today, issues }))
      } catch {
        if (active) setCountyIssues([])
      }
    }

    loadIssues()
    return () => {
      active = false
    }
  }, [county])

  useEffect(() => {
    fetch('/data/ga-places-by-county.json')
      .then((response) => response.ok ? response.json() : null)
      .then((data) => setPlaceData(data?.placesByCounty || {}))
      .catch(() => setPlaceData({}))
  }, [])

  const buildFallbackPath = (feature: any) => {
    if (!feature?.geometry) return ''

    const polygons =
      feature.geometry.type === 'MultiPolygon'
        ? feature.geometry.coordinates
        : [feature.geometry.coordinates]

    const rings = polygons
      .map((polygon: any[]) => (polygon?.[0] ? polygon[0] : []))
      .filter((ring: any[]) => ring.length > 2)
    if (rings.length === 0) return ''

    const ring = rings.reduce((largest: any[], candidate: any[]) =>
      candidate.length > largest.length ? candidate : largest
    , rings[0])

    const xs = ring.map((point: number[]) => point[0])
    const ys = ring.map((point: number[]) => point[1])
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const width = maxX - minX || 1
    const height = maxY - minY || 1
    const scale = Math.min(350 / width, 180 / height)
    const offsetX = (420 - width * scale) / 2
    const offsetY = (220 - height * scale) / 2

    const projected = smoothRing(ring, 3).map((point: number[]) => [
      offsetX + (point[0] - minX) * scale,
      offsetY + (maxY - point[1]) * scale,
    ])

    if (projected.length < 4) return ''

    let path = `M${projected[0][0].toFixed(1)},${projected[0][1].toFixed(1)}`
    for (let index = 0; index < projected.length - 1; index++) {
      const current = projected[index]
      const next = projected[index + 1]
      const midpointX = (current[0] + next[0]) / 2
      const midpointY = (current[1] + next[1]) / 2
      path += ` Q${current[0].toFixed(1)},${current[1].toFixed(1)} ${midpointX.toFixed(1)},${midpointY.toFixed(1)}`
    }
    const last = projected[projected.length - 1]
    const first = projected[0]
    path += ` Q${last[0].toFixed(1)},${last[1].toFixed(1)} ${first[0].toFixed(1)},${first[1].toFixed(1)} Z`
    return path
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (document.querySelector('link[data-county-focus-leaflet]')) return
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'
    link.dataset.countyFocusLeaflet = 'true'
    document.head.appendChild(link)
  }, [])

  useEffect(() => {
    let cancelled = false

    Promise.all([import('leaflet'), fetch('/data/georgia-counties-all-159.json').then((r) => r.json())])
      .then(([leafletModule, geoData]) => {
        if (cancelled || !containerRef.current) return
        const L = leafletModule.default
        const feature = geoData.features.find(
          (item: any) => item.properties?.name?.toLowerCase() === county.toLowerCase()
        )
        if (!feature) return
        setFallbackPath(buildFallbackPath(feature))

        if (!mapRef.current) {
          mapRef.current = L.map(containerRef.current, {
            zoomControl: false,
            attributionControl: false,
            dragging: false,
            scrollWheelZoom: false,
            doubleClickZoom: false,
            boxZoom: false,
            keyboard: false,
          })
        }

        mapRef.current.eachLayer((layer: any) => mapRef.current.removeLayer(layer))

        const countyLayer = L.geoJSON(smoothFeature(feature), {
          style: {
            color: '#ef4444',
            weight: 3,
            fillColor: '#fee2e2',
            fillOpacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round',
          },
        }).addTo(mapRef.current)

        mapRef.current.fitBounds(countyLayer.getBounds(), { padding: [28, 28] })

        const places = placeData[county]
        if (places && places.length > 0) {
          const occupiedLabels: Array<{ left: number; right: number; top: number; bottom: number }> = []
          const mapSize = mapRef.current.getSize()
          const labelWidth = 105
          const labelHeight = 22

          places.slice(0, 6).forEach((place) => {
            const original = mapRef.current.latLngToLayerPoint([place.lat, place.lng])
            const offsets = [
              [0, 0],
              [0, -30],
              [0, 30],
              [-112, -15],
              [112, -15],
              [-112, 30],
              [112, 30],
              [0, -60],
              [0, 60],
            ]
            const candidates = offsets.map(([x, y]) => ({
              x: Math.max(labelWidth / 2 + 6, Math.min(mapSize.x - labelWidth / 2 - 6, original.x + x)),
              y: Math.max(labelHeight / 2 + 6, Math.min(mapSize.y - labelHeight / 2 - 6, original.y + y)),
            }))
            const point = candidates.find(({ x, y }) =>
              occupiedLabels.every((box) =>
                x + labelWidth / 2 + 5 <= box.left ||
                x - labelWidth / 2 - 5 >= box.right ||
                y + labelHeight / 2 + 4 <= box.top ||
                y - labelHeight / 2 - 4 >= box.bottom
              )
            ) || candidates[0]

            occupiedLabels.push({
              left: point.x - labelWidth / 2,
              right: point.x + labelWidth / 2,
              top: point.y - labelHeight / 2,
              bottom: point.y + labelHeight / 2,
            })
            const labelPosition = mapRef.current.layerPointToLatLng([point.x, point.y])

            L.marker(labelPosition, {
              interactive: false,
              icon: L.divIcon({
                className: '',
                html: `<div style="background:#fff;color:#1e293b;border:1px solid #ef4444;border-radius:999px;padding:3px 6px;font-size:9px;font-weight:800;white-space:nowrap;text-align:center;box-shadow:0 2px 8px rgba(15,23,42,.18)">${place.name}</div>`,
                iconSize: [labelWidth, labelHeight],
                iconAnchor: [labelWidth / 2, labelHeight / 2],
              }),
            }).addTo(mapRef.current)
          })
        } else {
          const bounds = countyLayer.getBounds()
          const center = bounds.getCenter()
          const labels = CITY_LABELS[county] || [`${county} County Seat`]
          labels.slice(0, 3).forEach((label, index) => {
            const offsets = [
              [-0.18, -0.12],
              [0.16, -0.05],
              [0.02, 0.16],
            ]
            const [latOffset, lngOffset] = offsets[index]
            L.marker([center.lat + latOffset, center.lng + lngOffset], {
            interactive: false,
            icon: L.divIcon({
              className: '',
              html: `<div style="background:#fff;color:#1e293b;border:1px solid #ef4444;border-radius:999px;padding:3px 7px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(15,23,42,.18)">${label}</div>`,
              iconSize: [120, 24],
              iconAnchor: [60, 12],
            }),
          }).addTo(mapRef.current)
          })
        }

        const bounds = countyLayer.getBounds()
        if (countyIssues.length > 0) {
          const popup = document.createElement('div')
          const heading = document.createElement('strong')
          heading.textContent = `${countyIssues.length} voter issue${countyIssues.length === 1 ? '' : 's'}`
          const list = document.createElement('ul')
          list.style.margin = '8px 0 0'
          list.style.paddingLeft = '18px'
          countyIssues.slice(0, 8).forEach((issue) => {
            const item = document.createElement('li')
            item.textContent = issue.concern_topic
            list.appendChild(item)
          })
          popup.append(heading, list)

          L.marker([bounds.getCenter().lat, bounds.getCenter().lng], {
            icon: L.divIcon({
              className: '',
              html: `<div style="font-size:42px;line-height:1;filter:drop-shadow(0 3px 3px rgba(15,23,42,.55))">🚩</div>`,
              iconSize: [44, 44],
              iconAnchor: [10, 42],
            }),
            zIndexOffset: 1000,
          }).addTo(mapRef.current).bindPopup(popup)
        }

        setReady(true)
      })
      .catch(() => setReady(false))

    return () => {
      cancelled = true
    }
  }, [county, placeData, countyIssues])

  useEffect(() => () => {
    mapRef.current?.remove()
    mapRef.current = null
  }, [])

  return (
    <div className="relative h-[260px] overflow-hidden rounded-xl border-2 border-red-600/70 bg-slate-950">
      <div ref={containerRef} className="h-full w-full" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950">
          <svg
            viewBox="0 0 420 220"
            className="h-[220px] w-[92%]"
            role="img"
            aria-label={`Rough outline map of ${county} County`}
          >
            <path
              d={fallbackPath || 'M210 35L275 60L310 115L275 180L210 195L145 180L110 115L145 60Z'}
              fill="#fee2e2"
              stroke="#ef4444"
              strokeWidth="5"
              strokeLinejoin="round"
            />
          </svg>
          <div className="absolute inset-0">
            {(placeData[county]?.slice(0, 6).map((place) => place.name) ||
              CITY_LABELS[county] ||
              [`${county} County Seat`]).slice(0, 6).map((label, index) => (
              <span
                key={label}
                className="absolute rounded-full border border-red-500 bg-white px-2 py-1 text-[10px] font-black whitespace-nowrap text-slate-800 shadow"
                style={{
                  left: `${[24, 52, 72, 38, 64, 28][index] || 50}%`,
                  top: `${[30, 26, 50, 62, 74, 82][index] || 50}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="absolute left-3 top-3 rounded-lg border border-red-500/40 bg-slate-950/90 px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Voter issue flags</p>
        <p className="mt-1 text-sm font-black text-white">
          {flags === 0 ? 'No flags yet' : `${flags} flag${flags === 1 ? '' : 's'} planted`}
        </p>
      </div>
      {flags > 0 && (
        <div className="absolute bottom-3 right-3 rounded-lg border border-red-400/60 bg-slate-950/85 px-3 py-2 text-xs font-bold text-white">
          Select the red flag to see shared voter issues
        </div>
      )}
    </div>
  )
}
