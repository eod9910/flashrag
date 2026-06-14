using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;
using Windows.UI.Input.Inking;

namespace InkRecognizer
{
    /// <summary>
    /// Windows Ink Handwriting Recognition Bridge
    /// Reads stroke data from stdin (JSON), returns recognized text to stdout
    /// </summary>
    class Program
    {
        // Import Windows API for clean exit without running finalizers
        [DllImport("kernel32.dll")]
        static extern void ExitProcess(uint uExitCode);
        
        static async Task Main(string[] args)
        {
            try
            {
                // Read JSON input from stdin
                string? input = Console.ReadLine();
                
                if (string.IsNullOrEmpty(input))
                {
                    OutputError("No input provided");
                    return;
                }

                // Parse the stroke data
                var strokeData = JsonSerializer.Deserialize<StrokeInput>(input);
                
                if (strokeData?.strokes == null || strokeData.strokes.Count == 0)
                {
                    OutputError("No strokes in input");
                    return;
                }

                // Perform recognition
                var result = await RecognizeStrokes(strokeData.strokes);
                
                // Output result as JSON
                var output = new RecognitionOutput
                {
                    success = true,
                    text = result.text,
                    alternatives = result.alternatives
                };
                
                Console.WriteLine(JsonSerializer.Serialize(output));
                Console.Out.Flush();
                
                // Force immediate process termination without running finalizers
                // This prevents the stack buffer overrun crash during WinRT cleanup
                ExitProcess(0);
            }
            catch (Exception ex)
            {
                OutputError($"Recognition failed: {ex.Message}");
                Console.Out.Flush();
                ExitProcess(1);
            }
        }

        static void OutputError(string message)
        {
            var output = new RecognitionOutput
            {
                success = false,
                error = message,
                text = "",
                alternatives = new List<string>()
            };
            Console.WriteLine(JsonSerializer.Serialize(output));
        }

        static async Task<(string text, List<string> alternatives)> RecognizeStrokes(List<StrokeData> strokes)
        {
            // Create an InkRecognizerContainer
            var inkRecognizerContainer = new InkRecognizerContainer();
            
            // Get the default recognizer (usually the system language)
            var recognizers = inkRecognizerContainer.GetRecognizers();
            if (recognizers.Count == 0)
            {
                throw new Exception("No handwriting recognizers installed on this system");
            }
            
            // Use the first recognizer (default language)
            inkRecognizerContainer.SetDefaultRecognizer(recognizers[0]);

            // Create an InkManager to hold the strokes
            var inkManager = new InkManager();
            
            // Set up the ink drawing attributes
            var drawingAttributes = new InkDrawingAttributes
            {
                Color = Windows.UI.Color.FromArgb(255, 0, 0, 0), // Black
                Size = new Windows.Foundation.Size(4, 4),
                IgnorePressure = false,
                FitToCurve = true
            };
            inkManager.SetDefaultDrawingAttributes(drawingAttributes);

            // Build ink strokes from the input data
            var strokeBuilder = new InkStrokeBuilder();
            strokeBuilder.SetDefaultDrawingAttributes(drawingAttributes);

            const int MAX_POINTS_PER_STROKE = 200; // Limit to prevent crashes
            
            foreach (var strokeData in strokes)
            {
                if (strokeData.points == null || strokeData.points.Count < 2)
                    continue;

                var points = strokeData.points;
                
                // Sample points if too many (can cause stack overflow in Windows Ink)
                if (points.Count > MAX_POINTS_PER_STROKE)
                {
                    var sampledPoints = new List<PointData>();
                    float step = (float)points.Count / MAX_POINTS_PER_STROKE;
                    for (float i = 0; i < points.Count; i += step)
                    {
                        sampledPoints.Add(points[(int)i]);
                    }
                    // Always include the last point
                    if (sampledPoints[sampledPoints.Count - 1] != points[points.Count - 1])
                    {
                        sampledPoints.Add(points[points.Count - 1]);
                    }
                    points = sampledPoints;
                }

                var inkPoints = new List<InkPoint>();
                
                foreach (var point in points)
                {
                    // Validate point values
                    if (float.IsNaN(point.x) || float.IsNaN(point.y) || 
                        float.IsInfinity(point.x) || float.IsInfinity(point.y))
                    {
                        continue;
                    }
                    
                    // Clamp pressure to valid range
                    float pressure = Math.Clamp(point.pressure ?? 0.5f, 0.0f, 1.0f);
                    
                    // Create InkPoint with position and pressure
                    var inkPoint = new InkPoint(
                        new Windows.Foundation.Point(point.x, point.y),
                        pressure
                    );
                    inkPoints.Add(inkPoint);
                }

                if (inkPoints.Count < 2)
                    continue;

                // Create the stroke
                var stroke = strokeBuilder.CreateStrokeFromInkPoints(
                    inkPoints,
                    System.Numerics.Matrix3x2.Identity
                );
                
                inkManager.AddStroke(stroke);
            }

            // Perform handwriting recognition
            var recognitionResults = await inkManager.RecognizeAsync(InkRecognitionTarget.All);

            // Collect recognized text and alternatives
            var recognizedText = new List<string>();
            var allAlternatives = new List<string>();

            foreach (var result in recognitionResults)
            {
                var candidates = result.GetTextCandidates();
                
                if (candidates.Count > 0)
                {
                    recognizedText.Add(candidates[0]);
                    
                    // Add alternatives (skip the first one since it's the primary)
                    for (int i = 1; i < Math.Min(candidates.Count, 5); i++)
                    {
                        allAlternatives.Add(candidates[i]);
                    }
                }
            }

            return (string.Join(" ", recognizedText), allAlternatives);
        }
    }

    // Input/Output data structures
    public class StrokeInput
    {
        public List<StrokeData>? strokes { get; set; }
    }

    public class StrokeData
    {
        public List<PointData>? points { get; set; }
    }

    public class PointData
    {
        public float x { get; set; }
        public float y { get; set; }
        public float? pressure { get; set; }
    }

    public class RecognitionOutput
    {
        public bool success { get; set; }
        public string text { get; set; } = "";
        public string? error { get; set; }
        public List<string> alternatives { get; set; } = new();
    }
}
