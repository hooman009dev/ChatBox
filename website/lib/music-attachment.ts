export const musicExtensions = ['mp3','m4a','aac','flac','ogg','opus','wav','weba','aiff','aif','wma'] as const;
const musicExtension = new RegExp(`\\.(?:${musicExtensions.join('|')})$`, 'i');

export function isMusicAttachment(message: {kind:string;mimeType?:string|null;fileName?:string|null}) {
 return message.kind === 'file' && (/^audio\//i.test(message.mimeType ?? '') || musicExtension.test(message.fileName ?? ''));
}
