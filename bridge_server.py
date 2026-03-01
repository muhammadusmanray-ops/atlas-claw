from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
import subprocess
import threading
import os
import time
import requests
import json
import pandas as pd

app = Flask(__name__)
CORS(app)

# Configuration for file uploads
UPLOAD_FOLDER = r"C:\Users\muham\Desktop\AutoDS-Hackathon\uploads"
KEYS_FILE = r"C:\Users\muham\Desktop\AutoDS-Hackathon\keys_config.json"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

def load_keys():
    if os.path.exists(KEYS_FILE):
        with open(KEYS_FILE, 'r') as f:
            return json.load(f)
    return {"gemini": "", "groq": "", "voice": ""}

def save_keys_to_file(keys):
    with open(KEYS_FILE, 'w') as f:
        json.dump(keys, f)

# Initial keys load
api_keys = load_keys()

# Global state to track the agent status
agent_status = {
    "status": "IDLE",
    "logs": ["[SYSTEM] Bridge Server Online. Waiting for Uplink..."],
    "last_update": time.time()
}

def run_agent_process(task="full", csv_path=None):
    global agent_status
    agent_status["status"] = "RUNNING"
    cmd = ["python", "main_agent.py", "--task", task]
    if csv_path:
        cmd.extend(["--csv", csv_path])
        
    agent_status["logs"].append(f"[BRIDGE] Executing: {' '.join(cmd)}")
    
    try:
        base_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon"
        
        process = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            universal_newlines=True,
            cwd=base_path
        )

        for line in process.stdout:
            clean_line = line.strip()
            if clean_line:
                agent_status["logs"].append(f"[AGENT] {clean_line}")
                if len(agent_status["logs"]) > 50:
                    agent_status["logs"].pop(1)
                agent_status["last_update"] = time.time()

        process.wait()
        if process.returncode == 0:
            agent_status["status"] = "COMPLETED"
            agent_status["logs"].append(f"[SUCCESS] Task '{task}' finished successfully.")
        else:
            agent_status["status"] = "ERROR"
            agent_status["logs"].append(f"[ERROR] Process exited with code {process.returncode}")

    except Exception as e:
        agent_status["status"] = "ERROR"
        agent_status["logs"].append(f"[CRITICAL] Bridge Error: {str(e)}")

@app.route('/action', methods=['POST'])
def perform_action():
    data = request.json
    action = data.get("action")
    
    if action == "copy_to_desktop":
        try:
            source = r"C:\Users\muham\Desktop\AutoDS-Hackathon\data\report.pdf"
            desktop = os.path.join(os.path.join(os.environ['USERPROFILE']), 'Desktop')
            destination = os.path.join(desktop, "ATLAS_Mission_Report.pdf")
            
            if not os.path.exists(source):
                return jsonify({"message": "Report not found. Please run pipeline first.", "status": "ERROR"}), 404
            
            import shutil
            shutil.copy2(source, destination)
            return jsonify({"message": f"Mission Report deployed to static Desktop: {destination}", "status": "SUCCESS"})
        except Exception as e:
            return jsonify({"message": str(e), "status": "ERROR"}), 500

@app.route('/report.pdf', methods=['GET'])
def get_report():
    report_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon\data\report.pdf"
    if os.path.exists(report_path):
        return send_file(report_path, mimetype='application/pdf')
    else:
        return "Report not found. Run the pipeline first.", 404
            
    return jsonify({"message": "Invalid action", "status": "UNKNOWN"}), 400

@app.route('/save-keys', methods=['POST'])
def save_keys():
    global api_keys
    new_keys = request.json
    api_keys.update(new_keys)
    save_keys_to_file(api_keys)
    return jsonify({"message": "API Keys synchronized successfully", "status": "SUCCESS"})

@app.route('/get-keys', methods=['GET'])
def get_keys():
    # Return both actual keys and boolean status
    return jsonify({
        "status": {
            "gemini": bool(api_keys.get("gemini")),
            "groq": bool(api_keys.get("groq")),
            "voice": bool(api_keys.get("voice"))
        },
        "keys": api_keys
    })

