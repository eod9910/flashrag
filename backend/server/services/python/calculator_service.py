#!/usr/bin/env python
# -*- coding: utf-8 -*-

""" 
Handwriting Calculator Service using Gemini API.
Reads image data and variable dictionary from stdin, writes results to stdout.
"""

import sys
import os
import base64
import json
import ast
from io import BytesIO
from PIL import Image
from openai import OpenAI
# Assuming dotenv is installed in the venv later
# from dotenv import load_dotenv
import io
import codecs # Import codecs

def analyze_image(img: Image, dict_of_vars: dict, api_key_arg: str):
    """Analyzes the image using the specified LLM and returns parsed results."""
    try:
        # Initialize OpenAI client
        client = OpenAI(api_key=api_key_arg)
        
        # Prepare variable dictionary string for the prompt
        dict_of_vars_str = json.dumps(dict_of_vars, ensure_ascii=False)
        
        # --- Revised Prompt for OpenAI Vision (Requesting LaTeX and Plain Text) ---
        prompt_text = f'''Analyze the handwritten mathematical content in the provided image.
You are an expert math solver.
Pre-defined variables available for substitution: {dict_of_vars_str}

Identify the type of content and respond ONLY with a JSON list containing one or more dictionaries, following these rules precisely:

1.  **Simple Expression (e.g., 2 + 2):** Calculate the result. Provide the expression in both LaTeX and plain text.
    Format: `[{{"expr": "expression_in_latex", "expr_plain": "expression_in_plain_text", "result": "calculated_result", "assign": false}}]`
2.  **Equation to Solve (e.g., x^2 + 2x + 1 = 0):** Solve for the variable(s). Provide the variable name as plain text.
    Format: `[{{"expr": "variable_name", "expr_plain": "variable_name", "result": "solved_value", "assign": True}}, ...]` (one dict per solution/variable)
3.  **Variable Assignment (e.g., y = 4):** Extract the variable and its assigned value. Provide the variable name as plain text.
    Format: `[{{"expr": "variable_name", "expr_plain": "variable_name", "result": "assigned_value", "assign": True}}]`
4.  **Graphical Math Problem:** Analyze diagram and text, solve. Use a plain text description for both `expr` and `expr_plain`.
    Format: `[{{"expr": "problem_description", "expr_plain": "problem_description", "result": "calculated_answer", "assign": false}}]`
5.  **Uninterpretable/Non-Math:** If the image does not contain recognizable mathematical content relevant to the above types.
    Format: `[]` (An empty list)

**CRITICAL INSTRUCTIONS:**
- **Formats:** `expr` MUST be valid LaTeX. `expr_plain` should be a readable plain text representation (like 'x^2 + 1/2'). For assignments/equations, use the variable name for both.
- **Substitute known variables:** If the handwritten content uses variables present in the provided dictionary, substitute their values *before* solving or representing the expression.
- **Output Format:** Your entire response must be ONLY the JSON list as described. Do not include any other text, explanations, or markdown formatting like ```json ... ```. Ensure keys and string values in the JSON use double quotes.

Analyze the image and provide the JSON output including both 'expr' (LaTeX) and 'expr_plain' (plain text) fields.
'''
        # --- End Revised Prompt ---
        
        answers = []
        raw_response_text = ""
        
        # --- Convert image back to base64 for API call --- 
        buffered = BytesIO()
        img.save(buffered, format="PNG") # Assuming PNG is suitable
        img_str = base64.b64encode(buffered.getvalue()).decode('utf-8')
        image_url = f"data:image/png;base64,{img_str}"
        # --- End Image Conversion --- 

        # --- Call OpenAI --- 
        try:
            response = client.chat.completions.create(
                model="gpt-4o", # Use a vision-capable model
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt_text},
                            {
                                "type": "image_url",
                                "image_url": {"url": image_url}
                            }
                        ]
                    }
                ],
                max_tokens=1000, # Adjust as needed
                temperature=0.7, # Adjust as needed
            )
            raw_response_text = response.choices[0].message.content
        except Exception as generate_e:
            # Update error message context
            print(json.dumps({"error": f"Error *during* OpenAI API call: {generate_e}"}), file=sys.stderr)
            return [] 
        # --- End Call --- 
    
        # --- Parse response --- 
        try:
            response_trimmed = raw_response_text.strip()
            if response_trimmed.startswith('[') and response_trimmed.endswith(']'):
                parsed_response = ast.literal_eval(response_trimmed)
            elif response_trimmed.startswith('{') and response_trimmed.endswith('}'):
                 parsed_response = [ast.literal_eval(response_trimmed)]
            else:
                # Gemini didn't return expected format, return empty list
                print(f"WARN: Gemini response not parseable as list/dict: {raw_response_text}", file=sys.stderr)
                parsed_response = [] 
            
            if isinstance(parsed_response, list):
                answers = parsed_response
            else:
                 print(json.dumps({"warning": f"Parsed response was not list: {parsed_response}"}), file=sys.stderr)
                 answers = [] 
    
        except (SyntaxError, ValueError) as parse_e:
            print(json.dumps({"error": f"Error parsing Gemini response: {parse_e}. Text: {raw_response_text}"}), file=sys.stderr)
            answers = [] # Return empty list on parsing error
        # --- End Parse --- 

        # --- Process answers --- 
        processed_answers = [] 
        for answer in answers:
            if isinstance(answer, dict):
                if 'assign' not in answer:
                     answer['assign'] = False
                processed_answers.append(answer)
            else:
                print(json.dumps({"warning": f"Skipping non-dict item: {answer}"}), file=sys.stderr)
        # --- End Process --- 
            
        return processed_answers

    # Catch other setup errors
    except Exception as setup_e:
         print(json.dumps({"error": f"Error in analyze_image setup: {setup_e}"}), file=sys.stderr)
         return [] # Return empty on setup error

