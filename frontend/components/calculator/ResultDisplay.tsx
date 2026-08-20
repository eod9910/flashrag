'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Save, BookOpen, Network, Copy, Check, Edit2, Calculator, Brain, Sparkles, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { CalculationResult, evaluateExpression } from '@/lib/calculator-api';
import { toSchoolMath } from '@/lib/math-display-format';
import { Badge } from '@/components/ui/badge';
import 'katex/dist/katex.min.css';

interface ResultDisplayProps {
  result: CalculationResult;
  onExpressionCorrected?: (original: string, corrected: string, newResult: any) => void;
}

const ResultDisplay = ({ result, onExpressionCorrected }: ResultDisplayProps) => {
  const { toast } = useToast();
  const [isCopied, setIsCopied] = useState(false);
  const [activeTab, setActiveTab] = useState('result');
  const [isEditing, setIsEditing] = useState(false);
  const [editedExpression, setEditedExpression] = useState(result.expression || '');
  const [displayResult, setDisplayResult] = useState(result.result);
  const [isRecalculating, setIsRecalculating] = useState(false);
  
  // Update edited expression when result changes
  useEffect(() => {
    setEditedExpression(result.expression || '');
    setDisplayResult(result.result);
    setIsEditing(false);
  }, [result]);
  
  // Copy result to clipboard
  const copyToClipboard = () => {
    navigator.clipboard.writeText(result.expression);
    setIsCopied(true);
    
    toast({
      title: 'Copied',
      description: 'Expression copied to clipboard',
    });
    
    setTimeout(() => setIsCopied(false), 2000);
  };
  
  const handleSave = () => {
    // TODO: Implement save functionality
    toast({
      title: 'Calculation Saved',
      description: 'Your calculation has been saved to your history',
    });
  };
  
  const handleCreateFlashcard = () => {
    // TODO: Implement flashcard creation
    toast({
      title: 'Flashcard Created',
      description: 'A flashcard has been created from this calculation',
    });
  };
  
  const handleCreateKnowledgeNode = () => {
    // TODO: Implement knowledge node creation
    toast({
      title: 'Knowledge Node Created',
      description: 'A new node has been added to your knowledge graph',
    });
  };
  
  const handleEditClick = () => {
    setIsEditing(true);
  };
  
  const handleRecalculate = async () => {
    if (!editedExpression.trim()) return;
    
    setIsRecalculating(true);
    try {
      const evalResult = await evaluateExpression(editedExpression);
      
      if (evalResult.success) {
        setDisplayResult(evalResult.result);
        
        // If expression was changed, notify parent for learning
        if (editedExpression !== result.expression && onExpressionCorrected) {
          onExpressionCorrected(result.expression, editedExpression, evalResult.result);
        }
        
        setIsEditing(false);
        
        toast({
          title: 'Recalculated',
          description: `Result: ${evalResult.result}`,
        });
      } else {
        toast({
          title: 'Error',
          description: evalResult.error || 'Invalid expression',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to evaluate expression',
        variant: 'destructive',
      });
    } finally {
      setIsRecalculating(false);
    }
  };
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleRecalculate();
    } else if (e.key === 'Escape') {
      setEditedExpression(result.expression || '');
      setIsEditing(false);
    }
  };
  
  // Render learning indicator and structure hints
  const renderLearningIndicator = () => {
    const learning = result.learning;
    const structureHints = learning?.structureHints || [];
    
    // Show structure hints if detected (even without learning)
    const hasStructures = structureHints.length > 0;
    const usedLearning = learning?.usedLearning;
    
    if (!usedLearning && !hasStructures) return null;
    
    const sourceLabels: Record<string, string> = {
      structure: 'Structure Learning',
      segmentation: 'Segmentation Learning',
      symbol: 'Symbol Learning',
      correction: 'Learned Pattern'
    };
    
    const structureLabels: Record<string, string> = {
      sqrt: 'Square Root',
      exponent: 'Exponent',
      fraction: 'Fraction',
      subscript: 'Subscript'
    };
    
    return (
      <div className="flex items-center gap-2 flex-wrap">
        {result.isSymbolic && (
          <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">
            <AlertCircle className="h-3 w-3 mr-1" />
            Needs values
          </Badge>
        )}
        {usedLearning && (
          <Badge variant="secondary" className="bg-purple-100 text-purple-700 hover:bg-purple-200">
            <Brain className="h-3 w-3 mr-1" />
            {sourceLabels[learning?.learningSource || 'correction'] || 'AI Assisted'}
            {learning?.confidence !== undefined && (
              <span className="ml-1 opacity-75">
                {Math.round(learning.confidence * 100)}%
              </span>
            )}
          </Badge>
        )}
        {hasStructures && !usedLearning && structureHints.map((hint, idx) => (
          <Badge 
            key={idx} 
            variant="outline" 
            className="text-blue-600 border-blue-200"
          >
            <Sparkles className="h-3 w-3 mr-1" />
            {structureLabels[hint.type] || hint.type}
            {hint.confidence !== undefined && hint.confidence > 0 && (
              <span className="ml-1 opacity-75">
                {Math.round(hint.confidence * 100)}%
              </span>
            )}
          </Badge>
        ))}
      </div>
    );
  };
  
  return (
    <Card className="p-4">
      <div className="mb-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-medium">Calculation Result</h2>
          {renderLearningIndicator()}
        </div>
        <div className="flex space-x-2">
          <Button 
            variant="outline" 
            size="icon" 
            onClick={copyToClipboard}
            title="Copy to clipboard"
          >
            {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>
          <Button 
            variant="outline" 
            size="icon" 
            onClick={handleSave}
            title="Save calculation"
          >
            <Save className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="result">Result</TabsTrigger>
          <TabsTrigger value="steps" disabled={!result.steps || result.steps.length === 0}>Steps</TabsTrigger>
          <TabsTrigger value="more">More</TabsTrigger>
        </TabsList>
        
        <TabsContent value="result" className="py-4 space-y-4">
          <div className="flex flex-col space-y-4">
            <div>
              <div className="flex justify-between items-center">
                <p className="text-sm font-medium text-gray-500">Expression</p>
                {!isEditing && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleEditClick}
                    className="h-6 px-2 text-xs text-gray-500 hover:text-gray-700"
                  >
                    <Edit2 className="h-3 w-3 mr-1" />
                    Edit
                  </Button>
                )}
              </div>
              {isEditing ? (
                <div className="mt-1 flex space-x-2">
                  <Input
                    value={editedExpression}
                    onChange={(e) => setEditedExpression(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="flex-1 text-lg font-mono"
                    placeholder="Enter expression..."
                    autoFocus
                  />
                  <Button
                    onClick={handleRecalculate}
                    disabled={isRecalculating}
                    size="sm"
                  >
                    <Calculator className="h-4 w-4 mr-1" />
                    {isRecalculating ? '...' : 'Calc'}
                  </Button>
                </div>
              ) : (
                <div 
                  className="mt-1 p-3 bg-gray-50 rounded-md border overflow-x-auto text-gray-900 text-lg cursor-pointer hover:bg-gray-100 transition-colors"
                  onClick={handleEditClick}
                  title="Click to edit"
                >
                  {toSchoolMath(editedExpression || result.latex || 'N/A')}
                </div>
              )}
              {result.recognized && result.recognized !== result.expression && (
                <p className="mt-2 text-xs text-gray-500">
                  Recognizer read: {toSchoolMath(result.recognized)}
                </p>
              )}
            </div>
            
            <div>
              <p className="text-sm font-medium text-gray-500">Result</p>
              <div className="mt-1 p-3 bg-gray-50 rounded-md border overflow-x-auto text-gray-900 text-2xl font-bold">
                = {toSchoolMath(displayResult)}
              </div>
              {result.isSymbolic && result.message && (
                <p className="mt-2 text-sm text-amber-700">
                  {result.message}. Edit the expression if a digit was misread.
                </p>
              )}
            </div>
          </div>
        </TabsContent>
        
        <TabsContent value="steps" className="py-4">
          {result.steps && result.steps.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-gray-500">Solution Steps</p>
              <ol className="space-y-4 list-decimal list-inside">
                {result.steps.map((step, index) => (
                  <li key={index} className="pl-2">
                    <div className="mt-1 p-3 bg-gray-50 rounded-md border overflow-x-auto whitespace-pre-wrap">
                      {toSchoolMath(step)}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="py-4 text-center text-gray-500">
              No step-by-step solution available for this calculation.
            </div>
          )}
        </TabsContent>
        
        <TabsContent value="more" className="py-4">
          <div className="space-y-4">
            <p className="text-sm font-medium text-gray-500">Learning Tools</p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button 
                variant="outline" 
                className="justify-start h-auto py-3"
                onClick={handleCreateFlashcard}
              >
                <BookOpen className="h-4 w-4 mr-2" />
                <div className="text-left">
                  <div className="font-medium">Create Flashcard</div>
                  <p className="text-xs text-gray-500">Add to your study deck</p>
                </div>
              </Button>
              
              <Button 
                variant="outline" 
                className="justify-start h-auto py-3"
                onClick={handleCreateKnowledgeNode}
              >
                <Network className="h-4 w-4 mr-2" />
                <div className="text-left">
                  <div className="font-medium">Add to Knowledge Graph</div>
                  <p className="text-xs text-gray-500">Connect to related concepts</p>
                </div>
              </Button>
            </div>
            
            {result.conceptTopics && result.conceptTopics.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-medium text-gray-500 mb-2">Related Concepts</p>
                <div className="flex flex-wrap gap-2">
                  {result.conceptTopics.map((topic, index) => (
                    <div 
                      key={index} 
                      className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm"
                    >
                      {topic}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  );
};

export default ResultDisplay; 
