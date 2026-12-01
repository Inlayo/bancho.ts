interface PageHeaderProps {
  title: string;
  description?: string;
}

/** Standard page title block with consistent spacing. */
export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </h1>
      {description && (
        <p className="max-w-2xl text-sm leading-6 text-muted sm:text-base">
          {description}
        </p>
      )}
    </header>
  );
}
