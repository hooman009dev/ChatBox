import AdminEntry from '../../AdminEntry';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{reportId:string}>}){const {reportId}=await params;return <AdminEntry section='case' caseId={Number(reportId)}/>;}
