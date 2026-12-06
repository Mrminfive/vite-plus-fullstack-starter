import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';

function describeError(error: unknown): { title: string; detail: string } {
  if (isRouteErrorResponse(error)) {
    return {
      title: `${error.status} ${error.statusText || 'Request failed'}`,
      detail: typeof error.data === 'string' ? error.data : 'Unable to load the requested view.',
    };
  }
  if (error instanceof Error) {
    return {
      title: 'Something went wrong',
      detail: error.message,
    };
  }
  return {
    title: 'Unexpected error',
    detail: 'An unknown error occurred while rendering this page.',
  };
}

export function RouteErrorFallback() {
  const error = useRouteError();
  const { title, detail } = describeError(error);

  return (
    <div className="mx-auto max-w-[640px] px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="text-destructive">{title}</CardTitle>
          <CardDescription>{detail}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reload
          </Button>
          <Button asChild>
            <Link to="/">Back to Home</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
