import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const colors = ['#76eadb', '#beabff', '#ffda83', '#93c8ff', '#ffaeba', '#8597b9']
const fmt = n => n.toLocaleString('en-US')
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function text(x, y, label, size = 21, color = '#eff6ff', anchor = 'start', bold = false) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${bold ? 700 : 400}">${escape(String(label))}</text>`
}
function card(name, height, title, desc, elements) {
  writeFileSync(`assets/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="${height}" viewBox="0 0 840 ${height}" role="img" aria-labelledby="title desc" font-family="Segoe UI, Arial, sans-serif">
  <title id="title">${escape(title)}</title>
  <desc id="desc">${escape(desc)}</desc>
  <defs>
    <linearGradient id="sky" x2="1" y2=".4">
      <stop stop-color="#271e4a"/><stop offset=".55" stop-color="#172953"/><stop offset="1" stop-color="#103c55"/>
    </linearGradient>
  </defs>
  <rect width="840" height="${height}" rx="18" fill="url(#sky)"/>
  ${elements.join('\n  ')}
</svg>\n`)
}

function github() {
  const api = (...args) => JSON.parse(execFileSync('gh', ['api', ...args], { encoding: 'utf8' }))
  const query = `query {
    user(login:"StellarSeal") {
      repositories(first:100, ownerAffiliations:OWNER, visibility:PUBLIC, isFork:false) {
        pageInfo { hasNextPage }
        nodes { stargazerCount languages(first:100) { pageInfo { hasNextPage } edges { size node { name } } } }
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
  const bytes = new Map()
  for (const repo of repositories.nodes) {
    for (const { node, size } of repo.languages.edges)
      bytes.set(node.name, (bytes.get(node.name) || 0) + size)
  }
  const ranked = [...bytes].sort((a, b) => b[1] - a[1])
  const total = ranked.reduce((sum, [, n]) => sum + n, 0)
  const languages = ranked.slice(0, 5)
  if (ranked.length > 5) languages.push(['Other', ranked.slice(5).reduce((sum, [, n]) => sum + n, 0)])
  const elements = [
    text(32, 44, 'Public GitHub stats', 26, colors[0], 'start', true),
    text(433, 44, 'Top languages', 26, colors[1], 'start', true),
    '<path d="M398 27V254" stroke="#ffffff" stroke-opacity=".19"/>',
  ]
  metrics.forEach(([label, n], i) => {
    const y = 91 + i * 40
    elements.push(text(32, y, label), text(361, y, fmt(n), 25, i === 0 ? colors[2] : colors[0], 'end', true))
  })
  let start = 433
  languages.forEach(([name, n], i) => {
    const width = n / total * 374
    const y = 112 + 29 * i
    elements.push(`<rect x="${start.toFixed(1)}" y="65" width="${width.toFixed(1)}" height="13" fill="${colors[i]}"/>`,
      `<circle cx="440" cy="${y - 7}" r="6" fill="${colors[i]}"/>`, text(457, y, name),
      text(807, y, (n / total * 100).toFixed(1) + '%', 20, '#e0eafa', 'end'))
    start += width
  })
  card('github', 284, 'StellarSeal on GitHub', metrics.map(([k, n]) => k + ' ' + n).join(', '), elements)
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
  const elements = [text(31, 42, 'LeetCode', 27, colors[2], 'start', true),
    text(808, 41, 'emnoigi1452', 21, '#bfd4ee', 'end')]
  levels.forEach((key, i) => {
    const x = 31 + 199 * i
    elements.push(text(x, 90, solved[key] + ' ' + (i ? key : 'solved'), 24, ['#fff', colors[0], colors[2], colors[4]][i], 'start', true))
  })
  const shades = ['#34496c', '#407d99', '#45b3ba', '#72f3dc', '#ffda83']
  let active = 0, submissions = 0
  for (let day = start; day <= today; day++) {
    const date = new Date(day * 86400000)
    const count = calendar[day * 86400] ?? 0
    if (!Number.isInteger(count) || count < 0) throw new Error('Invalid submission count')
    submissions += count
    if (count) active++
    const x = 31 + Math.floor((day - first) / 7) * 14.75
    const y = 143 + date.getUTCDay() * 14.75
    if (date.getUTCDate() === 1 && today - day >= 14)
      elements.push(text(x, 131, date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), 17, '#bfd4ee'))
    const shade = count >= 10 ? 4 : count >= 5 ? 3 : count >= 2 ? 2 : count
    elements.push(`<rect x="${x}" y="${y}" width="12" height="12" rx="2.5" fill="${shades[shade]}"/>`)
  }
  const desc = `${submissions} submissions on ${active} active days over the last 365 days`
  elements.push(text(31, 282, desc, 19), text(640, 282, 'Less', 16, '#bfd4ee'), text(810, 282, 'More', 16, '#bfd4ee', 'end'))
  shades.forEach((color, i) => elements.push(`<rect x="${681 + 16*i}" y="269" width="12" height="12" rx="2" fill="${color}"/>`))
  card('leetcode', 307, 'LeetCode · emnoigi1452', solved.All + ' solved. ' + desc, elements)
}

if (process.argv[2] === 'github') github()
else if (process.argv[2] === 'leetcode') await leetcode()
else throw new Error('Choose github or leetcode')
