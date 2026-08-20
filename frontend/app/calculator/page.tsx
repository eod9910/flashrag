"use client"

import Link from "next/link"
import { Brain } from "lucide-react"
import { Button } from "@/components/ui/button"
import CalculatorSurface from "@/components/calculator/CalculatorSurface"

export default function CalculatorPage() {
  return (
    <div className="w-full px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Math Calculator</h1>
        <Link href="/calculator/training">
          <Button variant="outline" size="sm">
            <Brain className="h-4 w-4 mr-2" />
            Training Stats
          </Button>
        </Link>
      </div>

      <CalculatorSurface />
    </div>
  )
}
