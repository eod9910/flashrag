'use client';

import React from 'react';
import TrainingStats from '@/components/calculator/TrainingStats';
import CorrectionsManager from '@/components/calculator/CorrectionsManager';
import PatternVisualizer from '@/components/calculator/PatternVisualizer';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Zap } from 'lucide-react';
import Link from 'next/link';

export default function TrainingPage() {
  return (
    <div className="w-full px-4 py-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <div className="flex justify-between items-start">
          <div>
            <Link href="/calculator">
              <Button variant="ghost" size="sm" className="mb-4">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Calculator
              </Button>
            </Link>
            <h1 className="text-3xl font-bold">Training Dashboard</h1>
            <p className="text-gray-500 mt-2">
              View what the system has learned from your handwriting corrections
            </p>
          </div>
          <Link href="/calculator/training/practice">
            <Button className="bg-yellow-500 hover:bg-yellow-600 text-black">
              <Zap className="h-4 w-4 mr-2" />
              Practice Mode
            </Button>
          </Link>
        </div>
      </div>
      
      <div className="space-y-6">
        <TrainingStats />
        
        {/* Pattern Visualization and Corrections side by side on larger screens */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PatternVisualizer />
          <CorrectionsManager />
        </div>
      </div>
    </div>
  );
}
