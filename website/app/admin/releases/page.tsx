import {getCurrentAdmin} from '@/lib/admin-auth';
import {redirect} from 'next/navigation';
import AdminReleaseManager from './AdminReleaseManager';
export const dynamic='force-dynamic';
export default async function Page(){const admin=await getCurrentAdmin();if(!admin)redirect('/admin/login');if(admin.role!=='super_admin')redirect('/admin');return <AdminReleaseManager admin={{username:admin.username,role:admin.role}}/>;}
