"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Grid } from "@/components/ui/grid"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BookOpen, Calculator, Code, FileText, MessageSquare, Plus } from "lucide-react"

const subjects = [
  {
    id: "biology",
    title: "Biology 101",
    description: "Fundamentals of cellular biology, genetics, evolution, and ecosystems",
    resources: 24,
  },
  {
    id: "chemistry",
    title: "Chemistry",
    description: "Study chemical compounds, reactions, properties, and structures",
    resources: 18,
  },
  {
    id: "physics",
    title: "Physics",
    description: "Learn about forces, energy, waves, and quantum mechanics",
    resources: 16,
  },
  {
    id: "history",
    title: "World History",
    description: "Discover ancient civilizations, world wars, and societal development",
    resources: 12,
  },
  {
    id: "literature",
    title: "English Literature",
    description: "Analyze literary works, authors, genres, and writing techniques",
    resources: 15,
  },
  {
    id: "mathematics",
    title: "Mathematics",
    description: "Explore algebra, geometry, calculus, and advanced topics",
    resources: 28,
  },
]

export function LibraryView() {
  return (
    <div className="container py-8 max-w-screen-xl">
      <div className="flex flex-col space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Library</h1>
            <p className="text-muted-foreground">
              Browse educational resources and study materials across all subjects.
            </p>
          </div>
          <Button className="gap-2">
            <Plus size={16} />
            <span>Add Subject</span>
          </Button>
        </div>

        <Tabs defaultValue="subjects">
          <div className="flex items-center">
            <TabsList>
              <TabsTrigger value="subjects">Subjects</TabsTrigger>
              <TabsTrigger value="recent">Recently Viewed</TabsTrigger>
              <TabsTrigger value="created">My Content</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="subjects" className="mt-6">
            <Grid columns={{ sm: 1, md: 2, lg: 3 }} gapX={4} gapY={4}>
              {subjects.map((subject) => (
                <Card key={subject.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      {subject.title}
                    </CardTitle>
                    <CardDescription>{subject.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">{subject.resources} resources</span>
                    </div>
                  </CardContent>
                  <CardFooter className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" className="gap-1" asChild>
                      <a href={`/study/subjects/${subject.id}`}>
                        <BookOpen className="h-4 w-4" />
                        <span>Flashcards</span>
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1" asChild>
                      <a href={`/calculator/subjects/${subject.id}`}>
                        <Calculator className="h-4 w-4" />
                        <span>Problems</span>
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1" asChild>
                      <a href={`/query/chat?subject=${subject.id}`}>
                        <MessageSquare className="h-4 w-4" />
                        <span>Discuss</span>
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1" asChild>
                      <a href={`/code-learning/exercises?subject=${subject.id}`}>
                        <Code className="h-4 w-4" />
                        <span>Code</span>
                      </a>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </Grid>
          </TabsContent>
          <TabsContent value="recent" className="mt-6">
            <div className="flex h-[400px] items-center justify-center rounded-lg border border-dashed">
              <div className="flex flex-col items-center justify-center text-center">
                <h3 className="text-lg font-medium">No recently viewed subjects</h3>
                <p className="text-sm text-muted-foreground">Browse subjects to see your recent activity here.</p>
              </div>
            </div>
          </TabsContent>
          <TabsContent value="created" className="mt-6">
            <div className="flex h-[400px] items-center justify-center rounded-lg border border-dashed">
              <div className="flex flex-col items-center justify-center text-center">
                <h3 className="text-lg font-medium">You haven't created any content yet</h3>
                <p className="text-sm text-muted-foreground">Create your own study materials to see them here.</p>
                <Button className="mt-4 gap-2">
                  <Plus size={16} />
                  <span>Create Content</span>
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
} 