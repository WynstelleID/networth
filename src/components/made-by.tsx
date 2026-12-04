import { cn } from "@/lib/utils"

export function MadeBy({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Made by{" "}
      <a
        href="https://www.linkedin.com/in/dandi-setiyawan/"
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-foreground underline-offset-4 hover:underline"
      >
        Dandi Setiyawan
      </a>
    </p>
  )
}
