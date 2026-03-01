import sys
import os
import json
import base64
import requests
import pandas as pd

def perception_ingest(file_path):
    print(f"[GEMINI-PERCEPTION] Scanning unstructured file: {file_path}")
    
    # Load keys
    keys_path = os.path.join(os.path.dirname(__file__), "..", "keys_config.json")
    with open(keys_path) as f:
        keys = json.load(f)
    api_key = keys.get("gemini")
    
    if not api_key:
        print("[ERROR] Gemini API key missing!")
        return False

    # Read and encode file
    with open(file_path, "rb") as f:
        data = f.read()
        encoded = base64.b64encode(data).decode("utf-8")
    
    mime_type = "application/pdf" if file_path.endswith(".pdf") else "image/png"
    
    prompt = """Analyze this document or image. Extract all data into a clean CSV format. 
    Identify columns like Date, Category, Amount, Description, etc. 
    Return ONLY the raw CSV content. Do not include markdown blocks or text explanations."""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
    
    payload = {
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inline_data": {"mime_type": mime_type, "data": encoded}}
            ]
        }]
    }

    try:
        response = requests.post(url, json=payload)
        res_json = response.json()
        csv_text = res_json['candidates'][0]['content']['parts'][0]['text'].strip()
        
        # Strip markdown if present
        if csv_text.startswith("```"):
            csv_text = "\n".join(csv_text.split("\n")[1:-1])
            
        output_path = os.path.join(os.path.dirname(file_path), "perceived_data.csv")
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(csv_text)
            
        print(f"[GEMINI-PERCEPTION] Success! Data structured and saved to: {output_path}")
        return output_path
    except Exception as e:
        print(f"[ERROR] Perception failed: {e}")
        return False

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python gemini_ingest.py <file_path>")
    else:
        perception_ingest(sys.argv[1])
