'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Trash2, RefreshCw, ArrowRight, History } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { apiUrl } from '@/lib/api-config';
import { toSchoolMath } from '@/lib/math-display-format';

interface Correction {
  id: string;
  original: string;
  corrected: string;
  rawRecognized?: string;
  interpretedExpression?: string;
  schemaVersion?: string;
  metadata?: {
    source?: string;
    trainingVersion?: string;
  };
  strokeAnalysis?: {
    patterns?: Array<{ type?: string }>;
  } | null;
  result: any;
  timestamp: string;
}

export default function CorrectionsManager() {
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();

  const fetchCorrections = async () => {
    setLoading(true);
    try {
      const response = await fetch(apiUrl('/api/math/corrections'));
      const data = await response.json();
      
      if (data.success) {
        setCorrections(data.corrections || []);
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: 'Could not load corrections',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    
    setIsDeleting(true);
    try {
      const response = await fetch(apiUrl(`/api/math/corrections/${deleteId}`), {
        method: 'DELETE',
      });
      
      const data = await response.json();
      
      if (data.success) {
        setCorrections(prev => prev.filter(c => c.id !== deleteId));
        toast({
          title: 'Deleted',
          description: 'Correction removed from training data',
        });
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Could not delete correction',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
      setDeleteId(null);
    }
  };

  useEffect(() => {
    fetchCorrections();
  }, []);

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center">
            <RefreshCw className="h-5 w-5 animate-spin text-gray-400 mr-2" />
            <span className="text-gray-500">Loading corrections...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <History className="h-5 w-5 text-amber-500" />
                Correction History
              </CardTitle>
              <CardDescription>
                {corrections.length} correction{corrections.length !== 1 ? 's' : ''} saved
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={fetchCorrections}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {corrections.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No corrections yet</p>
              <p className="text-sm mt-1">
                Write expressions and correct them to build your training data
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {corrections
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .map((correction) => (
                  <div
                    key={correction.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono text-red-600 line-through truncate max-w-[150px]">
                          {toSchoolMath(correction.rawRecognized || correction.original)}
                        </span>
                        <ArrowRight className="h-3 w-3 text-gray-400 flex-shrink-0" />
                        <span className="font-mono text-green-600 truncate max-w-[150px]">
                          {toSchoolMath(correction.corrected)}
                        </span>
                        <Badge variant="outline" className="text-xs flex-shrink-0">
                          = {String(correction.result)}
                        </Badge>
                        {correction.schemaVersion === '2.0' && (
                          <Badge variant="secondary" className="text-xs flex-shrink-0">
                            v2
                          </Badge>
                        )}
                      </div>
                      {correction.interpretedExpression && correction.interpretedExpression !== correction.rawRecognized && (
                        <div className="text-xs text-gray-500 mt-1 truncate">
                          interpreted as {toSchoolMath(correction.interpretedExpression)}
                        </div>
                      )}
                      <div className="text-xs text-gray-400 mt-1">
                        {new Date(correction.timestamp).toLocaleString()}
                        {correction.metadata?.source ? ` · ${correction.metadata.source}` : ''}
                        {correction.strokeAnalysis?.patterns?.length
                          ? ` · ${correction.strokeAnalysis.patterns.length} pattern${correction.strokeAnalysis.patterns.length === 1 ? '' : 's'}`
                          : ''}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50 ml-2"
                      onClick={() => setDeleteId(correction.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Correction?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the correction from your training data. 
              The system may forget this learning over time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
