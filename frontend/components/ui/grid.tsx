import React from "react"
import { cn } from "@/lib/utils"

interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  columns?: {
    sm?: number
    md?: number
    lg?: number
  }
  gapX?: number
  gapY?: number
  children: React.ReactNode
}

export function Grid({
  columns = { sm: 1, md: 2, lg: 3 },
  gapX = 4,
  gapY = 4,
  className,
  children,
  ...props
}: GridProps) {
  return (
    <div
      className={cn(
        "grid",
        {
          "grid-cols-1": columns.sm === 1,
          "sm:grid-cols-1": columns.sm === 1,
          "sm:grid-cols-2": columns.sm === 2,
          "sm:grid-cols-3": columns.sm === 3,
          "md:grid-cols-1": columns.md === 1,
          "md:grid-cols-2": columns.md === 2,
          "md:grid-cols-3": columns.md === 3,
          "md:grid-cols-4": columns.md === 4,
          "lg:grid-cols-1": columns.lg === 1,
          "lg:grid-cols-2": columns.lg === 2,
          "lg:grid-cols-3": columns.lg === 3,
          "lg:grid-cols-4": columns.lg === 4,
          "lg:grid-cols-5": columns.lg === 5,
          "lg:grid-cols-6": columns.lg === 6,
        },
        `gap-x-${gapX} gap-y-${gapY}`,
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
} 