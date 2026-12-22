import {writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const query = `query {
  user(login:"iiammanish69") {
    contributionsCollection {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
    repositories(first:100,privacy:PUBLIC,isFork:false,ownerAffiliations:[OWNER],orderBy:{field:PUSHED_AT,direction:DESC}) {
      nodes { name languages(first:10,orderBy:{field:SIZE,direction:DESC}) { edges { size node { name } } } }
    }
  }
}`
const result = JSON.parse(execFileSync('gh',['api','graphql','-f','query='+query],{encoding:'utf8'}))
const {contributionsCollection, repositories} = result.data.user
const {weeks,totalContributions} = contributionsCollection.contributionCalendar
const days = weeks.flatMap(w=>w.contributionDays)
if (days.length < 360) throw Error('Incomplete calendar')
const sizes = new Map()
for(const repo of repositories.nodes) {
  if(repo.name==='iiammanish69') continue
  for(const {node,size} of repo.languages.edges)
    sizes.set(node.name,(sizes.get(node.name)||0)+size)
}
const langs = [...sizes].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([key])=>key).join(' · ')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let streak=0,best=0
for(const day of days){
  streak=day.contributionCount?streak+1:0
  best=Math.max(streak,best)
}
const tiles=[], trail=[]
const step=1092/weeks.length
weeks.forEach(({contributionDays},i)=>{
  const column=[]
  for(const {date,contributionCount:n} of contributionDays){
    const x=(54+i*step).toFixed(1), y=120+new Date(date+'T00:00:00Z').getUTCDay()*21
    const fill=n>9?'#ddff74':n>5?'#c3baff':n>2?'#9b8bff':n?'#6357ab':'#242536'
    tiles.push(`<rect x="${x}" y="${y}" width="16" height="16" rx="4" fill="${fill}"/>`)
    column.push((Number(x)+8)+','+(y+8))
  }
  trail.push(...(i%2?column.reverse():column))
})
const label = `${totalContributions} contributions over the past year. Current streak ${streak} days, best streak ${best} days. Top languages by public project bytes: ${langs}`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="344" viewBox="0 0 1200 344" role="img">
<title>${label}</title>
<style>@media(prefers-reduced-motion:reduce){.snake{display:none}}</style>
<rect width="1200" height="344" rx="19" fill="#0c0d15"/>
<g fill="#f7f6ff" font-family="Arial,sans-serif" font-size="29" font-weight="bold">
<text x="54" y="74">${totalContributions} contributions</text>
<text x="530" y="74" fill="#ddff74">Streak · ${streak}d</text>
<text x="1146" y="74" text-anchor="end">Best · ${best}d</text>
</g>
${tiles.join('')}
<g class="snake">${[0,1,2,3,4,5,6].map(i=>`<circle cx="0" cy="0" r="${8-i*.65}" opacity="${1-i*.13}" fill="#ddff74"><animateMotion path="M${trail.join(' L')}" dur="42s" begin="-${10-i*.09}s" repeatCount="indefinite"/></circle>`).join('')}</g>
<g font-family="monospace" font-size="20" fill="#c6c5db">
<text x="54" y="309">PAST YEAR / ${days.at(-1).date}</text>
<text x="1146" y="309" text-anchor="end">${langs}</text>
</g></svg>`
writeFileSync('assets/activity.svg',svg+'\n')
