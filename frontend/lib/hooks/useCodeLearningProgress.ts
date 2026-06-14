"use client"

import { useState, useEffect } from 'react';
import { useUserSettings } from './useUserSettings';

export interface Exercise {
  id: string;
  title: string;
  completed: boolean;
  lastAttempted?: string; // ISO date string
  score?: number; // 0-100
  timeSpent?: number; // minutes
  language: string;
  attempts?: number;
}

export interface LanguageProgress {
  language: string;
  progress: number; // 0-100
  exercisesCompleted: number;
  totalExercises: number;
  timeSpent: number; // minutes
}

export interface ActivitySession {
  date: string; // ISO date string
  timeSpent: number; // minutes
  exercisesCompleted: string[]; // exercise IDs
}

export interface CodeLearningProgress {
  exercises: Record<string, Exercise>;
  languages: Record<string, LanguageProgress>;
  streak: number;
  lastActive?: string; // ISO date string
  totalTime: number; // Time spent coding in minutes
  activityHistory: ActivitySession[];
  preferredLanguage?: string;
}

// Enhanced with more languages and proper tracking
const DEFAULT_PROGRESS: CodeLearningProgress = {
  exercises: {},
  languages: {
    javascript: {
      language: 'JavaScript',
      progress: 0,
      exercisesCompleted: 0,
      totalExercises: 6,
      timeSpent: 0
    },
    typescript: {
      language: 'TypeScript',
      progress: 0,
      exercisesCompleted: 0,
      totalExercises: 3,
      timeSpent: 0
    },
    python: {
      language: 'Python',
      progress: 0,
      exercisesCompleted: 0,
      totalExercises: 2,
      timeSpent: 0
    },
    react: {
      language: 'React',
      progress: 0,
      exercisesCompleted: 0,
      totalExercises: 4,
      timeSpent: 0
    },
  },
  streak: 0,
  totalTime: 0,
  activityHistory: [],
};

// Sample exercises data
const SAMPLE_EXERCISES: Record<string, Exercise> = {
  '1': {
    id: '1',
    title: 'Array Manipulation',
    completed: false,
    language: 'javascript',
  },
  '2': {
    id: '2',
    title: 'React Hooks',
    completed: false,
    language: 'react',
  },
};

/**
 * Enhanced hook for tracking and managing code learning progress
 * Now integrates with user settings and provides more detailed tracking
 */
