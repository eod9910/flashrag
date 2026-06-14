import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { FileText, History } from "lucide-react"

export default function DashboardPage() {
  // Sample data for demonstration
  const recentDecks = [
    { id: 1, title: "Biology 101", progress: 65, cards: 42, lastStudied: "2 hours ago" },
    { id: 2, title: "World History", progress: 30, cards: 78, lastStudied: "Yesterday" },
    { id: 3, title: "Chemistry Basics", progress: 85, cards: 36, lastStudied: "3 days ago" },
  ]

  const subjects = [
    { id: 1, title: "Science", decks: 5, totalCards: 156 },
    { id: 2, title: "History", decks: 3, totalCards: 124 },
    { id: 3, title: "Mathematics", decks: 4, totalCards: 98 },
    { id: 4, title: "Languages", decks: 2, totalCards: 64 },
  ]

  return (
    <div className="w-full h-full p-0 m-0 min-w-full">
      <div className="space-y-8 p-0 m-0 w-full">
        <div className="flex items-center justify-between w-full px-4">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <Button asChild>
            <Link href="/study">Start Studying</Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full px-4">
          <Card className="w-full">
            <CardHeader className="pb-2">
              <CardTitle>Study Progress</CardTitle>
              <CardDescription>Your overall learning progress</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">68%</div>
              <Progress value={68} className="mt-2" />
            </CardContent>
            <CardFooter>
              <p className="text-sm text-muted-foreground">245 cards studied this week</p>
            </CardFooter>
          </Card>

          <Card className="w-full">
            <CardHeader className="pb-2">
              <CardTitle>Learning Streak</CardTitle>
              <CardDescription>Keep up your daily study habit</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">7 days</div>
              <div className="flex gap-1 mt-2">
                {Array(7)
                  .fill(0)
                  .map((_, i) => (
                    <div key={i} className={`h-2 flex-1 rounded-full ${i < 7 ? "bg-primary" : "bg-muted"}`} />
                  ))}
              </div>
            </CardContent>
            <CardFooter>
              <p className="text-sm text-muted-foreground">You're on a roll! Keep it up!</p>
            </CardFooter>
          </Card>

          <Card className="w-full">
            <CardHeader className="pb-2">
              <CardTitle>Knowledge Base</CardTitle>
              <CardDescription>Your document library</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">12</div>
              <p className="text-sm text-muted-foreground mt-2">Documents uploaded</p>
            </CardContent>
            <CardFooter>
              <Button variant="outline" size="sm" asChild className="w-full">
                <Link href="/upload">Upload New Document</Link>
              </Button>
            </CardFooter>
          </Card>
        </div>

        <div className="w-full px-4">
          <Tabs defaultValue="recent" className="w-full">
            <TabsList className="mb-6">
              <TabsTrigger value="recent">Recent Decks</TabsTrigger>
              <TabsTrigger value="subjects">Subjects</TabsTrigger>
            </TabsList>

            <TabsContent value="recent">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
                {recentDecks.map((deck) => (
                  <Card key={deck.id} className="w-full">
                    <CardHeader>
                      <CardTitle>{deck.title}</CardTitle>
                      <CardDescription>{deck.cards} cards</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Progress</span>
                        <span>{deck.progress}%</span>
                      </div>
                      <Progress value={deck.progress} />
                      <div className="mt-4 flex items-center text-sm text-muted-foreground">
                        <History className="mr-1 h-4 w-4" />
                        <span>Last studied: {deck.lastStudied}</span>
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Button asChild className="w-full">
                        <Link href={`/study/${deck.id}`}>Continue</Link>
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="subjects">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                {subjects.map((subject) => (
                  <Card key={subject.id} className="w-full">
                    <CardHeader>
                      <CardTitle>{subject.title}</CardTitle>
                      <CardDescription>{subject.decks} decks</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <FileText className="h-4 w-4" />
                        <span>{subject.totalCards} total cards</span>
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Button variant="outline" asChild className="w-full">
                        <Link href={`/subjects/${subject.id}`}>View Decks</Link>
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
