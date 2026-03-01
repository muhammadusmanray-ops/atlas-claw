import pandas as pd
import json
import sys
import os

def scan_intelligence(file_path, output_json):
    ext = os.path.splitext(file_path)[1].lower()
    print(f"[INTEL] Scanning resource: {file_path} (Format: {ext})")
    
    intelligence = {
        "summary": {"rows": 0, "columns": 0, "type": "unknown"},
        "anomalies": [],
        "insights": [],
        "correlations": {}
    }

    try:
        if ext == '.csv':
            df = pd.read_csv(file_path)
            intelligence["summary"] = {
                "rows": len(df),
                "columns": len(df.columns),
                "type": "Tabular Dataset",
                "memory_usage": f"{df.memory_usage(deep=True).sum() / 1024:.2f} KB"
            }
            
            # 1. Missing Values
            missing = df.isnull().sum()
            for col, count in missing.items():
                if count > 0:
                    intelligence["anomalies"].append(f"Missing values detected in '{col}' ({count} cells)")
            
            # 2. Imbalance
            potential_targets = [col for col in df.columns if df[col].nunique() < 20]
            if potential_targets:
                target = potential_targets[-1]
                intelligence["insights"].append(f"Auto-detected Potential Target: '{target}'")

            # 3. High Correlation
            numeric_df = df.select_dtypes(include=['number'])
            if not numeric_df.empty:
                corr = numeric_df.corr().unstack()
                high_corr = corr[(corr > 0.9) & (corr < 1.0)].drop_duplicates()
                for (c1, c2), val in high_corr.items():
                    intelligence["insights"].append(f"High redundancy: '{c1}' vs '{c2}' ({val:.2f})")

            # 4. DRIFT DETECTION (Aura Comparison)
            baseline_path = os.path.join(os.path.dirname(output_json), "baseline.json")
            if os.path.exists(baseline_path):
                try:
                    with open(baseline_path, 'r') as f:
                        baseline = json.load(f)
                    
                    for col, base_val in baseline.items():
                        if col in df.columns and pd.api.types.is_numeric_dtype(df[col]):
                            current_val = df[col].mean()
                            diff = abs(current_val - base_val)
                            # Threshold: 25% deviation
                            if diff > abs(base_val * 0.25):
                                intelligence["anomalies"].append(f"MISSION_DRIFT: Feature '{col}' has shifted by {diff:.2f} (Base: {base_val:.2f})")
                                intelligence["insights"].append(f"Strategic Alert: Potential model decay detected in '{col}'.")
                except: pass

        elif ext in ['.jpg', '.jpeg', '.png', '.webp']:
            intelligence["summary"]["type"] = "Visual Intelligence"
            intelligence["insights"].append("Visual sensor data detected.")
            intelligence["insights"].append("Awaiting Vision-to-Logic mapping.")
            intelligence["anomalies"].append("Format requires Multimodal reasoning.")
            
        elif ext == '.pdf':
            intelligence["summary"]["type"] = "Document Resource"
            intelligence["insights"].append("Unstructured text content detected.")
            intelligence["insights"].append("Targeting document parsing sector.")
            intelligence["anomalies"].append("Non-tabular source: Pipeline will use NLP mode.")
        
        else:
            intelligence["insights"].append(f"Generic resource '{ext}' identified.")

        # 4. AGENTIC ANALYSIS (GROQ LLAMA-3)
        try:
            from io import StringIO
            buffer = StringIO()
            df.info(buf=buffer)
            info_str = buffer.getvalue()
            
            api_key = os.environ.get("GROQ_API_KEY", "")
            prompt = f"""
            You are a Neural Intelligence Agent. Analyze this dataset metadata:
            Headers: {df.columns.tolist()}
            Structure: {len(df)} rows, {len(df.columns)} columns.
            Summary Data:
            {df.describe().to_string()}
            
            Provide 3 strategic agentic observations (one line each, max 15 words) and 1 mission anomaly.
            Format as JSON: {{"observations": [], "anomaly": ""}}
            """
            
            import requests
            payload = {
                "model": "llama3-70b-8192",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.2,
                "response_format": {"type": "json_object"}
            }
            headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
            
            response = requests.post("https://api.groq.com/openai/v1/chat/completions", headers=headers, json=payload, timeout=10)
            if response.ok:
                agent_data = response.json()['choices'][0]['message']['content']
                parsed = json.loads(agent_data)
                intelligence["insights"].extend(parsed.get("observations", []))
                if parsed.get("anomaly"):
                    intelligence["anomalies"].append(f"AGENTIC_ALERT: {parsed['anomaly']}")
        except Exception as groq_err:
             print(f"[WARN] Groq Thinking failed: {str(groq_err)}")

        with open(output_json, 'w') as f:
            json.dump(intelligence, f, indent=4)
            
        print(f"[OK] Neural Intelligence Matrix saved to {output_json}")
        
    except Exception as e:
        print(f"[ERROR] Intel Scan failed: {str(e)}")
        # Save a fallback JSON so the UI doesn't hang
        with open(output_json, 'w') as f:
            json.dump(intelligence, f, indent=4)
        sys.exit(1)

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python intel_scan.py <input_csv> <output_json>")
        sys.exit(1)
    scan_intelligence(sys.argv[1], sys.argv[2])
