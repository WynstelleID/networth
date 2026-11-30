import { notFound } from "next/navigation"
import { CategoryView } from "@/components/assets/category-view"
import { HydrationGate } from "@/components/hydration-gate"
import { CATEGORIES } from "@/lib/categories"
import type { AssetCategory } from "@/lib/types"

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.id }))
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params
  if (!CATEGORIES.some((c) => c.id === category)) notFound()
  return (
    <HydrationGate>
      <CategoryView category={category as AssetCategory} />
    </HydrationGate>
  )
}
