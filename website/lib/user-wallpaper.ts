import {getDbConnection} from './db';
export type WallpaperFit='cover'|'contain'|'repeat';
export function wallpaperDb(){const db=getDbConnection();db.exec('CREATE TABLE IF NOT EXISTS user_wallpapers(user_id TEXT PRIMARY KEY,image BLOB NOT NULL,mime TEXT NOT NULL,fit TEXT NOT NULL,updated_at TEXT NOT NULL)');return db;}
export function readWallpaper(userId:string){return wallpaperDb().prepare('SELECT image,mime,fit,updated_at FROM user_wallpapers WHERE user_id=?').get(userId) as {image:Buffer;mime:string;fit:WallpaperFit;updated_at:string}|undefined;}
export function saveWallpaper(userId:string,image:Buffer,mime:string,fit:string){
 if(!['cover','contain','repeat'].includes(fit))throw Error('Invalid wallpaper layout.');
 if(!image.length||image.length>3*1024*1024)throw Error('Wallpaper must be smaller than 3 MB.');
 const valid=mime==='image/webp'?image.toString('ascii',0,4)==='RIFF'&&image.toString('ascii',8,12)==='WEBP':mime==='image/jpeg'?image[0]===255&&image[1]===216&&image[2]===255:mime==='image/png'?image.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):false;
 if(!valid)throw Error('Choose a JPEG, PNG or WebP wallpaper.');
 const updatedAt=new Date().toISOString();wallpaperDb().prepare('INSERT INTO user_wallpapers VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET image=excluded.image,mime=excluded.mime,fit=excluded.fit,updated_at=excluded.updated_at').run(userId,image,mime,fit,updatedAt);return updatedAt;
}
