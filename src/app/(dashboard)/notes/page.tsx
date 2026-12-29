import AuthRoute from '@/components/auth/AuthRoute';
import NotesPage from '@/components/dashboard/Notes';

export default function IncomeListPage() {
  return (
    <AuthRoute>
      <NotesPage />
    </AuthRoute>
  );
}