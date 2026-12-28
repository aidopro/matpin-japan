import {env} from 'cloudflare:workers'
import {deviceOwner,digest,Invalid} from '../login/keys'
import {gate} from './visitor'

const windowMs=30*60*1000

// The check and both writes share a D1 transaction. A repeated view never extends the window.
export async function recordView(req:Request,target:string){
 const viewer=await deviceOwner(req)
 if(!viewer)throw new Invalid('브라우저 식별값이 필요해요.')
 await gate(req,viewer,'view')
 const db=env.DB!
 const key=await digest('view:'+target+':'+viewer)
 const now=Date.now()
 const [, ,current]=await db.batch<{total:number}>([
  db.prepare(`INSERT INTO place_views(target,total)
    SELECT ?,1 WHERE NOT EXISTS (SELECT 1 FROM abuse_windows WHERE key=? AND expires>?)
    ON CONFLICT(target) DO UPDATE SET total=place_views.total+1`).bind(target,key,now),
  db.prepare(`INSERT INTO abuse_windows(key,hits,expires) VALUES (?,1,?)
    ON CONFLICT(key) DO UPDATE SET expires=excluded.expires WHERE abuse_windows.expires<=?`).bind(key,now+windowMs,now),
  db.prepare('SELECT total FROM place_views WHERE target=?').bind(target)
 ])
 return {target,total:current.results[0].total}
}