@app.route('/schema', methods=['GET'])
def get_ui_schema():
    raw_path = request.args.get('path', '')
    print(f"📡 [DEBUG] Neural Schema Request: {raw_path}")
    
    try:
        csv_path = raw_path.strip().replace('"', '')
        base_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon"
        input_data = None
        
        # 1. AGENTIC PRIORITY: Check for Neural Ingest (Current Mission Ground Truth)
        ingest_path = os.path.join(base_path, "data", "neural_ingest.csv")
        cleaned_path = os.path.join(base_path, "data", "cleaned.csv")
        
        if os.path.exists(ingest_path):
             print(f"📡 [DEBUG] Schema Syncing with Neural Ingest: {ingest_path}")
             input_data = pd.read_csv(ingest_path)
        elif "," in csv_path and "\n" in csv_path:
             from io import StringIO
             input_data = pd.read_csv(StringIO(csv_path))
        elif os.path.exists(csv_path):
             input_data = pd.read_csv(csv_path)
        elif os.path.exists(cleaned_path):
             input_data = pd.read_csv(cleaned_path)

        if input_data is None:
             return jsonify({"fields": [], "message": "Awaiting mission data...", "status": "WAITING"})

        # SAMPLING GUARD: For huge datasets, use sample for stats to keep UI snappy
        if len(input_data) > 5000:
             input_data = input_data.sample(5000)

        headers = input_data.columns.tolist()
        # 2. AGENTIC TARGET DETECTION: Filter out targets and IDs for features
        target_candidates = ['target', 'label', 'outcome', 'buy_again', 'loyalty', 'default', 'churn', 'status']
        detected_target = None
        for col in headers:
            if any(cand in col.lower() for cand in target_candidates):
                detected_target = col
                break
        
        features = [h for h in headers if h != detected_target and "id" not in h.lower()]
        
        # 3. AGENTIC FEATURE AUDIT: Calculate Statistics for Groq Context
        feature_stats = {}
        for f in features:
            if pd.api.types.is_numeric_dtype(input_data[f]):
                feature_stats[f] = {
                    "mean": round(float(input_data[f].mean()), 2),
                    "min": round(float(input_data[f].min()), 2),
                    "max": round(float(input_data[f].max()), 2)
                }
            else:
                feature_stats[f] = {"type": "categorical", "unique": input_data[f].nunique()}

        # 4. Neural Prompt Synthesis
        print(f"🧠 [GROQ] Synthesizing UI Schema with Statistical Context...")
        groq_key = api_keys.get("groq")
        if not groq_key:
            raise Exception("Groq API Key missing")
            
        prompt = (
            f"Act as the ATLAS Neural Architect. Headers: {features}. "
            f"STATISTICS: {json.dumps(feature_stats)}. "
            "Task: Generate a UI form schema. For each field, use the 'mean' from statistics as the 'default' and 'placeholder'. "
            "Ensure 'min' and 'max' constraints match the statistics. "
            "Return ONLY a JSON object: {'fields': [{'name': '...', 'label': '...', 'type': 'number', 'default': 0, 'min': 0, 'max': 100}]}"
        )

        try:
            payload = {
                "model": "llama3-70b-8192",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
                "response_format": {"type": "json_object"}
            }
            res = requests.post("https://api.groq.com/openai/v1/chat/completions", 
                                headers={"Authorization": f"Bearer {groq_key}"}, 
                                json=payload, timeout=7)
            if res.ok:
                schema = json.loads(res.json()['choices'][0]['message']['content'])
                print("✅ [GROQ] Data-Aware Schema Synthesized.")
                return jsonify(schema)
        except Exception as e:
            print(f"⚠️ [GROQ] AI Uplink Failed, using Local Logic: {e}")

        # 5. Local Intelligence Fallback (Stat-Aware)
        print("🛠️ [SYSTEM] Deploying Local Stat-Aware UI Schema...")
        fallback_fields = []
        for f in features:
            stats = feature_stats.get(f, {})
            fallback_fields.append({
                "name": f,
                "label": f.replace('_', ' '),
                "type": "number",
                "default": stats.get("mean", 0),
                "min": stats.get("min", 0),
                "max": stats.get("max", 0),
                "placeholder": str(stats.get("mean", "Enter value..."))
            })
        return jsonify({"fields": fallback_fields})

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"message": str(e), "status": "ERROR"}), 500

@app.route('/intel', methods=['GET'])
def get_intel():
    try:
        intel_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon\data\intelligence.json"
        if os.path.exists(intel_path):
            import json
            with open(intel_path, 'r') as f:
                return jsonify(json.load(f))
        return jsonify({"message": "Intel matrix not found", "status": "WAITING"}), 404
    except Exception as e:
        return jsonify({"message": str(e), "status": "ERROR"}), 500

