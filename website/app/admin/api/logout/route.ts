import {NextRequest,NextResponse} from 'next/server';
import {logoutAdmin} from '@/lib/admin-auth';
import {sameOrigin,adminFailure} from '@/lib/admin-http';
export async function POST(request:NextRequest){try{sameOrigin(request);const id=request.cookies.get('admin_session')?.value;if(id)await logoutAdmin(id);const response=new NextResponse(null,{status:303,headers:{Location:'/admin/login','Cache-Control':'no-store'}});response.cookies.delete('admin_session');return response;}catch(error){return adminFailure(error);}}
