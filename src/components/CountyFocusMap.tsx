'use client'

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react'

interface CountyFocusMapProps {
  county: string
  activityScore: number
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

export default function CountyFocusMap({ county, activityScore }: CountyFocusMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const [ready, setReady] = useState(false)
  const flags = Math.max(0, Math.min(12, Math.floor(activityScore / 25)))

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

    Promise.all([import('leaflet'), fetch('/data/georgia-counties-detailed.json').then((r) => r.json())])
      .then(([leafletModule, geoData]) => {
        if (cancelled || !containerRef.current) return
        const L = leafletModule.default
        const feature = geoData.features.find(
          (item: any) => item.properties?.name?.toLowerCase() === county.toLowerCase()
        )
        if (!feature) return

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

        const countyLayer = L.geoJSON(feature, {
          style: {
            color: '#ef4444',
            weight: 3,
            fillColor: '#fee2e2',
            fillOpacity: 0.85,
          },
        }).addTo(mapRef.current)

        mapRef.current.fitBounds(countyLayer.getBounds(), { padding: [28, 28] })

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

        setReady(true)
      })
      .catch(() => setReady(false))

    return () => {
      cancelled = true
    }
  }, [county])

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
              d="M82 45L145 24L218 38L286 28L332 74L349 139L300 185L230 196L164 177L103 184L70 128Z"
              fill="#fee2e2"
              stroke="#ef4444"
              strokeWidth="5"
              strokeLinejoin="round"
            />
          </svg>
          <div className="absolute inset-0">
            {(CITY_LABELS[county] || [`${county} County Seat`]).slice(0, 3).map((label, index) => (
              <span
                key={label}
                className="absolute rounded-full border border-red-500 bg-white px-2 py-1 text-[10px] font-black whitespace-nowrap text-slate-800 shadow"
                style={{
                  left: `${[28, 58, 44][index]}%`,
                  top: `${[28, 48, 68][index]}%`,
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
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Victory flags</p>
        <p className="mt-1 text-sm font-black text-white">
          {flags === 0 ? 'No flags yet' : `${flags} flag${flags === 1 ? '' : 's'} planted`}
        </p>
      </div>
      <div className="absolute bottom-3 right-3 flex max-w-[55%] justify-end gap-1 text-lg" aria-label={`${flags} victory flags`}>
        {Array.from({ length: Math.min(flags, 8) }).map((_, index) => (
          <span key={index} title="Victory flag">🚩</span>
        ))}
      </div>
    </div>
  )
}
