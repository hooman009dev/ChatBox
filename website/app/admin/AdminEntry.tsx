import {getCurrentAdmin} from '@/lib/admin-auth';
import {redirect} from 'next/navigation';
import AdminConsole from './AdminConsole';
export default async function AdminEntry({section='overview',caseId}:{section?:string;caseId?:number}){
 const admin=await getCurrentAdmin();if(!admin)redirect('/admin/login');
 return <AdminConsole section={section} caseId={caseId} admin={{username:admin.username,role:admin.role}}/>;
}
