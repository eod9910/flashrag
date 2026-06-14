'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  Brain, 
  LayoutGrid, 
  Layers, 
  RefreshCw, 
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Download,
  Upload,
  FileJson
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

interface LearningStats {
  enabled: boolean;
  symbolLearning: {
    totalSymbols: number;
    uniqueLabels: number;
    labelCounts: Record<string, number>;
  };
  structureLearning: {
    totalPatterns: number;
    byType: Record<string, { patterns: number; examples: number }>;
  };
  segmentationLearning: {
    totalCorrections: number;
    exponentPatterns: number;
    groupedPatterns: number;
    separatedPatterns: number;
    lastUpdated?: string;
  };
  expressionLearning: {
    totalExamples: number;
    uniqueExpressions: number;
    expressionCounts: Record<string, number>;
  };
  corrections: {
    total: number;
    created?: string;
    lastUpdated?: string;
  };
}

export default function TrainingStats() {
  const [stats, setStats] = useState<LearningStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();

  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/api/math/learning/stats`);
      const data = await response.json();
      
      if (data.success) {
        setStats(data.learning);
      } else {
        setError(data.error || 'Failed to load stats');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const response = await fetch(`${API_URL}/api/training/export`);
      const blob = await response.blob();
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `training-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      toast({
        title: 'Export Complete',
        description: 'Training data downloaded successfully',
      });
    } catch (err) {
      toast({
        title: 'Export Failed',
        description: 'Could not export training data',
        variant: 'destructive',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    setIsImporting(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      const response = await fetch(`${API_URL}/api/training/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, mode: 'merge' }),
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast({
          title: 'Import Complete',
          description: result.message,
        });
        fetchStats(); // Refresh stats
      } else {
        throw new Error(result.error);
      }
    } catch (err: any) {
      toast({
        title: 'Import Failed',
        description: err.message || 'Could not import training data',
        variant: 'destructive',
      });
    } finally {
      setIsImporting(false);
      // Reset file input
      event.target.value = '';
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
        <span className="ml-2 text-gray-500">Loading training data...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 text-red-600">
            <AlertCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
          <Button variant="outline" className="mt-4" onClick={fetchStats}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!stats) return null;

  const structureTypes = stats.structureLearning?.byType || {};
  const sqrtExamples = structureTypes.sqrt?.examples || 0;
  const exponentExamples = structureTypes.exponent?.examples || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="h-6 w-6 text-purple-600" />
            Training Statistics
          </h2>
          <p className="text-gray-500 mt-1">
            Track what the system has learned from your corrections
          </p>
        </div>
        <Button variant="outline" onClick={fetchStats} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Learning Status */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            {stats.enabled ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                Learning Active
              </>
            ) : (
              <>
                <AlertCircle className="h-5 w-5 text-yellow-500" />
                Collecting Data
              </>
            )}
          </CardTitle>
          <CardDescription>
            {stats.enabled 
              ? 'The system is using learned patterns to improve recognition'
              : 'Make corrections to help the system learn your handwriting'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="text-sm text-gray-500 mb-1">Total Corrections</div>
              <div className="text-3xl font-bold text-purple-600">
                {stats.corrections?.total || 0}
              </div>
            </div>
            <div className="flex-1">
              <div className="text-sm text-gray-500 mb-1">Last Updated</div>
              <div className="text-sm">
                {stats.corrections?.lastUpdated 
                  ? new Date(stats.corrections.lastUpdated).toLocaleDateString()
                  : 'Never'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Structure Learning */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <LayoutGrid className="h-5 w-5 text-blue-500" />
            Structure Learning
          </CardTitle>
          <CardDescription>
            Learned mathematical structures like square roots and exponents
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(structureTypes).map(([type, data]) => (
              <div key={type} className="p-3 bg-gray-50 rounded-lg">
                <div className="text-sm text-gray-500 capitalize">{type}</div>
                <div className="text-2xl font-bold">{data.examples}</div>
                <div className="text-xs text-gray-400">
                  {data.patterns} pattern{data.patterns !== 1 ? 's' : ''}
                </div>
              </div>
            ))}
          </div>
          
          {/* Progress bars for key structures */}
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Square Root Recognition</span>
                <span className="text-gray-500">{sqrtExamples} examples</span>
              </div>
              <Progress value={Math.min(sqrtExamples * 10, 100)} className="h-2" />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Exponent Detection</span>
                <span className="text-gray-500">{exponentExamples} examples</span>
              </div>
              <Progress value={Math.min(exponentExamples * 10, 100)} className="h-2" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Segmentation Learning */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Layers className="h-5 w-5 text-green-500" />
            Segmentation Learning
          </CardTitle>
          <CardDescription>
            Learned how to group strokes into mathematical symbols
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <div className="p-3 bg-gray-50 rounded-lg text-center">
              <div className="text-2xl font-bold text-green-600">
                {stats.segmentationLearning?.exponentPatterns || 0}
              </div>
              <div className="text-sm text-gray-500">Exponent Patterns</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg text-center">
              <div className="text-2xl font-bold text-blue-600">
                {stats.segmentationLearning?.groupedPatterns || 0}
              </div>
              <div className="text-sm text-gray-500">Grouping Patterns</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-lg text-center">
              <div className="text-2xl font-bold text-gray-600">
                {stats.segmentationLearning?.separatedPatterns || 0}
              </div>
              <div className="text-sm text-gray-500">Separation Patterns</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Top Learned Expressions */}
      {stats.symbolLearning && Object.keys(stats.symbolLearning.labelCounts || {}).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-orange-500" />
              Most Practiced Expressions
            </CardTitle>
            <CardDescription>
              Expressions you've written most frequently
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Object.entries(stats.symbolLearning.labelCounts || {})
                .sort(([, a], [, b]) => b - a)
                .slice(0, 10)
                .map(([label, count]) => (
                  <Badge 
                    key={label} 
                    variant="secondary"
                    className="text-sm py-1 px-3"
                  >
                    {label} <span className="ml-1 text-gray-400">×{count}</span>
                  </Badge>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Export/Import Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileJson className="h-5 w-5 text-indigo-500" />
            Data Management
          </CardTitle>
          <CardDescription>
            Export your training data for backup or import from a previous backup
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={isExporting}
            >
              <Download className={`h-4 w-4 mr-2 ${isExporting ? 'animate-bounce' : ''}`} />
              {isExporting ? 'Exporting...' : 'Export Training Data'}
            </Button>
            
            <label>
              <Button
                variant="outline"
                asChild
                disabled={isImporting}
              >
                <span>
                  <Upload className={`h-4 w-4 mr-2 ${isImporting ? 'animate-bounce' : ''}`} />
                  {isImporting ? 'Importing...' : 'Import Training Data'}
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={handleImport}
                    disabled={isImporting}
                  />
                </span>
              </Button>
            </label>
          </div>
          
          <p className="text-xs text-gray-500 mt-3">
            Exported data includes all learned patterns, corrections, and segmentation data.
            Importing will merge with existing data (duplicates are skipped).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
