import {writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const query = `query {
  user(login:"iiammanish69") {
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
    repositories(first:100,privacy:PUBLIC,isFork:false,ownerAffiliations:[OWNER],orderBy:{field:PUSHED_AT,direction:DESC}) {
      pageInfo { hasNextPage }
      nodes { name stargazerCount languages(first:100,orderBy:{field:SIZE,direction:DESC}) { totalSize edges { size node { name } } } }
    }
  }
}`
const result = JSON.parse(execFileSync('gh',['api','graphql','-f','query='+query],{encoding:'utf8'}))
const {contributionsCollection, repositories} = result.data.user
const {weeks,totalContributions} = contributionsCollection.contributionCalendar
const days = weeks.flatMap(w=>w.contributionDays)
if (days.length < 360) throw Error('Incomplete calendar')
if(repositories.pageInfo.hasNextPage) throw Error("More than 100 public repositories")
let totalBytes=0
const sizes = new Map()
for(const repo of repositories.nodes) {
  if(repo.name==='iiammanish69') continue
  totalBytes+=repo.languages.totalSize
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

// Keep aggregate metrics and the contribution calendar on the same snapshot.
const esc = str => String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const card = (name,title,detail,body) => {
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="412" height="224" viewBox="0 0 412 224" role="img">
<title>${esc(title+' — '+detail)}</title>
<rect width="412" height="224" rx="14" fill="#0c0d15"/>
<g font-family="Arial, sans-serif" fill="#f7f6ff">
<text x="22" y="36" font-size="20" font-weight="700">${title}</text>
<path fill="#ddff74" d="M380 16Q381 26 391 27Q381 28 380 38Q379 28 369 27Q379 26 380 16"/>
${body}
</g></svg>`
  writeFileSync('assets/'+name+'.svg',markup+'\n')
}
const metrics = [
  ['Commits · past year',contributionsCollection.totalCommitContributions],
  ['Active days · past year',days.filter(d=>d.contributionCount>0).length],
  ['Public repositories',repositories.nodes.length],
  ['Stars earned',repositories.nodes.reduce((sum,r)=>sum+r.stargazerCount,0)]
]
card('stats','GitHub stats',metrics.map(([k,v])=>k+' '+v).join(', '),
  '<path stroke="#2a293d" d="M22 54H390 M22 132H390 M206 67V198"/>'+
  metrics.map(([k,v],i)=>`<g transform="translate(${i%2?227:22} ${i<2?94:172})">
    <text fill="${i<2?'#ddff74':'#b8aeff'}" font-size="32" font-weight="bold">${v.toLocaleString('en-US')}</text>
    <text y="22" fill="#d4d3e6" font-size="14">${k}</text></g>`).join(''))
const entries=[...sizes].sort((a,b)=>b[1]-a[1])
const shown=entries.slice(0,6)
const sum=()=>shown.reduce((s,[,n])=>s+n,0)
if(sum()<totalBytes){
  if(shown.length===6) shown.pop()
  shown.push(['Other',totalBytes-sum()])
}
if(!totalBytes || sum()!==totalBytes) throw Error('Invalid language totals')
const colors=['#b8aeff','#ddff74','#59d6fa','#ff90bd','#ffbd71','#999fbf']
let offset=0,bar='',legend=''
const labels=shown.map(([name,n],i)=>{
  const ratio=n/totalBytes, w=368*ratio, color=colors[i]
  bar+=`<rect x="${22+offset}" y="58" width="${w}" height="14" fill="${color}"/>`
  offset+=w
  const pct=ratio<0.0001?'&lt;0.01%':(ratio*100).toFixed(2)+'%'
  legend+=`<g transform="translate(${i%2?218:22} ${106+Math.floor(i/2)*32})" font-size="14">
    <circle cx="5" cy="-5" r="5" fill="${color}"/>
    <text x="17" ${name.length>12?'textLength="94" lengthAdjust="spacingAndGlyphs"':''}>${esc(name)}</text>
    <text x="172" text-anchor="end" fill="#d4d3e6">${pct}</text></g>`
  return name+' '+pct.replace('&lt;','<')
})
card('languages','Most used languages',labels.join(', '),
  '<clipPath id="bar"><rect x="22" y="58" width="368" height="14" rx="7"/></clipPath><g clip-path="url(#bar)">'+bar+'</g>'+legend+
  '<text x="22" y="203" font-size="13" fill="#acaac5">By code size · public projects only</text>')

const followers = result.data.user.followers.totalCount
if (!Number.isSafeInteger(followers) || followers < 0) throw Error('Missing follower count')
const count = followers.toLocaleString('en-US')
const width = 144 + count.length*9
writeFileSync('assets/followers.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" viewBox="0 0 ${width} 28" role="img">
<title>GitHub followers: ${count}</title>
<rect width="118" height="28" fill="#10111e"/>
<rect x="118" width="${width-118}" height="28" fill="#ddff74"/>
<g fill="none" stroke="#ddff74" stroke-width="1.6" stroke-linecap="round">
<circle cx="15" cy="11" r="3.1"/><path d="M9 20a6 5 0 0 1 12 0M21 8a3 3 0 0 1 0 6M23 16q3 1 3 4"/></g>
<g font-family="Verdana,Arial,sans-serif" font-weight="bold" text-anchor="middle">
<text x="72" y="18" font-size="10" fill="#f7f6ff" letter-spacing="1.3">FOLLOWERS</text>
<text x="${118+(width-118)/2}" y="18.5" font-size="13" fill="#10111e">${count}</text>
</g></svg>\n`)