@app.route('/metrics', methods=['GET'])
def get_metrics():
    try:
        metrics_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon\data\models\training_metrics.json"
        if os.path.exists(metrics_path):
            import json
            with open(metrics_path, 'r') as f:
                return jsonify(json.load(f))
        return jsonify({"message": "Metrics not found", "status": "WAITING"}), 404
    except Exception as e:
        return jsonify({"message": str(e), "status": "ERROR"}), 500

@app.route('/features', methods=['GET'])
def get_features():
    try:
        base_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon"
        ingest_path = os.path.join(base_path, "data", "neural_ingest.csv")
        cleaned_path = os.path.join(base_path, "data", "cleaned.csv")
        
        import pandas as pd
        input_data = None
        
        # Priority 1: Current Mission Ingest
        if os.path.exists(ingest_path):
            input_data = pd.read_csv(ingest_path)
        # Priority 2: Cleaned Artifacts
        elif os.path.exists(cleaned_path):
            input_data = pd.read_csv(cleaned_path)
        # Priority 3: Path parameter 
        else:
            csv_path = request.args.get('path', '')
            if os.path.exists(csv_path):
                input_data = pd.read_csv(csv_path)

        if input_data is not None:
            # Filter out target and IDs
            features = [col for col in input_data.columns if not any(x in col.lower() for x in ['target', 'label', 'id', 'buy_again', 'outcome', 'default', 'churn'])]
            return jsonify({"columns": features})
        
        return jsonify({"message": "Target data not found. Execute orchestration to generate metadata.", "columns": [], "status": "WAITING"})
    except Exception as e:
        return jsonify({"message": str(e), "status": "ERROR"}), 500

@app.route('/predict', methods=['POST'])
def run_prediction():
    try:
        data = request.json
        input_values = data.get("data") # Dictionary of feature values
        if not input_values:
            return jsonify({"message": "No input data provided", "status": "ERROR"}), 400
            
        # AGENTIC AUTONOMOUS DATA IMPUTATION
        empty_keys = [k for k, v in input_values.items() if v == "" or str(v).strip() == ""]
        if empty_keys:
            import json, requests
            print(f"🧠 [AGENT] Missing inputs detected: {empty_keys}. Delegating to Neural Engine...")
            api_key = os.environ.get("GROQ_API_KEY", "")
            known_context = {k: v for k, v in input_values.items() if k not in empty_keys}
            
            prompt = (
                f"Act as an intelligent data scientist. A user is running an inference model but left these fields missing: {empty_keys}. "
                f"Given these known user profiles/values: {known_context}, generate highly realistic, logical numeric or categorical values for the missing fields. "
                "Only output a JSON object where keys are the missing field names and values are your synthetic logically-deduced values."
            )
            
            try:
                res = requests.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "model": "llama3-70b-8192",
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.2,
                        "response_format": {"type": "json_object"}
                    }, timeout=5
                )
                if res.ok:
                    agent_imputed = json.loads(res.json()['choices'][0]['message']['content'])
                    for k in empty_keys:
                        if k in agent_imputed:
                            try:
                                # attempt to convert to float if numeric
                                val = str(agent_imputed[k])
                                val = float(val) if '.' in val else int(val)
                                input_values[k] = val
                            except:
                                input_values[k] = agent_imputed[k]
                    print(f"✅ [AGENT] Values Autonomously Synthesized: {agent_imputed}")
            except Exception as e:
                print(f"⚠️ [AGENT] Imputation failed, using median/0 fallback: {e}")
                for k in empty_keys:
                    input_values[k] = 0

        base_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon"
        model_dir = os.path.join(base_path, "data", "models")
        
        import json
        import subprocess
        
        # Call the predictor script
        input_json = json.dumps(input_values)
        cmd = ["python", "mcp_servers/predictor.py", model_dir, input_json]
        
        result = subprocess.run(cmd, capture_output=True, text=True, cwd=base_path)
        
        # Extract the [RESULT] from stdout
        for line in result.stdout.split('\n'):
            if line.startswith("[RESULT]"):
                prediction_data = json.loads(line.replace("[RESULT]", "").strip())
                return jsonify(prediction_data)
        
        return jsonify({"message": "Prediction failed: No model found. Please run the training pipeline first.", "error": result.stdout + result.stderr}), 500
        
    except Exception as e:
        return jsonify({"message": str(e), "status": "ERROR"}), 500

