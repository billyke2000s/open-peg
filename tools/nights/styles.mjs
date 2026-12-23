// style shots by the game's own number, with their points alone and in a Duel (docs/nights-spec/rules.md)
export const STYLES=[['Long Shot',25000,5000],['Flipper Maniac',25000,5000],['Extreme Slide',50000,5000],['Orange Attack',50000,5000],['Cool Clear',50000,5000],['Multiball Madness',25000,5000],['Hat Trick',10000,2500],['Hot Stuff',25000,5000],['Free Ball Frenzy',100000,10000],['Free Ball Skills',5000,2500],['Double Power',25000,2500],['Kick the Bucket',25000,5000],['Lucky Bounce',25000,2500],['Mad Skillz',25000,5000],['Crazy Mad Skillz',100000,10000],['Super Long Shot',50000,10000],['Pyramid Pickup',10000,5000],['Bucket Bonus',0,2500],[null],['Mega Shot Bonus',0,2500],['Eye of the Pyramid',10000,5000],['Double Long Shot',25000,10000],['Off the Wall',25000,5000],['Shock It to Me',25000,5000]]
export const bonuses=Object.fromEntries(STYLES.filter(s=>s[0]).map(([k,a,b])=>[k,[a,b]]))
// the fields of a word on screen, in the order the recorders write them after its text and number
export const WORD=['font','colour','shadow','life','age','blink','appear','vanish','layer','across','down','high','wide','x','y','vx','vy','size','turn','spin','calm','panel','coded','arrow','from','to','above']
const near=(a,b)=>a===b||typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<.002
const order=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[13]-b[13]||a[14]-b[14]||a[4]-b[4]
// null if the words are the same, else the first two that differ
export function wordsDiffer(ours,native){
 const got=ours.map(q=>[q.text,...WORD.map(k=>typeof q[k]==='boolean'?+q[k]:q[k])]).sort(order),want=native.map(q=>[q[0],...q.slice(2)]).sort(order)
 if(got.length===want.length&&want.every((q,i)=>q.every((v,j)=>near(v,got[i][j]))))return null
 const i=want.findIndex((q,i)=>!got[i]||!q.every((v,j)=>near(v,got[i][j])));return ['\n   want',JSON.stringify(want[i]??want.map(q=>q[0])),'\n   got ',JSON.stringify(got[Math.max(0,i)]),want.length,got.length].join(' ')
}
