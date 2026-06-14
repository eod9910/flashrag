"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Search, ZoomIn, ZoomOut } from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"

export default function KnowledgeGraphPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState(1)
  const [subject, setSubject] = useState("all")
  const [searchTerm, setSearchTerm] = useState("")

  // This would be a real D3 or other graph visualization in a production app
  // Here we're just simulating a simple knowledge graph visualization
  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Set canvas dimensions
    canvas.width = canvas.offsetWidth * 2
    canvas.height = canvas.offsetHeight * 2

    // Scale for high DPI displays
    ctx.scale(2, 2)

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Apply zoom
    ctx.save()
    ctx.translate(canvas.width / 4, canvas.height / 4)
    ctx.scale(zoom, zoom)

    // Draw nodes and connections
    drawKnowledgeGraph(ctx, subject, searchTerm)

    ctx.restore()
  }, [zoom, subject, searchTerm])

  const drawKnowledgeGraph = (ctx: CanvasRenderingContext2D, subject: string, searchTerm: string) => {
    // Sample data - in a real app this would come from the backend
    const nodes = [
      { id: 1, name: "Photosynthesis", subject: "biology", x: 0, y: 0, radius: 40 },
      { id: 2, name: "Chlorophyll", subject: "biology", x: -120, y: -80, radius: 30 },
      { id: 3, name: "Sunlight", subject: "physics", x: 100, y: -90, radius: 25 },
      { id: 4, name: "Carbon Dioxide", subject: "chemistry", x: -90, y: 100, radius: 35 },
      { id: 5, name: "Oxygen", subject: "chemistry", x: 110, y: 80, radius: 30 },
      { id: 6, name: "Glucose", subject: "chemistry", x: 50, y: 150, radius: 28 },
      { id: 7, name: "Plant Cell", subject: "biology", x: -150, y: 0, radius: 35 },
      { id: 8, name: "Energy", subject: "physics", x: 170, y: 0, radius: 32 },
    ]

    const edges = [
      { source: 1, target: 2 },
      { source: 1, target: 3 },
      { source: 1, target: 4 },
      { source: 1, target: 5 },
      { source: 1, target: 6 },
      { source: 1, target: 7 },
      { source: 1, target: 8 },
      { source: 2, target: 7 },
      { source: 3, target: 8 },
      { source: 4, target: 6 },
      { source: 5, target: 8 },
    ]

    // Filter nodes based on subject and search term
    const filteredNodes = nodes.filter((node) => {
      if (subject !== "all" && node.subject !== subject) return false
      if (searchTerm && !node.name.toLowerCase().includes(searchTerm.toLowerCase())) return false
      return true
    })

    const filteredNodeIds = new Set(filteredNodes.map((node) => node.id))

    // Filter edges based on filtered nodes
    const filteredEdges = edges.filter((edge) => filteredNodeIds.has(edge.source) && filteredNodeIds.has(edge.target))

    // Draw edges
    ctx.strokeStyle = "rgba(150, 150, 150, 0.6)"
    ctx.lineWidth = 2

    filteredEdges.forEach((edge) => {
      const source = nodes.find((node) => node.id === edge.source)
      const target = nodes.find((node) => node.id === edge.target)

      if (source && target) {
        ctx.beginPath()
        ctx.moveTo(source.x, source.y)
        ctx.lineTo(target.x, target.y)
        ctx.stroke()
      }
    })

    // Draw nodes
    filteredNodes.forEach((node) => {
      // Node background
      ctx.beginPath()
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2)

      // Color based on subject
      switch (node.subject) {
        case "biology":
          ctx.fillStyle = "rgba(46, 204, 113, 0.7)"
          break
        case "chemistry":
          ctx.fillStyle = "rgba(52, 152, 219, 0.7)"
          break
        case "physics":
          ctx.fillStyle = "rgba(155, 89, 182, 0.7)"
          break
        default:
          ctx.fillStyle = "rgba(149, 165, 166, 0.7)"
      }

      // Highlight if searched
      if (searchTerm && node.name.toLowerCase().includes(searchTerm.toLowerCase())) {
        ctx.shadowColor = "rgba(255, 255, 0, 0.8)"
        ctx.shadowBlur = 15
      } else {
        ctx.shadowColor = "transparent"
        ctx.shadowBlur = 0
      }

      ctx.fill()
      ctx.strokeStyle = "#fff"
      ctx.lineWidth = 2
      ctx.stroke()

      // Node label
      ctx.fillStyle = "#fff"
      ctx.font = "12px Arial"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"

      // Wrap text if needed
      const words = node.name.split(" ")
      if (words.length > 1 && node.name.length > 10) {
        ctx.fillText(words[0], node.x, node.y - 6)
        ctx.fillText(words.slice(1).join(" "), node.x, node.y + 6)
      } else {
        ctx.fillText(node.name, node.x, node.y)
      }
    })
  }

  return (
    <div className="container py-6">
      <div className="flex items-center gap-2 mb-6">
        <SidebarTrigger className="md:hidden mr-2" />
        <h1 className="text-3xl font-bold">Knowledge Graph</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>Concept Relationships</CardTitle>
            <CardDescription>Visual representation of knowledge connections</CardDescription>
          </CardHeader>
          <CardContent className="p-0 relative">
            <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
              <Button variant="outline" size="icon" onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}>
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={() => setZoom(Math.min(2, zoom + 0.1))}>
                <ZoomIn className="h-4 w-4" />
              </Button>
            </div>
            <canvas ref={canvasRef} className="w-full h-[600px] rounded-md" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Graph Controls</CardTitle>
            <CardDescription>Filter and customize the knowledge graph</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search Concepts</Label>
              <div className="flex gap-2">
                <Input
                  id="search"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Button variant="outline" size="icon">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject">Subject Filter</Label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger id="subject">
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  <SelectItem value="biology">Biology</SelectItem>
                  <SelectItem value="chemistry">Chemistry</SelectItem>
                  <SelectItem value="physics">Physics</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <Label htmlFor="zoom">Zoom Level</Label>
                <span className="text-sm text-muted-foreground">{Math.round(zoom * 100)}%</span>
              </div>
              <Slider
                id="zoom"
                min={0.5}
                max={2}
                step={0.1}
                value={[zoom]}
                onValueChange={(value) => setZoom(value[0])}
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setZoom(1)
                setSubject("all")
                setSearchTerm("")
              }}
            >
              Reset View
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Legend</CardTitle>
          <CardDescription>Understanding the knowledge graph</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-[rgba(46,204,113,0.7)]"></div>
              <span>Biology Concepts</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-[rgba(52,152,219,0.7)]"></div>
              <span>Chemistry Concepts</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-full bg-[rgba(155,89,182,0.7)]"></div>
              <span>Physics Concepts</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-white rounded-full"></div>
              <span>Concept Node</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-0 border-t-2 border-[rgba(150,150,150,0.6)]"></div>
              <span>Relationship</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
