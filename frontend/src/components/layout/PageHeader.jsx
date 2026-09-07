// Título + ação primária, repetido pelas três telas. Extraído por ser duplicação
// real (3ª ocorrência), não por antecipação — mesmo critério usado no backend
// quando `money`/`date`/`description` foram para common.schema.js na Sprint 07.
function PageHeader({ title, description, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export default PageHeader;
