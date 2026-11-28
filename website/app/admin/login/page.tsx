import AdminLoginForm from './AdminLoginForm';
import {getCurrentAdmin} from '@/lib/admin-auth';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams?:Promise<{error?:string}>}){if(await getCurrentAdmin())redirect('/admin');return <AdminLoginForm searchParams={await searchParams}/>;}