@app.route('/execute', methods=['POST'])
def execute_pipeline():
    if agent_status["status"] == "RUNNING":
        return jsonify({"message": "Agent is already running", "status": "BUSY"}), 400
    
    data = request.json or {}
    task = data.get("task", "full")
    csv_path = data.get("csv_path")
    
    # NEURAL GUARD: Validate path doesn't contain instruction noise
    if csv_path and ("Start Backend" in csv_path or "python " in csv_path):
        print(f"⚠️ [SECURITY] Rejected contaminated path: {csv_path[:50]}...")
        return jsonify({"message": "Invalid dataset path detected. Please provide a valid CSV location.", "status": "ERROR"}), 400

    # Start the agent in a separate thread with params
    thread = threading.Thread(target=run_agent_process, args=(task, csv_path))
    thread.start()
    return jsonify({"message": f"Pipeline task '{task}' initiated via Uplink", "status": "STARTED"})

@app.route('/status', methods=['GET'])
def get_status():
    return jsonify(agent_status)

@app.route('/reset', methods=['POST'])
def reset_status():
    global agent_status
    agent_status = {
        "status": "IDLE",
        "logs": ["[SYSTEM] Resetting Agent State..."],
        "last_update": time.time()
    }
    # Optional: Delete previous intelligence
    intel_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon\data\intelligence.json"
    if os.path.exists(intel_path):
        os.remove(intel_path)
        
    return jsonify({"message": "System reset successful"})

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({"message": "No file chunk detected", "status": "ERROR"}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({"message": "Null filename rejected", "status": "ERROR"}), 400
    
    if file:
        from werkzeug.utils import secure_filename
        filename = secure_filename(file.filename)
        save_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(save_path)
        return jsonify({
            "message": f"Neural Uplink Complete: {filename}",
            "status": "SUCCESS",
            "path": save_path
        })
    return jsonify({"message": "Upload failed", "status": "ERROR"}), 500


@app.route('/intel-query', methods=['POST'])
def intel_query():
    try:
        data = request.json
        query = data.get("query", "Analyze this mission data.")
        image_base64 = data.get("image") # Just the base64 part

        gemini_key = api_keys.get("gemini")
        if not gemini_key:
            return jsonify({"message": "Gemini API Key missing. Please set it in settings."}), 403

        # Context generation
        intel_context = ""
        intel_path = r"C:\Users\muham\Desktop\AutoDS-Hackathon\data\intelligence.json"
        if os.path.exists(intel_path):
            with open(intel_path, 'r') as f:
                intel_data = json.load(f)
                intel_context = f"Mission Context: {json.dumps(intel_data)[:1000]}"

        # Construct Multimodal Parts
        parts = []
        
        # 1. Text Instruction
        parts.append({
            "text": f"System Context: You are the ATLAS visual intelligence agent. {intel_context}\nUser Task: {query}\n\nThink scientifically and provide sharp, tactical insights about medical/visual AI application in real-world scenarios. Keep it professional and futuristic. If an image is provided, analyze it thoroughly."
        })

        # 2. Image Data (if present)
        if image_base64:
            parts.append({
                "inline_data": {
                    "mime_type": "image/png", # Generic png handling
                    "data": image_base64
                }
            })

        payload = {
            "contents": [{"parts": parts}]
        }

        # Reverting to 1.5 Flash due to 2.0 Quota Exhaustion (429)
        resp = requests.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={gemini_key}",
            json=payload,
            headers={"Content-Type": "application/json"}
        )

        if resp.ok:
            gen_data = resp.json()
            answer = gen_data['candidates'][0]['content']['parts'][0]['text']
            return jsonify({"answer": answer})
        else:
            return jsonify({"message": f"Gemini Error: {resp.text}"}), 500

    except Exception as e:
        return jsonify({"message": str(e)}), 500

@app.route('/data/<path:filename>')
def serve_data(filename):
    from flask import send_from_directory
    data_path = os.path.join(r"C:\Users\muham\Desktop\AutoDS-Hackathon", "data")
    return send_from_directory(data_path, filename)

if __name__ == '__main__':
    print("Nexus Core Bridge Server starting on http://localhost:5000")
    app.run(port=5000, debug=True)
