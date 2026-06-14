import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Brain, BookOpen, Upload, Search, LineChart, Network, ArrowRight } from "lucide-react"

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <header className="bg-gradient-to-r from-primary/10 to-primary/5 py-16 md:py-24">
        <div className="container mx-auto px-4 flex flex-col md:flex-row items-center gap-8 md:gap-16">
          <div className="flex-1 space-y-6">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
              Learn Smarter with <span className="text-primary">FlashRAG</span>
            </h1>
            <p className="text-xl text-muted-foreground">
              The intelligent flashcard system powered by Retrieval-Augmented Generation. Transform your documents into
              personalized learning materials.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Button size="lg" asChild>
                <Link href="/dashboard">Get Started</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/about">Learn More</Link>
              </Button>
            </div>
          </div>
          <div className="flex-1 flex justify-center">
            <div className="relative w-full max-w-md aspect-square">
              <div className="absolute inset-0 bg-primary/20 rounded-full animate-pulse"></div>
              <div className="absolute inset-4 bg-background rounded-full flex items-center justify-center">
                <Brain className="h-24 w-24 text-primary" />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Features Section */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">Supercharge Your Learning</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-card rounded-lg p-6 shadow-sm border">
              <div className="bg-primary/10 p-3 rounded-full w-fit mb-4">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Smart Flashcards</h3>
              <p className="text-muted-foreground">
                Automatically generate high-quality flashcards from your documents with AI-powered content extraction.
              </p>
            </div>
            <div className="bg-card rounded-lg p-6 shadow-sm border">
              <div className="bg-primary/10 p-3 rounded-full w-fit mb-4">
                <Upload className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Document Processing</h3>
              <p className="text-muted-foreground">
                Upload PDFs, DOCs, or text files and transform them into structured learning materials in seconds.
              </p>
            </div>
            <div className="bg-card rounded-lg p-6 shadow-sm border">
              <div className="bg-primary/10 p-3 rounded-full w-fit mb-4">
                <Search className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Knowledge Queries</h3>
              <p className="text-muted-foreground">
                Ask questions about your documents and get accurate answers backed by your own knowledge base.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-4">How It Works</h2>
          <p className="text-center text-muted-foreground max-w-2xl mx-auto mb-12">
            FlashRAG combines the power of spaced repetition with advanced AI to create the ultimate learning
            experience.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="flex flex-col items-center text-center">
              <div className="bg-primary/10 p-4 rounded-full mb-4">
                <Upload className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">1. Upload Documents</h3>
              <p className="text-muted-foreground">Add your study materials to create your knowledge base.</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="bg-primary/10 p-4 rounded-full mb-4">
                <Brain className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">2. AI Processing</h3>
              <p className="text-muted-foreground">Our AI extracts key concepts and creates optimized flashcards.</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="bg-primary/10 p-4 rounded-full mb-4">
                <BookOpen className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">3. Study & Practice</h3>
              <p className="text-muted-foreground">Learn with interactive flashcards and handwriting recognition.</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="bg-primary/10 p-4 rounded-full mb-4">
                <LineChart className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">4. Track Progress</h3>
              <p className="text-muted-foreground">Monitor your learning with detailed analytics and insights.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Knowledge Graph Section */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center gap-8 md:gap-16">
            <div className="flex-1">
              <div className="bg-primary/10 p-3 rounded-full w-fit mb-4">
                <Network className="h-6 w-6 text-primary" />
              </div>
              <h2 className="text-3xl font-bold mb-4">Visualize Your Knowledge</h2>
              <p className="text-muted-foreground mb-6">
                See how concepts connect with our interactive knowledge graph. Understand relationships between ideas
                and identify knowledge gaps to focus your learning.
              </p>
              <Button variant="outline" className="gap-2" asChild>
                <Link href="/knowledge-graph">
                  Explore Knowledge Graph
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="flex-1 bg-muted rounded-lg p-6 aspect-video flex items-center justify-center">
              <div className="relative w-full h-full">
                <div className="absolute inset-0 flex items-center justify-center">
                  <Network className="h-24 w-24 text-primary/20" />
                </div>
                <div className="absolute inset-0 bg-primary/5 rounded-lg"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <p className="text-muted-foreground">Knowledge Graph Visualization</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-primary/10">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Transform Your Learning?</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto mb-8">
            Join thousands of students and educators who are already using FlashRAG to learn more efficiently.
          </p>
          <Button size="lg" className="gap-2" asChild>
            <Link href="/dashboard">
              Get Started Now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center gap-2 mb-4 md:mb-0">
              <Brain className="h-6 w-6 text-primary" />
              <span className="font-bold text-xl">FlashRAG</span>
            </div>
            <div className="flex gap-6">
              <Link href="/about" className="text-muted-foreground hover:text-foreground">
                About
              </Link>
              <Link href="/features" className="text-muted-foreground hover:text-foreground">
                Features
              </Link>
              <Link href="/pricing" className="text-muted-foreground hover:text-foreground">
                Pricing
              </Link>
              <Link href="/contact" className="text-muted-foreground hover:text-foreground">
                Contact
              </Link>
            </div>
          </div>
          <div className="mt-8 text-center text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} FlashRAG. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}
