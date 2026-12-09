const fs = require('fs')
const path = require('path')

const gazetteerPath = process.argv[2]
if (!gazetteerPath) {
  throw new Error('Usage: node scripts/generate_ga_places.js <gazetteer.txt>')
}

const root = path.resolve(__dirname, '..')
const geo = JSON.parse(
  fs.readFileSync(path.join(root, 'public/data/georgia-counties-all-159.json'), 'utf8')
)

const lines = fs.readFileSync(gazetteerPath, 'utf8').split(/\r?\n/).filter(Boolean)
const header = lines.shift()
if (!header || !header.includes('INTPTLAT') || !header.includes('INTPTLONG')) {
  throw new Error('Gazetteer header does not match the Census place gazetteer format')
}

const pointInRing = (point, ring) => {
  const [x, y] = point
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersect =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

const pointInGeometry = (point, geometry) => {
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.some((ring) => pointInRing(point, ring))
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((polygon) =>
      polygon.some((ring) => pointInRing(point, ring))
    )
  }
  return false
}

const placesByCounty = Object.fromEntries(
  geo.features.map((feature) => [feature.properties.name, []])
)

for (const line of lines) {
  const columns = line.split('\t')
  if (columns.length < 12) continue
  const [usps, geoid, anscode, name, lsad, funcstat, aland, awater, alandSqmi, awaterSqmi, lat, lng] = columns
  if (usps !== 'GA' || !lat || !lng) continue
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue

  const feature = geo.features.find((item) =>
    pointInGeometry([longitude, latitude], item.geometry)
  )
  if (!feature) continue

  placesByCounty[feature.properties.name].push({
    name: name.replace(/\s+(city|town|CDP)$/i, ''),
    lat: latitude,
    lng: longitude,
  })
}

for (const [county, places] of Object.entries(placesByCounty)) {
  placesByCounty[county] = places
    .filter((place, index, list) =>
      list.findIndex((candidate) => candidate.name === place.name) === index
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 12)
}

const outputPath = path.join(root, 'public/data/ga-places-by-county.json')
fs.writeFileSync(outputPath, JSON.stringify({ source: '2024 US Census Gazetteer Georgia places', placesByCounty }, null, 2))
console.log(`Wrote ${outputPath}`)
