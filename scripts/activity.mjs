// Run from the repository root with Node.js and an authenticated GitHub CLI.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const query = `query {
  user(login: "StellarSeal") {
    contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`
const response = execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`], { encoding: 'utf8' })
const { weeks } = JSON.parse(response).data.user.contributionsCollection.contributionCalendar

// GitHub pads the calendar to week boundaries. Use 52 equal seven-day intervals.
const days = weeks.flatMap(week => week.contributionDays).slice(-364)
if (days.length !== 364 || days.some(({ date, contributionCount }, i) =>
  Date.parse(date) !== Date.parse(days[0].date) + i * 86400000 ||
  !Number.isInteger(contributionCount) || contributionCount < 0
)) throw new Error('Incomplete contribution calendar. Keeping the existing chart.')

const totals = Array(52).fill(0)
days.forEach(({ contributionCount }, i) => { totals[Math.floor(i / 7)] += contributionCount })
const peak = Math.max(...totals)
const stats = [
  [totals.reduce((sum, count) => sum + count, 0), 'Contributions', '#80f2dc'],
  [days.filter(day => day.contributionCount > 0).length, 'Active days', '#c9baff'],
  [peak, 'Busiest week', '#ffda83'],
]
const date = i => new Date(days.at(i).date).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})
const labels = stats.map(([value, label, color], i) =>
  `  <g transform="translate(${140 + i * 280} 0)" text-anchor="middle">
    <text y="51" font-size="40" font-weight="700" fill="${color}">${value.toLocaleString('en-US')}</text>
    <text y="79">${label}</text>
  </g>`).join('\n')
const bars = totals.map((count, i) => {
  const height = Math.max(3, Math.round(78 * count / (peak || 1)))
  const fill = !count ? '#455782' : count === peak ? '#ffda83' : 'url(#aurora)'
  return `  <rect x="${32 + 15 * i}" y="${180 - height}" width="11" height="${height}" rx="3" fill="${fill}"/>`
}).join('\n')

writeFileSync('assets/activity.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 228" width="840" height="228" role="img" aria-labelledby="title desc" font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#e0eafa">
  <title id="title">Weekly GitHub activity for StellarSeal, ${date(0)} to ${date(-1)}</title>
  <desc id="desc">${stats.map(([value, label]) => label + ' ' + value).join(', ')}. Each bar represents seven days.</desc>
  <defs>
    <linearGradient id="sky" x2="1" y2=".4">
      <stop stop-color="#271e4a"/><stop offset=".55" stop-color="#172953"/><stop offset="1" stop-color="#103c55"/>
    </linearGradient>
    <linearGradient id="aurora" x2="0" y2="1">
      <stop stop-color="#80f2dc"/><stop offset="1" stop-color="#8e91ed"/>
    </linearGradient>
  </defs>
  <rect width="840" height="228" rx="18" fill="url(#sky)"/>
  <path stroke="#ffffff" stroke-opacity=".2" d="M280 24v56M560 24v56M32 183h776"/>
${labels}
${bars}
  <g fill="#bfd4ee" font-size="18">
    <text x="32" y="211">${date(0)}</text>
    <text x="420" y="211" text-anchor="middle">Weekly contributions</text>
    <text x="808" y="211" text-anchor="end">${date(-1)}</text>
  </g>
</svg>\n`)
