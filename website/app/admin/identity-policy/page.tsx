import {getCurrentAdmin} from '@/lib/admin-auth';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Page(){const admin=await getCurrentAdmin();if(!admin)redirect('/admin/login');redirect('/admin/users');}
