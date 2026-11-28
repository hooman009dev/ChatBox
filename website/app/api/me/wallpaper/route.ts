import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {readWallpaper,saveWallpaper,wallpaperDb} from '@/lib/user-wallpaper';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});const item=readWallpaper(me.id);
 if(req.nextUrl.searchParams.get('image')==='1'){if(!item)return new NextResponse(null,{status:404});return new NextResponse(new Uint8Array(item.image),{headers:{'Content-Type':item.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline'}});}
 return NextResponse.json({wallpaper:item?{fit:item.fit,updatedAt:item.updated_at}:null},{headers:{'Cache-Control':'private, no-store'}});
}
export async function PUT(req:NextRequest){const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});if(me.accountDeletionRequestedAt)return NextResponse.json({error:'Cancel account deletion before uploading.'},{status:403});
 try{if(Number(req.headers.get('content-length'))>3*1024*1024+65536)throw Error('Wallpaper must be smaller than 3 MB.');const form=await req.formData(),file=form.get('file');if(!(file instanceof File))throw Error('Choose a wallpaper.');if(file.size>3*1024*1024)throw Error('Wallpaper must be smaller than 3 MB.');const fit=String(form.get('fit')||'cover'),updatedAt=saveWallpaper(me.id,Buffer.from(await file.arrayBuffer()),file.type,fit);return NextResponse.json({wallpaper:{fit,updatedAt}});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to save wallpaper.'},{status:400});}
}
export async function DELETE(req:NextRequest){const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});wallpaperDb().prepare('DELETE FROM user_wallpapers WHERE user_id=?').run(me.id);return NextResponse.json({ok:true});}
