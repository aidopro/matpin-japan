import {disconnect} from '../social'
export const dynamic='force-dynamic'
export async function POST(req:Request){return disconnect(req)}
