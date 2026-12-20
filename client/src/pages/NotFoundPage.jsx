import { Button } from '../components/common/Button.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <PageHeader title="Page not found" description="The address may be mistyped." />
      <Button to="/">Go to the dashboard</Button>
    </main>
  );
}
