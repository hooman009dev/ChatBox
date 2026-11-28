import {NextResponse} from 'next/server';
import {getDbConnection} from '@/lib/db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
  try{
    getDbConnection().prepare('SELECT 1').get();
    return NextResponse.json({application:'chatbox',status:'ok'},{headers:{'Cache-Control':'no-store'}});
  }catch{
    return NextResponse.json({application:'chatbox',status:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
