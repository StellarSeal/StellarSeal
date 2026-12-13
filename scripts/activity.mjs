// Run from the repository root with Node.js and an authenticated GitHub CLI.
import { execFileSync } from 'node:child_process'
import { WIDTH, fmt, text, header, save } from './theme.mjs'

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
const busiest = totals.indexOf(peak)
const sum = totals.reduce((a, b) => a + b, 0)
const active = days.filter(day => day.contributionCount > 0).length
const date = i => new Date(days.at(i).date).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})

const step = WIDTH / 52, barWidth = step - 4, baseline = 160, maxHeight = 92
save('activity', 184,
  `Weekly GitHub activity for StellarSeal, ${date(0)} to ${date(-1)}`,
  `Contributions ${sum}, Active days ${active}, Busiest week ${peak}. Each bar represents seven days.`,
  t => {
    const bars = totals.flatMap((count, i) => {
      if (!count) return []
      const height = Math.max(2, Math.round(maxHeight * count / peak))
      return [`<rect x="${(i * step + 2).toFixed(1)}" y="${baseline - height}" width="${barWidth.toFixed(1)}" height="${height}" fill="${t.accent}"/>`]
    })
    // Label only the busiest week, kept inside the frame.
    const labelX = Math.min(WIDTH - 16, Math.max(16, busiest * step + step / 2))
    return [
      ...header(t, 'Activity', `${fmt(sum)} contributions · ${fmt(active)} active days · past 52 weeks`),
      ...bars,
      ...(peak ? [text(labelX.toFixed(1), baseline - maxHeight - 6, fmt(peak), t.ink, { size: 12, anchor: 'middle', weight: 600 })] : []),
      `<path d="M0 ${baseline + 0.5}H${WIDTH}" stroke="${t.rule}"/>`,
      text(0, 180, date(0), t.muted, { size: 12 }),
      text(WIDTH / 2, 180, 'Contributions per week', t.muted, { size: 12, anchor: 'middle' }),
      text(WIDTH, 180, date(-1), t.muted, { size: 12, anchor: 'end' }),
    ]
  })
