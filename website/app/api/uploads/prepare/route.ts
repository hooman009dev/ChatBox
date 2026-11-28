import {withUploadedFile} from "@/lib/resumable-upload";
import {NextRequest,NextResponse} from "next/server";
import {getAuthUserFromRequest} from "@/lib/auth";
import {prepareVideoUpload,discardPreparedVideoUpload} from "@/lib/prepared-video";
import {jsonProcessingStream} from "@/lib/json-processing-stream";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
  const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:"Unauthorized"},{status:401});
  if(me.accountDeletionRequestedAt)return NextResponse.json({error:"Cancel account deletion before uploading."},{status:403});
  try{
    const form=await req.formData(),file=form.get("file"),token=form.get("resumableUploadToken");
    if(typeof token==="string"&&token)return jsonProcessingStream(async()=>({prepared:await withUploadedFile(me.id,token,async(file,assertActive)=>{
      const prepared=await prepareVideoUpload(me.id,file);
      try{await assertActive();return prepared;}catch(error){await discardPreparedVideoUpload(me.id,prepared.token);throw error;}
    })}));
    if(!(file instanceof File))throw new Error("Choose a video to compress.");
    return jsonProcessingStream(async()=>({prepared:await prepareVideoUpload(me.id,file)}));
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Cannot prepare video."},{status:400});}
}
export async function DELETE(req:NextRequest){
  const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:"Unauthorized"},{status:401});
  try{await discardPreparedVideoUpload(me.id,req.nextUrl.searchParams.get("token")||"");return NextResponse.json({ok:true});}
  catch{return NextResponse.json({error:"Prepared video was not found."},{status:404});}
}
