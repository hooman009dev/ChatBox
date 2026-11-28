import {hasChatModeration} from './support-service';
import {userFeatures} from './user-features';
import {uploadLimitBytes,uploadSizeError} from './upload-policy';
export function assertUploadAllowed(userId:string,bytes:number){
 const error=uploadSizeError(bytes,uploadLimitBytes({...userFeatures(userId),chatModeration:hasChatModeration(userId)}));
 if(error)throw Error(error);
}
