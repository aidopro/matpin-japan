import {signOut} from '../social'
export const dynamic='force-dynamic'
export async function POST(req:Request){return signOut(req)}
