export function PageHeader({
  eyebrow,
  title,
  children,
  actions,
}: {
  eyebrow: string
  title: string
  children?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="animate-rise">
      <p className="label-mono text-muted-foreground">{eyebrow}</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <h1 className="font-display min-w-0 truncate text-[1.75rem] leading-tight md:text-4xl">{title}</h1>
        {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
      </div>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}