export function useCodeLearningProgress() {
  const [progress, setProgress] = useState<CodeLearningProgress>(DEFAULT_PROGRESS);
  const [isLoaded, setIsLoaded] = useState(false);
  const { settings, isLoaded: userSettingsLoaded } = useUserSettings();
  
  const userId = 'default'; // In a real app, get this from authentication

  // Load progress from localStorage on initial render
  useEffect(() => {
    if (!userSettingsLoaded) return;
    
    const loadProgress = () => {
      try {
        const storageKey = `code_learning_progress_${userId}`;
        const storedProgress = localStorage.getItem(storageKey);
        
        if (storedProgress) {
          setProgress(JSON.parse(storedProgress));
        } else {
          // Initialize with sample exercises if no progress exists
          setProgress(prev => ({
            ...prev,
            exercises: SAMPLE_EXERCISES,
          }));
        }
        setIsLoaded(true);
      } catch (error) {
        console.error('Failed to load code learning progress:', error);
        setIsLoaded(true);
      }
    };

    loadProgress();
  }, [userSettingsLoaded, userId]);

  // Save progress to localStorage whenever it changes
  useEffect(() => {
    if (isLoaded) {
      try {
        const storageKey = `code_learning_progress_${userId}`;
        localStorage.setItem(storageKey, JSON.stringify(progress));
      } catch (error) {
        console.error('Failed to save code learning progress:', error);
      }
    }
  }, [progress, isLoaded, userId]);

  // Check and update daily streak on load
  useEffect(() => {
    if (isLoaded && progress.lastActive) {
      updateStreak();
    }
  }, [isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Helper to check if a date is today
  const isToday = (dateString: string): boolean => {
    const today = new Date();
    const date = new Date(dateString);
    return date.getDate() === today.getDate() &&
           date.getMonth() === today.getMonth() &&
           date.getFullYear() === today.getFullYear();
  };

  // Helper to check if a date is yesterday
  const isYesterday = (dateString: string): boolean => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const date = new Date(dateString);
    return date.getDate() === yesterday.getDate() &&
           date.getMonth() === yesterday.getMonth() &&
           date.getFullYear() === yesterday.getFullYear();
  };

  // Update streak based on lastActive date
  const updateStreak = () => {
    if (!progress.lastActive) return;
    
    setProgress(prev => {
      const today = new Date().toISOString();
      
      // If already active today, don't update
      if (isToday(prev.lastActive!)) {
        return prev;
      }
      
      // If active yesterday, increment streak
      if (isYesterday(prev.lastActive!)) {
        return {
          ...prev,
          streak: prev.streak + 1,
          lastActive: today
        };
      }
      
      // If not active yesterday, reset streak
      return {
        ...prev,
        streak: 1,
        lastActive: today
      };
    });
  };

  // Update exercise completion status with enhanced tracking
  const completeExercise = (exerciseId: string, score: number = 100, timeSpent: number = 15) => {
    setProgress(prev => {
      // Get the current exercise or create a new one
      const exercise = prev.exercises[exerciseId] || { 
        id: exerciseId, 
        title: `Exercise ${exerciseId}`,
        completed: false,
        language: 'javascript', // Default language
      };
      
      // If already completed, just update attempts
      if (exercise.completed) {
        const updatedExercise = {
          ...exercise,
          lastAttempted: new Date().toISOString(),
          score: Math.max(exercise.score || 0, score), // Keep highest score
          attempts: (exercise.attempts || 1) + 1,
          timeSpent: (exercise.timeSpent || 0) + timeSpent,
        };
        
        return {
          ...prev,
          exercises: {
            ...prev.exercises,
            [exerciseId]: updatedExercise,
          },
          lastActive: new Date().toISOString(),
          totalTime: prev.totalTime + timeSpent,
        };
      }
      
      // Update the exercise for first completion
      const updatedExercise = {
        ...exercise,
        completed: true,
        lastAttempted: new Date().toISOString(),
        score,
        timeSpent: timeSpent,
        attempts: 1,
      };
      
      // Find language for this exercise
      const exerciseLanguage = exercise.language;
      
      // Update language progress
      const language = prev.languages[exerciseLanguage];
      const updatedLanguage = language ? {
        ...language,
        exercisesCompleted: language.exercisesCompleted + 1,
        progress: Math.round(((language.exercisesCompleted + 1) / language.totalExercises) * 100),
        timeSpent: language.timeSpent + timeSpent,
      } : undefined;
      
      // Update streak
      const today = new Date().toISOString();
      let streak = prev.streak;
      
      if (!isToday(prev.lastActive || '')) {
        if (isYesterday(prev.lastActive || '')) {
          streak += 1;
        } else {
          streak = 1; // Reset streak if not consecutive
        }
      }
      
      // Record in activity history
      const todayStr = today.split('T')[0]; // YYYY-MM-DD format
      const existingSessionIndex = prev.activityHistory.findIndex(
        session => session.date.startsWith(todayStr)
      );
      
      let updatedHistory = [...prev.activityHistory];
      
      if (existingSessionIndex >= 0) {
        // Update existing session for today
        const existingSession = prev.activityHistory[existingSessionIndex];
        updatedHistory[existingSessionIndex] = {
          ...existingSession,
          timeSpent: existingSession.timeSpent + timeSpent,
          exercisesCompleted: [...existingSession.exercisesCompleted, exerciseId]
        };
      } else {
        // Create new session for today
        updatedHistory.push({
          date: today,
          timeSpent: timeSpent,
          exercisesCompleted: [exerciseId]
        });
      }
      
      return {
        ...prev,
        exercises: {
          ...prev.exercises,
          [exerciseId]: updatedExercise,
        },
        languages: updatedLanguage ? {
          ...prev.languages,
          [exerciseLanguage]: updatedLanguage,
        } : prev.languages,
        streak,
        lastActive: today,
        totalTime: prev.totalTime + timeSpent,
        activityHistory: updatedHistory,
      };
    });
  };

  // Track time spent coding
  const trackCodingTime = (minutes: number, language?: string) => {
    setProgress(prev => {
      // Update activity history
      const today = new Date().toISOString();
      const todayStr = today.split('T')[0];
      const existingSessionIndex = prev.activityHistory.findIndex(
        session => session.date.startsWith(todayStr)
      );
      
      let updatedHistory = [...prev.activityHistory];
      
      if (existingSessionIndex >= 0) {
        // Update existing session for today
        const existingSession = prev.activityHistory[existingSessionIndex];
        updatedHistory[existingSessionIndex] = {
          ...existingSession,
          timeSpent: existingSession.timeSpent + minutes,
        };
      } else {
        // Create new session for today
        updatedHistory.push({
          date: today,
          timeSpent: minutes,
          exercisesCompleted: []
        });
      }
      
      // Update language-specific time if provided
      let updatedLanguages = {...prev.languages};
      if (language && updatedLanguages[language]) {
        updatedLanguages[language] = {
          ...updatedLanguages[language],
          timeSpent: updatedLanguages[language].timeSpent + minutes
        };
      }
      
      // Check and update streak
      let streak = prev.streak;
      if (!isToday(prev.lastActive || '')) {
        if (isYesterday(prev.lastActive || '')) {
          streak += 1;
        } else {
          streak = 1; // Reset streak if not consecutive
        }
      }
      
      return {
        ...prev,
        languages: updatedLanguages,
        totalTime: prev.totalTime + minutes,
        lastActive: today,
        streak,
        activityHistory: updatedHistory,
      };
    });
  };

  // Get overall progress percentage
  const getOverallProgress = (): number => {
    const totalCompleted = Object.values(progress.exercises).filter(ex => ex.completed).length;
    const totalExercises = Object.keys(progress.exercises).length;
    return totalExercises > 0 ? Math.round((totalCompleted / totalExercises) * 100) : 0;
  };

  // Get exercises for a specific language
  const getLanguageExercises = (language: string): Exercise[] => {
    return Object.values(progress.exercises)
      .filter(exercise => exercise.language === language);
  };
  
  // Set preferred programming language
  const setPreferredLanguage = (language: string) => {
    setProgress(prev => ({
      ...prev,
      preferredLanguage: language
    }));
  };
  
  // Get activity for last N days
  const getRecentActivity = (days: number = 7): ActivitySession[] => {
    const now = new Date();
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    
    return progress.activityHistory
      .filter(session => new Date(session.date) >= cutoff)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  };
  
  // Reset all progress (for testing)
  const resetProgress = () => {
    setProgress({
      ...DEFAULT_PROGRESS,
      exercises: SAMPLE_EXERCISES
    });
  };

  return {
    progress,
    isLoaded,
    completeExercise,
    trackCodingTime,
    getOverallProgress,
    getLanguageExercises,
    setPreferredLanguage,
    getRecentActivity,
    resetProgress,
  };
} 