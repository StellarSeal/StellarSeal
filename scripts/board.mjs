import { execFileSync } from 'node:child_process'
import { WIDTH, text, header, stats, save } from './theme.mjs'

function github() {
  const api = (...args) => JSON.parse(execFileSync('gh', ['api', ...args], { encoding: 'utf8' }))
  const query = `query {
    user(login:"StellarSeal") {
      repositories(first:100, ownerAffiliations:OWNER, visibility:PUBLIC, isFork:false) {
        pageInfo { hasNextPage }
        nodes { stargazerCount languages(first:100) { pageInfo { hasNextPage } edges { size node { name color } } } }
      }
      repositoriesContributedTo(first:100, includeUserRepositories:true, contributionTypes:[COMMIT, ISSUE, PULL_REQUEST, PULL_REQUEST_REVIEW]) {
        pageInfo { hasNextPage }
        nodes { isPrivate }
      }
    }
  }`
  const { repositories, repositoriesContributedTo: contributed } = api('graphql', '-f', 'query=' + query).data.user
  if ([repositories, contributed, ...repositories.nodes.map(r => r.languages)].some(c => c.pageInfo.hasNextPage))
    throw new Error('Incomplete GitHub results. Paginate before updating the board.')
  function count(endpoint, qualifier = '') {
    const result = api('-X', 'GET', 'search/' + endpoint, '-f', 'per_page=1', '-f', 'q=author:StellarSeal is:public ' + qualifier)
    if (result.incomplete_results) throw new Error('Incomplete GitHub search')
    return result.total_count
  }
  const metrics = [
    ['Stars earned', repositories.nodes.reduce((n, r) => n + r.stargazerCount, 0)],
    ['Commits', count('commits')],
    ['Pull requests', count('issues', 'is:pr')],
    ['Issues opened', count('issues', 'is:issue')],
    ['Repos contributed to', contributed.nodes.filter(r => !r.isPrivate).length],
  ]
  const bytes = new Map(), linguist = new Map()
  for (const repo of repositories.nodes) {
    for (const { node, size } of repo.languages.edges) {
      bytes.set(node.name, (bytes.get(node.name) || 0) + size)
      linguist.set(node.name, node.color)
    }
  }
  const ranked = [...bytes].sort((a, b) => b[1] - a[1])
  const total = ranked.reduce((sum, [, n]) => sum + n, 0)
  const languages = ranked.slice(0, 5)
  if (ranked.length > 5) languages.push(['Other', ranked.slice(5).reduce((sum, [, n]) => sum + n, 0)])

  save('github', 190, 'StellarSeal on GitHub', metrics.map(([k, n]) => k + ' ' + n).join(', '), t => {
    const color = name => t.languages[name] || linguist.get(name) || t.other
    // One stacked bar with 2px gaps between segments, then a single-row legend.
    const gap = 2
    const span = WIDTH - gap * (languages.length - 1)
    let x = 0
    const bar = languages.map(([name, n]) => {
      const width = n / total * span
      const rect = `<rect x="${x.toFixed(1)}" y="150" width="${width.toFixed(1)}" height="8" fill="${color(name)}"/>`
      x += width + gap
      return rect
    })
    const legend = languages.flatMap(([name, n], i) => [
      `<rect x="${i * 140}" y="177" width="10" height="10" fill="${color(name)}"/>`,
      `<text x="${i * 140 + 16}" y="186" fill="${t.ink}">${name} <tspan fill="${t.muted}">${(n / total * 100).toFixed(1)}%</tspan></text>`,
    ])
    return [
      ...header(t, 'GitHub', 'Public, non-fork repositories'),
      ...stats(t, 72, metrics),
      text(0, 134, 'Top languages by code size', t.muted),
      ...bar, ...legend,
    ]
  })
}

async function leetcode() {
  const response = await fetch('https://leetcode.com/graphql/', {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com/u/emnoigi1452/' },
    body: JSON.stringify({ query: `{matchedUser(username:"emnoigi1452"){
      submissionCalendar submitStatsGlobal { acSubmissionNum { difficulty count } }
    }}` }),
  })
  if (!response.ok) throw new Error('LeetCode returned ' + response.status)
  const user = (await response.json()).data.matchedUser
  const calendar = JSON.parse(user.submissionCalendar)
  const solved = Object.fromEntries(user.submitStatsGlobal.acSubmissionNum.map(d => [d.difficulty, d.count]))
  const levels = ['All', 'Easy', 'Medium', 'Hard']
  if (!calendar || !levels.every(k => Number.isInteger(solved[k])) || solved.All !== solved.Easy + solved.Medium + solved.Hard)
    throw new Error('Incomplete LeetCode stats')

  // UTC dates, Sunday first. Leave future days and days outside the year blank.
  const today = Math.floor(Date.now() / 86400000)
  const start = today - 364
  const first = start - new Date(start * 86400000).getUTCDay()
  const days = []
  let active = 0, submissions = 0
  for (let day = start; day <= today; day++) {
    const date = new Date(day * 86400000)
    const count = calendar[day * 86400] ?? 0
    if (!Number.isInteger(count) || count < 0) throw new Error('Invalid submission count')
    submissions += count
    if (count) active++
    days.push({ day, date, count })
  }
  const step = (WIDTH - 13) / 52
  const desc = `${submissions} submissions on ${active} active days in the past year`

  save('leetcode', 293, 'LeetCode · emnoigi1452', solved.All + ' solved. ' + desc, t => {
    const shades = [t.empty, ...t.ramp]
    const cells = days.flatMap(({ day, date, count }) => {
      const x = Math.floor((day - first) / 7) * step
      const out = []
      if (date.getUTCDate() === 1 && today - day >= 14)
        out.push(text(x.toFixed(1), 140, date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), t.muted, { size: 12 }))
      const shade = count >= 10 ? 4 : count >= 5 ? 3 : count >= 2 ? 2 : count
      out.push(`<rect x="${x.toFixed(1)}" y="${(150 + date.getUTCDay() * step).toFixed(1)}" width="13" height="13" fill="${shades[shade]}"/>`)
      return out
    })
    const key = shades.map((color, i) => `<rect x="${WIDTH - 110 + 16 * i}" y="280" width="12" height="12" fill="${color}"/>`)
    return [
      ...header(t, 'LeetCode', 'emnoigi1452'),
      ...stats(t, 72, [['Solved', solved.All]]),
      ...stats(t, 72, ['Easy', 'Medium', 'Hard'].map(level => [level, solved[level], t.difficulty[level]]), 112, 'end'),
      ...cells,
      text(0, 290, desc, t.muted),
      text(WIDTH - 116, 290, 'Less', t.muted, { size: 12, anchor: 'end' }),
      ...key,
      text(WIDTH, 290, 'More', t.muted, { size: 12, anchor: 'end' }),
    ]
  })
}

if (process.argv[2] === 'github') github()
else if (process.argv[2] === 'leetcode') await leetcode()
else throw new Error('Choose github or leetcode')
