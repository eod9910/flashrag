// components/ui/chart.tsx
import type React from "react"

interface ChartProps {
  data: any
}

export const BarChart: React.FC<ChartProps> = ({ data }) => {
  return (
    <div>
      {/* Placeholder for BarChart */}
      BarChart Component
    </div>
  )
}

export const LineChart: React.FC<ChartProps> = ({ data }) => {
  return (
    <div>
      {/* Placeholder for LineChart */}
      LineChart Component
    </div>
  )
}

export const PieChart: React.FC<ChartProps> = ({ data }) => {
  return (
    <div>
      {/* Placeholder for PieChart */}
      PieChart Component
    </div>
  )
}
