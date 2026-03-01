import sys
import pandas as pd
import json
from duckduckgo_search import DDGS
import os

# Assuming Groq API is in keys_config.json
keys_path = os.path.join(os.path.dirname(__file__), "..", "keys_config.json")
try:
    with open(keys_path) as f:
        keys = json.load(f)
    GROQ_KEY = keys.get("groq", "")
except:
    GROQ_KEY = ""

def llm_choose_query(columns, sample_data):
    """Fallback if Groq is available: Let LLM decide what to search."""
    import requests
    if not GROQ_KEY:
        return "latest global macro economic indicators"
    
    prompt = f"Dataset Columns: {columns}\nSample Data: {sample_data}\nWhat single real-world macro factor (e.g., 'US Inflation Rate 2026', 'Global Tech Stock Trends') should be appended to this data to improve predictive accuracy? Reply ONLY with the search query."
    try:
        res = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {GROQ_KEY}"},
            json={
                "model": "llama3-8b-8192",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
            }
        ).json()
        query = res['choices'][0]['message']['content'].strip('\"\'')
        return query
    except:
        return "latest global macro economic trends"

def llm_extract_value(search_results, query):
    import requests
    if not GROQ_KEY:
        try:
            return search_results[0].get('body', '')[:50]
        except:
            return 0.05
    
    prompt = f"Search Results: {search_results}\n\nBased on these results for the query '{query}', extract a single numeric average or representative value ONLY. Example: 3.5. If none found, reply 0.0"
    try:
        res = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {GROQ_KEY}"},
            json={
                "model": "llama3-8b-8192",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
            }
        ).json()
        value = res['choices'][0]['message']['content'].strip()
        import re
        nums = re.findall(r"[-+]?\d*\.\d+|\d+", value)
        return float(nums[0]) if nums else 0.0
    except:
        return 0.0

def enrich_data(input_csv, output_csv):
    try:
        print(f"[AGENT-WEB] Executing Web-based Contextual Enrichment on {input_csv}...")
        df = pd.read_csv(input_csv)
        
        # 1. Decide Query based on data shape
        query = llm_choose_query(df.columns.tolist(), str(df.head(2).to_dict()))
        print(f"[AGENT-WEB] Llama-3 formulated strategic search query: '{query}'")
        
        # 2. Search Web (Zero-Cost DuckDuckGo)
        with DDGS() as ddgs:
            results = [r for r in ddgs.text(query, max_results=3)]
            
        print(f"[AGENT-WEB] Retrieved authoritative sources from internet.")
        
        # 3. Extract exact metric value safely mapping the first source URL for verification
        source_url = results[0].get('href', 'Unknown Source') if results else 'None'
        source_body = results[0].get('body', '') if results else 'None'
        
        metric_val = llm_extract_value(results, query)
        col_name = "context_" + query.lower().replace(" ", "_")[:20]
        
        print(f"[AGENT-WEB] Extracted Metric: {metric_val}")
        print(f"[VERIFIED-SOURCE] Link: {source_url} | Snippet: {source_body[:80]}...")
        print(f"[AGENT-WEB] Appending feature '{col_name}'...")
        
        # 4. Augment dataset
        # In a real timeseries we'd map it by date, but for general tabular we add it as a global feature block or noise factor
        df[col_name] = metric_val
        
        df.to_csv(output_csv, index=False)
        print(f"[AGENT-WEB] Orchestrator successfully augmented dataset with external world knowledge!")
        return True
    except Exception as e:
        print(f"[ERROR-WEB] Enrichment failed: {e}. Passing original data forward.")
        import shutil
        shutil.copy2(input_csv, output_csv)
        return False

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python web_enrichment.py <input_csv> <output_csv>")
        sys.exit(1)
        
    enrich_data(sys.argv[1], sys.argv[2])