def main():
    """Reads args, calls analyze_image, prints structured JSON result."""
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8') 
    
    # Expect script name, imageData, dictOfVarsString, apiKey
    if len(sys.argv) < 4:
        print(json.dumps({"error": "Missing command-line arguments: imageData, dictOfVarsString, and apiKey required."}), file=sys.stderr)
        sys.exit(1)

    try:
        image_b64_with_prefix = sys.argv[1]
        dict_of_vars_str = sys.argv[2]
        api_key_arg = sys.argv[3]
        
        # Parse the dictOfVars JSON string
        dict_of_vars = json.loads(dict_of_vars_str)
        # --- DEBUG: Log dictOfVars received ---
        print(f"DEBUG: Python received dictOfVars: {dict_of_vars}", file=sys.stderr)
        # --- END DEBUG ---
        
        # Strip prefix (Keep this fix)
        try:
            header, image_b64_pure = image_b64_with_prefix.split(",", 1)
        except ValueError:
            print(json.dumps({"error": f"Invalid imageData format: Missing 'data:image/...;base64,' prefix?"}), file=sys.stderr)
            sys.exit(1)
            
        # Decode Base64
        try:
            image_data = base64.b64decode(image_b64_pure)
            image_bytes = BytesIO(image_data)
            img = Image.open(image_bytes)
        except Exception as img_e:
            print(json.dumps({"error": f"Error decoding/opening image: {img_e}"}), file=sys.stderr)
            sys.exit(1)

        # Call analyze_image and get the processed results list
        results = analyze_image(img, dict_of_vars, api_key_arg)
        
        # Print the final structured result list to stdout
        print(json.dumps(results))
        
    except json.JSONDecodeError as e:
        # Add received string to error message here too for context
        print(json.dumps({"error": f"Error decoding dictOfVars JSON from argv: {e}. Received string: {dict_of_vars_str}"}), file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(json.dumps({"error": f"Error in main execution: {e}"}), file=sys.stderr)
        sys.exit(1)

if __name__ == '__main__':
    main() 