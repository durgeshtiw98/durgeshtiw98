import {readFile, mkdir, writeFile} from 'node:fs/promises';
const config = JSON.parse(await readFile(new URL('./config.json', import.meta.url)));
if (!process.env.GITHUB_TOKEN) { console.log('GITHUB_TOKEN not set; keeping sample data.'); process.exit(0); }
const query = `query($login:String!,$cursor:String) { user(login:$login) { contributionsCollection { totalCommitContributions totalPullRequestContributions totalIssueContributions contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } } } followers { totalCount } repositories(first:100,after:$cursor,ownerAffiliations:OWNER,isFork:false) { totalCount pageInfo { hasNextPage endCursor } nodes { stargazerCount languages(first:100,orderBy:{field:SIZE,direction:DESC}) { edges { size node { name color } } } } } } }`;
let cursor=null, user, repositories=[];
do {
 const response=await fetch('https://api.github.com/graphql',{method:'POST',headers:{authorization:`Bearer ${process.env.GITHUB_TOKEN}`,'content-type':'application/json','user-agent':'profile-cards'},body:JSON.stringify({query,variables:{login:config.username,cursor}})});
 const result=await response.json(); if(!response.ok || result.errors || !result.data?.user) throw new Error(JSON.stringify(result.errors || result));
 user=result.data.user; repositories.push(...user.repositories.nodes); cursor=user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
} while(cursor);
const languages={}; for(const repo of repositories) for(const edge of repo.languages.edges) { const item=languages[edge.node.name] ||= {name:edge.node.name,color:edge.node.color,size:0}; item.size+=edge.size; }
const output={calendar:user.contributionsCollection.contributionCalendar,commits:user.contributionsCollection.totalCommitContributions,prs:user.contributionsCollection.totalPullRequestContributions,issues:user.contributionsCollection.totalIssueContributions,stars:repositories.reduce((n,r)=>n+r.stargazerCount,0),repos:user.repositories.totalCount,followers:user.followers.totalCount,languages:Object.values(languages).sort((a,b)=>b.size-a.size)};
await mkdir(new URL('./data/',import.meta.url),{recursive:true}); await writeFile(new URL('./data/github.json',import.meta.url),JSON.stringify(output,null,2)+'\n'); console.log('Fetched public GitHub data.');
