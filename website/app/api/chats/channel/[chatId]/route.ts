import {channelAction,setChannelAvatar,saveChannelDescription} from '@/lib/channel-management';
import {sameOrigin,smallBody} from '@/lib/admin-http';
import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getChannelDetails, updateChannelSettings } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

function statusFromMessage(message: string) {
  if (message === "Chat not found." || message === "Channel not found.") return 404;
  if (message.includes("permission") || message.includes("Access denied") || message.includes("Only channel")) return 403;
  return 400;
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(_req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const channel = await getChannelDetails({ userId: me.id, chatId: routeParams.chatId });
    return NextResponse.json({ channel },{headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load channel.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    sameOrigin(req);
    const body = (await smallBody(req)) as {
      description?:string;action?:string;targetUserId?:string;confirm?:boolean;
      title?: string;
      channelId?: string;
      isPrivate?: boolean;
      showAdminNames?: boolean;
      allowMemberMessages?: boolean;
      allowMemberReactions?: boolean;
      allowMemberLinkCopy?: boolean;
    };
    if(body.action==='transfer'){
      if(body.confirm!==true)throw Error('Confirmation required.');
      await channelAction(me.id,routeParams.chatId,'transfer',body.targetUserId);
      return NextResponse.json({channel:await getChannelDetails({userId:me.id,chatId:routeParams.chatId})});
    }
    if(body.description!==undefined&&(typeof body.description!=='string'||body.description.length>500))throw Error('Description must be at most 500 characters.');
    const channel = await updateChannelSettings({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      title: body.title,
      channelId: body.channelId,
      isPrivate: body.isPrivate,
      showAdminNames: body.showAdminNames,
      allowMemberMessages: body.allowMemberMessages,
      allowMemberReactions: body.allowMemberReactions,
      allowMemberLinkCopy: body.allowMemberLinkCopy
    });
    if(body.description!==undefined)saveChannelDescription(me.id,routeParams.chatId,body.description);
    return NextResponse.json({ channel:await getChannelDetails({userId:me.id,chatId:routeParams.chatId}) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update channel.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function POST(req:NextRequest,ctx:Ctx){
 const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});
 try{sameOrigin(req);if(Number(req.headers.get('content-length')||0)>9*1024*1024)throw Error('Image is too large.');const body=await req.formData(),file=body.get('avatar');if(!(file instanceof File)&&body.get('removeAvatar')!=='true')throw Error('Choose an image.');const {chatId}=await ctx.params;await setChannelAvatar(me.id,chatId,file instanceof File?file:null);return NextResponse.json({channel:await getChannelDetails({userId:me.id,chatId})});}catch(error){const message=error instanceof Error?error.message:'Unable to update photo.';return NextResponse.json({error:message},{status:statusFromMessage(message)});}
}
export async function DELETE(req:NextRequest,ctx:Ctx){
 const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});
 try{sameOrigin(req);const body=await smallBody(req);if(body.confirm!==true||!['leave','delete'].includes(String(body.action)))throw Error('Confirmation required.');return NextResponse.json(await channelAction(me.id,(await ctx.params).chatId,body.action as 'leave'|'delete'));}catch(error){const message=error instanceof Error?error.message:'Unable to remove channel.';return NextResponse.json({error:message},{status:statusFromMessage(message)});}
}
